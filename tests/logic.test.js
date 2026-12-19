// Tests for every calculation in logic.js. Run all tests with:  node --test
// Uses only Node's built-in test runner and assert, so there is nothing to install.
// Expected numbers are worked out by hand in the comments, so you can check them.

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const FP = require(path.join(__dirname, "..", "logic.js"));

// ---------- rounding and input cleanup ----------

test("roundCents rounds half a cent up, even when floats are messy", () => {
  assert.equal(FP.roundCents(1.005), 1.01); // 1.005 * 100 is 100.49999999999999 in binary
  assert.equal(FP.roundCents(0.575), 0.58);
  assert.equal(FP.roundCents(2.344), 2.34);
  assert.equal(FP.roundCents(0.1 + 0.2), 0.3);
});

test("toAmount turns blanks, negatives and text into 0, and strips $ and commas", () => {
  assert.equal(FP.toAmount(""), 0);
  assert.equal(FP.toAmount("-5"), 0);
  assert.equal(FP.toAmount("abc"), 0);
  assert.equal(FP.toAmount("$1,250.50"), 1250.5);
  assert.equal(FP.toAmount(12), 12);
});

test("pay periods per year match Pub 15-T Table 3", () => {
  assert.equal(FP.periodsFor("weekly"), 52);
  assert.equal(FP.periodsFor("biweekly"), 26);
  assert.equal(FP.periodsFor("semimonthly"), 24);
  assert.throws(() => FP.periodsFor("monthly"));
});

// ---------- gross pay ----------

test("gross pay: weekly is wage x hours; biweekly doubles it; semimonthly is x52/24", () => {
  assert.equal(FP.grossPerPaycheck(15, 20, "weekly"), 300);
  assert.equal(FP.grossPerPaycheck(15, 20, "biweekly"), 600);
  assert.equal(FP.grossPerPaycheck(15, 20, "semimonthly"), 650); // 15*20*52/24
  assert.equal(FP.grossPerPaycheck(12.35, 17, "semimonthly"), 454.89); // 10,917.40 / 24 = 454.8916... rounds up
});

// ---------- federal withholding (Pub 15-T 2026, Worksheet 1A) ----------

test("federal: $300 a week is below the 0% row, so nothing is withheld", () => {
  // 300 x 52 = 15,600. 15,600 - 8,600 = 7,000, which is under 7,500: 0% row.
  const f = FP.federalWithholding(300, "weekly");
  assert.equal(f.annualWage, 15600);
  assert.equal(f.adjustedAnnualWage, 7000);
  assert.equal(f.row.rate, 0);
  assert.equal(f.amount, 0);
});

test("federal: $800 a week lands in the 12% row", () => {
  // 800 x 52 = 41,600 - 8,600 = 33,000. Row 19,900-57,900: 1,240 + 12% x 13,100 = 2,812.
  // 2,812 / 52 = 54.0769... -> 54.08
  const f = FP.federalWithholding(800, "weekly");
  assert.equal(f.adjustedAnnualWage, 33000);
  assert.equal(f.row.atLeast, 19900);
  assert.equal(f.annualTentative, 2812);
  assert.equal(f.amount, 54.08);
});

test("federal: the 10% row, biweekly", () => {
  // 900 x 26 = 23,400 - 8,600 = 14,800. Row 7,500-19,900: 0 + 10% x 7,300 = 730. / 26 = 28.0769 -> 28.08
  const f = FP.federalWithholding(900, "biweekly");
  assert.equal(f.adjustedAnnualWage, 14800);
  assert.equal(f.annualTentative, 730);
  assert.equal(f.amount, 28.08);
});

test("federal: a row edge counts as the higher row (at least A, less than B)", () => {
  // Adjusted wage exactly 19,900 -> row 19,900 (C = 1,240, 12%) -> 1,240 / 52 = 23.846 -> 23.85
  const gross = (19900 + 8600) / 52;
  const f = FP.federalWithholding(gross, "weekly");
  assert.equal(f.row.atLeast, 19900);
  assert.equal(f.amount, 23.85);
});

test("federal: the withholding table's row bases match its own rates (no typos)", () => {
  const table = FP.RATES.federalWithholding.singleTable;
  for (let i = 1; i < table.length; i++) {
    const prev = table[i - 1];
    const expectedBase = FP.roundCents(prev[2] + (prev[1] - prev[0]) * prev[3]);
    assert.equal(table[i][2], expectedBase, "row starting at " + table[i][0]);
    assert.equal(table[i][0], prev[1], "rows touch");
  }
});

