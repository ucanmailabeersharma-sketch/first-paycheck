// UI smoke test: runs the real index.html, logic.js and app.js inside a tiny pretend
// browser page, then types and clicks like a user would. Run with:  node --test
//
// The pretend page only knows the few things app.js uses. It proves the inputs,
// tabs, buttons and saved data are wired up and the right text appears. It does NOT
// check how anything looks: do that in a real browser.

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const VOID = new Set(["meta", "link", "input", "br", "img", "hr"]);

// ---------- the pretend page ----------

class Node_ {
  constructor() {
    this.parent = null;
    this.children = [];
  }
  get textContent() {
    return this.children.map((c) => c.textContent).join("");
  }
}

class Text_ extends Node_ {
  constructor(text) {
    super();
    this.text = text;
  }
  get textContent() {
    return this.text;
  }
}

class Element_ extends Node_ {
  constructor(tag, doc) {
    super();
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.attrs = new Map();
    this.listeners = {};
    this._value = null;
    this.checked = false;
    this.styleProps = {};
    const self = this;
    this.style = new Proxy(
      {},
      {
        get: (t, key) => (key === "setProperty" ? (k, v) => (self.styleProps[k] = v) : self.styleProps[key]),
        set: (t, key, v) => ((self.styleProps[key] = v), true),
      }
    );
    this.dataset = new Proxy(
      {},
      {
        get: (t, key) => self.getAttribute("data-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())) ?? undefined,
        set: (t, key, v) => (self.setAttribute("data-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), v), true),
      }
    );
  }
  getAttribute(n) {
    return this.attrs.has(n) ? this.attrs.get(n) : null;
  }
  setAttribute(n, v) {
    this.attrs.set(n, String(v));
  }
  removeAttribute(n) {
    this.attrs.delete(n);
  }
  hasAttribute(n) {
    return this.attrs.has(n);
  }
  get value() {
    return this._value !== null ? this._value : this.getAttribute("value") || "";
  }
  set value(v) {
    this._value = String(v);
  }
  get id() {
    return this.getAttribute("id") || "";
  }
  get name() {
    return this.getAttribute("name") || "";
  }
  get type() {
    return this.getAttribute("type") || "";
  }
  get hidden() {
    return this.attrs.has("hidden");
  }
  set hidden(v) {
    if (v) this.setAttribute("hidden", "");
    else this.removeAttribute("hidden");
  }
  set tabIndex(v) {
    this.setAttribute("tabindex", v);
  }
  set scope(v) {
    this.setAttribute("scope", v);
  }
  set className(v) {
    this.setAttribute("class", v);
  }
  get textContent() {
    return super.textContent;
  }
  set textContent(v) {
    this.children = [];
    if (v !== "") this.appendChild(new Text_(String(v)));
  }
  appendChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  *walk() {
    for (const c of this.children) {
      if (c instanceof Element_) {
        yield c;
        yield* c.walk();
      }
    }
  }
  querySelectorAll(selector) {
    const chains = selector.split(",").map((s) => s.trim().split(/\s+/).map(parseSelector));
    return [...this.walk()].filter((el) => chains.some((chain) => matchesChain(el, chain, this)));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  closest(selector) {
    const p = parseSelector(selector);
    for (let el = this; el instanceof Element_; el = el.parent) if (matches(el, p)) return el;
    return null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
  focus() {
    this.ownerDocument.activeElement = this;
  }
  // tables
  createTHead() {
    return this.appendChild(this.ownerDocument.createElement("thead"));
  }
  createTBody() {
    return this.appendChild(this.ownerDocument.createElement("tbody"));
  }
  insertRow() {
    return this.appendChild(this.ownerDocument.createElement("tr"));
  }
  insertCell() {
    return this.appendChild(this.ownerDocument.createElement("td"));
  }
}

function parseSelector(sel) {
  const m = sel.match(/^([a-z]*\d?)(#[\w-]+)?((?:\[[^\]]+\])*)$/i);
  if (!m) throw new Error("pretend page can't read selector: " + sel);
  const attrs = [...m[3].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].map((a) => [a[1], a[2]]);
  if (m[2]) attrs.push(["id", m[2].slice(1)]);
  return { tag: m[1].toUpperCase(), attrs };
}

// "a b c": el matches c, and has ancestors (inside `root`) matching b, then a.
function matchesChain(el, chain, root) {
  if (!matches(el, chain[chain.length - 1])) return false;
  let i = chain.length - 2;
  for (let up = el.parent; i >= 0 && up && up !== root.parent; up = up.parent) {
    if (up instanceof Element_ && matches(up, chain[i])) i--;
  }
  return i < 0;
}

function matches(el, p) {
  if (p.tag && el.tagName !== p.tag) return false;
  return p.attrs.every(([n, v]) => (v === undefined ? el.hasAttribute(n) : el.getAttribute(n) === v));
}

function parseHTML(html, doc) {
  const root = doc.documentElement;
  let current = null;
  const stack = [];
  const body = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script>[\s\S]*?<\/script>/g, "");
  const re = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[3] !== undefined) {
      if (current && m[3].trim()) current.appendChild(new Text_(m[3].replace(/&middot;/g, "·").replace(/&nbsp;/g, " ")));
      continue;
    }
    const tag = m[1].toLowerCase();
    if (m[0].startsWith("</")) {
      if (tag === "html") break;
      current = stack.pop() || current;
      continue;
    }
    const el = tag === "html" ? root : doc.createElement(tag);
    for (const a of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) el.setAttribute(a[1], a[2] ?? "");
    if (tag === "html") {
      current = root;
      continue;
    }
    current.appendChild(el);
    if (!VOID.has(tag) && !m[2].trim().endsWith("/")) {
      stack.push(current);
      current = el;
    }
  }
}

function makePage(storageSeed, hash) {
  const doc = {
    listeners: {},
    activeElement: null,
    createElement: (tag) => new Element_(tag, doc),
    addEventListener(type, fn) {
      (this.listeners[type] = this.listeners[type] || []).push(fn);
    },
  };
  doc.documentElement = new Element_("html", doc);
  parseHTML(read("index.html"), doc);
  doc.body = doc.documentElement.querySelector("body");
  doc.getElementById = (id) => doc.documentElement.querySelector('[id="' + id + '"]');
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  doc.querySelector = (s) => doc.documentElement.querySelector(s);

  const store = (seed) => {
    const data = new Map(Object.entries(seed || {}));
    return {
      data,
      getItem: (k) => (data.has(k) ? data.get(k) : null),
      setItem: (k, v) => data.set(k, String(v)),
      removeItem: (k) => data.delete(k),
    };
  };

  const window = {
    document: doc,
    localStorage: store(storageSeed),
    sessionStorage: store(),
    // Reduced motion ON, so numbers appear at once and the test can read them.
    matchMedia: (q) => (q.includes("reduce") ? window.calm : { matches: false, addEventListener() {} }),
    calm: { matches: true, addEventListener() {} },
    requestAnimationFrame: (fn) => fn(0),
    performance: { now: () => 0 },
    getComputedStyle: () => ({ getPropertyValue: () => "#f5f1e6" }),
    location: { protocol: "file:", hash: hash || "" },
    dispatchEvent(event) {
      for (const fn of this.heard[event.type] || []) fn(event);
    },
    heard: {},
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    scrollTo() {},
    navigator: {},
    addEventListener(type, fn) {
      (this.heard[type] = this.heard[type] || []).push(fn);
    },
    Intl,
    console,
  };
  window.window = window;
  window.self = window;
  const context = vm.createContext(window);
  vm.runInContext(read("logic.js"), context, { filename: "logic.js" });
  vm.runInContext(read("app.js"), context, { filename: "app.js" });

  const $ = (id) => doc.getElementById(id);
  const fire = (target, type, extra) => {
    const event = Object.assign({ type, target, preventDefault() {}, key: undefined }, extra);
    for (let el = target; el; el = el.parent) for (const fn of (el.listeners && el.listeners[type]) || []) fn(event);
    for (const fn of doc.listeners[type] || []) fn(event);
  };
  const type = (id, value) => {
    $(id).value = String(value);
    fire($(id), "input");
  };
  const choose = (name, value) => {
    for (const r of doc.querySelectorAll('input[name="' + name + '"]')) r.checked = r.value === value;
    fire(doc.querySelector('input[name="' + name + '"][value="' + value + '"]'), "change");
  };
  const click = (el) => fire(el, "click");
  const text = (sel) => doc.querySelector(sel).textContent.trim();
  // What a browser does when a link with #/something is followed
  const visit = (address) => {
    window.location.hash = address;
    window.dispatchEvent({ type: "hashchange" });
  };
  return { doc, window, $, type, choose, click, fire, text, visit };
}

// ---------- the tests ----------

test("opens with the example: $15/hr, 20 hrs, weekly", () => {
  const { text } = makePage();
  assert.equal(text('[data-out="gross"]'), "$300.00");
  assert.equal(text('[data-out="socialSecurity"]'), "$18.60");
  assert.equal(text('[data-out="medicare"]'), "$4.35");
  assert.equal(text('[data-out="federal"]'), "$0.00");
  assert.equal(text('[data-out="georgia"]'), "$0.58");
  assert.equal(text('[data-out="takeHome"]'), "$276.47");
  assert.equal(text('[data-annual="gross"]'), "$15,600.00");
});

test("typing a new wage and hours updates the stub, the math and the bar", () => {
  const { type, text, doc } = makePage();
  type("wage", 20);
  type("hours", 40);
  assert.equal(text('[data-out="federal"]'), "$54.08");
  assert.equal(text('[data-out="takeHome"]'), "$659.19");
  assert.match(text('[data-math="federal"]'), /\$33,000\.00/);
  assert.match(text('[data-math="georgia"]'), /\$288\.46/);
  const take = doc.querySelector('[data-seg="takeHome"]').styleProps.flexBasis;
  assert.equal(take, "82.399%"); // 659.19 / 800
  assert.match(doc.getElementById("dollar-bar").getAttribute("aria-label"), /take-home 82¢/);
});

test("changing pay schedule changes the paycheck", () => {
  const { choose, text } = makePage();
  choose("frequency", "semimonthly");
  assert.equal(text('[data-out="gross"]'), "$650.00");
  assert.match(text("#stub-meta"), /Twice a month/);
});

test("input problems show a message instead of breaking", () => {
  const { type, text, $ } = makePage();
  type("hours", 200);
  assert.match(text("#pay-error"), /168/);
  type("hours", 20);
  type("wage", "");
  assert.match(text("#pay-error"), /hourly wage/);
  assert.equal($("afford-empty").hidden, false);
  assert.equal($("afford-body").hidden, true);
});

test("Afford it: $70 at the example pay is 5 h 4 min", () => {
  const { text, type } = makePage();
  assert.equal(text("#afford-time"), "5 h 4 min");
  assert.match(text("#afford-compare"), /4 h 40 min/); // 70 / 15 before taxes
  type("price", 15);
  assert.equal(text("#afford-time"), "1 h 5 min");
});

test("File?: a dependent with $5,000 wages and $120 withheld doesn't have to file but can get it back", () => {
  const { type, text, $ } = makePage();
  type("file-wages", 5000);
  type("file-withheld", 120);
  assert.match(text("#verdict"), /^No/);
  assert.match(text("#verdict-reasons"), /about \$120\.00/);
  assert.equal($("set-aside").hidden, true);
});

test("File?: a dependent with $15,600 wages sees a separate Georgia line saying a Georgia return is likely required", () => {
  const { type, text, $ } = makePage();
  type("file-wages", 15600);
  assert.match(text("#verdict"), /^No/);
  assert.equal($("georgia-file").hidden, false);
  assert.match(text("#georgia-verdict"), /^Georgia: likely yes/);
  assert.match(text("#georgia-why"), /\$15,600\.00.*more than Georgia's \$15,000 standard deduction/);
  assert.match(text("#georgia-file"), /comes back only if you file a Georgia return/);
  assert.match(text("#georgia-file"), /checked 2026-12-10/);
  type("file-wages", 14000);
  assert.match(text("#georgia-verdict"), /^Georgia: likely no/);
});

test("File?: the Georgia line is hidden on the self-employed path", () => {
  const { choose, $ } = makePage();
  choose("filePath", "self");
  assert.equal($("georgia-file").hidden, true);
});

test("File?: self-employed with $1,000 profit must file and sees what to set aside", () => {
  const { type, text, choose, $ } = makePage();
  choose("filePath", "self");
  assert.equal($("self-fields").hidden, false);
  assert.equal($("wages-fields").hidden, true);
  type("se-income", 1500);
  type("se-expenses", 500);
  assert.match(text("#verdict"), /^Yes/);
  assert.equal($("set-aside").hidden, false);
  assert.equal(text('#set-aside [data-out="setAside"]'), "$141.30");
  type("se-income", 900);
  assert.match(text("#verdict"), /\$400 rule doesn't make you file/);
  assert.equal($("set-aside").hidden, true);
});

test("File?: 'Fill in a full year from my Paycheck tab' copies the yearly numbers", () => {
  const { click, $ } = makePage();
  click($("use-paycheck"));
  assert.equal($("file-wages").value, "15600");
  assert.equal($("file-withheld").value, "0");
});

test("the dependent box on both tabs stays in sync", () => {
  const { doc, fire } = makePage();
  const boxes = doc.querySelectorAll("[data-dependent]");
  assert.equal(boxes.length, 2);
  boxes[1].checked = false;
  fire(boxes[1], "change");
  assert.equal(boxes[0].checked, false);
});

test("The math tab fills every figure from logic.js and builds both tables", () => {
  const { doc, $ } = makePage();
  const figures = doc.querySelectorAll("[data-rate]");
  assert.ok(figures.length >= 20);
  for (const el of figures) assert.notEqual(el.textContent, "?", el.getAttribute("data-rate"));
  assert.equal(doc.querySelector('[data-rate="socialSecurityRate"]').textContent, "6.2%");
  assert.equal(doc.querySelector('[data-rate="standardDeductionSingle"]').textContent, "$16,100");
  assert.equal(doc.querySelector('[data-rate="georgia.rate"]').textContent, "4.99%");
  assert.equal($("table-withholding").querySelectorAll("tbody tr").length, 8);
  assert.equal($("table-brackets").querySelectorAll("tbody tr").length, 7);
});

test("tabs switch panels by click and by arrow keys", () => {
  const { $, click, fire, doc } = makePage();
  click($("tab-file"));
  assert.equal($("panel-file").hidden, false);
  assert.equal($("panel-paycheck").hidden, true);
  assert.equal($("tab-file").getAttribute("aria-selected"), "true");
  $("tab-file").focus();
  fire($("tab-file"), "keydown", { key: "ArrowRight" });
  assert.equal($("panel-math").hidden, false);
  assert.equal(doc.activeElement, $("tab-math"));
});

test("the app opens on the home page, and links open the other pages", () => {
  const { $, doc, window, visit } = makePage();
  assert.equal(doc.body.dataset.page, "home");
  assert.equal($("view-home").hidden, false);
  visit("#/file");
  assert.equal(doc.body.dataset.page, "file");
  assert.equal($("view-home").hidden, true);
  assert.equal($("panel-file").hidden, false);
  assert.equal(doc.activeElement.textContent, "Do I have to file?");
  assert.match(doc.title, /^Do I have to file\?/);
  visit("");
  assert.equal(doc.body.dataset.page, "home");
  assert.equal($("panel-file").hidden, true);
});

test("a tab changes the address, so a page can be reloaded or shared", () => {
  const { $, click, window } = makePage();
  click($("tab-math"));
  assert.equal(window.location.hash, "#/math");
  const again = makePage(undefined, "#/math");
  assert.equal(again.$("panel-math").hidden, false);
  assert.equal(makePage(undefined, "#/nonsense").doc.body.dataset.page, "home");
});

// Browsers report the new address before a fade has swapped the page. The app once took that
// for a followed link and moved the keyboard away from the tabs.
test("a tab keeps the keyboard, even when the page fades in late", () => {
  const { $, doc, window, fire } = makePage(undefined, "#/paycheck");
  const waiting = [];
  window.calm.matches = false;
  doc.startViewTransition = (change) => (waiting.push(change), { ready: Promise.resolve(), finished: Promise.resolve() });
  $("tab-paycheck").focus();
  fire($("tab-paycheck"), "keydown", { key: "ArrowRight" });
  window.dispatchEvent({ type: "hashchange" });
  for (const change of waiting) change();
  assert.equal(waiting.length, 1, "one fade, not two");
  assert.equal($("panel-afford").hidden, false);
  assert.equal(doc.activeElement, $("tab-afford"));
});

test("dragging the glass to another tab opens it", () => {
  const { $, fire, doc } = makePage(undefined, "#/paycheck");
  fire($("tab-afford"), "pick");
  assert.equal($("panel-afford").hidden, false);
  assert.equal(doc.activeElement, $("tab-afford"));
});

test("the home page ends with the example, then with your own numbers", () => {
  const { type, text } = makePage();
  assert.equal(text('[data-mine="gross"]'), "$300.00");
  assert.equal(text('[data-mine="totalTaken"]'), "$23.53");
  assert.equal(text('[data-mine="takeHome"]'), "$276.47");
  assert.match(text("#mine-note"), /^The example: \$15\.00 an hour, 20 hours/);
  type("wage", 20);
  assert.equal(text('[data-mine="gross"]'), "$400.00");
  assert.match(text("#mine-note"), /^Your numbers: \$20\.00/);
});

test("a share smaller than a cent says so", () => {
  const { text } = makePage();
  assert.equal(text('[data-cents="georgia"]'), "under 1¢");
  assert.equal(text('[data-cents="federal"]'), "0¢");
});

test("inputs are saved in this browser, and Clear removes them", () => {
  const { type, click, window, $, text } = makePage();
  type("wage", 18);
  const saved = JSON.parse(window.localStorage.getItem("first-paycheck-inputs"));
  assert.equal(saved.wage, "18");
  click($("clear-data"));
  assert.equal(window.localStorage.getItem("first-paycheck-inputs"), null);
  assert.equal($("wage").value, "15");
  assert.match(text("#clear-status"), /Cleared/);
});

test("saved inputs come back on the next visit", () => {
  const seed = { "first-paycheck-inputs": JSON.stringify({ wage: "10", hours: "10", frequency: "biweekly" }) };
  const { $, text } = makePage(seed);
  assert.equal($("wage").value, "10");
  assert.equal(text('[data-out="gross"]'), "$200.00");
});

test("broken saved data is ignored instead of crashing", () => {
  const { text } = makePage({ "first-paycheck-inputs": "{not json", });
  assert.equal(text('[data-out="takeHome"]'), "$276.47");
});

test("theme switch: Dark sets dark colors and is remembered", () => {
  const { doc, choose, window } = makePage();
  choose("theme", "dark");
  assert.equal(doc.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(window.localStorage.getItem("first-paycheck-theme"), "dark");
  assert.equal(doc.querySelector('input[name="theme"][value="dark"]').checked, true);
  choose("theme", "light");
  assert.equal(doc.documentElement.getAttribute("data-theme"), "light");
});
