# How First Paycheck works (for explaining it to judges)

Every number in the app comes from one file, `logic.js`. This page walks through each calculation in plain words, with one worked example: **$15 an hour, 20 hours a week, paid every week.**

## 1. Gross pay

Gross pay is what you earned before anything comes out.

    gross = wage × hours per week × 52 ÷ paychecks per year

- Every week: 52 paychecks, so $15 × 20 = **$300.00**.
- Every 2 weeks: 26 paychecks, so each check is 2 weeks: $600.00.
- Twice a month: 24 paychecks. A year has 52 weeks, so each check covers 52 ÷ 24 ≈ 2.17 weeks: $650.00.

Why divide a year? Because twice a month doesn't line up with weeks. Working out the year first, then splitting it, is the same for every schedule.

## 2. Social Security and Medicare (FICA)

These are flat percentages of every dollar, from the first dollar (IRS Topic 751):

    Social Security = gross × 6.2%   → $300 × 0.062 = $18.60
    Medicare        = gross × 1.45%  → $300 × 0.0145 = $4.35

Together that's 7.65%. Unlike income tax, there's no standard deduction, which is why even a tiny paycheck loses 7.65%.

Two limits only matter for very high pay: Social Security stops after $184,500 of wages in 2026, and an extra 0.9% Medicare starts above $200,000. The app handles both in the yearly totals.

## 3. Federal income tax withholding (an estimate)

Your employer doesn't know what you'll owe for the year, so it guesses each payday, using the IRS's official method in **Publication 15-T (2026)**. The app follows Worksheet 1A for the simplest W-4 (Single, nothing else filled in):

1. Turn the paycheck into a year: $300 × 52 = $15,600.
2. Subtract $8,600 (line 1g): $15,600 − $8,600 = $7,000.
3. Find the row in the IRS table. $7,000 is in the first row ($0 to $7,500), which is 0%.
4. Divide the yearly amount by 52: **$0.00**.

Example with more pay ($20 × 40 = $800 a week): $41,600 − $8,600 = $33,000. That's in the row "$19,900 to $57,900: $1,240 plus 12% of the amount over $19,900." So $1,240 + 12% × $13,100 = $2,812 a year, ÷ 52 = **$54.08** a paycheck.

**Why $8,600 and a 0% row up to $7,500?** Together they make $16,100, the 2026 standard deduction: the first $16,100 of a year's income isn't taxed. A test in `tests/logic.test.js` checks this link.

It's an estimate because a real W-4 can have more filled in, and some employers use the IRS's lookup tables instead of this formula.

## 4. Georgia income tax withholding (an estimate)

Georgia's 2026 rate is a flat 4.99%. Its 2026 Employer's Tax Guide (Table E) gives a standard deduction for each paycheck. For a single person paid weekly it's $288.46 (that's $15,000 ÷ 52).

    Georgia = (gross − $288.46) × 4.99%   → ($300 − $288.46) × 0.0499 = $0.58

Every 2 weeks the deduction is $576.92; twice a month it's $625.00.

## 5. Take-home pay

    take-home = gross − Social Security − Medicare − federal − Georgia
              = $300 − $18.60 − $4.35 − $0 − $0.58 = $276.47

Every line is rounded to the cent first, and the test "every line adds back up to gross pay" checks that nothing gets lost in rounding.

**Rounding to the cent:** computers store $1.005 as 1.00499999…, so a plain round gives $1.00. `roundCents` cleans that up first so half a cent always rounds up.

## 6. The bar: where each dollar goes

Each piece divided by gross pay. $276.47 ÷ $300 = 0.92, so 92¢ of every dollar is take-home. The bar's sections are those shares as widths.

## 7. At tax time (an estimate)

Withholding is a guess. At tax time the real tax is worked out from the year's income:

    taxable income = yearly gross − standard deduction
    tax = run taxable income through the 2026 brackets (10%, 12%, 22% ...)

- Not a dependent: the standard deduction is $16,100.
- A dependent (a parent claims you): it's the greater of $1,350 or your earned income + $450, up to $16,100 (IRS Topic 551). For a teen with only wages under $15,650, that always covers all of it, so **the federal tax is $0** and anything withheld comes back if you file.

At $15,600 a year as a dependent: $15,600 + $450 = $16,050 deduction, so taxable income is $0.

**Why do full-year withholding and tax owed almost match?** Because the withholding table is the tax brackets shifted by the standard deduction. If you work only in the summer, the withholding was figured as if you'd earn that every week all year, so more is held back than you owe. That's the most common reason for a refund.

## 8. Hours to afford it

    take-home per hour = take-home ÷ gross × wage = $276.47 ÷ $300 × $15 = $13.82
    hours = price ÷ take-home per hour = $70 ÷ $13.82 = 5.06 hours = 5 h 4 min

Before taxes it would look like $70 ÷ $15 = 4 h 40 min. The gap is the point: your time is worth less than your wage after taxes.

## 9. Do I have to file? Job (W-2) path

For 2026 income (filed in early 2027), single, under 65:

