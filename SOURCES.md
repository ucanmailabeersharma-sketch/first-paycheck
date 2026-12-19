# Sources

Every tax figure in First Paycheck, where it came from, and when it was checked. The same figures are in `logic.js` (`RATES`) and on the app's **The math** tab. All are for the **2026 tax year** and change every year.

Checked by Claude (AI) on 2026-12-06 unless a row says otherwise. Every row links to the official IRS, Georgia Department of Revenue or georgia.gov page it came from.

## The painting

*The Tax Collector* by Pieter Brueghel the Younger, 1616, oil on panel, 51.7 x 83.7 cm, Museu Medeiros e Almeida, Lisbon. Public domain. Scan: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pieter_Brueghel_II,_The_Tax_Collector,_1616,_oil_on_panel,_51.7_x_83.7_(Museu_Medeiros_e_Almeida)_(cropped).jpg), from [Google Arts & Culture](https://artsandculture.google.com/asset/the-tax-collector-0002/-QGPsY12VEAgyA). Checked 2026-12-19.

- **"Some people call him a tax collector. Others say ... a lawyer":** Commons files the same scene under "The Village Lawyer". Its [page for another version](https://commons.wikimedia.org/wiki/File:Pieter_Brueghel_the_Younger_-_The_payment_of_the_tithes.jpeg), which cites Christie's, says the cap and the hanging bags fit a lawyer and not a tax office.
- **The almanac:** the sheet on the wall reads "ALMANACH DE GRACE", in French. Read off the scan.
- Everything else about the people is a description of what can be seen. What they brought food for is a guess, and the page says "seem" and "may".
- The movement was added for this app: `home/painting.js`.

## Figures used

| What | Figure | Source |
| --- | --- | --- |
| Social Security, employee | 6.2% | [IRS Topic 751](https://www.irs.gov/taxtopics/tc751), page updated 2026-11-09 |
| Medicare, employee | 1.45% | IRS Topic 751 |
| Additional Medicare | 0.9% of wages over $200,000 | IRS Topic 751 |
| Social Security wage base, 2026 | $184,500 | IRS Topic 751 |
| Paychecks per year | weekly 52, biweekly 26, semimonthly 24 | [IRS Publication 15-T (2026)](https://www.irs.gov/publications/p15t), Table 3 |
| Federal withholding, Worksheet 1A line 1g (Step 2 box not checked, not married filing jointly) | $8,600 | IRS Publication 15-T (2026) |
| Federal withholding table, Annual Percentage Method, STANDARD, Single or Married Filing Separately | $0–7,500: 0%; $7,500–19,900: 10%; $19,900–57,900: $1,240 + 12%; $57,900–113,200: $5,800 + 22%; $113,200–209,275: $17,966 + 24%; $209,275–263,725: $41,024 + 32%; $263,725–648,100: $58,448 + 35%; $648,100+: $192,979.25 + 37% | IRS Publication 15-T (2026) |
| Federal standard deduction, single, 2026 | $16,100 | [Rev. Proc. 2025-32](https://www.irs.gov/irb/2025-45_IRB) (Internal Revenue Bulletin 2025-45), section 4.14(1); [IRS Working Families Tax Cuts](https://www.irs.gov/newsroom/working-families-tax-cuts-individuals-and-workers), updated 2026-08-27 |
| Dependent's standard deduction, 2026 | greater of $1,350 or earned income + $450 (not above $16,100) | [IRS Topic 551](https://www.irs.gov/taxtopics/tc551), updated 2026-12-02; Rev. Proc. 2025-32, section 4.14(2) |
| Federal income tax brackets, single, 2026 | to $12,400: 10%; to $50,400: $1,240 + 12%; to $105,700: $5,800 + 22%; to $201,775: $17,966 + 24%; to $256,225: $41,024 + 32%; to $640,600: $58,448 + 35%; above: $192,979.25 + 37% | Rev. Proc. 2025-32, section 4.01, Table 3 |
| Georgia income tax rate, 2026 | flat 4.99% | [Georgia DOR, Important Tax Updates](https://dor.georgia.gov/taxes/important-tax-updates); [Georgia 2026 Employer's Tax Guide (updated June 2026)](https://dor.georgia.gov/document/document/2026-employers-tax-guide-updated-june-2026/download) |
| Georgia standard deduction, single, 2026 | $15,000 | Georgia DOR, Important Tax Updates; 2026 Employer's Tax Guide |
| Georgia withholding, Percentage Method, Table E, column (2) Single | weekly $288.46, biweekly $576.92, semimonthly $625.00 | Georgia 2026 Employer's Tax Guide, page 51 |
| Georgia withholding formula | (wages − Table E deduction − dependent allowances) × 4.99% | Georgia 2026 Employer's Tax Guide, page 51 |
| Self-employment tax | 15.3% = 12.4% Social Security + 2.9% Medicare | [IRS Self-Employment Tax](https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes), updated 2026-11-27 |
| Self-employment filing rule | net earnings from self-employment of $400 or more | IRS Self-Employment Tax page; [IRS Publication 501 (2025)](https://www.irs.gov/publications/p501), "Other situations when you must file" |
| Half of SE tax deductible for adjusted gross income | "employer-equivalent portion" | IRS Self-Employment Tax page; [IRS Publication 334 (2025)](https://www.irs.gov/publications/p334) |
| Net earnings from self-employment | profit × 92.35% (0.9235) | IRS Publication 334 (2025 edition), "regular method" |
| Estimated payments | generally required if you expect to owe $1,000 or more | [IRS Estimated Taxes](https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes), updated 2026-11-23: individuals "generally have to make estimated tax payments if they expect to owe tax of $1,000 or more when their return is filed" (checked 2026-12-10) |
| Georgia return | required if you must file a federal return, or have income Georgia taxes but the IRS does not, or your income exceeds Georgia's standard deduction and personal exemptions. The app checks the first and last, using the $15,000 standard deduction only (estimate: personal exemptions and dependent rules are not modeled) | [georgia.gov, File Individual State Income Taxes](https://georgia.gov/file-individual-state-income-taxes), page last updated May 2026 (checked 2026-12-10) |
| File to get withheld tax back | "you should file a tax return if you can get money back", for example when income tax was withheld | IRS Publication 501 (2025), "Who Should File" |
| W-4 exemption | 2026 W-4 has a checkbox to claim exemption; allowed if no federal income tax liability last year and none expected this year | IRS Publication 15-T (2026), "What's New" and "Exemption from withholding" |
| Georgia rate switch date | employers could keep withholding 5.19% and could start 4.99% from 2026-05-11 | Georgia 2026 Employer's Tax Guide, "What's New for Tax Year 2026" |

## Worked out, not copied (label: derived)

The 2026 dependent filing thresholds were **not** read from an IRS table. IRS Publication 501 for 2026 returns was not checked; the 2025 edition was. Its Table 2 (single dependent, under 65, not blind) says a return is required if unearned income was over $1,350, earned income over $15,750, or gross income over the larger of $1,350 or earned income (up to $15,300) plus $450. In that table, $15,750 is the 2025 standard deduction and $15,300 is $15,750 − $450. The app applies the same rule to the 2026 standard deduction:

- unearned income over $1,350
- earned income over $16,100
- gross income over the larger of $1,350 or earned income (up to $15,650) plus $450

Not a dependent: Table 1 (2025) says single under 65 must file with gross income of at least $15,750, the 2025 standard deduction. The app uses $16,100 for 2026.

**Re-check these against Publication 501 (2026) when it is published, before anyone relies on them.**

## Conflicts (flagged)

- **2026 standard deduction: $16,100 or $16,600?** Rev. Proc. 2025-32 and the IRS Working Families Tax Cuts page (2026-08-27) say $16,100. The IRS page [Credits and deductions for individuals](https://www.irs.gov/credits-and-deductions-for-individuals) (updated 2026-12-01) said "The standard deduction for 2026 is: $16,600 for single or married filing separately" when checked on 2026-12-06. The app uses **$16,100**: it is the official revenue procedure, and Publication 15-T (2026) is built on it (the $7,500 0% row plus the $8,600 line 1g is $16,100). No explanation for the $16,600 was found.
- **IRS Topic 551** no longer showed the $16,100 single amount on 2026-12-06 (it shows the dependent rule only), so the app cites Rev. Proc. 2025-32 for $16,100 instead. Topic 551 is used only for the dependent rule.
- **Profit is not the same as net earnings for the $400 rule.** An easy mistake is to subtract expenses and call the result "net earnings". The IRS figures net earnings as 92.35% of that profit (Publication 334), so the line is crossed at about $433.13 of profit, not $400. The app follows the IRS.

## Estimates and what is not checked

- Federal and Georgia withholding follow the official 2026 percentage methods for the simplest forms (W-4: Single, nothing else; G-4: Single, no dependents). Employers may use the wage-bracket tables instead, which give slightly different amounts, and real forms may have other entries. Labelled "estimate".
- Tax owed for the year is an estimate for wages only.
- Georgia's rules for dependents (whether a dependent's Georgia deduction is limited) were **not checked**. The app uses the full $15,000 and says so.
- The Georgia filing check (File? tab) compares income with the $15,000 standard deduction only. georgia.gov's rule also counts personal exemptions, which the app does not model, so the Georgia answer is an estimate ("likely yes" / "likely no").
- The Georgia guide's exact revision date was not found inside the PDF; its web address says "updated June 2026".
- Pub 334 and Pub 501 are the 2025 editions. The 92.35% factor and the $400 rule are the same on the 2026 IRS Self-Employment Tax page as far as checked, but that page did not state 92.35%.
- Not handled: tips and overtime deductions, kiddie tax, married filers, age 65+, blindness, Additional Medicare on self-employment income.