test("federal: the 2026 brackets agree with the withholding table shifted by $16,100 - $8,600", () => {
  // Pub 15-T's 0% row ($7,500) plus line 1g ($8,600) is the $16,100 standard deduction.
  const shift = FP.RATES.standardDeductionSingle - FP.RATES.federalWithholding.line1gSingle;
  assert.equal(shift, 7500);
  const brackets = FP.RATES.federalBracketsSingle;
  const table = FP.RATES.federalWithholding.singleTable.slice(1);
  brackets.forEach((b, i) => {
    assert.equal(b[0] + shift, table[i][0]);
    assert.equal(b[2], table[i][2]);
    assert.equal(b[3], table[i][3]);
  });
});

// ---------- Georgia withholding (2026 Employer's Tax Guide, Table E) ----------

test("Georgia: (pay - per-period standard deduction) x 4.99%", () => {
  // 300 - 288.46 = 11.54 x 0.0499 = 0.5758... -> 0.58
  assert.equal(FP.georgiaWithholding(300, "weekly").amount, 0.58);
  // 800 - 288.46 = 511.54 x 0.0499 = 25.5258... -> 25.53
  assert.equal(FP.georgiaWithholding(800, "weekly").amount, 25.53);
  // 2,000 - 625 = 1,375 x 0.0499 = 68.6125 -> 68.61
  assert.equal(FP.georgiaWithholding(2000, "semimonthly").amount, 68.61);
});

test("Georgia: pay under the standard deduction means nothing withheld", () => {
  assert.equal(FP.georgiaWithholding(250, "weekly").amount, 0);
  assert.equal(FP.georgiaWithholding(576.92, "biweekly").amount, 0);
});

// ---------- the whole paycheck ----------

test("paycheck: $15/hr, 20 hrs, weekly", () => {
  const p = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly", dependent: true });
  assert.deepEqual(p.perPaycheck, {
    gross: 300,
    socialSecurity: 18.6, // 6.2%
    medicare: 4.35, // 1.45%
    federal: 0,
    georgia: 0.58,
    totalTaken: 23.53,
    takeHome: 276.47,
  });
});

test("paycheck: $20/hr, 40 hrs, weekly", () => {
  const p = FP.paycheck({ wage: 20, hours: 40, frequency: "weekly", dependent: false });
  assert.equal(p.perPaycheck.gross, 800);
  assert.equal(p.perPaycheck.socialSecurity, 49.6);
  assert.equal(p.perPaycheck.medicare, 11.6);
  assert.equal(p.perPaycheck.federal, 54.08);
  assert.equal(p.perPaycheck.georgia, 25.53);
  assert.equal(p.perPaycheck.takeHome, 659.19);
});

test("paycheck: every line adds back up to gross pay, to the cent", () => {
  for (const frequency of FP.FREQUENCIES) {
    for (const [wage, hours] of [[7.25, 3], [12.35, 17], [18.9, 33], [41.17, 45]]) {
      const c = FP.paycheck({ wage, hours, frequency }).perPaycheck;
      const sum = FP.roundCents(c.takeHome + c.socialSecurity + c.medicare + c.federal + c.georgia);
      assert.equal(sum, c.gross, `${wage} x ${hours} ${frequency}`);
    }
  }
});

test("paycheck: 0 hours gives all zeros and no per-hour pay", () => {
  const p = FP.paycheck({ wage: 15, hours: 0, frequency: "biweekly" });
  assert.equal(p.perPaycheck.gross, 0);
  assert.equal(p.perPaycheck.takeHome, 0);
  assert.equal(p.annual.takeHome, 0);
  assert.equal(p.takeHomePerHour, null);
  assert.deepEqual(FP.dollarSplit(p.perPaycheck), { takeHome: 0, socialSecurity: 0, medicare: 0, federal: 0, georgia: 0 });
});

test("paycheck: hours above 168 a week are capped (there are only 168 hours in a week)", () => {
  const p = FP.paycheck({ wage: 10, hours: 500, frequency: "weekly" });
  assert.equal(p.inputs.hours, 168);
  assert.equal(p.perPaycheck.gross, 1680);
});

