# First Paycheck (Georgia)

**Live app:** https://ucanmailabeersharma-sketch.github.io/first-paycheck/

![The home page: a crowded 1616 office with the words "Where your pay goes"](screenshots/home.jpg)

A private, offline web app for teens in Georgia getting their first job. Type your hourly wage and hours and see your paycheck as a pay stub: gross pay, then Social Security, Medicare, estimated federal and Georgia income tax, then take-home pay, each line explained in one plain sentence with the math one tap away.

Entry for the Global FinTech Innovation Challenge 2026 (Devpost, 2026-12-20 to 2026-12-27). Started 2026-12-06: see [DISCLOSURE.md](DISCLOSURE.md). Built with AI: see [AI-USE.md](AI-USE.md).

## The problem

- In July 2026, 36.5% of 16–19-year-olds had jobs ([BLS, 2026-08-26](https://www.bls.gov/opub/ted/2026/teens-ages-16-to-19-were-employed-at-nearly-half-the-rate-of-young-adults-ages-20-to-24-in-july-2026.htm)).
- The federal consumer finance agency answers a parent whose daughter was "shocked" by how much came out of her first paycheck ([CFPB](https://www.consumerfinance.gov/ask-cfpb/my-daughter-just-got-her-first-paycheck-and-was-shocked-at-how-much-was-taken-out-what-should-i-tell-her-about-taxes-and-other-deductions-en-1669/)).
- 80% of teens have never heard of FICO scores or don't fully understand them ([Junior Achievement, 2025](https://jausa.ja.org/news/press-releases/more-teens-are-participating-in-financial-literacy-courses-but-gaps-in-learning-evident-according-to-new-survey)).
- Teen money apps like Greenlight and Step need a parent account or sponsor and hold real money. This needs no account and holds nothing.

## What it does

**Home:** scroll through a painting of a 1616 tax office while a $300 paycheck comes apart: one egg leaves the basket as Social Security takes its 6.2%. The dollar amounts in the story are checked against the calculator by a test.

1. **Paycheck:** wage, hours, pay schedule (every week, every 2 weeks, twice a month) and whether someone claims you as a dependent. Shows each deduction with a plain explanation and "Show the math", a bar of where each dollar goes, totals for a full year, an "at tax time" estimate, and "Why is my paycheck smaller than I expected?".
2. **Afford it:** type a price (say $70 shoes) and see how many hours of work it takes after taxes, drawn as one block per hour.
3. **File?:** a W-2 job path and a self-employed path (tutoring, mowing, cash). Says whether you must file a 2026 federal return, estimates a refund when tax was withheld, and shows how much to set aside for self-employment tax under the $400 rule.
4. **The math:** every rate, where it came from, and the date it was checked.

Nothing is sent anywhere. Inputs are kept in the browser's local storage so they are there next time, and **Clear saved data** removes them. Light, dark, or match your device. Works offline after the first visit.

**All tax numbers are for 2026 and are estimates. Not tax advice.** Sources: [SOURCES.md](SOURCES.md).

## Run it

No install, no build, no packages.

- Quickest: open `index.html` in a browser. The calculator works; the moving painting and offline mode need a web address.
- With everything: from this folder run `python3 -m http.server 8000` and open http://localhost:8000.

## Test it

Needs Node.js 20 or newer. From this folder:

```
node --test
```

Runs eight test files (Node's built-in test runner, nothing to install):

- `tests/logic.test.js`: every calculation, with the hand math in the comments.
- `tests/ui.test.js`: loads the real page in a tiny pretend browser and types and clicks through it.
- `tests/contrast.test.js`: WCAG AA color contrast for the light and dark themes. `node tests/contrast.test.js --table` prints every ratio.
- `tests/static.test.js`: `node --check` on every JS file, offline files list, no outside downloads, every figure on The math page is real, and the home page's story matches the math.
- `tests/stage.test.mjs`, `threads`, `hover`, `slider`: the home page's camera, strings, moving words and sliding selector.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `styles.css` | The look: the painting, glass for inputs, paper for results, one green |
| `home/` | The moving parts: `stage.js` (camera and scroll), `painting.js` (the living painting, in WebGL), `threads.js` (strings), `hover.js` (words under the mouse), `slider.js` (glass selector) |
| `art/` | The painting in three sizes. Public domain, see SOURCES.md |
| `logic.js` | Every calculation and every tax figure (`RATES`) |
| `app.js` | Connects the page to `logic.js`: inputs, pages, themes, saving |
| `sw.js` | Service worker for offline use. Bump `CACHE_VERSION` when any app file changes |
| `manifest.webmanifest`, `icon.svg` | Lets phones install it like an app |
| `LEARN.md` | Every calculation in plain words, for explaining to judges |

## Each year

Tax figures change every year. Before using this for 2027, update `RATES` in `logic.js` from the new IRS Publication 15-T, the IRS revenue procedure, and Georgia's new Employer's Tax Guide, update SOURCES.md and The math tab, run `node --test`, and bump `CACHE_VERSION`.
