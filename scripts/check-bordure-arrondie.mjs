#!/usr/bin/env node
/**
 * Contrôle css.bordure-arrondie : une boîte à coins arrondis n'a pas de bordure colorée.
 *
 *   node scripts/check-bordure-arrondie.mjs [dossier-css ...]   (défaut : assets/css du kit)
 *
 * Dans un bloc CSS qui pose `border-radius` (autre que 0) :
 *  - un côté seul (`border-left`, `border-inline-start`, …) est refusé : une barre de couleur sur un
 *    coin arrondi se courbe mal ;
 *  - la bordure entière ne peut prendre que les rôles neutres `--lowdit-color-line`,
 *    `--lowdit-color-line-control`, `transparent` ou `currentColor` (jamais `accent`, `action`, etc.).
 * Limite : un bloc est lu seul ; une couleur posée dans un autre bloc (ex. `.x[open] { border-color: … }`)
 * n'est pas rattachée au rayon du bloc de base (écart connu : accordion.css `[open]`).
 * Sortie 0 : « OK ». Sortie 1 : une ligne par écart (fichier : sélecteur : déclaration).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const dossiers = process.argv.slice(2).length ? process.argv.slice(2) : [join(racine, "assets/css")];

const NEUTRES = /^(?:var\(--lowdit-color-line(?:-control)?[^)]*\)|transparent|currentcolor|inherit|none)$/i;
const COTE = /^border-(?:left|right|top|bottom|inline-start|inline-end|block-start|block-end)(?:-(?:color|width|style))?$/;
const COULEUR_ENTIERE = /^border(?:-color)?$/;

const fichiers = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? fichiers(p) : p.endsWith(".css") ? [p] : [];
});

export function ecarts(css, nom = "") {
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const sortie = [];
  for (const m of sans.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim().replace(/\s+/g, " ");
    const decls = m[2].split(";").map((d) => d.trim()).filter(Boolean).map((d) => {
      const i = d.indexOf(":");
      return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()];
    });
    const rayon = decls.find(([k]) => k === "border-radius");
    if (!rayon || /^0(?:[a-z%]*)?(?:\s+0(?:[a-z%]*)?)*$/.test(rayon[1])) continue;
    for (const [k, v] of decls) {
      if (COTE.test(k) && !/^(?:none|0)\b/.test(v)) sortie.push(`${nom} : ${sel} : ${k}: ${v} (côté seul sur coin arrondi)`);
      else if (COULEUR_ENTIERE.test(k)) {
        // Un mélange (color-mix) de rôles neutres seulement reste neutre (ex. un trait de 12 % du texte).
        const vv = v.replace(/color-mix\((?:[^()]|\([^()]*\))*\)/gi, (x) => ((x.match(/var\([^)]*\)/g) ?? []).every((c) => NEUTRES.test(c) || /^var\(--lowdit-color-text\)$/.test(c)) ? "transparent" : x));
        const couleurs = vv.match(/var\([^)]*\)|#[0-9a-f]{3,8}|\b(?:transparent|currentcolor)\b/gi) ?? [];
        for (const c of couleurs) if (!NEUTRES.test(c)) sortie.push(`${nom} : ${sel} : ${k}: ${v} (couleur non neutre sur coin arrondi)`);
      }
    }
  }
  return sortie;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tous = dossiers.flatMap((d) => fichiers(d)).flatMap((f) => ecarts(readFileSync(f, "utf8"), relative(racine, f)));
  if (tous.length) { console.error(tous.join("\n")); console.error(`check-bordure-arrondie : ${tous.length} écart(s)`); process.exit(1); }
  console.log("check-bordure-arrondie : OK");
}