test("paycheck: a very high wage hits the top row, the Social Security cap and Additional Medicare", () => {
  // $500/hr x 40 = $20,000 a week; x 52 = $1,040,000 a year.
  const p = FP.paycheck({ wage: 500, hours: 40, frequency: "weekly" });
  // Federal: 1,040,000 - 8,600 = 1,031,400. Top row: 192,979.25 + 37% x 383,300 = 334,800.25. / 52 = 6,438.466 -> 6,438.47
  assert.equal(p.details.federal.row.rate, 0.37);
  assert.equal(p.perPaycheck.federal, 6438.47);
  // Social Security stops at the $184,500 wage base: 184,500 x 6.2% = 11,439.
  assert.equal(p.annual.socialSecurity, 11439);
  assert.equal(p.caps.socialSecurityCapReached, true);
  // Additional Medicare: 0.9% x (1,040,000 - 200,000) = 7,560. Medicare: 290 x 52 + 7,560 = 22,640.
  assert.equal(p.caps.additionalMedicare, 7560);
  assert.equal(p.annual.medicare, 22640);
  assert.ok(Number.isFinite(p.annual.takeHome) && p.annual.takeHome > 0);
});

test("paycheck: normal teen pay does not reach the caps", () => {
  const p = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly" });
  assert.equal(p.caps.socialSecurityCapReached, false);
  assert.equal(p.caps.additionalMedicare, 0);
  assert.equal(p.annual.socialSecurity, FP.roundCents(18.6 * 52));
});

test("paycheck: semimonthly checks are bigger but there are 24 of them, so the year is the same", () => {
  const semi = FP.paycheck({ wage: 15, hours: 20, frequency: "semimonthly" });
  const weekly = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly" });
  assert.equal(semi.perPaycheck.gross, 650);
  assert.equal(semi.annual.gross, weekly.annual.gross); // 15,600 both ways
});

// ---------- tax time: dependent versus not ----------

test("standard deduction: not a dependent is $16,100", () => {
  assert.equal(FP.federalStandardDeduction(false, 5000), 16100);
});

test("standard deduction: a dependent gets the greater of $1,350 or earned income + $450, capped at $16,100", () => {
  assert.equal(FP.federalStandardDeduction(true, 0), 1350);
  assert.equal(FP.federalStandardDeduction(true, 500), 1350); // 500 + 450 = 950 < 1,350
  assert.equal(FP.federalStandardDeduction(true, 5000), 5450);
  assert.equal(FP.federalStandardDeduction(true, 15650), 16100);
  assert.equal(FP.federalStandardDeduction(true, 40000), 16100);
});

test("federal income tax uses the 2026 single brackets", () => {
  assert.equal(FP.federalIncomeTax(0), 0);
  assert.equal(FP.federalIncomeTax(12400), 1240);
  assert.equal(FP.federalIncomeTax(25500), 2812); // 1,240 + 12% x 13,100
  assert.equal(FP.federalIncomeTax(100), 10);
});

test("tax time: a dependent teen at $15/hr, 20 hrs all year owes no federal income tax", () => {
  // Earned 15,600; dependent deduction = min(16,100, 15,600 + 450) = 16,050 -> taxable 0.
  const p = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly", dependent: true });
  assert.equal(p.taxTime.standardDeduction, 16050);
  assert.equal(p.taxTime.federalOwed, 0);
});

test("tax time: dependent and non-dependent differ when pay is small and unearned rules bite", () => {
  // Wages only: a dependent's deduction is wages + 450, so wages under 15,650 are never taxed.
  const dep = FP.paycheck({ wage: 12, hours: 10, frequency: "weekly", dependent: true });
  const notDep = FP.paycheck({ wage: 12, hours: 10, frequency: "weekly", dependent: false });
  assert.equal(dep.taxTime.standardDeduction, 6690); // 6,240 + 450
  assert.equal(notDep.taxTime.standardDeduction, 16100);
  assert.equal(dep.taxTime.federalOwed, 0);
  assert.equal(notDep.taxTime.federalOwed, 0);
});

test("tax time: full-year withholding about equals the tax owed (that is how the tables are built)", () => {
  const p = FP.paycheck({ wage: 20, hours: 40, frequency: "weekly", dependent: false });
  assert.equal(p.taxTime.federalOwed, 2812);
  assert.equal(p.taxTime.federalWithheld, 2812.16); // 54.08 x 52
  assert.equal(p.taxTime.federalDifference, 0.16);
});

