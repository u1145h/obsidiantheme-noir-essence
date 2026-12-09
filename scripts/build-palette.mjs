// Noir Essence palette generator.
//
//   node scripts/build-palette.mjs          rewrite the palette block in theme.css
//   node scripts/build-palette.mjs --check  print the ramps and contrast report only
//
// Edit SOURCE below, then run it. Everything between the "@generated palette"
// and "@end palette" comments in theme.css is replaced; nothing else is touched.
//
// Each hue gets two 14-step ramps, --color-l-<hue>-10..140 (light mode) and
// --color-d-<hue>-10..140 (dark mode), with the same step meanings the rest of
// theme.css was written against:
//
//   dark  : 10-30 light tints, 40 = the source colour (text/icons/fills),
//           50-60 deeper, 70-140 hue-tinted surfaces matching the gray steps
//   light : 10-60 pale tinted surfaces, 70-80 soft, 90 = fill (>= 3:1),
//           100 / 110 = text (>= 4.5:1), 120-140 deeper text
//   gray  : dark 100 = editor (bg-light), 120 = frame/sidebars (background),
//           80 = border, 90 = hover, 10/20 = the two whites;
//           light 20 = editor, 40 = sidebars, 130/140 = text.
//
// AMOLED: a third set of dark steps, applied on top of dark mode by the
// AMOLED selector below (phone and tablet by default, desktop on request,
// each switchable in Style Settings). Surfaces become pure black; border,
// hover, text and accent colours stay the same. Only the steps that change
// are emitted: gray 100-140 and the hue-tinted surfaces 70-140.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SOURCE = {
  background: "#111314",
  bgLight: "#161819",
  border: "#2B2D2D",
  hover: "#1F2121",
  white: "#F7F3EA",
  white2: "#F0E9DA",
  inactive: "#F7F3EA36",
  red: "#EA6962",
  orange: "#E78A4E",
  green: "#A9B665",
  cyan: "#89B482", // the second green
  blue: "#7DAEA3",
  purple: "#D3869B",
  amoled: "#000000",
};

// Where the AMOLED steps apply. Keep in sync with section 4b of theme.css.
const AMOLED_SELECTOR = [
  "body.theme-dark.is-phone:not(.amoled-phone_off)",
  "body.theme-dark.is-tablet:not(.amoled-tablet_off)",
  "body.theme-dark:not(.is-mobile).amoled-desktop_on",
].join(",\n");

// Not in the source palette but used throughout the theme (stars, highlights,
// warnings, yellow callouts, folder colours): derived by mixing two source
// colours so they sit in the same family.
const DERIVED = {
  yellow: ["orange", "green", 0.5],
  pink: ["red", "purple", 0.5],
};

const STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140];
const HUES = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

/* ---------- colour maths (sRGB <-> OKLab, WCAG contrast) ---------- */

const hex2rgb = (h) => {
  h = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};
const rgb2hex = (c) =>
  "#" +
  c
    .map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const delin = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function toOklab(hex) {
  const [r, g, b] = hex2rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return rgb2hex(
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(delin)
  );
}
// mix(a, b, t): t = share of a (1 = all a, 0 = all b), in OKLab.
const mix = (a, b, t) => {
  const A = toOklab(a);
  const B = toOklab(b);
  return fromOklab(A.map((v, i) => v * t + B[i] * (1 - t)));
};
const lum = (hex) => {
  const [r, g, b] = hex2rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (x, y) => {
  const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p);
  return (a + 0.05) / (b + 0.05);
};
// Walk from `from` towards `to` until the contrast against `ref` reaches `target`.
function solve(from, to, ref, target) {
  if (contrast(from, ref) >= target) return from;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    contrast(mix(to, from, t), ref) >= target ? (hi = t) : (lo = t);
  }
  return mix(to, from, hi);
}

/* ---------- ramps ---------- */

const S = { ...SOURCE };
for (const [k, [a, b, t]] of Object.entries(DERIVED)) S[k] = mix(S[a], S[b], t);

const BLACK = "#000000";
const WHITE = "#FFFFFF";

