// First Paycheck (Georgia): every calculation, as plain functions.
//
// "Pure" means each function only looks at what you pass in and returns an answer.
// It never reads the page, the clock or storage. That is why tests/logic.test.js can
// check every number with Node, without a browser.
//
// Every tax figure lives in RATES below, with the place it came from. SOURCES.md and
// the app's "How we calculated this" tab list the same figures with links and dates.
// Never type a tax number anywhere else in the code: add it here, with its source.

(function (root, factory) {
  // Works in the browser (window.FP) and in Node (require("./logic.js")).
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FP = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const RATES = Object.freeze({
    taxYear: 2026,

    // IRS Topic 751 (page updated 2026-11-09, checked 2026-12-06)
    socialSecurityRate: 0.062,
    medicareRate: 0.0145,
    additionalMedicareRate: 0.009,
    additionalMedicareThreshold: 200000,
    socialSecurityWageBase: 184500,

    // IRS Publication 15-T (2026), Worksheet 1A, Table 3 (checked 2026-12-06)
    periodsPerYear: Object.freeze({ weekly: 52, biweekly: 26, semimonthly: 24 }),

    federalWithholding: Object.freeze({
      // Worksheet 1A line 1g, when the Step 2 box is not checked and the filer is
      // not married filing jointly.
      line1gSingle: 8600,
      // Annual Percentage Method table, STANDARD withholding, Single or Married
      // Filing Separately. Columns: A at least, B less than, C tentative amount,
      // D percentage, E of the amount that exceeds (always equal to A).
      singleTable: Object.freeze([
        [0, 7500, 0, 0],
        [7500, 19900, 0, 0.1],
        [19900, 57900, 1240, 0.12],
        [57900, 113200, 5800, 0.22],
        [113200, 209275, 17966, 0.24],
        [209275, 263725, 41024, 0.32],
        [263725, 648100, 58448, 0.35],
        [648100, Infinity, 192979.25, 0.37],
      ]),
    }),

    // Rev. Proc. 2025-32 (Internal Revenue Bulletin 2025-45), sections 4.01 Table 3
    // and 4.14 (checked 2026-12-06). The $16,100 also appears on the IRS "Working
    // Families Tax Cuts" page (updated 2026-08-27). Conflict flagged in SOURCES.md:
    // the IRS "Credits and deductions for individuals" page said $16,600 on 2026-12-06.
    federalBracketsSingle: Object.freeze([
      // [over, not over, base tax, rate on the excess]
      [0, 12400, 0, 0.1],
      [12400, 50400, 1240, 0.12],
      [50400, 105700, 5800, 0.22],
      [105700, 201775, 17966, 0.24],
      [201775, 256225, 41024, 0.32],
      [256225, 640600, 58448, 0.35],
      [640600, Infinity, 192979.25, 0.37],
    ]),
    standardDeductionSingle: 16100,
    dependentDeductionMinimum: 1350, // also IRS Topic 551 (updated 2026-12-02)
    dependentEarnedIncomeAdd: 450, // also IRS Topic 551

    // Georgia Department of Revenue: "Important Tax Updates" page (4.99%, $15,000)
    // and the 2026 Employer's Tax Guide (updated June 2026), Percentage Method,
    // Table E, column (2) Single (checked 2026-12-06).
    georgia: Object.freeze({
      rate: 0.0499,
      standardDeductionPerPeriodSingle: Object.freeze({ weekly: 288.46, biweekly: 576.92, semimonthly: 625.0 }),
      standardDeductionSingle: 15000,
    }),

    // IRS "Self-Employment Tax" page (updated 2026-11-27): 15.3% = 12.4% + 2.9%, the
    // $400 rule. IRS Publication 334 (2025): net earnings = 92.35% of SE earnings.
    // Estimated payments when you expect to owe $1,000 or more: IRS "Estimated taxes"
    // page (updated 2026-11-23, checked 2026-12-10).
    selfEmployment: Object.freeze({
      socialSecurityPart: 0.124,
      medicarePart: 0.029,
      totalRate: 0.153,
      netEarningsFactor: 0.9235,
      filingThreshold: 400,
      estimatedTaxThreshold: 1000,
    }),

    // Filing thresholds for a single dependent under 65, not blind. IRS Publication
    // 501 (2025) Table 2 gives the 2025 numbers ($1,350; $15,750; earned income up to
    // $15,300 plus $450). The 2026 edition was not checked, so these apply the same
    // rule to the 2026 amounts: earned threshold = the 2026 standard deduction, and
    // the earned-income cap = $16,100 - $450. DERIVED, not copied from an IRS table.
    filing: Object.freeze({
      dependentUnearnedOver: 1350,
      dependentEarnedOver: 16100,
      dependentEarnedCap: 15650,
      // Pub 501 (2025) Table 1, single under 65: gross income "at least" $15,750 for
      // 2025. 2026 uses the 2026 standard deduction, by the same rule. DERIVED.
      nonDependentGrossAtLeast: 16100,
    }),
  });

  const FREQUENCIES = Object.freeze(["weekly", "biweekly", "semimonthly"]);
  const MAX_HOURS_PER_WEEK = 168; // 7 days x 24 hours

  // ---------- small helpers ----------

  // Round to cents. toPrecision(12) first removes float noise, so 1.005 rounds to
  // 1.01 instead of 1.00 (in binary, 1.005 * 100 is 100.49999999999999).
  function roundCents(amount) {
    if (!Number.isFinite(amount)) return amount;
    const cents = Number((amount * 100).toPrecision(12));
    return Math.round(cents) / 100;
  }

  // Turn what someone typed into a usable amount: blank, negative or nonsense is 0.
  function toAmount(value) {
    if (typeof value === "string") value = value.replace(/[$,\s]/g, "");
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function periodsFor(frequency) {
    const periods = RATES.periodsPerYear[frequency];
    if (!periods) throw new Error("Unknown pay frequency: " + frequency);
    return periods;
  }

  // The row of a [from, to, base, rate] table that holds `amount` (from <= amount < to).
  function findRow(table, amount) {
    for (const row of table) {
      if (amount >= row[0] && amount < row[1]) return row;
    }
    return table[table.length - 1];
  }

  // ---------- pay ----------

  // Gross pay for one paycheck. Hours are per week, so a year has hours x 52 of work;
  // split evenly over the paychecks in a year. Weekly: x1, every 2 weeks: x2,
  // twice a month: x52/24 (about 2.17 weeks).
  function grossPerPaycheck(hourlyWage, hoursPerWeek, frequency) {
    return roundCents((hourlyWage * hoursPerWeek * 52) / periodsFor(frequency));
  }

  // ---------- federal income tax withholding (IRS Pub 15-T 2026, Worksheet 1A) ----------
  // Assumes a 2020-or-later Form W-4 filled in the simplest way: Single, Step 2 box
  // not checked, nothing in Steps 3 or 4, and not claiming exempt.
  function federalWithholding(grossPay, frequency) {
    const periods = periodsFor(frequency); // 1b
    const annualWage = grossPay * periods; // 1c (1d is 0, so 1e = 1c)
    const line1g = RATES.federalWithholding.line1gSingle; // 1g (1f is 0, so 1h = 1g)
    const adjustedAnnualWage = Math.max(0, annualWage - line1g); // 1i
    const row = findRow(RATES.federalWithholding.singleTable, adjustedAnnualWage); // 2b-2d
    const annualTentative = row[2] + (adjustedAnnualWage - row[0]) * row[3]; // 2e-2g
    const perPaycheck = roundCents(annualTentative / periods); // 2h (3c and 4b are the same)
    return {
      periods: periods,
      annualWage: roundCents(annualWage),
      line1g: line1g,
      adjustedAnnualWage: roundCents(adjustedAnnualWage),
      row: { atLeast: row[0], lessThan: row[1], base: row[2], rate: row[3] },
      annualTentative: roundCents(annualTentative),
      amount: perPaycheck,
    };
  }

  // ---------- Georgia income tax withholding (2026 Employer's Tax Guide, Table E) ----------
  // Single, no dependent allowances: (pay - standard deduction for the pay period) x 4.99%.
  function georgiaWithholding(grossPay, frequency) {
    periodsFor(frequency); // throws on a bad frequency
    const deduction = RATES.georgia.standardDeductionPerPeriodSingle[frequency];
    const taxable = Math.max(0, grossPay - deduction);
    return {
      deduction: deduction,
      taxable: roundCents(taxable),
      rate: RATES.georgia.rate,
      amount: roundCents(taxable * RATES.georgia.rate),
    };
  }

  // ---------- income tax owed for the year (to compare with what was withheld) ----------

  // Federal standard deduction for a single filer. A dependent's is the greater of
  // $1,350 or earned income + $450, but never more than the normal $16,100.
  function federalStandardDeduction(isDependent, earnedIncome) {
    const full = RATES.standardDeductionSingle;
    if (!isDependent) return full;
    const limited = Math.max(RATES.dependentDeductionMinimum, toAmount(earnedIncome) + RATES.dependentEarnedIncomeAdd);
    return Math.min(full, limited);
  }

  // Federal income tax on taxable income, single filer, 2026 brackets.
  function federalIncomeTax(taxableIncome) {
    const income = toAmount(taxableIncome);
    const row = findRow(RATES.federalBracketsSingle, income);
    return roundCents(row[2] + (income - row[0]) * row[3]);
  }

  // Georgia income tax: flat 4.99% after the $15,000 single standard deduction.
  // Georgia's rules for dependents were not checked (see SOURCES.md).
  function georgiaIncomeTax(income) {
    const taxable = Math.max(0, toAmount(income) - RATES.georgia.standardDeductionSingle);
    return roundCents(taxable * RATES.georgia.rate);
  }

  // ---------- the whole paycheck ----------

  // inputs: { wage, hours, frequency, dependent }
  function paycheck(inputs) {
    const wage = toAmount(inputs.wage);
    const hours = Math.min(toAmount(inputs.hours), MAX_HOURS_PER_WEEK);
    const frequency = inputs.frequency;
    const isDependent = Boolean(inputs.dependent);
    const periods = periodsFor(frequency);

    const gross = grossPerPaycheck(wage, hours, frequency);
    const socialSecurity = roundCents(gross * RATES.socialSecurityRate);
    const medicare = roundCents(gross * RATES.medicareRate);
    const federal = federalWithholding(gross, frequency);
    const georgia = georgiaWithholding(gross, frequency);
    const totalTaken = roundCents(socialSecurity + medicare + federal.amount + georgia.amount);
    const takeHome = roundCents(gross - totalTaken);

    // A year of paychecks like this one.
    const annualGross = roundCents(gross * periods);
    const ssCap = roundCents(RATES.socialSecurityWageBase * RATES.socialSecurityRate);
    const annualSocialSecurity = Math.min(roundCents(socialSecurity * periods), ssCap);
    const extraMedicare = roundCents(
      Math.max(0, annualGross - RATES.additionalMedicareThreshold) * RATES.additionalMedicareRate
    );
    const annualMedicare = roundCents(medicare * periods + extraMedicare);
    const annualFederal = roundCents(federal.amount * periods);
    const annualGeorgia = roundCents(georgia.amount * periods);
    const annualTakeHome = roundCents(annualGross - annualSocialSecurity - annualMedicare - annualFederal - annualGeorgia);

    // At tax time: what you would actually owe on this year's pay, versus what was withheld.
    const standardDeduction = federalStandardDeduction(isDependent, annualGross);
    const federalTaxable = roundCents(Math.max(0, annualGross - standardDeduction));
    const federalOwed = federalIncomeTax(federalTaxable);
    const georgiaOwed = georgiaIncomeTax(annualGross);

    return {
      inputs: { wage: wage, hours: hours, frequency: frequency, dependent: isDependent, periods: periods },
      perPaycheck: {
        gross: gross,
        socialSecurity: socialSecurity,
        medicare: medicare,
        federal: federal.amount,
        georgia: georgia.amount,
        totalTaken: totalTaken,
        takeHome: takeHome,
      },
      details: { federal: federal, georgia: georgia },
      annual: {
        gross: annualGross,
        socialSecurity: annualSocialSecurity,
        medicare: annualMedicare,
        federal: annualFederal,
        georgia: annualGeorgia,
        takeHome: annualTakeHome,
      },
      caps: {
        socialSecurityCapReached: annualGross > RATES.socialSecurityWageBase,
        additionalMedicare: extraMedicare,
      },
      taxTime: {
        standardDeduction: standardDeduction,
        federalTaxable: federalTaxable,
        federalOwed: federalOwed,
        federalWithheld: annualFederal,
        federalDifference: roundCents(annualFederal - federalOwed), // + means refund
        georgiaOwed: georgiaOwed,
        georgiaWithheld: annualGeorgia,
        georgiaDifference: roundCents(annualGeorgia - georgiaOwed),
      },
      // Take-home pay for one hour of work. null when there is no pay to divide.
      takeHomePerHour: gross > 0 && wage > 0 ? (takeHome / gross) * wage : null,
    };
  }

  // Cents of each dollar that go to each place, for the stacked bar.
  // Returns shares that add up to exactly 1 (or all 0 when there is no pay).
  function dollarSplit(perPaycheck) {
    const gross = perPaycheck.gross;
    const keys = ["takeHome", "socialSecurity", "medicare", "federal", "georgia"];
    const split = {};
    for (const key of keys) split[key] = gross > 0 ? perPaycheck[key] / gross : 0;
    return split;
  }

  // ---------- hours to afford it ----------

  // How long you work to pay for something, using take-home pay per hour.
  function hoursToAfford(price, takeHomePerHour) {
    const cost = toAmount(price);
    if (!takeHomePerHour || takeHomePerHour <= 0) return null;
    const hours = cost / takeHomePerHour;
    let wholeHours = Math.floor(hours);
    let minutes = Math.round((hours - wholeHours) * 60);
    if (minutes === 60) {
      wholeHours += 1;
      minutes = 0;
    }
    return { hours: hours, wholeHours: wholeHours, minutes: minutes };
  }

  // ---------- do I have to file? ----------

  // Path 1: wages from a job (on a W-2), plus a little unearned income like interest.
  // inputs: { wages, unearned, withheld, dependent }
  function wagesFilingCheck(inputs) {
    const wages = toAmount(inputs.wages);
    const unearned = toAmount(inputs.unearned);
    const withheld = toAmount(inputs.withheld);
    const isDependent = Boolean(inputs.dependent);
    const gross = roundCents(wages + unearned);
    const F = RATES.filing;
    const reasons = [];
    // Dependent: file if gross income is MORE THAN this. Not a dependent: AT LEAST this.
    const grossLimit = isDependent
      ? Math.max(F.dependentUnearnedOver, Math.min(wages, F.dependentEarnedCap) + RATES.dependentEarnedIncomeAdd)
      : F.nonDependentGrossAtLeast;

    if (isDependent) {
      if (unearned > F.dependentUnearnedOver) reasons.push("unearned");
      if (wages > F.dependentEarnedOver) reasons.push("earned");
      if (gross > grossLimit) reasons.push("gross");
    } else if (gross >= grossLimit) {
      reasons.push("gross");
    }

    const standardDeduction = federalStandardDeduction(isDependent, wages);
    const taxable = roundCents(Math.max(0, gross - standardDeduction));
    const owed = federalIncomeTax(taxable);
    const difference = roundCents(withheld - owed);

    // Georgia return. georgia.gov "File Individual State Income Taxes" (last updated
    // May 2026, checked 2026-12-10): you must file in Georgia if you must file a
    // federal return, OR your income "exceeds Georgia's standard deduction and personal
    // exemptions" (a third rule, income Georgia taxes but the IRS does not, does not
    // apply to wages and interest). ESTIMATE: personal exemptions and Georgia's rules
    // for dependents are not modeled, so this compares income with the $15,000 single
    // standard deduction only. "Exceeds" means MORE THAN, so exactly $15,000 is not over.
    const mustFile = reasons.length > 0;
    const georgiaReasons = [];
    if (mustFile) georgiaReasons.push("federal");
    if (gross > RATES.georgia.standardDeductionSingle) georgiaReasons.push("overStandardDeduction");

    return {
      mustFile: mustFile,
      reasons: reasons,
      georgiaMustFile: georgiaReasons.length > 0,
      georgiaReasons: georgiaReasons,
      gross: gross,
      grossLimit: grossLimit,
      standardDeduction: standardDeduction,
      taxable: taxable,
      estimatedTax: owed,
      withheld: withheld,
      refund: Math.max(0, difference),
      owe: Math.max(0, -difference),
    };
  }

  // The IRS rule: net earnings from self-employment of $400 OR MORE (so exactly 400 counts).
  function netEarningsMeetsThreshold(netEarnings) {
    return netEarnings >= RATES.selfEmployment.filingThreshold;
  }

  // Path 2: self-employed (paid directly for tutoring, mowing, babysitting...).
  // inputs: { income, expenses }
  function selfEmploymentCheck(inputs) {
    const S = RATES.selfEmployment;
    const income = toAmount(inputs.income);
    const expenses = toAmount(inputs.expenses);
    const netProfit = roundCents(income - expenses); // can be negative (a loss)
    // Compared unrounded, so the $400 line is exact.
    const netEarningsExact = Math.max(0, netProfit) * S.netEarningsFactor;
    const mustFile = netEarningsMeetsThreshold(netEarningsExact);

    let socialSecurityPart = 0;
    let medicarePart = 0;
    if (mustFile) {
      socialSecurityPart = Math.min(netEarningsExact, RATES.socialSecurityWageBase) * S.socialSecurityPart;
      medicarePart = netEarningsExact * S.medicarePart;
    }
    const seTax = roundCents(socialSecurityPart + medicarePart);

    return {
      income: income,
      expenses: expenses,
      netProfit: netProfit,
      netEarnings: roundCents(netEarningsExact),
      mustFile: mustFile,
      socialSecurityPart: roundCents(socialSecurityPart),
      medicarePart: roundCents(medicarePart),
      setAside: seTax,
      deductibleHalf: roundCents(seTax / 2),
      estimatedPaymentsLikely: seTax >= S.estimatedTaxThreshold,
      // Profit at which net earnings reach $400 (for the "how close am I" line).
      profitForThreshold: roundCents(S.filingThreshold / S.netEarningsFactor),
    };
  }

  return {
    RATES: RATES,
    FREQUENCIES: FREQUENCIES,
    MAX_HOURS_PER_WEEK: MAX_HOURS_PER_WEEK,
    roundCents: roundCents,
    toAmount: toAmount,
    periodsFor: periodsFor,
    grossPerPaycheck: grossPerPaycheck,
    federalWithholding: federalWithholding,
    georgiaWithholding: georgiaWithholding,
    federalStandardDeduction: federalStandardDeduction,
    federalIncomeTax: federalIncomeTax,
    georgiaIncomeTax: georgiaIncomeTax,
    paycheck: paycheck,
    dollarSplit: dollarSplit,
    hoursToAfford: hoursToAfford,
    wagesFilingCheck: wagesFilingCheck,
    netEarningsMeetsThreshold: netEarningsMeetsThreshold,
    selfEmploymentCheck: selfEmploymentCheck,
  };
});
