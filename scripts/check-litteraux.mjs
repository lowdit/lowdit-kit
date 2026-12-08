#!/usr/bin/env node
/**
 * Cliquet des valeurs littérales (R3, marque v1) : tailles de texte et rayons écrits en dur dans les
 * feuilles au lieu d'un jeton `var(--lowdit-…)`. Le nombre par dépôt ne peut que baisser.
 *
 *   node scripts/check-litteraux.mjs <base.json> <dépôt>…     (sortie 1 si un dépôt dépasse sa base)
 *   node scripts/check-litteraux.mjs --maj <base.json> <dépôt>…   (réécrit la base)
 *
 * Hors comptage : outils de debug, code importé (reveal, keyboard), impression, jetons.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const SKIP = /(checka11y|debug|reveal\.css|keyboard\.css|paged|\/print\/|\/tokens\/)/;
const walk = (d) => !existsSync(d) ? [] : readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".css") ? [p] : []; });
const strip = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "");

export function compter(depot) {
  const out = { tailles: 0, rayons: 0 };
  for (const f of walk(join(depot, "assets/css"))) {
    if (SKIP.test(f)) continue;
    const css = strip(readFileSync(f, "utf8"));
    for (const m of css.matchAll(/font-size\s*:\s*([^;}]+)/g)) if (!m[1].includes("var(")) out.tailles++;
    for (const m of css.matchAll(/border-radius\s*:\s*([^;}]+)/g)) {
      const v = m[1].trim();
      if (!v.includes("var(") && !["0", "0px", "50%", "inherit", "none"].includes(v)) out.rayons++;
    }
  }
  return out;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2);
  const maj = args[0] === "--maj";
  if (maj) args.shift();
  const [baseFile, ...depots] = args;
  if (!baseFile || !depots.length) { console.error("Usage : check-litteraux.mjs [--maj] <base.json> <dépôt>…"); process.exit(2); }
  const now = Object.fromEntries(depots.map((d) => [basename(resolve(d)), compter(d)]));
  if (maj) {
    writeFileSync(baseFile, JSON.stringify({ $comment: "Cliquet R3 : valeurs littérales (taille de texte, rayon) par dépôt ; ne peut que baisser. lowdit-kit/scripts/check-litteraux.mjs", depots: now }, null, 2) + "\n");
    console.log(`base écrite : ${baseFile}`);
    process.exit(0);
  }
  const base = JSON.parse(readFileSync(baseFile, "utf8")).depots;
  const fails = [];
  for (const [d, c] of Object.entries(now)) for (const k of Object.keys(c)) if (c[k] > (base[d]?.[k] ?? 0)) fails.push(`${d} : ${c[k]} ${k} littéraux (base ${base[d]?.[k] ?? 0})`);
  if (fails.length) { console.error("check-litteraux : " + fails.length + " dépassement(s)\n- " + fails.join("\n- ")); process.exit(1); }
  const tot = (k) => Object.values(now).reduce((s, c) => s + c[k], 0);
  console.log(`check-litteraux : OK (${tot("tailles")} tailles, ${tot("rayons")} rayons littéraux, base ${Object.values(base).reduce((s, c) => s + c.tailles, 0)} / ${Object.values(base).reduce((s, c) => s + c.rayons, 0)})`);
}
