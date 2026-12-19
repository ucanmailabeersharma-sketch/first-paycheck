# Disclosure: pre-existing work

The Global FinTech Innovation Challenge 2026 runs 2026-12-20 to 2026-12-27. Its rules say: "New projects and meaningful improvements to existing projects are permitted. Participants must disclose significant pre-existing work and identify their contributions made for this competition."

## Started before the event

**First Paycheck (Georgia) was started on 2026-12-06, two weeks before the event.** Everything listed here existed before 2026-12-20:

- The full app: Paycheck tab, "Afford it" tab, "Do I have to file?" tab, "How we calculated this" tab, light and dark themes, offline support.
- `logic.js` (all calculations), `app.js`, `index.html`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icon.svg`.
- Tests: `tests/logic.test.js`, `tests/ui.test.js`, `tests/contrast.test.js`, `tests/static.test.js`.
- Docs: README.md, LEARN.md, SOURCES.md, AI-USE.md, CLAUDE.md, .gitignore, this file.
- Tax figures checked against IRS and Georgia Department of Revenue pages on 2026-12-06.
- 2026-12-10, before the event: added the Georgia filing check and replaced internal citations with official IRS and georgia.gov links.

## Redesigned for this competition, the day before submissions opened (2026-12-19)

Submissions open 2026-12-20 at 12:00 PM Eastern. The work below was done on 2026-12-19, for this competition, and is listed apart so nobody mistakes it for work from the week itself. Claude wrote it; Abeer asked for it and chose the direction (the same style as his Shift Match project: a painting you travel through, hanging words, glass).

- A new home page: 16 stops and an ending inside *The Tax Collector* (Pieter Brueghel the Younger, 1616), explaining a $300 paycheck line by line. An egg leaves a basket for the desk as Social Security is explained.
- The painting moves: 26 moving parts, window light, falling paper, sand in the hourglass.
- The calculator was restyled: glass for inputs, paper for results, a sliding selector for pages, pay schedule and colors, and take-home pay shown beside the form.
- Every page has its own address, so the back button and links work.
- A share under one cent now says "under 1¢" instead of "0¢".
- Tests went from 78 to 111, including one that checks the dollar amounts in the story against the calculator.
- Not changed: the tax figures and the calculations in `logic.js`.
- Reused from Shift Match, Abeer's other project, also written by Claude: `home/threads.js`, `home/hover.js`, and the starting versions of `home/stage.js`, `home/painting.js` and `home/slider.js`.

How it was made is in [AI-USE.md](AI-USE.md): Claude (AI) wrote the code; Abeer decides and reviews.

## Added during the event (2026-12-20 12:00 PM to 2026-12-27 2:45 AM Eastern)

Fill this in as work happens. One line per change, with the date and who did it (Abeer or Claude).

| Date | What changed | Who |
| --- | --- | --- |
| | | |