// Dark grays: the given surfaces placed on the steps the theme already uses.
const dGray = {};
dGray[10] = S.white;
dGray[20] = S.white2;
// 30-70: from the second white towards the editor surface, by contrast on it.
for (const [s, t] of [[30, 10.5], [40, 7.0], [50, 4.6], [60, 2.6], [70, 1.75]]) {
  dGray[s] = solve(S.bgLight, S.white2, S.bgLight, t);
}
dGray[80] = S.border;
dGray[90] = S.hover;
dGray[100] = S.bgLight;
dGray[110] = mix(S.bgLight, S.background, 0.5);
dGray[120] = S.background;
dGray[130] = mix(S.background, BLACK, 0.9);
dGray[140] = mix(S.background, BLACK, 0.8);

// Light grays: the two whites as surfaces, the dark surfaces as text.
const lGray = {};
lGray[10] = mix(S.white, WHITE, 0.45);
lGray[20] = S.white;
lGray[30] = mix(S.white, S.white2, 0.5);
lGray[40] = S.white2;
for (const [s, t] of [
  [50, 1.1],
  [60, 1.28],
  [70, 1.75],
  [80, 2.4],
  [90, 3.3],
  [100, 4.2],
  [110, 5.8],
  [120, 8.5],
]) {
  lGray[s] = solve(S.white2, S.hover, S.white, t);
}
lGray[130] = S.hover;
lGray[140] = S.background;

// AMOLED grays: every surface pure black. 130 (inputs, inline code, table
// headers) is raised to the normal background so those still read as fields.
const aGray = { ...dGray };
aGray[100] = S.amoled;
aGray[110] = S.amoled;
aGray[120] = S.amoled;
aGray[130] = S.background;
aGray[140] = S.amoled;

function darkRamp(h, gray = dGray) {
  const r = {};
  r[10] = mix(h, S.white, 0.38);
  r[20] = mix(h, S.white, 0.6);
  r[30] = mix(h, S.white, 0.8);
  r[40] = h;
  r[50] = mix(h, S.background, 0.8);
  r[60] = mix(h, S.background, 0.6);
  r[70] = mix(h, gray[100], 0.4);
  const tint = { 80: 0.2, 90: 0.17, 100: 0.14, 110: 0.12, 120: 0.11, 130: 0.09, 140: 0.08 };
  for (const [s, p] of Object.entries(tint)) r[s] = mix(h, gray[s], p);
  return r;
}

function lightRamp(h) {
  const r = {};
  const tint = { 10: 0.05, 20: 0.08, 30: 0.14, 40: 0.18, 50: 0.22, 60: 0.3 };
  for (const [s, p] of Object.entries(tint)) r[s] = mix(h, lGray[s], p);
  r[70] = mix(h, S.white, 0.55);
  r[80] = mix(h, S.white, 0.8);
  r[90] = solve(h, S.background, S.white, 3.0);
  // Text steps, measured on the sidebar (the darkest light surface).
  r[100] = solve(h, S.background, lGray[40], 4.6);
  r[110] = solve(h, S.background, lGray[40], 5.4);
  r[120] = solve(h, S.background, lGray[40], 7.5);
  r[130] = solve(h, S.background, lGray[40], 9.5);
  r[140] = solve(h, S.background, lGray[40], 12);
  return r;
}

const ramps = { l: { gray: lGray }, d: { gray: dGray }, a: { gray: aGray } };
for (const hue of HUES) {
  ramps.l[hue] = lightRamp(S[hue]);
  ramps.d[hue] = darkRamp(S[hue]);
  ramps.a[hue] = darkRamp(S[hue], aGray);
}
const AMOLED_STEPS = { gray: [100, 110, 120, 130, 140], hue: [70, 80, 90, 100, 110, 120, 130, 140] };

/* ---------- output ---------- */

const rgbTriplet = (hex) => hex2rgb(hex).map((v) => Math.round(v * 255)).join(", ");

