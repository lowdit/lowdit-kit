#!/usr/bin/env node
/* Contrôle de l'énergie des pages (étage d'expression, décision humaine du 2026-12-16), sur un site construit.
 * Chaque page déclare son énergie (front matter `energie`, rendue en <body data-energie>) : calme, vive ou affiche.
 * L'énergie fixe des plafonds par page (data/lowdit/expression.yaml, energies) :
 *   surfaces    zones data-surface qui redéfinissent des rôles (les réglages « surface » et « accent » de la
 *               bande n'en sont pas)
 *   signes      formes de la marque (data-signe)
 *   mouvements  mouvements autonomes distincts (data-mouvement : monter, tracer) ; les réponses au survol ne comptent pas
 *   manchettes  gestes « manchette » (le seul qui emploie le pas d'affiche)
 * Une page calme n'emploie aucun geste ni mouvement : leurs feuilles n'y sont pas chargées.
 * Règles : a11y.mouvement, design.pas-d-effet (au plus deux effets de mouvement par écran).
 *   node scripts/check-energie.mjs <dossier-construit>    (sortie 0 vert, 1 rouge, 2 usage)
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readYaml } from "./lib/yaml-mini.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const expression = readYaml(join(racine, "data/lowdit/expression.yaml"));
const AUTONOMES = new Set(expression.mouvements.filter((m) => m.sorte === "autonome").map((m) => m.nom));
const MOUVEMENTS = new Set(expression.mouvements.map((m) => m.nom));
const GESTES = new Set(expression.gestes.map((g) => g.classe));
const SURFACES_DE_BANDE = new Set(["surface", "accent"]);

const attrs = (html, nom) => [...html.matchAll(new RegExp(`\\s${nom}="([^"]*)"`, "g"))].map((m) => m[1]);
const classes = (html) => attrs(html, "class").flatMap((c) => c.split(/\s+/)).filter(Boolean);

/** Mesure d'une page HTML : { energie, surfaces, signes, mouvements, manchettes, gestes, inconnus }. */
export function mesurer(html) {
  const body = html.match(/<body\b[^>]*>/)?.[0] ?? "";
  const energie = body.match(/\sdata-energie="([^"]*)"/)?.[1] ?? null;
  const noms = attrs(html, "data-mouvement").flatMap((v) => v.split(/\s+/)).filter(Boolean);
  const cls = classes(html);
  return {
    energie,
    surfaces: attrs(html, "data-surface").filter((v) => !SURFACES_DE_BANDE.has(v)).length,
    signes: attrs(html, "data-signe").length,
    mouvements: new Set(noms.filter((n) => AUTONOMES.has(n))).size,
    manchettes: cls.filter((c) => c === "manchette").length,
    gestes: new Set(cls.filter((c) => GESTES.has(c))).size,
    reponses: noms.filter((n) => !AUTONOMES.has(n)).length,
    inconnus: [...new Set(noms.filter((n) => !MOUVEMENTS.has(n)))],
  };
}

/** Écarts d'une mesure à ses plafonds : liste de phrases (vide si la page est conforme). */
export function juger(m) {
  if (!m.energie) return [];
  const e = expression.energies.find((x) => x.nom === m.energie);
  if (!e) return [`énergie « ${m.energie} » inconnue`];
  const fautes = [];
  for (const [k, max] of Object.entries(e.plafonds)) if (m[k] > max) fautes.push(`${k} : ${m[k]} pour ${max} au plus (énergie ${m.energie})`);
  if (m.energie === "calme" && (m.gestes || m.reponses)) fautes.push(`page calme : ${m.gestes} geste(s) et ${m.reponses} mouvement(s) de réponse, dont les feuilles ne sont pas chargées`);
  for (const n of m.inconnus) fautes.push(`mouvement inconnu « ${n} »`);
  return fautes;
}

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".html") ? [join(d, e.name)] : []);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = process.argv[2];
  if (!site) { console.error("usage : check-energie.mjs <dossier-construit>"); process.exit(2); }
  let pages = 0, rouges = 0;
  const parEnergie = {};
  for (const f of walk(site)) {
    const m = mesurer(readFileSync(f, "utf8"));
    if (!m.energie) continue;
    pages++;
    parEnergie[m.energie] = (parEnergie[m.energie] ?? 0) + 1;
    for (const faute of juger(m)) { console.error(`ROUGE ${relative(site, f)} : ${faute}`); rouges++; }
  }
  const bilan = Object.entries(parEnergie).map(([k, v]) => `${k} ${v}`).join(", ") || "aucune";
  console.log(`${rouges ? "ROUGE" : "OK"}    énergie : ${pages} pages (${bilan}), ${rouges} écart(s)`);
  process.exit(rouges ? 1 : 0);
}
