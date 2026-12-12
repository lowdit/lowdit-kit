#!/usr/bin/env node
/**
 * Contrôle d'un parcours de démonstration (R4.1, contrat : docs/PARCOURS-DEMONSTRATION.md).
 *
 *   node scripts/check-demonstration.mjs <module.yaml> <build-marque-1> [<build-marque-2> …]
 *   node scripts/check-demonstration.mjs --classes-kit <build>   (site de contrôle : classes lowdit-* ⊂ kit)
 *
 * Sur la fiche `demonstration:` : champs obligatoires, exactement 5 pages de rôles distincts,
 * régions connues et dans l'ordre canonique, largeurs connues, au moins 1 marque (décliner d'autres
 * marques est un chemin annexe : un build par marque déclarée, un seul suffit).
 * Sur chaque build (un par marque, dans l'ordre de `marques:`) : chaque page existe, et son plan de
 * titres est celui de la fiche, et toute classe `lowdit-*` est déclarée dans `composants:` ou est une
 * classe de la coque (liste fermée, lue dans les gabarits que `contract/api.json` déclare : layouts et
 * partials `lowdit/`). Hors contrôle, à écrire : ordre des régions dans le HTML (pas d'enveloppe de
 * région, voir le contrat).
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml } from "./lib/yaml-mini.mjs";
import { controler } from "./check-titres.mjs";

const REGIONS = ["en-tete", "ouverture", "corps", "marge", "liste", "pied"];
const LARGEURS = ["lecture", "standard", "large"];
const ROLES = ["accueil", "liste", "lecture", "page-simple", "etat-limite"];
const entite = (s) => s.replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

const KIT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ATTR_CLASSE = /<([a-zA-Z][\w-]*)\b[^>]*?\sclass=(?:"([^"]*)"|'([^']*)'|([^\s>"']+))[^>]*>/g;

/** Classes `lowdit-*` de la coque : celles des gabarits de coque du kit (api.json). `exactes` : noms ;
 *  `prefixes` : un nom suivi d'une valeur de gabarit (`lowdit--{{ .Kind }}`). */
