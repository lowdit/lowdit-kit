#!/usr/bin/env node
/**
 * Contrôle css.graisses : la graisse d'un texte vaut 400 ou 700.
 *
 *   node scripts/check-graisses.mjs [dossier-css ...]   (défaut : assets/css du kit)
 *
 * Refusé : tout `font-weight` (ou jeton `--…-weight`, ou graisse dans le raccourci `font`) autre que
 * 400, 700, normal, bold, inherit/initial/unset/revert ; `bolder` et `lighter` (relatifs : la graisse
 * obtenue dépend du parent). `var(--x, repli)` : le repli est contrôlé.
 * Hors contrôle : les blocs des `contextes:` de la règle (regles.yaml, liste fermée).
 * Sortie 0 : « OK ». Sortie 1 : une ligne par écart.
 */
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { blocs, contextesDeRegle, dansContexte, fichiersCss } from "./lib/css-blocs.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const OK = /^(?:400|700|normal|bold|inherit|initial|unset|revert|revert-layer)$/i;
const PROP = /^(?:font-weight|--[\w-]*weight)$/;

const valeurs = (v) => { // une valeur ou le repli d'un var() ; var() sans repli : rien à lire ici
  const m = v.match(/^var\(\s*--[\w-]+\s*(?:,\s*([\s\S]*))?\)$/i);
  return m ? (m[1] ? valeurs(m[1].trim()) : []) : [v];
};

export function ecarts(css, nom = "", contextes = []) {
  const sortie = [];
  for (const { sel, decls } of blocs(css)) {
    if (dansContexte(sel, contextes)) continue;
    for (const [k, v] of decls) {
      if (PROP.test(k)) {
        for (const x of valeurs(v)) if (!OK.test(x.replace(/\s*!important$/i, ""))) sortie.push(`${nom} : ${sel} : ${k}: ${v} (graisse hors 400/700)`);
      } else if (k === "font") {
        const mauvais = v.match(/(?<![\d.\w-])(?:[1-9]00|bolder|lighter)(?![\d.%\w-])/gi)?.filter((x) => !/^(?:400|700)$/.test(x));
        if (mauvais?.length) sortie.push(`${nom} : ${sel} : font: ${v} (graisse hors 400/700)`);
      }
    }
  }
  return sortie;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dossiers = args.length ? args : [join(racine, "assets/css")];
  const contextes = contextesDeRegle(join(racine, "data/lowdit/regles.yaml"), "css.graisses");
  const tous = dossiers.flatMap((d) => fichiersCss(d)).flatMap((f) => ecarts(readFileSync(f, "utf8"), relative(racine, f), contextes));
  if (tous.length) { console.error(tous.join("\n")); console.error(`check-graisses : ${tous.length} écart(s)`); process.exit(1); }
  console.log("check-graisses : OK");
}