- **Dependent:** you must file if unearned income (like interest) is over $1,350, or wages are over $16,100, or total income is over the larger of $1,350 or wages (up to $15,650) + $450.
- **Not a dependent:** you must file if total income is at least $16,100.

These are **worked out**, not copied: the IRS's 2026 Publication 501 wasn't checked, so the app uses the 2025 edition's rule with the 2026 standard deduction. The app says so.

Even if you don't have to file, if tax was withheld you only get it back by filing. The IRS says you should file when you can get money back.

**Georgia is a separate question (added 2026-12-10).** georgia.gov says you must file a Georgia return if you must file a federal one, OR your income "exceeds Georgia's standard deduction and personal exemptions". Georgia's standard deduction ($15,000) is lower than the federal one ($16,100), so a teen can be under the federal line but over Georgia's:

    $15,600 wages, dependent
    federal: not over $16,100, not over $15,600 + $450 → no federal return
    Georgia: $15,600 is more than $15,000              → likely yes, Georgia return

"Exceeds" means more than, so exactly $15,000 is not over. The app says "likely" because it does not include Georgia's personal exemptions or its rules for dependents.

## 10. Do I have to file? Self-employed path, and the $400 rule

Money from tutoring, mowing or babysitting has no withholding. The IRS rule: if your **net earnings from self-employment** are **$400 or more**, you must file and pay self-employment tax, at any age, even as a dependent.

"Net earnings" isn't just profit. The IRS (Publication 334) says multiply profit by 92.35%:

    profit = money paid − expenses           → $1,500 − $500 = $1,000
    net earnings = profit × 92.35%           → $923.50
    $923.50 is $400 or more → must file
    self-employment tax = net earnings × 15.3% → $141.30 ("set aside")

15.3% is 12.4% Social Security plus 2.9% Medicare: both halves of what an employer and employee would split on a paycheck (6.2% + 6.2%, 1.45% + 1.45%).

**The edge:** $400 of net earnings means about $433.13 of profit (400 ÷ 0.9235). $433.13 profit gives $399.9955 (under); $433.14 gives $400.0048 (over). The tests check both, and that exactly $400.00 counts ("$400 or more").

## 11. Why it's private and works offline

- `app.js` never contacts a server. A test checks the code has no `fetch` or similar.
- Inputs are saved with `localStorage`, which lives only in that browser on that device. **Clear saved data** deletes it.
- `sw.js` is a service worker: on the first visit it saves the app's files; after that the app opens with no internet. When any file changes, `CACHE_VERSION` gets a new number so phones fetch the new files.

## 12. The home page, and why it looks like this

**The idea:** a pay stub is a pile of confusing paperwork, so the app lives inside a painting of one. In *The Tax Collector* (1616), people wait with their hats off while one man reads their papers. The app does the reading for you.

**The camera** (`home/stage.js`). The painting fills the window. Each of the 16 stops has a place to look at (`x`, `y`), how close (`zoom`), and where on the screen that spot should sit (`at`). Scrolling mixes one stop's numbers into the next one's. Halfway between stops 3 and 4 means halfway between their numbers.

**The moving painting** (`home/painting.js`). Nothing is cut out or redrawn. For every pixel on the screen, a small program on the graphics chip asks "which spot of the painting belongs here?" To make a man nod, it moves that answer a little around his head, and the painting bends.

- `FIGURES` lists the 26 things that move: where, how far, and how many seconds for one swing. Bags and the bird swing from the point where they hang, like a pendulum.
- The egg is an oval of the painting drawn again somewhere else. Its old place shows the egg behind it, darkened, so a gap is left.

**The strings** (`home/threads.js`). Each string is a weight on a spring: pull it and it swings back past the middle, less each time. Every word follows the string a moment late, so a movement runs through the text like a wave.

**The sliding selector** (`home/slider.js`). Underneath it's plain radio buttons or tabs, so keyboards and screen readers already work. The glass on top is a picture of which one is chosen.

**Glass and paper.** What you type into is glass. What comes out is paper. Green only means "this part is yours".

**Less motion.** If your device asks for less motion, there's no scrolling camera: you get the painting as a picture, with all the words under it.

**Readable text.** `tests/contrast.test.js` works out the hardest case: white paper in the painting behind see-through glass. Text still has to reach 4.5 to 1.

## 13. A bug worth knowing about

Switching tabs changes the address (`#/afford`). The browser reported the new address before the page had faded over, so the app thought someone had followed a link, and it moved the keyboard from the tabs to the title. The arrow keys stopped working. The fix is one line in `goTo()`: remember the new page before changing the address. The test "a tab keeps the keyboard" fails without that line.

## Questions a judge might ask

- **"Is this exact?"** No. Withholding uses the official 2026 formulas for the simplest W-4 and G-4, so it's a close estimate. The app says "estimate" on those lines and shows the math.
- **"Where do the numbers come from?"** The math tab lists each one with its IRS or Georgia source and the date it was checked.
- **"What doesn't it do?"** Tips, overtime, other W-4 settings, married filers, Georgia's dependent rules, and income tax on side-job profit.