export function classesDeCoque(racine = KIT) {
  const api = JSON.parse(readFileSync(join(racine, "contract/api.json"), "utf8"));
  const fichiers = [];
  const parcourir = (f) => statSync(f).isDirectory() ? readdirSync(f).forEach((x) => parcourir(join(f, x))) : fichiers.push(f);
  for (const l of api.layouts) fichiers.push(join(racine, "layouts", l));
  for (const p of api.partials.filter((x) => x.startsWith("lowdit/"))) {
    const f = join(racine, "layouts/_partials", `${p}.html`);
    if (existsSync(f)) fichiers.push(f);
  }
  const exactes = new Set(), prefixes = [];
  for (const f of fichiers) {
    const t = readFileSync(f, "utf8");
    for (const m of t.matchAll(/\sclass=(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/g)) {
      const v = m[1] ?? m[2] ?? m[3];
      for (const c of v.matchAll(/lowdit-[\w-]*/g)) {
        if (v.slice(c.index + c[0].length, c.index + c[0].length + 2) === "{{") prefixes.push(c[0]);
        else exactes.add(c[0]);
      }
    }
  }
  return { exactes, prefixes };
}

/** Classes `lowdit-*` du kit : celles que ses feuilles (assets/css/**) définissent, plus la coque. Un site de
 *  contrôle (Brand v1) n'a ni feuille ni script : toute classe `lowdit-*` de son HTML doit être de cet ensemble. */
export function classesDuKit(racine = KIT) {
  const k = classesDeCoque(racine);
  const parcourir = (d) => readdirSync(d).forEach((n) => {
    const f = join(d, n);
    if (statSync(f).isDirectory()) return parcourir(f);
    if (n.endsWith(".css")) for (const m of readFileSync(f, "utf8").matchAll(/\.(lowdit-[\w-]*)/g)) k.exactes.add(m[1]);
  });
  if (existsSync(join(racine, "assets/css"))) parcourir(join(racine, "assets/css"));
  return k;
}

/** Classes `lowdit-*` hors du kit dans tous les .html d'un dossier : { pages, hors: [{ page, classe, element }] }. */
export function classesHorsKit(dossier, racine = KIT) {
  const kit = classesDuKit(racine), hors = [];
  const fichiers = [];
  const parcourir = (d) => readdirSync(d).forEach((n) => { const f = join(d, n); statSync(f).isDirectory() ? parcourir(f) : n.endsWith(".html") && fichiers.push(f); });
  parcourir(dossier);
  for (const f of fichiers) for (const h of classesHorsListe(readFileSync(f, "utf8"), [], kit)) hors.push({ page: relative(dossier, f), ...h });
  return { pages: fichiers.length, hors };
}

/** Classes `lowdit-*` d'un HTML qui ne sont ni déclarées ni de coque : [{ classe, element }]. */
export function classesHorsListe(html, declarees, coque) {
  const ok = new Set(declarees);
  const hors = [];
  for (const m of html.matchAll(ATTR_CLASSE)) {
    for (const c of (m[2] ?? m[3] ?? m[4]).split(/\s+/)) {
      if (!c.startsWith("lowdit-") || ok.has(c) || coque.exactes.has(c) || coque.prefixes.some((p) => c.startsWith(p))) continue;
      hors.push({ classe: c, element: m[0].length > 90 ? `${m[0].slice(0, 90)}…` : m[0] });
    }
  }
  return hors;
}

export function verifierFiche(d) {
  const e = [];
  if (!d || typeof d !== "object") return ["clé `demonstration:` absente"];
  for (const k of ["modele", "intention", "marques", "composants", "pages"]) if (d[k] === undefined || d[k] === "") e.push(`champ obligatoire absent : ${k}`);
  if (Array.isArray(d.marques) && d.marques.length < 1) e.push(`${d.marques.length} marque(s) : au moins 1 attendue`);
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

export function verifierBuild(d, dossier, coque = classesDeCoque()) {
  const e = [];
  for (const p of d.pages) {
    const chemin = p.chemin.endsWith(".html") ? p.chemin : join(p.chemin, "index.html");
    const f = join(dossier, chemin);
    if (!existsSync(f)) { e.push(`${p.chemin} : page absente du build`); continue; }
    const html = readFileSync(f, "utf8");
    for (const h of classesHorsListe(html, d.composants ?? [], coque)) e.push(`${p.chemin} : classe ${h.classe} hors composants: et hors coque, élément ${h.element}`);
    const r = controler(html);
    for (const x of r.ecarts) e.push(`${p.chemin} : ${x}`);
    const reel = (r.titres ?? []).map((t) => `h${t.n} ${entite(t.t)}`);
    if (JSON.stringify(reel) !== JSON.stringify(p.titres)) e.push(`${p.chemin} : plan de titres différent\n      fiche : ${JSON.stringify(p.titres)}\n      build : ${JSON.stringify(reel)}`);
  }
  return e;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv[2] === "--classes-kit") { // site de contrôle : classes lowdit-* du HTML ⊂ classes du kit
    const dossier = process.argv[3];
    if (!dossier || !existsSync(dossier)) { console.error("Usage : check-demonstration.mjs --classes-kit <build>"); process.exit(2); }
    const r = classesHorsKit(dossier);
    r.hors.forEach((h) => console.log(`${h.page} : classe ${h.classe} hors du kit, élément ${h.element}`));
    console.log(`classes lowdit-* hors du kit : ${r.hors.length} (${r.pages} pages .html lues, classes comparées aux feuilles et à la coque du kit ; pas de mesure de rendu)`);
    process.exit(r.hors.length ? 1 : 0);
  }
  const [yaml, ...builds] = process.argv.slice(2);
  if (!yaml || !builds.length) { console.error("Usage : check-demonstration.mjs <module.yaml> <build>…"); process.exit(2); }
  const d = readYaml(yaml).demonstration;
  const ecarts = verifierFiche(d).map((x) => `fiche : ${x}`);
  if (!ecarts.length) {
    if (builds.length !== d.marques.length) ecarts.push(`fiche : ${d.marques.length} marques, ${builds.length} builds fournis`);
    builds.forEach((b, i) => verifierBuild(d, b).forEach((x) => ecarts.push(`build ${d.marques[i] ?? i} : ${x}`)));
  }
  ecarts.forEach((x) => console.log(x));
  console.log(ecarts.length ? `${ecarts.length} écart(s)` : `parcours « ${d.modele} » : fiche valide, ${d.pages.length} pages × ${builds.length} marque${builds.length > 1 ? "s" : ""} conformes, classes lowdit-* hors liste : 0 (pages et marques de la fiche, classes lues dans le HTML ; pas de mesure de rendu)`);
  process.exit(ecarts.length ? 1 : 0);
}