function block() {
  const out = [];
  out.push(
    "/* @generated palette: node scripts/build-palette.mjs (source: SOURCE in that script), do not edit by hand */"
  );
  out.push("body {");
  for (const mode of ["l", "d"]) {
    for (const hue of ["gray", ...HUES]) {
      for (const s of STEPS) out.push(`  --color-${mode}-${hue}-${s}: ${ramps[mode][hue][s]};`);
    }
  }
  out.push("}");
  const scheme = (mode, sel, inactive) => {
    out.push(`${sel} {`);
    out.push(`  --color-gray-rgb: ${rgbTriplet(ramps[mode].gray[mode === "l" ? 70 : 40])};`);
    for (const hue of HUES) {
      const step = mode === "l" ? 90 : 40;
      out.push(`  --color-${hue}: var(--color-${mode}-${hue}-${step});`);
      out.push(`  --color-${hue}-rgb: ${rgbTriplet(ramps[mode][hue][step])};`);
    }
    out.push(`  --ne-inactive: ${inactive};`);
    out.push("}");
  };
  scheme("l", ".theme-light", `color-mix(in srgb, ${S.background} 18%, transparent)`);
  scheme("d", ".theme-dark", S.inactive);
  out.push(`${AMOLED_SELECTOR} {`);
  for (const s of AMOLED_STEPS.gray) out.push(`  --color-d-gray-${s}: ${ramps.a.gray[s]};`);
  for (const hue of HUES) {
    for (const s of AMOLED_STEPS.hue) out.push(`  --color-d-${hue}-${s}: ${ramps.a[hue][s]};`);
  }
  out.push("}");
  out.push("/* @end palette */");
  return out.join("\n");
}

function report() {
  const rows = [];
  const row = (label, fg, bg, min) => {
    const c = contrast(fg, bg);
    rows.push(`${c >= min ? "ok  " : "LOW "} ${c.toFixed(2).padStart(5)}:1 (min ${min})  ${label}  ${fg} on ${bg}`);
  };
  const d = ramps.d;
  const l = ramps.l;
  rows.push("DARK");
  row("text-normal on editor", d.gray[20], d.gray[100], 7);
  row("text-normal on sidebar", d.gray[20], d.gray[120], 7);
  row("text-muted on editor", d.gray[40], d.gray[100], 4.5);
  row("text-muted on sidebar", d.gray[40], d.gray[120], 4.5);
  row("text-faint on editor", d.gray[50], d.gray[100], 3);
  row("border vs editor", d.gray[80], d.gray[100], 1.2);
  for (const h of HUES) row(`${h}-40 on editor`, d[h][40], d.gray[100], 4.5);
  for (const h of HUES) row(`dark text on ${h}-40 fill`, d.gray[140], d[h][40], 4.5);
  row("dark text on gray-50 fill", d.gray[140], d.gray[50], 4.5);
  const a = ramps.a;
  rows.push("AMOLED");
  row("text-normal on black", a.gray[20], a.gray[100], 7);
  row("text-muted on black", a.gray[40], a.gray[100], 4.5);
  row("text-faint on black", a.gray[50], a.gray[100], 3);
  row("text-normal on raised field", a.gray[20], a.gray[130], 7);
  row("border vs black", a.gray[80], a.gray[100], 1.2);
  row("hover vs black", a.gray[90], a.gray[100], 1.2);
  for (const h of HUES) row(`${h}-40 on black`, a[h][40], a.gray[100], 4.5);
  for (const h of HUES) row(`black text on ${h}-40 fill`, a.gray[140], a[h][40], 4.5);
  rows.push("LIGHT");
  row("text-normal on editor", l.gray[130], l.gray[20], 7);
  row("text-normal on sidebar", l.gray[130], l.gray[40], 7);
  row("text-muted on sidebar", l.gray[110], l.gray[40], 4.5);
  row("text-faint on editor", l.gray[90], l.gray[20], 3);
  row("icon gray-100 on sidebar", l.gray[100], l.gray[40], 3);
  row("border vs editor", l.gray[60], l.gray[20], 1.2);
  for (const h of HUES) row(`${h}-110 on sidebar`, l[h][110], l.gray[40], 4.5);
  for (const h of HUES) row(`light text on ${h}-100 fill`, l.gray[10], l[h][100], 4.5);
  for (const h of HUES) row(`${h}-90 fill vs editor`, l[h][90], l.gray[20], 3);
  return rows.join("\n");
}

const here = dirname(fileURLToPath(import.meta.url));
const cssPath = join(here, "..", "theme.css");

console.log(`derived yellow ${S.yellow}, pink ${S.pink}\n`);
console.log(report());

if (!process.argv.includes("--check")) {
  const css = readFileSync(cssPath, "utf8");
  const re = /\/\* @generated palette[^\n]*\*\/[\s\S]*?\/\* @end palette \*\//;
  if (!re.test(css)) throw new Error("palette markers not found in theme.css");
  writeFileSync(cssPath, css.replace(re, block()));
  console.log("\ntheme.css palette block rewritten");
}
