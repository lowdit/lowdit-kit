#!/usr/bin/env node
/* Contrôle de la dérivation intention → jetons du rythme (BR2/jetons).
 * Pour chaque intention d'exemple (scripts/fixtures/intentions) et chaque modèle qu'elle module :
 *  1. tout jeton dérivé est un pas de l'échelle fermée (clé de « rythme » de data/lowdit/marque.yaml) ;
 *  2. chaque paire fluide, lue à 390 et 1440 px, redonne ses bornes (écart < 0,05 px) ;
 *  3. l'échelle de texte reste strictement croissante à 390, 1280 et 1920 px ;
 *  4. la mesure reste dans 30–75 ch, les rayons restent concentriques, le texte courant ne suit pas le titrage ;
 *  5. contre-épreuves : une table faussée est refusée.
 *   node scripts/check-derivation-intention.mjs
 * Règles : css.echelle-fluide, css.echelle-fermee, css.rayons-concentriques, css.mesure-prose. */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { evalPx } from "./lib/fluid.mjs";
import { deriver, lireTable } from "./intention-vers-jetons.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const marque = parseYaml(readFileSync(join(racine, "data/lowdit/marque.yaml"), "utf8"));
const pas = new Set(Object.keys(marque.rythme));
const table = lireTable();
const [vMin, vMax] = table["ecran-px"];
const ORDRE = ["type-xs", "type-sm", "type-base", "type-md", "type-lg", "type-xl", "type-2xl", "type-3xl"];

function controler(intention, modele, tbl) {
  const e = [];
  const { rythme } = deriver(intention, modele, tbl);
  for (const k of Object.keys(rythme)) if (!pas.has(k)) e.push(`jeton « ${k} » hors de l'échelle fermée`);
  const tout = { ...marque.rythme, ...rythme };
  for (const vp of [390, 1280, 1920]) {
    const px = ORDRE.map((k) => evalPx(tout[k], vp));
    for (let i = 1; i < px.length; i++) if (px[i] <= px[i - 1]) e.push(`${ORDRE[i]} <= ${ORDRE[i - 1]} à ${vp}px (${px[i].toFixed(1)} px)`);
  }
  const h1 = tbl.axes.titrage[modele?.titrage ?? intention.intention.titrage]?.["h1-px"];
  if (rythme["type-3xl"] && h1) {
    for (const [i, vp] of [vMin, vMax].entries()) {
      const lu = evalPx(rythme["type-3xl"], vp);
      if (Math.abs(lu - h1[i]) > 0.05) e.push(`type-3xl à ${vp}px = ${lu.toFixed(2)} px, attendu ${h1[i]}`);
    }
    const base = evalPx(tout["type-base"], vMax);
    if (evalPx(tout["type-base"], vMax) !== evalPx(marque.rythme["type-base"], vMax)) e.push("type-base suit le titrage (le texte courant ne bouge pas)");
    if (!(h1[1] > base)) e.push("h1 plus petit que le texte courant");
  }
  if (rythme.measure) {
    const ch = parseFloat(rythme.measure);
    if (!rythme.measure.endsWith("ch") || ch < table["mesure-ch"][0] || ch > table["mesure-ch"][1]) e.push(`measure ${rythme.measure} hors ${table["mesure-ch"].join("–")} ch`);
  }
  if (rythme["radius-sm"]) {
    const [a, b, c] = ["radius-sm", "radius-md", "radius-lg"].map((k) => parseFloat(rythme[k]));
    if (!(a < b && b < c)) e.push(`rayons non concentriques (${a}, ${b}, ${c})`);
  }
  return e;
}

let echecs = 0;
const dossier = join(racine, "scripts/fixtures/intentions");
for (const f of readdirSync(dossier).filter((x) => x.endsWith(".yaml")).sort()) {
  const I = parseYaml(readFileSync(join(dossier, f), "utf8"));
  for (const m of [null, ...Object.keys(I.modeles ?? {})]) {
    const e = controler(I, m ? I.modeles[m] : null, table);
    const nom = `${f}${m ? ` / ${m}` : ""}`;
    console.log(`${e.length ? "ÉCHEC" : "OK   "} ${nom}`);
    e.forEach((x) => console.log(`       - ${x}`));
    if (e.length) echecs++;
  }
}

// Contre-épreuves : chacune DOIT échouer.
const base = parseYaml(readFileSync(join(dossier, "aeree-douce.yaml"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));
const fausses = {
  "mesure 80 ch (au-delà de 75)": (t) => { t.axes.mesure.etroite.ch = 80; },
  "rayons non concentriques": (t) => { t.axes.forme.ronde["rayons-px"] = [16, 8, 28]; },
  "h1 plus petit que le texte": (t) => { t.axes.titrage.affirme["h1-px"] = [10, 12]; },
  "échelle de texte qui se croise": (t) => { t.axes.titrage.affirme["h1-px"] = [20, 24]; },
};
for (const [nom, casse] of Object.entries(fausses)) {
  const t = clone(table); casse(t);
  let n;
  try { n = controler(base, null, t).length; } catch (err) { n = 1; }
  console.log(`${n ? "refusé" : "ACCEPTÉ (anormal)"} : ${nom}`);
  if (!n) echecs++;
}

if (echecs) { console.error(`\n${echecs} contrôle(s) en échec.`); process.exit(1); }
console.log("\nDérivation intention → jetons OK.");
