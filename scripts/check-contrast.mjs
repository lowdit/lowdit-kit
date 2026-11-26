#!/usr/bin/env node
/**
 * Contraste des paires déclarées dans contrast-pairs.mjs, calculé sur les
 * valeurs réelles de assets/css/tokens/colors.css. Échoue aussi si un jeton
 * y est déclaré plusieurs fois.
 *
 * Sans dépendance npm. Sortie : 0 si tout passe, 1 sinon.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pairs } from "./contrast-pairs.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const css = readFileSync(join(root, "assets/css/tokens/colors.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Toutes les déclarations `--x: valeur;` des blocs `:root { … }`. */
const scope = new Map();
for (const [, body] of css.matchAll(/^:root\s*\{([\s\S]*?)^\}/gm)) {
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (scope.has(name)) failures.push(`${name} déclaré plusieurs fois`);
    scope.set(name, value.trim().toLowerCase());
  }
}

function resolve(scope, name, seen = []) {
  const value = scope.get(name);
  if (value === undefined) throw new Error(`jeton non défini : ${[...seen, name].join(" → ")}`);
  const ref = value.match(/^var\((--[\w-]+)\)$/);
  if (ref) return resolve(scope, ref[1], [...seen, name]);
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  throw new Error(`valeur non mesurable (${value}) : ${[...seen, name].join(" → ")}`);
}

function luminance(hex) {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const short = (t) => t.replace(/^--lowdit-/, "");
const pad = (s, w) => String(s).padEnd(w);
const rows = [];

for (const pair of pairs) {
  try {
    const fg = resolve(scope, pair.fg);
    const bg = resolve(scope, pair.bg);
    const r = ratio(fg, bg);
    const ok = r >= pair.min - 1e-4;
    rows.push([short(pair.fg), short(pair.bg), fg, bg, r.toFixed(2), pair.min, ok ? "OK" : "ÉCHEC"]);
    if (!ok) failures.push(`${short(pair.fg)} / ${short(pair.bg)} : ${r.toFixed(2)} < ${pair.min}`);
  } catch (error) {
    failures.push(error.message);
  }
}

console.log("Contraste — jetons de assets/css/tokens/colors.css\n");
for (const r of rows) {
  console.log([pad(r[0], 26), pad(r[1], 22), pad(r[2], 8), pad(r[3], 8), pad(r[4], 6), pad(r[5], 4), r[6]].join(" "));
}

if (failures.length) {
  console.error(`\n${failures.length} échec(s) :\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`\n${rows.length} mesure(s) OK, aucun jeton déclaré deux fois.`);
