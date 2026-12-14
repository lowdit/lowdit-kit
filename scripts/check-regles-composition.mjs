#!/usr/bin/env node
/* Règles de composition du kit (BR2/regles), lues dans les feuilles assets/css/**.
 *  espace-parent : un composant (components/*.css) n'a pas de marge extérieure : la règle de sa racine ne pose
 *                  aucune marge non nulle ; l'espace entre deux boîtes vient du parent (gap, pas de l'échelle).
 *  doublon      : une valeur se déclare une fois : pas deux fois la même déclaration dans une règle, pas deux
 *                  règles de même sélecteur et de même corps dans deux endroits.
 *  surcharge    : (1) une variable propre à un composant s'appelle --lowdit-<composant>-* (réglage public) ou
 *                  --_* (privé) ; (2) un pas de l'échelle (space, type, radius, duration) se pose à :root
 *                  seulement : une zone change des rôles, pas des valeurs.
 * Cliquet : data/lowdit/regles-composition-base.json fixe le nombre de violations existantes, par règle ;
 * il ne peut que baisser (--maj réécrit la base, après correction).
 *   node scripts/check-regles-composition.mjs [--detail] [--maj] [--racine <dossier>]   (sortie 1 si un nombre monte)
 * Règles : css.structure-avant-classe, css.echelle-fermee, css.nouveau-jeton (guide : principes 2, 11, 15). */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const iRacine = args.indexOf("--racine");
const racine = iRacine >= 0 ? args[iRacine + 1] : join(dirname(fileURLToPath(import.meta.url)), "..");
const detail = args.includes("--detail");
const maj = args.includes("--maj");
const baseFichier = join(racine, "data/lowdit/regles-composition-base.json");

const walk = (d) => !existsSync(d) ? [] : readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".css") ? [p] : []; });

/** Règles d'une feuille : { sel, corps, ligne, ctx } (les at-rules de conteneur sont aplaties, @keyframes/@font-face ignorés). */
export function regles(css) {
  const net = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ""));
  const out = [];
  const lire = (debut, fin, ctx) => {
    let i = debut;
    while (i < fin) {
      const o = net.indexOf("{", i);
      if (o < 0 || o >= fin) break;
      const tete = net.slice(i, o).split(";").pop().trim();
      let prof = 1, j = o + 1;
      while (j < fin && prof) { if (net[j] === "{") prof++; else if (net[j] === "}") prof--; j++; }
      const corps = net.slice(o + 1, j - 1);
      const ligne = net.slice(0, o).split("\n").length;
      if (tete.startsWith("@")) { if (/^@(media|container|supports|layer|scope)/.test(tete)) lire(o + 1, j - 1, `${ctx}${tete} `); }
      else if (tete) out.push({ sel: tete.replace(/\s+/g, " "), corps, ligne, ctx });
      i = j;
    }
  };
  lire(0, net.length, "");
  return out;
}
const declarations = (corps) => corps.replace(/\{[^}]*\}/g, "").split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean)
  .map((d) => { const k = d.indexOf(":"); return k < 0 ? null : { prop: d.slice(0, k).trim(), val: d.slice(k + 1).trim().replace(/\s+/g, " ") }; }).filter(Boolean);

const css = join(racine, "assets/css");
const fichiers = walk(css);
const violations = { "espace-parent": [], doublon: [], surcharge: [] };

// Racines de composants : classe racine → fichier qui la possède (components/<nom>.css, card-*.css à la carte).
const RACINES = /^\.(lowdit-(?:btn|card|cards|card-grid|accordion|disclosure|apercu|compteur)|lowdit-nav[\w-]*)$/;
const MARGE = /^margin(-(block|inline|top|bottom|left|right)(-(start|end))?)?$/;
const nul = (v) => /^(0|0px|0 0|0 0 0 0)$/.test(v) || v === "auto 0" && false;
const corpsParSel = new Map();

for (const f of fichiers) {
  const rel = relative(racine, f);
  const composant = rel.startsWith("assets/css/components/");
  const nomComposant = basename(f, ".css").replace(/^(card)-.*/, "$1");
  const vus = [];
  for (const r of regles(readFileSync(f, "utf8"))) {
    const ds = declarations(r.corps);
    // doublon : même déclaration deux fois dans une règle
    const dedans = new Set();
    for (const d of ds) { const cle = `${d.prop}:${d.val}`; if (dedans.has(cle)) violations.doublon.push(`${rel}:${r.ligne} « ${r.sel} » déclare deux fois ${cle}`); dedans.add(cle); }
    // doublon : même sélecteur et même corps ailleurs (au plus une fois par feuille, jamais entre feuilles)
    const empreinte = `${r.ctx}${r.sel} {${ds.map((d) => `${d.prop}:${d.val}`).sort().join(";")}}`;
    if (ds.length && corpsParSel.has(empreinte)) violations.doublon.push(`${rel}:${r.ligne} « ${r.sel} » identique à ${corpsParSel.get(empreinte)}`);
    else if (ds.length) corpsParSel.set(empreinte, `${rel}:${r.ligne}`);
    vus.push(r);
    for (const d of ds) {
      // espace-parent : marge extérieure sur la racine d'un composant
      if (composant && !r.ctx.includes("@container") && r.sel.split(",").some((s) => RACINES.test(s.trim())) && MARGE.test(d.prop) && !nul(d.val))
        violations["espace-parent"].push(`${rel}:${r.ligne} « ${r.sel} » pose ${d.prop}: ${d.val} sur sa racine`);
      // surcharge 1 : variable propre à un composant mal nommée
      if (composant && d.prop.startsWith("--") && !/^--(lowdit-[a-z]+-|_)/.test(d.prop) )
        violations.surcharge.push(`${rel}:${r.ligne} variable ${d.prop} : attendu --lowdit-${nomComposant}-* (public) ou --_* (privé)`);
      // surcharge 2 : un pas de l'échelle posé hors :root
      if (/^--lowdit-(space-\d|type-|radius-|duration-)/.test(d.prop) && !/^:root(\s|,|$)/.test(r.sel) && !/^:root$/.test(r.sel.split(",")[0].trim()))
        violations.surcharge.push(`${rel}:${r.ligne} « ${r.sel} » redéfinit le pas ${d.prop} (une zone change des rôles, pas des valeurs)`);
    }
  }
}

const compte = Object.fromEntries(Object.entries(violations).map(([k, v]) => [k, v.length]));
if (maj) { writeFileSync(baseFichier, JSON.stringify({ note: "Violations existantes par règle ; ne peut que baisser (--maj de check-regles-composition.mjs ou de check-boites.mjs, après correction).", ...(existsSync(baseFichier) ? JSON.parse(readFileSync(baseFichier, "utf8")) : {}), ...compte }, null, 2) + "\n"); console.log("base réécrite", compte); process.exit(0); }
const base = existsSync(baseFichier) ? JSON.parse(readFileSync(baseFichier, "utf8")) : {};
let echec = 0;
for (const [k, v] of Object.entries(violations)) {
  const max = base[k] ?? 0;
  const ok = v.length <= max;
  console.log(`${ok ? "OK   " : "ÉCHEC"} ${k} : ${v.length} violation(s), base ${max}`);
  if (!ok || detail) v.forEach((x) => console.log(`       - ${x}`));
  if (!ok) echec++;
  else if (v.length < max) console.log(`       (la base peut baisser : ${v.length} < ${max}, relancer avec --maj)`);
}
if (echec) { console.error(`\n${echec} règle(s) en dérive.`); process.exit(1); }
console.log("\nRègles de composition OK (cliquet).");