test("Georgia income tax: 4.99% after a $15,000 deduction", () => {
  assert.equal(FP.georgiaIncomeTax(15600), 29.94); // 600 x 4.99%
  assert.equal(FP.georgiaIncomeTax(9000), 0);
});

// ---------- hours to afford it ----------

test("hours to afford: $70 shoes at $276.47 take-home for 20 hours", () => {
  const p = FP.paycheck({ wage: 15, hours: 20, frequency: "weekly" });
  // take-home per hour = 276.47 / 20 = 13.8235. 70 / 13.8235 = 5.0638 h = 5 h 4 min
  assert.equal(FP.roundCents(p.takeHomePerHour), 13.82);
  const h = FP.hoursToAfford(70, p.takeHomePerHour);
  assert.equal(h.wholeHours, 5);
  assert.equal(h.minutes, 4);
});

test("hours to afford: no pay means no answer, and 59.9 minutes rolls over to the next hour", () => {
  assert.equal(FP.hoursToAfford(70, null), null);
  assert.equal(FP.hoursToAfford(70, 0), null);
  const h = FP.hoursToAfford(9.999, 5); // 1.9998 h = 1 h 59.988 min -> 2 h 0 min
  assert.deepEqual([h.wholeHours, h.minutes], [2, 0]);
  assert.deepEqual([FP.hoursToAfford(0, 10).wholeHours, FP.hoursToAfford(0, 10).minutes], [0, 0]);
});

// ---------- do I have to file? wages path ----------

test("wages path: dependent with $5,000 wages does not have to file, and gets withholding back", () => {
  const r = FP.wagesFilingCheck({ wages: 5000, unearned: 0, withheld: 120, dependent: true });
  assert.equal(r.mustFile, false);
  assert.equal(r.estimatedTax, 0);
  assert.equal(r.refund, 120);
});

test("wages path: dependent earned income over $16,100 must file", () => {
  assert.equal(FP.wagesFilingCheck({ wages: 16100, dependent: true }).mustFile, false);
  const r = FP.wagesFilingCheck({ wages: 16100.01, dependent: true });
  assert.equal(r.mustFile, true);
  assert.ok(r.reasons.includes("earned"));
});

test("wages path: dependent unearned income over $1,350 must file", () => {
  assert.equal(FP.wagesFilingCheck({ wages: 0, unearned: 1350, dependent: true }).mustFile, false);
  const r = FP.wagesFilingCheck({ wages: 0, unearned: 1350.01, dependent: true });
  assert.equal(r.mustFile, true);
  assert.ok(r.reasons.includes("unearned"));
});

test("wages path: dependent gross test is the larger of $1,350 or wages (up to $15,650) + $450", () => {
  // Wages 3,000 + interest 1,000 = 4,000 gross. Limit = max(1,350, 3,450) = 3,450. 4,000 > 3,450 -> file.
  const r = FP.wagesFilingCheck({ wages: 3000, unearned: 1000, dependent: true });
  assert.equal(r.grossLimit, 3450);
  assert.deepEqual(r.reasons, ["gross"]);
  // Interest 400 instead: 3,400 gross is not over 3,450.
  assert.equal(FP.wagesFilingCheck({ wages: 3000, unearned: 400, dependent: true }).mustFile, false);
});

test("wages path: not a dependent must file at $16,100 gross or more", () => {
  assert.equal(FP.wagesFilingCheck({ wages: 16099.99, dependent: false }).mustFile, false);
  assert.equal(FP.wagesFilingCheck({ wages: 16100, dependent: false }).mustFile, true);
});

test("wages path: owing more than was withheld shows an amount owed, not a refund", () => {
  const r = FP.wagesFilingCheck({ wages: 41600, withheld: 2000, dependent: false });
  assert.equal(r.estimatedTax, 2812);
  assert.equal(r.refund, 0);
  assert.equal(r.owe, 812);
});

// ---------- do I have to file? the Georgia return (georgia.gov, checked 2026-12-10) ----------

test("Georgia: a dependent with $15,600 wages skips the federal return but likely must file in Georgia", () => {
  const r = FP.wagesFilingCheck({ wages: 15600, dependent: true });
  assert.equal(r.mustFile, false);
  assert.equal(r.georgiaMustFile, true);
  assert.deepEqual(r.georgiaReasons, ["overStandardDeduction"]);
});

