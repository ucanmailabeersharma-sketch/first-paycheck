// Checks on the project files themselves: offline, no outside downloads, the design
// rules, and that every figure on "The math" tab points at a real number in logic.js.
// Run every test with:  node --test

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const FP = require(path.join(__dirname, "..", "logic.js"));

const ROOT = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const html = read("index.html");
const css = read("styles.css");
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
const sw = read("sw.js");
const app = read("app.js");

test("node --check passes on every JavaScript file", () => {
  const files = ["logic.js", "app.js", "sw.js", ...fs.readdirSync(path.join(ROOT, "home")).map((f) => "home/" + f), ...fs.readdirSync(path.join(ROOT, "tests")).map((f) => "tests/" + f)];
  for (const file of files.filter((f) => f.endsWith(".js"))) {
    const result = spawnSync(process.execPath, ["--check", path.join(ROOT, file)], { encoding: "utf8" });
    assert.equal(result.status, 0, file + ": " + result.stderr);
  }
});

test("the service worker caches every app file, and every cached file exists", () => {
  const list = sw.match(/const APP_FILES = \[([\s\S]*?)\]/)[1];
  const cached = [...list.matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
  for (const file of cached) assert.ok(fs.existsSync(path.join(ROOT, file)), file + " exists");
  const parts = (folder, end) => fs.readdirSync(path.join(ROOT, folder)).filter((f) => f.endsWith(end)).map((f) => folder + "/" + f);
  for (const file of ["index.html", "styles.css", "logic.js", "app.js", "manifest.webmanifest", "icon.svg", ...parts("home", ".js"), ...parts("art", ".jpg")]) {
    assert.ok(cached.includes(file), file + " is cached");
  }
});

test("sw.js has a CACHE_VERSION, used in the cache name", () => {
  assert.match(sw, /const CACHE_VERSION = "v\d+";/);
  assert.match(sw, /CACHE_NAME = "first-paycheck-" \+ CACHE_VERSION/);
});

test("nothing is loaded from another website (no CDN, no web fonts)", () => {
  // Links people can click (<a href="https://www.irs.gov/...">) are fine; loaded files are not.
  assert.doesNotMatch(html, /<script[^>]+src=["']?https?:/i);
  assert.doesNotMatch(html, /<link[^>]+href=["']?https?:/i);
  assert.doesNotMatch(html, /<img[^>]+src=["']?https?:/i);
  assert.doesNotMatch(cssNoComments, /@import|@font-face|url\(\s*["']?https?:/i);
  assert.doesNotMatch(app, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
});

test("design rules: fonts already on the device, and no box-shadows", () => {
  assert.doesNotMatch(cssNoComments, /box-shadow\s*:(?!\s*none)/i);
  assert.match(cssNoComments, /--serif:[^;]*, serif;/);
  assert.match(cssNoComments, /--sans:[^;]*, sans-serif;/);
});

test("reduced motion is respected in the CSS and in the counting numbers", () => {
  // Every animation and transition in the CSS sits inside the "no preference" block.
  const [still, moving] = cssNoComments.split("@media (prefers-reduced-motion: no-preference)");
  assert.ok(moving);
  assert.doesNotMatch(still, /(transition|animation)\s*:/);
  for (const file of [app, read("home/stage.js"), read("home/hover.js"), read("home/slider.js")]) assert.match(file, /prefers-reduced-motion: reduce/);
});

test("there is a light and a dark theme, and a selector for them", () => {
  assert.match(cssNoComments, /:root\[data-theme="dark"\]/);
  for (const choice of ["auto", "light", "dark"]) assert.match(html, new RegExp('name="theme" value="' + choice + '"'));
});

test("the app says nothing is sent, mentions local storage, and has a Clear button", () => {
  assert.match(html, /Nothing you type is sent anywhere/);
  assert.match(html, /local storage/);
  assert.match(html, /id="clear-data"/);
});

test("every figure on The math tab points to a real number in FP.RATES", () => {
  const keys = [...html.matchAll(/data-rate="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 20, "found " + keys.length + " figures");
  for (const key of keys) {
    const value = key.split(".").reduce((obj, k) => (obj == null ? undefined : obj[k]), FP.RATES);
    assert.equal(typeof value, "number", key);
  }
});

test("The math tab gives a source link and a checked date for every figure row", () => {
  const body = html.slice(html.indexOf('<table class="sources">'), html.indexOf("</table>", html.indexOf('<table class="sources">')));
  const rows = body.split("<tr>").slice(2); // skip the heading row
  assert.ok(rows.length >= 20);
  for (const row of rows) {
    assert.match(row, /href="https:\/\/(www\.irs\.gov|dor\.georgia\.gov|georgia\.gov)\//, row.slice(0, 80));
    assert.match(row, /<td>2026-12-(0[46]|10)<\/td>/, row.slice(0, 80));
  }
});

test("estimates are labelled as estimates", () => {
  const tags = html.match(/<span class="tag">estimate<\/span>/g) || [];
  assert.ok(tags.length >= 3, "federal, Georgia and tax-time lines say estimate");
  assert.match(html, /Not tax advice/);
});

test("README has the live link placeholder", () => {
  assert.match(read("README.md"), /https:\/\/ucanmailabeersharma-sketch\.github\.io\/first-paycheck\//);
});

// The home page tells a story with numbers in it. Every one has to come out of logic.js.
test("every dollar amount on the home page matches the math", () => {
  const story = html.slice(html.indexOf('id="scenes"'), html.indexOf('id="mine"'));
  const p = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly", dependent: true });
  const c = p.perPaycheck;
  const full = (n) => "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const short = (n) => full(n).replace(".00", "");
  const left = [c.gross - c.socialSecurity, c.gross - c.socialSecurity - c.medicare, c.takeHome];
  const allowed = new Set([
    short(15), short(c.gross), full(c.socialSecurity), full(c.medicare), full(c.federal), ...left.map(full),
    short(p.annual.gross), full(FP.RATES.georgia.standardDeductionPerPeriodSingle.weekly), full(p.details.georgia.taxable),
    short(FP.RATES.standardDeductionSingle), "$16,600", "$70", "$1,000", full(FP.selfEmploymentCheck({ income: 1000, expenses: 0 }).setAside),
  ]);
  const found = story.match(/\$\d[\d,]*(?:\.\d\d)?(?<!,)/g);
  assert.ok(found.length >= 25, found.length + " amounts");
  for (const amount of found) assert.ok(allowed.has(amount), amount + " isn't in the math");
  // The same, for the numbers that aren't written with a dollar sign
  assert.match(story, new RegExp("Georgia gets " + Math.round(c.georgia * 100) + " cents"));
  assert.match(story, new RegExp("about " + Math.round((c.takeHome / c.gross) * 100) + " cents of every dollar"));
  const shoes = FP.hoursToAfford(70, p.takeHomePerHour);
  assert.match(story, new RegExp(shoes.wholeHours + " hours and " + shoes.minutes + " minutes"));
  assert.match(story, new RegExp("\\$70 = " + shoes.wholeHours + " h " + shoes.minutes + " min"));
  assert.match(story, /6\.2% of every paycheck/);
  assert.match(story, /1\.45%, or/);
  assert.match(story, /7\.65%/);
  assert.match(story, /down to 4\.99%/);
  assert.equal(c.federal, 0);
  const filing = FP.wagesFilingCheck({ wages: p.annual.gross, unearned: 0, withheld: 0, dependent: true });
  assert.deepEqual([filing.mustFile, filing.georgiaMustFile], [false, true]);
});
