#!/usr/bin/env node
/**
 * Cliquet « un composant = un fichier » (R5a, cible n° 6) : une règle qui vise la classe racine d'un
 * composant pilote (accordéon, bouton, carte, disclosure) hors de son fichier `components/<nom>.css`
 * est un second contrat. Le nombre par dépôt ne peut que baisser.
 *
 *   node scripts/check-un-composant.mjs <base.json> <dépôt>…          (sortie 1 si un dépôt dépasse sa base)
 *   node scripts/check-un-composant.mjs --maj <base.json> <dépôt>…    (réécrit la base)
 *   node scripts/check-un-composant.mjs --detail <dépôt>…             (liste les règles)
 *
 * Complète le banc, qui ignore les éléments dont le DOM a changé (une migration de balisage y passe à 0 écart).
 * Les feuilles `components/card-*.css` appartiennent à la carte. Hors comptage : exampleSite.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export const COMPOSANTS = {
  accordeon: { racines: ["lowdit-accordion"], fichiers: /^accordion\.css$/ },
  bouton: { racines: ["lowdit-btn"], fichiers: /^buttons\.css$/ },
  carte: { racines: ["lowdit-card", "lowdit-cards", "lowdit-card-grid"], fichiers: /^card(-[a-z]+)?\.css$/ },
  disclosure: { racines: ["lowdit-disclosure"], fichiers: /^disclosure\.css$/ },
};

const walk = (d) => !existsSync(d) ? [] : readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".css") ? [p] : []; });
const strip = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "");
const selecteurs = (css) => [...strip(css).matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith("@"));
const vise = (sel, racine) => new RegExp(`\\.${racine}(?![a-z0-9-])`).test(sel);

export function relever(depot, estKit) {
  const out = [];
  for (const f of walk(join(depot, "assets/css"))) {
    if (f.includes("/exampleSite/")) continue;
    const proprietaire = estKit && f.includes("/components/") ? basename(f) : null;
    for (const s of selecteurs(readFileSync(f, "utf8"))) {
      for (const [nom, c] of Object.entries(COMPOSANTS)) {
        if (proprietaire && c.fichiers.test(proprietaire)) continue;
        for (const sel of s.split(",")) if (c.racines.some((r) => vise(sel, r))) out.push({ composant: nom, fichier: f.slice(depot.length + 1), selecteur: sel.trim().slice(0, 90) });
      }
    }
  }
  return out;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2);
  const mode = args[0] === "--maj" ? "maj" : args[0] === "--detail" ? "detail" : "controle";
  if (mode !== "controle") args.shift();
  const baseFile = mode === "controle" || mode === "maj" ? args.shift() : null;
  if (!args.length) { console.error("Usage : check-un-composant.mjs [--maj] <base.json> <dépôt>… | --detail <dépôt>…"); process.exit(2); }
  const nom = (d) => basename(resolve(d));
  const hits = Object.fromEntries(args.map((d) => [nom(d), relever(resolve(d), nom(d) === "lowdit-kit")]));
  if (mode === "detail") { for (const [d, l] of Object.entries(hits)) for (const h of l) console.log(`${d}  ${h.composant}  ${h.fichier}: ${h.selecteur}`); process.exit(0); }
  const now = Object.fromEntries(Object.entries(hits).map(([d, l]) => [d, l.length]));
  if (mode === "maj") {
    writeFileSync(baseFile, JSON.stringify({ $comment: "Cliquet R5a : règles visant la racine d'un composant pilote hors de son fichier, par dépôt ; ne peut que baisser. lowdit-kit/scripts/check-un-composant.mjs", depots: now }, null, 2) + "\n");
    console.log("check-un-composant : base réécrite", JSON.stringify(now)); process.exit(0);
  }
  const base = JSON.parse(readFileSync(baseFile, "utf8")).depots;
  let ko = 0;
  for (const [d, n] of Object.entries(now)) {
    const max = base[d] ?? 0;
    if (n > max) { ko++; console.error(`check-un-composant : ${d} ${n} > base ${max}`); for (const h of hits[d]) console.error(`  ${h.composant}  ${h.fichier}: ${h.selecteur}`); }
  }
  if (ko) process.exit(1);
  console.log(`check-un-composant : OK (${Object.entries(now).filter(([, n]) => n).map(([d, n]) => `${d} ${n}`).join(", ") || "aucune règle hors fichier"})`);
}
