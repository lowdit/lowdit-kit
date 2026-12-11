#!/usr/bin/env node
/**
 * Contrôle d'un parcours de démonstration (R4.1, contrat : docs/PARCOURS-DEMONSTRATION.md).
 *
 *   node scripts/check-demonstration.mjs <module.yaml> <build-marque-1> <build-marque-2> …
 *
 * Sur la fiche `demonstration:` : champs obligatoires, exactement 5 pages de rôles distincts,
 * régions connues et dans l'ordre canonique, largeurs connues, au moins 2 marques.
 * Sur chaque build (un par marque, dans l'ordre de `marques:`) : chaque page existe, et son plan de
 * titres est celui de la fiche. Hors contrôle, à écrire : classes `lowdit-*` hors `composants:` ;
 * ordre des régions dans le HTML (pas d'enveloppe de région, voir le contrat).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readYaml } from "./lib/yaml-mini.mjs";
import { controler } from "./check-titres.mjs";

const REGIONS = ["en-tete", "ouverture", "corps", "marge", "liste", "pied"];
const LARGEURS = ["lecture", "standard", "large"];
const ROLES = ["accueil", "liste", "lecture", "page-simple", "etat-limite"];
const entite = (s) => s.replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

export function verifierFiche(d) {
  const e = [];
  if (!d || typeof d !== "object") return ["clé `demonstration:` absente"];
  for (const k of ["modele", "intention", "marques", "composants", "pages"]) if (d[k] === undefined || d[k] === "") e.push(`champ obligatoire absent : ${k}`);
  if (Array.isArray(d.marques) && d.marques.length < 2) e.push(`${d.marques.length} marque(s) : au moins 2 attendues`);
  const pages = Array.isArray(d.pages) ? d.pages : [];
  if (pages.length !== 5) e.push(`${pages.length} page(s) : exactement 5 attendues`);
  const roles = pages.map((p) => p.role);
  if (new Set(roles).size !== roles.length) e.push("rôles de page en double");
  for (const p of pages) {
    const id = p.chemin ?? "?";
    if (!ROLES.includes(p.role)) e.push(`${id} : rôle inconnu « ${p.role} »`);
    if (!p.chemin || !String(p.chemin).startsWith("/")) e.push(`${id} : chemin absolu attendu`);
    if (!LARGEURS.includes(p.largeur)) e.push(`${id} : largeur inconnue « ${p.largeur} »`);
    const r = Array.isArray(p.regions) ? p.regions : [];
    for (const x of r) if (!REGIONS.includes(x)) e.push(`${id} : région inconnue « ${x} »`);
    const idx = r.map((x) => REGIONS.indexOf(x));
    if (idx.some((v, i) => i && v <= idx[i - 1])) e.push(`${id} : régions hors de l'ordre canonique (${REGIONS.join(", ")})`);
    if (!Array.isArray(p.titres) || !p.titres.length) e.push(`${id} : plan de titres absent`);
  }
  return e;
}

export function verifierBuild(d, dossier) {
  const e = [];
  for (const p of d.pages) {
    const chemin = p.chemin.endsWith(".html") ? p.chemin : join(p.chemin, "index.html");
    const f = join(dossier, chemin);
    if (!existsSync(f)) { e.push(`${p.chemin} : page absente du build`); continue; }
    const r = controler(readFileSync(f, "utf8"));
    for (const x of r.ecarts) e.push(`${p.chemin} : ${x}`);
    const reel = (r.titres ?? []).map((t) => `h${t.n} ${entite(t.t)}`);
    if (JSON.stringify(reel) !== JSON.stringify(p.titres)) e.push(`${p.chemin} : plan de titres différent\n      fiche : ${JSON.stringify(p.titres)}\n      build : ${JSON.stringify(reel)}`);
  }
  return e;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [yaml, ...builds] = process.argv.slice(2);
  if (!yaml || !builds.length) { console.error("Usage : check-demonstration.mjs <module.yaml> <build>…"); process.exit(2); }
  const d = readYaml(yaml).demonstration;
  const ecarts = verifierFiche(d).map((x) => `fiche : ${x}`);
  if (!ecarts.length) {
    if (builds.length !== d.marques.length) ecarts.push(`fiche : ${d.marques.length} marques, ${builds.length} builds fournis`);
    builds.forEach((b, i) => verifierBuild(d, b).forEach((x) => ecarts.push(`build ${d.marques[i] ?? i} : ${x}`)));
  }
  ecarts.forEach((x) => console.log(x));
  console.log(ecarts.length ? `${ecarts.length} écart(s)` : `parcours « ${d.modele} » : fiche valide, ${d.pages.length} pages × ${builds.length} marques conformes (nombre de pages et de marques de la fiche ; pas de mesure de rendu)`);
  process.exit(ecarts.length ? 1 : 0);
}
