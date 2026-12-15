#!/usr/bin/env node
/* Intention de marque → jetons du rythme (BR2/jetons).
 *   node scripts/intention-vers-jetons.mjs <intention.yaml> [modèle]   → bloc « rythme: » à coller dans data/marque.yaml
 * Table des valeurs : data/lowdit/intentions.yaml. Ne produit que des clés existantes du rythme (échelle fermée).
 * Règle : titrage → type-xl..3xl = h1 en 3 pas égaux (rapport constant) depuis type-lg, qui ne bouge pas.
 *         densité → space-unit (space-6 = 8 unités = pas max) et page-gutter (4 à 8 unités) ; line-body.
 *                   --lowdit-composition-gap (= space-4) en dérive : pas d'échelle de densité parallèle.
 *         mesure → measure ; forme → radius-sm/md/lg. voix, contraste, énergie, support : non dérivés ici. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { pairToClamp, evalPx } from "./lib/fluid.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
export const lireTable = () => parseYaml(readFileSync(join(racine, "data/lowdit/intentions.yaml"), "utf8"));
const marque = () => parseYaml(readFileSync(join(racine, "data/lowdit/marque.yaml"), "utf8"));

/** Valeur d'un axe pour une intention, modulée par un modèle (objet d'écarts) ou non. */
const valeur = (I, modele, axe) => modele?.[axe] ?? I.intention?.[axe];

export function deriver(I, modele, table = lireTable()) {
  const ecran = table["ecran-px"];
  const base = marque().rythme;
  const rythme = {}, ignores = [];
  const choisir = (axe) => {
    const nom = valeur(I, modele, axe);
    const v = table.axes[axe]?.[nom];
    if (!v) throw new Error(`intention : ${axe} = « ${nom} » absent de data/lowdit/intentions.yaml`);
    return v;
  };

  const t = choisir("titrage");
  const [lg0, lg1] = [evalPx(base["type-lg"], ecran[0]), evalPx(base["type-lg"], ecran[1])];
  const [h0, h1] = t["h1-px"];
  const pasType = (nom, puissance) => {
    const mini = lg0 * Math.pow(h0 / lg0, puissance / 3), maxi = lg1 * Math.pow(h1 / lg1, puissance / 3);
    rythme[nom] = pairToClamp(+mini.toFixed(2), +maxi.toFixed(2), ecran);
  };
  pasType("type-xl", 1); pasType("type-2xl", 2);
  rythme["type-3xl"] = pairToClamp(h0, h1, ecran);
  rythme["line-tight"] = String(t["line-tight"]);

  const d = choisir("densite");
  const uMax = d["pas-max-px"] / 8, uMin = uMax / table["unite-rapport"];
  rythme["space-unit"] = pairToClamp(+uMin.toFixed(2), +uMax.toFixed(2), ecran);
  rythme["page-gutter"] = pairToClamp(+(4 * uMin).toFixed(2), +(8 * uMax).toFixed(2), ecran);
  rythme["line-body"] = String(d["line-body"]);

  rythme.measure = `${choisir("mesure").ch}ch`;
  const [a, b, c] = choisir("forme")["rayons-px"];
  rythme["radius-sm"] = `${a}px`; rythme["radius-md"] = `${b}px`; rythme["radius-lg"] = `${c}px`;

  for (const axe of ["voix", "contraste", "energie", "support"]) ignores.push(`${axe} (non dérivé en jetons du rythme)`);
  return { rythme, ignores };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [f, m] = process.argv.slice(2);
  if (!f) { console.error("usage : intention-vers-jetons.mjs <intention.yaml> [modèle]"); process.exit(2); }
  const I = parseYaml(readFileSync(f, "utf8"));
  const { rythme } = deriver(I, m ? I.modeles?.[m] : null);
  console.log(`rythme:\n${Object.entries(rythme).map(([k, v]) => `  ${k}: "${v}"`).join("\n")}`);
}
