#!/usr/bin/env node
/**
 * Contrôle css.capitales : pas de texte forcé en capitales ni espacé.
 *
 *   node scripts/check-capitales.mjs [dossier-css ...]   (défaut : assets/css du kit)
 *
 * Refusé : `text-transform: uppercase` ; `letter-spacing` supérieur à 0.02em (0.02em, 0.32px ou
 * 0.02rem au plus ; négatif et `normal` acceptés). `var(--x, repli)` : le repli est contrôlé.
 * Hors contrôle : les blocs des `contextes:` de la règle (regles.yaml, liste fermée).
 * Sortie 0 : « OK ». Sortie 1 : une ligne par écart.
 */
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { blocs, contextesDeRegle, dansContexte, fichiersCss } from "./lib/css-blocs.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const MAX_EM = 0.02;

const repli = (v) => {
  const m = v.match(/^var\(\s*--[\w-]+\s*(?:,\s*([\s\S]*))?\)$/i);
  return m ? (m[1] ? repli(m[1].trim()) : null) : v;
};
const trop = (v) => {
  const x = repli(v)?.replace(/\s*!important$/i, "");
  const m = x?.match(/^(\+?\d*\.?\d+)(em|rem|px)$/i);
  if (!m) return false;
  const n = Number(m[1]);
  return m[2].toLowerCase() === "px" ? n > MAX_EM * 16 : n > MAX_EM;
};

export function ecarts(css, nom = "", contextes = []) {
  const sortie = [];
  for (const { sel, decls } of blocs(css)) {
    if (dansContexte(sel, contextes)) continue;
    for (const [k, v] of decls) {
      if (k === "text-transform" && /\buppercase\b/i.test(v)) sortie.push(`${nom} : ${sel} : ${k}: ${v} (capitales forcées)`);
      else if (k === "letter-spacing" && trop(v)) sortie.push(`${nom} : ${sel} : ${k}: ${v} (espacement > ${MAX_EM}em)`);
    }
  }
  return sortie;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dossiers = args.length ? args : [join(racine, "assets/css")];
  const contextes = contextesDeRegle(join(racine, "data/lowdit/regles.yaml"), "css.capitales");
  const tous = dossiers.flatMap((d) => fichiersCss(d)).flatMap((f) => ecarts(readFileSync(f, "utf8"), relative(racine, f), contextes));
  if (tous.length) { console.error(tous.join("\n")); console.error(`check-capitales : ${tous.length} écart(s)`); process.exit(1); }
  console.log("check-capitales : OK");
}
