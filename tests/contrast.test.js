// Color contrast check (WCAG AA) for the light and dark palettes in styles.css.
// Run every test with:  node --test      Print the table with:  node tests/contrast.test.js --table
//
// The contrast ratio compares how bright two colors are, from 1:1 (same color) to
// 21:1 (black on white). WCAG level AA asks for:
//   4.5:1 for normal text
//   3:1   for the edges of controls, focus rings and chart shapes ("ui" below)

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Read the --name: #hex; variables from the block that starts with `selector {`.
function palette(selector) {
  const start = css.indexOf(selector + " {");
  assert.notEqual(start, -1, "styles.css has a " + selector + " block");
  const body = css.slice(start, css.indexOf("}", start));
  const vars = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) vars[m[1]] = m[2];
  return vars;
}

function luminance(hex) {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Every text/background pair the page really uses.
const PAIRS = [
  ["Text on paper", "--ink", "--sheet", 4.5],
  ["Soft text on paper", "--ink-soft", "--sheet", 4.5],
  ["Links and green amounts on paper", "--keep", "--sheet", 4.5],
  ["Text in the take-home row", "--ink", "--keep-soft", 4.5],
  ["Soft text in the take-home row", "--ink-soft", "--keep-soft", 4.5],
  ["Green amounts in the take-home row", "--keep", "--keep-soft", 4.5],
  ["Math boxes", "--ink", "--well", 4.5],
  ["Notice and note boxes", "--ink", "--note", 4.5],
  ["Bar: take-home (ui)", "--seg-take", "--sheet", 3],
  ["Bar: Social Security (ui)", "--seg-ss", "--sheet", 3],
  ["Bar: Medicare (ui)", "--seg-med", "--sheet", 3],
  ["Bar: federal (ui)", "--seg-fed", "--sheet", 3],
  ["Bar: Georgia (ui)", "--seg-ga", "--sheet", 3],
];

const THEMES = { light: palette(":root"), dark: palette(':root[data-theme="dark"]') };

for (const [themeName, vars] of Object.entries(THEMES)) {
  test(themeName + " theme: every color pair meets WCAG AA", () => {
    const failures = [];
    for (const [use, fg, bg, min] of PAIRS) {
      assert.ok(vars[fg], themeName + " defines " + fg);
      assert.ok(vars[bg], themeName + " defines " + bg);
      const r = ratio(vars[fg], vars[bg]);
      if (r < min) failures.push(use + ": " + r.toFixed(2) + " (needs " + min + ")");
    }
    assert.deepEqual(failures, []);
  });
}

test("both themes define the same color names", () => {
  assert.deepEqual(Object.keys(THEMES.dark).sort(), Object.keys(THEMES.light).sort());
});

test("the contrast math matches known values", () => {
  assert.equal(ratio("#000000", "#ffffff").toFixed(1), "21.0");
  assert.equal(ratio("#777777", "#ffffff").toFixed(2), "4.48");
});

// ---------- text on glass and on the painting ----------
// These have no color of their own, so work out the worst case: the hardest part of the
// painting behind them (white paper or black shadow), then each see-through layer on top.
const CREAM = "#fffaf0";
const hex = (rgb) => "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
const over = (back, [r, g, b, a]) => [r, g, b].map((n, i) => n * a + back[i] * (1 - a));
const layers = (text) => [...text.matchAll(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number));
const WHITE_PAPER = [246, 238, 224];
const SHADOW = [12, 9, 6];

function seeThrough(selector) {
  const start = css.indexOf(selector + " {");
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*(rgba\([^)]+\))/g)].map(([, name, value]) => [name, layers(value)[0]]));
}

const veils = [...css.matchAll(/linear-gradient\(([^;]*?)\),?\s*url\("art/g)].map((m) => layers(m[1]));

test("pale words are readable on the darkened painting", () => {
  assert.equal(veils.length, 2); // one for phones, one for wide screens
  for (const layer of veils[0]) assert.ok(ratio(CREAM, hex(over(WHITE_PAPER, layer))) >= 4.5, "phones");
  // On a wide screen the words keep to the left 60%, where the first two colors are.
  for (const layer of veils[1].slice(0, 2)) assert.ok(ratio(CREAM, hex(over(WHITE_PAPER, layer))) >= 4.5, "wide");
});

for (const [themeName, selector] of [["light", ":root"], ["dark", ':root[data-theme="dark"]']]) {
  test("words on glass are readable in the " + themeName + " theme, on the panel and in its fields", () => {
    const see = seeThrough(selector);
    const words = THEMES[themeName];
    const thinnest = veils[0][0];
    for (const behind of [WHITE_PAPER, SHADOW]) {
      for (const tint of [see["--glass-a"], see["--glass-b"]]) {
        const panel = over(over(behind, thinnest), tint);
        for (const color of ["--ink", "--ink-soft", "--error"]) {
          for (const lit of themeName === "dark" ? [panel, over(panel, see["--shine"])] : [panel]) {
            assert.ok(ratio(words[color], hex(lit)) >= 4.5, `${color} on ${hex(lit)}: ${ratio(words[color], hex(lit)).toFixed(2)}`);
          }
        }
        for (const fill of ["--field-a", "--field-b", "--groove-a", "--groove-b"]) {
          const field = hex(over(panel, see[fill]));
          assert.ok(ratio(words["--ink"], field) >= 4.5, `ink in ${fill} ${field}`);
        }
        for (const line of ["--line-a", "--line-b"]) {
          const edge = hex(over(panel, see[line]));
          assert.ok(ratio(edge, hex(panel)) >= 3, `${line} ${edge}: ${ratio(edge, hex(panel)).toFixed(2)}`);
        }
      }
    }
  });
}

test("paper tags and the green button are readable along their whole gradient", () => {
  for (const selector of [".is-live .hang", ".button.pale"]) {
    const start = css.indexOf(selector + " {");
    const body = css.slice(start, css.indexOf("}", start));
    const back = body.match(/gradient\(([^)]*)\)/)[1].match(/#[0-9a-f]{6}/g);
    const text = body.match(/[^-]color: (#[0-9a-f]{6})/)[1];
    assert.ok(back.length >= 2);
    for (const color of back) assert.ok(ratio(text, color) >= 4.5, selector + " on " + color);
  }
});

// `node tests/contrast.test.js --table` prints every ratio.
if (process.argv.includes("--table")) {
  for (const [themeName, vars] of Object.entries(THEMES)) {
    console.log("\n" + themeName);
    for (const [use, fg, bg, min] of PAIRS) {
      console.log(ratio(vars[fg], vars[bg]).toFixed(2).padStart(6) + "  (min " + min + ")  " + use);
    }
  }
}