test("Georgia: a dependent with $14,000 wages has to file neither return", () => {
  const r = FP.wagesFilingCheck({ wages: 14000, dependent: true });
  assert.equal(r.mustFile, false);
  assert.equal(r.georgiaMustFile, false);
  assert.deepEqual(r.georgiaReasons, []);
});

test("Georgia: anyone who must file a federal return must file a Georgia return", () => {
  // Interest of $1,350.01 forces a federal return even though income is far below $15,000.
  const r = FP.wagesFilingCheck({ wages: 0, unearned: 1350.01, dependent: true });
  assert.equal(r.mustFile, true);
  assert.equal(r.georgiaMustFile, true);
  assert.deepEqual(r.georgiaReasons, ["federal"]);
  // Both reasons at once.
  assert.deepEqual(FP.wagesFilingCheck({ wages: 20000, dependent: false }).georgiaReasons, ["federal", "overStandardDeduction"]);
});

test("Georgia: exactly $15,000 does not 'exceed' the standard deduction; one cent more does", () => {
  assert.equal(FP.wagesFilingCheck({ wages: 15000, dependent: true }).georgiaMustFile, false);
  assert.equal(FP.wagesFilingCheck({ wages: 15000.01, dependent: true }).georgiaMustFile, true);
});

// ---------- do I have to file? self-employed path and the $400 rule ----------

test("self-employed: net earnings are 92.35% of profit", () => {
  const r = FP.selfEmploymentCheck({ income: 1200, expenses: 0 });
  assert.equal(r.netEarnings, 1108.2); // 1,200 x 0.9235
});

test("self-employed: the $400 line is on net earnings, so $433.13 profit is just under it", () => {
  // 433.13 x 0.9235 = 399.9955... (under 400). 433.14 x 0.9235 = 400.0048... (400 or more).
  const under = FP.selfEmploymentCheck({ income: 433.13 });
  const over = FP.selfEmploymentCheck({ income: 433.14 });
  assert.equal(under.mustFile, false);
  assert.equal(under.setAside, 0);
  assert.equal(over.mustFile, true);
  assert.equal(FP.selfEmploymentCheck({ income: 400 }).mustFile, false); // $400 profit is only $369.40 net earnings
  assert.equal(over.profitForThreshold, 433.13); // 400 / 0.9235 = 433.1348...
});

test("self-employed: net earnings of exactly $400 count ('$400 or more'); $399.99 does not", () => {
  assert.equal(FP.netEarningsMeetsThreshold(400), true);
  assert.equal(FP.netEarningsMeetsThreshold(399.99), false);
  assert.equal(FP.netEarningsMeetsThreshold(0), false);
});

test("self-employed: expenses come off first", () => {
  const r = FP.selfEmploymentCheck({ income: 1500, expenses: 500 });
  assert.equal(r.netProfit, 1000);
  assert.equal(r.netEarnings, 923.5);
  // SE tax = 923.50 x 15.3% = 141.2955 -> 141.30 (12.4% = 114.51, 2.9% = 26.78)
  assert.equal(r.setAside, 141.3);
  assert.equal(r.socialSecurityPart, 114.51);
  assert.equal(r.medicarePart, 26.78);
  assert.equal(r.deductibleHalf, 70.65);
  assert.equal(r.estimatedPaymentsLikely, false);
});

test("self-employed: a loss means no SE tax and no $400 filing trigger", () => {
  const r = FP.selfEmploymentCheck({ income: 200, expenses: 350 });
  assert.equal(r.netProfit, -150);
  assert.equal(r.netEarnings, 0);
  assert.equal(r.mustFile, false);
  assert.equal(r.setAside, 0);
});

test("self-employed: big profit flags estimated payments and caps the Social Security part", () => {
  const r = FP.selfEmploymentCheck({ income: 10000 });
  assert.equal(r.setAside, 1412.96); // 9,235 x 15.3% = 1,412.955
  assert.equal(r.estimatedPaymentsLikely, true);
  const huge = FP.selfEmploymentCheck({ income: 1000000 });
  // 923,500 net earnings: SS part on 184,500 only = 22,878; Medicare 2.9% x 923,500 = 26,781.50
  assert.equal(huge.socialSecurityPart, 22878);
  assert.equal(huge.medicarePart, 26781.5);
});
