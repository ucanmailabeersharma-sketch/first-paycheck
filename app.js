// First Paycheck (Georgia): connects the page to the math in logic.js.
//
// The flow is the same everywhere:
//   1. the user types   -> readForms() copies the inputs into `state`
//   2. save(state)      -> localStorage, so the inputs are still there next visit
//   3. render()         -> asks logic.js for the numbers and writes them on the page
// This file never invents a tax number. Every figure comes from FP.RATES in logic.js.

"use strict";

(function () {
  const FP = window.FP;
  const R = FP.RATES;

  const STORE_KEY = "first-paycheck-inputs";
  const THEME_KEY = "first-paycheck-theme"; // the inline script in index.html reads this too

  const DEFAULTS = Object.freeze({
    wage: "15",
    hours: "20",
    frequency: "weekly",
    dependent: true,
    price: "70",
    filePath: "wages",
    wages: "",
    withheld: "",
    unearned: "",
    seIncome: "",
    seExpenses: "",
  });

  const FREQUENCY_WORDS = { weekly: "Every week", biweekly: "Every 2 weeks", semimonthly: "Twice a month" };

  const $ = (id) => document.getElementById(id);
  const all = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  const reduceMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  // ---------- formatting ----------
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const fmt = (n) => money.format(n);
  const fmt0 = (n) => money0.format(n);
  const pct = (rate) => Number((rate * 100).toPrecision(6)) + "%";
  // Something small still counts: 0.2 of a cent is "under 1¢", not "0¢".
  const cents = (share) => (share > 0 && share < 0.005 ? "under 1¢" : Math.round(share * 100) + "¢");

  // ---------- saved inputs ----------
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (saved && typeof saved === "object") {
        const merged = Object.assign({}, DEFAULTS);
        for (const key of Object.keys(DEFAULTS)) {
          if (key in saved && typeof saved[key] === typeof DEFAULTS[key]) merged[key] = saved[key];
        }
        if (!FP.FREQUENCIES.includes(merged.frequency)) merged.frequency = DEFAULTS.frequency;
        if (merged.filePath !== "wages" && merged.filePath !== "self") merged.filePath = DEFAULTS.filePath;
        return merged;
      }
    } catch (err) {
      // Bad or blocked storage: start fresh.
    }
    return Object.assign({}, DEFAULTS);
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      // Storage blocked (private mode on some browsers): the app still works, it just won't remember.
    }
  }

  let state = load();

  // ---------- reading and filling the forms ----------
  const TEXT_FIELDS = {
    wage: "wage",
    hours: "hours",
    price: "price",
    wages: "file-wages",
    withheld: "file-withheld",
    unearned: "file-unearned",
    seIncome: "se-income",
    seExpenses: "se-expenses",
  };

  function fillForms() {
    for (const [key, id] of Object.entries(TEXT_FIELDS)) $(id).value = state[key];
    for (const radio of all('input[name="frequency"]')) radio.checked = radio.value === state.frequency;
    for (const radio of all('input[name="filePath"]')) radio.checked = radio.value === state.filePath;
    for (const box of all("[data-dependent]")) box.checked = state.dependent;
  }

  function onInput(event) {
    const target = event.target;
    if (target.name === "frequency" || target.name === "filePath") {
      state[target.name] = target.value;
    } else if (target.hasAttribute("data-dependent")) {
      state.dependent = target.checked;
      // Both "dependent" boxes (Paycheck and File?) show the same answer.
      for (const box of all("[data-dependent]")) box.checked = state.dependent;
    } else {
      const key = Object.keys(TEXT_FIELDS).find((k) => TEXT_FIELDS[k] === target.id);
      if (!key) return;
      state[key] = target.value;
    }
    save();
    render();
  }

  // ---------- number animation ----------
  // Counts a number up (or down) to its new value. With "reduce motion" on, it just jumps.
  function setNumber(el, value, format) {
    const show = format || fmt;
    const before = el.dataset.value; // undefined or "" the first time
    const from = Number(before);
    el.dataset.value = String(value);
    if (reduceMotion.matches || before === undefined || before === "" || !Number.isFinite(from) || from === value) {
      el._anim = null;
      el.textContent = show(value);
      return;
    }
    const start = performance.now();
    const duration = 450;
    const token = (el._anim = {}); // a newer animation on this element cancels this one
    function frame(now) {
      if (el._anim !== token) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = show(t === 1 ? value : from + (value - from) * eased);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ---------- the last stop on the home page: your own numbers ----------
  function renderMine(p) {
    for (const el of all("[data-mine]")) setNumber(el, p.perPaycheck[el.dataset.mine]);
    const typed = ["wage", "hours", "frequency"].some((key) => state[key] !== DEFAULTS[key]);
    $("mine-note").textContent =
      (typed ? "Your numbers: " : "The example: ") +
      fmt(p.inputs.wage) + " an hour, " + p.inputs.hours + " hours a week, paid " + FREQUENCY_WORDS[state.frequency].toLowerCase() + ".";
  }

  // ---------- Paycheck tab ----------
  let firstBar = true;
  function renderPaycheck() {
    const wage = FP.toAmount(state.wage);
    const hoursTyped = FP.toAmount(state.hours);
    const p = FP.paycheck({ wage: wage, hours: hoursTyped, frequency: state.frequency, dependent: state.dependent });
    const c = p.perPaycheck;

    // Messages about the inputs.
    let error = "";
    if (state.wage !== "" && Number(state.wage) < 0) error = "The wage can't be negative.";
    else if (hoursTyped > FP.MAX_HOURS_PER_WEEK) error = "A week only has 168 hours, so this uses 168.";
    else if (wage === 0) error = "Enter your hourly wage to see your paycheck.";
    else if (hoursTyped === 0) error = "Enter how many hours you work in a week.";
    $("pay-error").textContent = error;

    $("stub-meta").textContent =
      FREQUENCY_WORDS[state.frequency] + "\n" + p.inputs.hours + " h/week at " + fmt(wage) + "/h";

    for (const el of all("[data-out]", $("panel-paycheck"))) setNumber(el, c[el.dataset.out]);
    for (const el of all("[data-annual]")) setNumber(el, p.annual[el.dataset.annual]);

    // The math under each line.
    const f = p.details.federal;
    const g = p.details.georgia;
    const weeksText =
      state.frequency === "weekly" ? "" : state.frequency === "biweekly" ? " × 2 weeks" : " × 52 weeks ÷ 24 paychecks";
    setMath("gross", fmt(wage) + " × " + p.inputs.hours + " hours" + weeksText + " = " + fmt(c.gross));
    setMath("socialSecurity", fmt(c.gross) + " × " + pct(R.socialSecurityRate) + " = " + fmt(c.socialSecurity));
    setMath("medicare", fmt(c.gross) + " × " + pct(R.medicareRate) + " = " + fmt(c.medicare));
    setMath(
      "federal",
      "IRS Pub 15-T (2026), Worksheet 1A, W-4 marked Single, nothing else filled in:\n" +
        "1. " + fmt(c.gross) + " × " + f.periods + " paychecks = " + fmt(f.annualWage) + " a year\n" +
        "2. minus " + fmt0(f.line1g) + " = " + fmt(f.adjustedAnnualWage) + "\n" +
        "3. table row " + fmt0(f.row.atLeast) + " to " + (f.row.lessThan === Infinity ? "no limit" : fmt0(f.row.lessThan)) + ": " +
        fmt(f.row.base) + " + " + pct(f.row.rate) + " of the amount over " + fmt0(f.row.atLeast) + " = " + fmt(f.annualTentative) + " a year\n" +
        "4. " + fmt(f.annualTentative) + " ÷ " + f.periods + " = " + fmt(f.amount)
    );
    setMath(
      "georgia",
      "Georgia 2026 Employer's Tax Guide, Table E, G-4 marked Single, no dependents:\n" +
        "1. " + fmt(c.gross) + " minus " + fmt(g.deduction) + " (" + FREQUENCY_WORDS[state.frequency].toLowerCase() + " deduction) = " + fmt(g.taxable) + "\n" +
        "2. " + fmt(g.taxable) + " × " + pct(g.rate) + " = " + fmt(g.amount)
    );

    // The bar: each segment's width is its share of the dollar.
    const split = FP.dollarSplit(c);
    const bar = $("dollar-bar");
    const setBar = () => {
      for (const seg of all("[data-seg]", bar)) seg.style.flexBasis = (split[seg.dataset.seg] * 100).toFixed(3) + "%";
    };
    // The first time, wait two frames so the bars start at zero and visibly grow.
    if (firstBar) {
      firstBar = false;
      requestAnimationFrame(() => requestAnimationFrame(setBar));
    } else {
      setBar();
    }
    for (const el of all("[data-cents]")) el.textContent = c.gross > 0 ? cents(split[el.dataset.cents]) : "–";
    bar.setAttribute(
      "aria-label",
      c.gross > 0
        ? "Of each dollar: take-home " + cents(split.takeHome) + ", Social Security " + cents(split.socialSecurity) +
            ", Medicare " + cents(split.medicare) + ", federal " + cents(split.federal) + ", Georgia " + cents(split.georgia) + "."
        : "No pay entered yet."
    );

    // Caps note (only for very high pay).
    const capsNote = $("caps-note");
    if (p.caps.socialSecurityCapReached || p.caps.additionalMedicare > 0) {
      capsNote.hidden = false;
      capsNote.textContent =
        "At this pay, Social Security stops once you have earned " + fmt0(R.socialSecurityWageBase) +
        " this year, so later paychecks are bigger. " +
        (p.caps.additionalMedicare > 0
          ? "Additional Medicare of " + pct(R.additionalMedicareRate) + " applies above " + fmt0(R.additionalMedicareThreshold) +
            " (" + fmt(p.caps.additionalMedicare) + " here). "
          : "") +
        "The yearly totals include this; the single paycheck above does not.";
    } else {
      capsNote.hidden = true;
    }

    // At tax time.
    const t = p.taxTime;
    for (const el of all("[data-tt]")) {
      const key = el.dataset.tt;
      if (key.endsWith("Difference")) {
        const v = t[key];
        el.dataset.value = "";
        el.textContent = v > 0 ? "about " + fmt(v) + " back" : v < 0 ? "owe about " + fmt(-v) : fmt(0);
      } else {
        setNumber(el, t[key]);
      }
    }
    $("taxtime-note").textContent =
      "Federal tax for the year uses a " + fmt0(t.standardDeduction) + " standard deduction" +
      (state.dependent ? " (as a dependent: the greater of $1,350 or your wages + $450, up to $16,100)" : "") +
      " and the 2026 brackets. Georgia uses its $15,000 standard deduction" +
      (state.dependent ? "; Georgia's rules for dependents were not checked" : "") +
      ". If you work only part of the year, more of what was withheld usually comes back.";

    return p;
  }

  function setMath(key, text) {
    const el = document.querySelector('[data-math="' + key + '"]');
    if (el) el.textContent = text;
  }

  // ---------- Afford it tab ----------
  function renderAfford(p) {
    const price = FP.toAmount(state.price);
    const perHour = p.takeHomePerHour;
    const result = FP.hoursToAfford(price, perHour);
    const empty = result === null;
    $("afford-empty").hidden = !empty;
    $("afford-body").hidden = empty;
    $("afford-basis").textContent = empty
      ? "Uses the wage and hours from your Paycheck tab."
      : "Uses your Paycheck tab: " + fmt(p.inputs.wage) + " an hour before taxes, about " + fmt(perHour) +
        " an hour after taxes.";
    if (empty) return;

    $("afford-time").textContent = timeText(result);
    const gross = FP.hoursToAfford(price, p.inputs.wage);
    const weekShare = p.perPaycheck.takeHome > 0 ? (price / (p.perPaycheck.takeHome * (p.inputs.periods / 52))) : 0;
    $("afford-compare").textContent =
      "Before taxes it would look like " + timeText(gross) + ". " +
      (weekShare > 0
        ? "That's " + Math.round(weekShare * 100) + "% of one week's take-home pay."
        : "");

    // One block per hour of work, the last one partly filled.
    const blocks = $("afford-blocks");
    blocks.textContent = "";
    const MAX_BLOCKS = 60;
    const full = Math.floor(result.hours);
    const part = result.hours - full;
    const count = Math.min(full + (part > 0.001 ? 1 : 0), MAX_BLOCKS);
    for (let i = 0; i < count; i++) {
      const block = document.createElement("span");
      block.className = "block";
      const fill = document.createElement("i");
      const isPartial = i === full && part > 0.001;
      fill.style.setProperty("--fill", isPartial ? part.toFixed(3) : "1");
      fill.style.setProperty("--i", String(i));
      block.appendChild(fill);
      blocks.appendChild(block);
    }
    const shown = count;
    const total = Math.ceil(result.hours - 0.001);
    if (total > shown) {
      const more = document.createElement("span");
      more.className = "blocks-more";
      more.textContent = "+" + (total - shown) + " more hours";
      blocks.appendChild(more);
    }
    $("afford-blocks-key").hidden = count === 0;
  }

  function timeText(r) {
    if (!r) return "–";
    if (r.wholeHours === 0) return r.minutes + " min";
    return r.wholeHours + " h " + r.minutes + " min";
  }

  // ---------- File? tab ----------
  function renderFile() {
    const isWages = state.filePath === "wages";
    $("wages-fields").hidden = !isWages;
    $("self-fields").hidden = isWages;
    const verdict = $("verdict");
    const reasons = $("verdict-reasons");
    const mathBox = $("file-math");
    const setAside = $("set-aside");
    reasons.textContent = "";
    const addReason = (text) => {
      const li = document.createElement("li");
      li.textContent = text;
      reasons.appendChild(li);
    };
    const georgiaLine = "Georgia: if you must file a federal return, Georgia requires a Georgia return too.";
    $("georgia-file").hidden = !isWages;

    if (isWages) {
      setAside.hidden = true;
      const r = FP.wagesFilingCheck({
        wages: state.wages,
        unearned: state.unearned,
        withheld: state.withheld,
        dependent: state.dependent,
      });
      const F = R.filing;
      if (r.mustFile) {
        verdict.textContent = "Yes, you have to file a 2026 federal tax return.";
        if (r.reasons.includes("earned")) addReason("Your wages are more than " + fmt0(F.dependentEarnedOver) + ".");
        if (r.reasons.includes("unearned")) addReason("Your unearned income (like interest) is more than " + fmt0(F.dependentUnearnedOver) + ".");
        if (r.reasons.includes("gross")) {
          addReason(
            state.dependent
              ? "Your total income (" + fmt(r.gross) + ") is more than the larger of $1,350 or your wages (up to " + fmt0(F.dependentEarnedCap) + ") plus $450, which is " + fmt(r.grossLimit) + "."
              : "Your total income (" + fmt(r.gross) + ") is at least " + fmt0(F.nonDependentGrossAtLeast) + "."
          );
        }
      } else {
        verdict.textContent = "No, based on these numbers you don't have to file a federal return.";
        if (r.withheld > 0) {
          addReason(
            "But " + fmt(r.withheld) + " of federal tax was withheld. You only get it back if you file, and the IRS says you should file when you can get money back."
          );
        }
      }
      if (r.refund > 0) addReason("Estimated federal refund if you file: about " + fmt(r.refund) + ".");
      if (r.owe > 0) addReason("You may owe about " + fmt(r.owe) + " more than was withheld.");

      // Georgia, as its own answer under the federal one (logic: FP.wagesFilingCheck).
      const gaDeduction = fmt0(R.georgia.standardDeductionSingle);
      const gaWhy = [];
      if (r.georgiaReasons.includes("federal")) gaWhy.push("you must file a federal return, and Georgia then requires a Georgia return too");
      if (r.georgiaReasons.includes("overStandardDeduction")) {
        gaWhy.push("your income (" + fmt(r.gross) + ") is more than Georgia's " + gaDeduction + " standard deduction");
      }
      $("georgia-verdict").textContent = r.georgiaMustFile
        ? "Georgia: likely yes, you have to file a 2026 Georgia return."
        : "Georgia: likely no Georgia return required.";
      $("georgia-why").textContent = r.georgiaMustFile
        ? "Why: " + gaWhy.join("; and ") + "."
        : "Why: you don't have to file a federal return, and your income (" + fmt(r.gross) + ") is not more than Georgia's " +
          gaDeduction + " standard deduction.";

      mathBox.textContent =
        "Total income: " + fmt(FP.toAmount(state.wages)) + " wages + " + fmt(FP.toAmount(state.unearned)) + " other = " + fmt(r.gross) + "\n" +
        "Standard deduction: " + fmt(r.standardDeduction) + (state.dependent ? " (dependent rule)" : "") + "\n" +
        "Taxable income: " + fmt(r.taxable) + "\n" +
        "Estimated federal income tax: " + fmt(r.estimatedTax) + "  (estimate)\n" +
        "Withheld: " + fmt(r.withheld) + ", so " + (r.refund > 0 ? "about " + fmt(r.refund) + " comes back" : r.owe > 0 ? "you may owe about " + fmt(r.owe) : "nothing back and nothing owed");
      $("file-footnote").textContent =
        "The 2026 filing limits here are worked out from the 2026 standard deduction using the IRS's 2025 rules (Publication 501 for 2026 was not checked). Check the 2026 edition before you file. Not tax advice.";
    } else {
      const s = FP.selfEmploymentCheck({ income: state.seIncome, expenses: state.seExpenses });
      if (s.mustFile) {
        verdict.textContent = "Yes, you have to file a federal return and pay self-employment tax.";
        addReason(
          "Your net earnings from self-employment (" + fmt(s.netEarnings) + ") are " + fmt0(R.selfEmployment.filingThreshold) +
            " or more. This rule applies at any age, even if someone claims you as a dependent."
        );
        addReason("Half of it (" + fmt(s.deductibleHalf) + ") can be deducted when figuring your adjusted gross income.");
        if (s.estimatedPaymentsLikely) {
          addReason(
            "If you expect to owe " + fmt0(R.selfEmployment.estimatedTaxThreshold) +
              " or more for the year, the IRS generally wants estimated payments during the year (Form 1040-ES)."
          );
        }
        addReason(georgiaLine);
        addReason("This is self-employment tax only. Income tax could also be due if your total income is above your standard deduction.");
      } else {
        verdict.textContent = "The $400 rule doesn't make you file.";
        addReason(
          s.netProfit > 0
            ? "Your net earnings (" + fmt(s.netEarnings) + ") are under " + fmt0(R.selfEmployment.filingThreshold) +
                ". You would reach it at about " + fmt(s.profitForThreshold) + " of profit."
            : "You have no profit, so there are no net earnings from self-employment."
        );
        addReason("You might still have to file because of other income, like a job. Check the W-2 path too.");
      }
      setAside.hidden = !s.mustFile;
      setNumber(setAside.querySelector('[data-out="setAside"]'), s.setAside);

      mathBox.textContent =
        "Profit: " + fmt(s.income) + " paid − " + fmt(s.expenses) + " expenses = " + fmt(s.netProfit) + "\n" +
        "Net earnings: " + fmt(Math.max(0, s.netProfit)) + " × " + pct(R.selfEmployment.netEarningsFactor) + " = " + fmt(s.netEarnings) + "\n" +
        (s.mustFile
          ? "Social Security part: " + fmt(s.netEarnings) + " × " + pct(R.selfEmployment.socialSecurityPart) + " = " + fmt(s.socialSecurityPart) + "\n" +
            "Medicare part: " + fmt(s.netEarnings) + " × " + pct(R.selfEmployment.medicarePart) + " = " + fmt(s.medicarePart) + "\n" +
            "Self-employment tax: " + fmt(s.setAside) + "  (estimate)"
          : "Under " + fmt0(R.selfEmployment.filingThreshold) + ", so no self-employment tax.");
      $("file-footnote").textContent =
        "Nobody withholds tax from this kind of income, so setting money aside as you go is up to you. Keep a log of each payment and expense. Not tax advice.";
    }
  }

  // ---------- The math tab: fill figures from FP.RATES ----------
  function renderMathTab() {
    for (const el of all("[data-rate]")) {
      const value = el.dataset.rate.split(".").reduce((obj, key) => (obj == null ? undefined : obj[key]), R);
      const format = el.dataset.format;
      el.textContent =
        value === undefined ? "?" : format === "percent" ? pct(value) : format === "money0" ? fmt0(value) : format === "money" ? fmt(value) : String(value);
    }
    fillRowsTable(
      $("table-withholding"),
      ["Adjusted annual wage at least", "but less than", "Withhold this", "plus", "of the amount over"],
      R.federalWithholding.singleTable.map((r) => [fmt0(r[0]), r[1] === Infinity ? "no limit" : fmt0(r[1]), fmt(r[2]), pct(r[3]), fmt0(r[0])])
    );
    fillRowsTable(
      $("table-brackets"),
      ["Taxable income over", "but not over", "Tax", "plus", "of the amount over"],
      R.federalBracketsSingle.map((r) => [fmt0(r[0]), r[1] === Infinity ? "no limit" : fmt0(r[1]), fmt(r[2]), pct(r[3]), fmt0(r[0])])
    );
  }

  function fillRowsTable(table, headings, rows) {
    table.textContent = "";
    const thead = table.createTHead().insertRow();
    for (const h of headings) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = h;
      thead.appendChild(th);
    }
    const body = table.createTBody();
    for (const row of rows) {
      const tr = body.insertRow();
      for (const cell of row) tr.insertCell().textContent = cell;
    }
  }

  // ---------- render everything ----------
  function render() {
    const p = renderPaycheck();
    renderMine(p);
    renderAfford(p);
    renderFile();
  }

  // Tells the files in home/ that something changed. They aren't there in old browsers or tests.
  const tell = (name) => window.dispatchEvent(new window.Event(name));

  // One page, or one set of colors, fades into the next where the browser can do that.
  function smoothly(change) {
    if (!document.startViewTransition || reduceMotion.matches) return change();
    const fade = document.startViewTransition(change);
    // A quick second click skips the first fade. The page still changes, so that's fine.
    for (const promise of [fade.ready, fade.finished]) promise.catch(() => {});
  }

  // ---------- pages: the address after # says which one is open ----------
  const TABS = ["paycheck", "afford", "file", "math"];
  const TITLES = { home: "First Paycheck (Georgia)", paycheck: "Your paycheck", afford: "Hours to afford it", file: "Do I have to file?", math: "The math" };
  let page = null;

  const pageInAddress = () => {
    const name = (window.location.hash || "").replace("#/", "");
    return TABS.includes(name) ? name : "home";
  };

  function showPage(name) {
    page = name;
    document.body.dataset.page = name;
    document.title = name === "home" ? TITLES.home : TITLES[name] + " | First Paycheck";
    $("view-home").hidden = name !== "home";
    for (const tab of TABS) {
      const on = tab === name;
      $("tab-" + tab).setAttribute("aria-selected", String(on));
      $("tab-" + tab).tabIndex = on ? 0 : -1;
      $("panel-" + tab).hidden = !on;
    }
    tell("pagechange");
    tell("choicechange");
  }

  // A tab changes the address, so the back button works and a page can be linked to.
  function goTo(name, focusTab) {
    if (name === page) return;
    page = name; // before the address changes, so "hashchange" knows this is already handled
    window.location.hash = "#/" + name;
    smoothly(() => {
      showPage(name);
      if (focusTab) $("tab-" + name).focus();
    });
  }

  function setupPages() {
    const tabs = TABS.map((name) => $("tab-" + name));
    const nameOf = (event) => {
      const tab = event.target.closest('[role="tab"]');
      return tab && tab.id.replace("tab-", "");
    };
    // "pick" comes from slider.js, when someone drags the glass to another tab.
    for (const type of ["click", "pick"]) {
      $("tabs").addEventListener(type, (event) => {
        const name = nameOf(event);
        if (name) goTo(name, type === "pick");
      });
    }
    $("tabs").addEventListener("keydown", (event) => {
      const current = tabs.indexOf(document.activeElement);
      if (current === -1) return;
      let next = null;
      if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      goTo(TABS[next], true);
    });
    for (const button of all("[data-go]")) button.addEventListener("click", () => goTo(button.dataset.go, true));
    // Links and the back button end up here. Start at the top, and at the page's title.
    window.addEventListener("hashchange", () => {
      const name = pageInAddress();
      if (name === page) return;
      smoothly(() => {
        showPage(name);
        window.scrollTo(0, 0);
        const title = name === "home" ? $("home-title") : document.querySelector("#panel-" + name + " h1");
        title.focus({ preventScroll: true });
      });
    });
    all("[data-skip]")[0].addEventListener("click", (event) => {
      event.preventDefault(); // "#main" would look like a page that doesn't exist
      $("main").focus();
    });
    showPage(pageInAddress());
  }

  // ---------- theme: Light, Dark, Match my device ----------
  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : { matches: false };
  let themeChoice = "auto";

  function applyTheme() {
    const dark = themeChoice === "dark" || (themeChoice === "auto" && darkQuery.matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--wall").trim());
    for (const radio of all('input[name="theme"]')) radio.checked = radio.value === themeChoice;
  }

  function setupTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark" || saved === "auto") themeChoice = saved;
    } catch (err) {
      // stay on auto
    }
    applyTheme();
    $("theme").addEventListener("change", (event) => {
      themeChoice = event.target.value;
      try {
        localStorage.setItem(THEME_KEY, themeChoice);
      } catch (err) {
        // not remembered, still applied
      }
      smoothly(applyTheme);
    });
    const onSystemChange = () => {
      if (themeChoice === "auto") applyTheme();
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener("change", onSystemChange);
  }

  // ---------- clear saved data ----------
  function setupClear() {
    $("clear-data").addEventListener("click", () => {
      try {
        localStorage.removeItem(STORE_KEY);
        localStorage.removeItem(THEME_KEY);
      } catch (err) {
        // nothing was stored
      }
      state = Object.assign({}, DEFAULTS);
      themeChoice = "auto";
      applyTheme();
      fillForms();
      render();
      tell("choicechange");
      $("clear-status").textContent = "Cleared. Example numbers are back; typing again saves again.";
    });
  }

  // ---------- "fill from my paycheck" on the File? tab ----------
  function setupUsePaycheck() {
    $("use-paycheck").addEventListener("click", () => {
      const p = FP.paycheck({ wage: state.wage, hours: state.hours, frequency: state.frequency, dependent: state.dependent });
      state.wages = String(p.annual.gross);
      state.withheld = String(p.annual.federal);
      fillForms();
      save();
      render();
    });
  }

  // ---------- offline ----------
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        // Offline support is a bonus; the app works without it.
      });
    });
  }

  // ---------- start ----------
  setupTheme();
  setupPages();
  fillForms();
  renderMathTab();
  render();
  document.addEventListener("input", onInput);
  document.addEventListener("change", onInput);
  for (const form of all("form")) form.addEventListener("submit", (event) => event.preventDefault());
  setupClear();
  setupUsePaycheck();
  registerServiceWorker();
})();
