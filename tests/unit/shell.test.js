import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const html = read("index.html");

test("has the landmarks, and the skip link is the first focusable element", () => {
  for (const tag of ["header", "nav", "main", "aside", "footer"]) assert.match(html, new RegExp(`<${tag}[\\s>]`));
  const first = html.slice(html.indexOf("<body>")).match(/<(a|button|input)\b[^>]*>/)[0];
  assert.match(first, /href="#mixer"/);
});

test("every dialog is labelled and every opener points at a dialog", () => {
  const ids = [...html.matchAll(/<dialog id="([^"]+)" aria-labelledby="([^"]+)"/g)];
  assert.equal(ids.length, 5);
  for (const [, , label] of ids) assert.ok(html.includes(`id="${label}"`));
  for (const [, target] of html.matchAll(/data-opens="([^"]+)"/g)) assert.ok(html.includes(`<dialog id="${target}"`));
});

/** OKLCH to WCAG relative luminance. */
function luminance([L, C, H]) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

const tokens = {};
const parse = (value) => value.split(" ").map((n) => (n.endsWith("%") ? parseFloat(n) / 100 : Number(n)));
for (const [, name, light, dark] of read("css/tokens.css").matchAll(/(--color-[\w-]+): light-dark\(oklch\(([^)]+)\), oklch\(([^)]+)\)\)/g)) {
  tokens[name.slice(8)] = [parse(light), parse(dark)];
}

const PAIRS = [
  ["text-base", "bg-base", 4.5], ["text-base", "bg-elevated", 4.5],
  ["text-subdued", "bg-base", 4.5], ["text-subdued", "bg-elevated", 4.5],
  ["on-accent", "accent", 4.5], ["accent", "bg-base", 3], ["accent", "bg-elevated", 3],
  ["warning", "bg-elevated", 3], ["negative", "bg-base", 4.5],
];
for (const [index, theme] of ["light", "dark"].entries()) {
  for (const [fg, bg, minimum] of PAIRS) {
    test(`${theme}: ${fg} on ${bg} is at least ${minimum}:1`, () => {
      const [hi, lo] = [luminance(tokens[fg][index]), luminance(tokens[bg][index])].sort((x, y) => y - x);
      const ratio = (hi + 0.05) / (lo + 0.05);
      assert.ok(ratio >= minimum, `ratio is ${ratio.toFixed(2)}`);
    });
  }
}

test("raw colours appear only in the token file (backdrop excepted)", () => {
  for (const file of ["css/main.css", "css/layout.css"]) {
    const css = read(file).replace(/&::backdrop[^}]*}/g, "");
    assert.doesNotMatch(css, /oklch\(|#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  }
});
