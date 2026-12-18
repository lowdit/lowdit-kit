#!/usr/bin/env node
/* Contrôle des fiches de page (décision humaine du 2026-12-18 ; plan P-definitions-design-2026-12-17 § 3).
 * Toute page de contenu dont le front matter a une clé `fiche` doit déclarer :
 *   fiche.etats           liste non vide de noms connus de data/lowdit/etats.yaml
 *   fiche.contrat_montre  texte non vide : ce que la page montre du contrat (HTML, classe, feuille… ; jamais la
 *                         seule syntaxe du générateur)
 *   node scripts/check-fiches.mjs <dossier-content>    (sortie 0 vert, 1 rouge, 2 usage)
 * Pas branché dans test-all.sh : à la main de l'humain.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseYaml, readYaml } from "./lib/yaml-mini.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
export const connus = () => readYaml(join(racine, "data/lowdit/etats.yaml")).etats.map((e) => e.nom);

/** Front matter YAML d'un fichier Markdown (entre deux lignes « --- »), ou null. */
export function frontMatter(texte) {
  const m = texte.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  return m ? parseYaml(m[1]) : null;
}

/** Écarts d'une fiche : liste de phrases (vide si conforme). `noms` : états connus. */
export function juger(fiche, noms = connus()) {
  const fautes = [];
  if (!fiche || typeof fiche !== "object") return ["fiche vide ou mal formée"];
  const e = fiche.etats;
  if (!Array.isArray(e) || !e.length) fautes.push("fiche.etats absent ou vide (liste de noms de data/lowdit/etats.yaml)");
  else for (const n of e) if (!noms.includes(n)) fautes.push(`fiche.etats : état « ${n} » inconnu (connus : ${noms.join(", ")})`);
  if (typeof fiche.contrat_montre !== "string" || !fiche.contrat_montre.trim()) fautes.push("fiche.contrat_montre absent ou vide");
  return fautes;
}

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".md") ? [join(d, e.name)] : []);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dossier = process.argv[2];
  if (!dossier || !existsSync(dossier)) { console.error("usage : check-fiches.mjs <dossier-content>"); process.exit(2); }
  let fiches = 0, rouges = 0;
  for (const f of walk(dossier)) {
    let fm;
    try { fm = frontMatter(readFileSync(f, "utf8")); } catch (err) { console.error(`ROUGE ${relative(dossier, f)} : front matter illisible (${err.message})`); rouges++; continue; }
    if (!fm || !("fiche" in fm)) continue;
    fiches++;
    for (const faute of juger(fm.fiche)) { console.error(`ROUGE ${relative(dossier, f)} : ${faute}`); rouges++; }
  }
  console.log(`${rouges ? "ROUGE" : "OK"}    fiches : ${fiches} fiche(s), ${rouges} écart(s)`);
  process.exit(rouges ? 1 : 0);
}
