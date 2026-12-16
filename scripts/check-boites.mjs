#!/usr/bin/env node
/* Règle des boîtes (BR2/regles) : chaque enfant direct de <main> est une boîte, c'est-à-dire une composition
 * du kit (classe racine déclarée dans assets/css/compositions.css ou gestes.css) : une page est une pile de boîtes.
 * Aucune boîte nouvelle : la liste est lue dans compositions.css et gestes.css, jamais écrite ici.
 *   node scripts/check-boites.mjs                   construit l'exampleSite du kit (Hugo) et le contrôle
 *   node scripts/check-boites.mjs --site <dossier>  contrôle un site déjà construit (public/)
 *   node scripts/check-boites.mjs --maj | --detail
 * Cliquet : data/lowdit/regles-composition-base.json, clé « boites » (nombre d'enfants de main hors boîte). Règle : html.regions, guide principe 2. */
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const detail = args.includes("--detail"), maj = args.includes("--maj");
const iSite = args.indexOf("--site");

/** Classes racines des compositions : premier sélecteur de chaque règle de compositions.css. */
export function boites(css) {
  const net = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return new Set([...net.matchAll(/(?:^|[}\n])\s*\.([a-z][\w-]*)\s*(?:[{,:\[>\s])/g)].map((m) => m[1]));
}

/** Enfants directs de <main> : [{ balise, classes }]. Lecteur HTML minimal (pas de dépendance). */
export function enfantsDeMain(html) {
  const m = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);
  if (!m) return null;
  const VIDES = new Set(["br", "img", "hr", "input", "meta", "link", "source", "wbr", "area", "col", "embed", "track"]);
  const sans = m[1].replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "<$1></$1>");
  const out = []; let prof = 0;
  for (const t of sans.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    const [, ferme, nom, attrs, auto] = t;
    if (ferme) { prof--; continue; }
    if (prof === 0) out.push({ balise: nom.toLowerCase(), classes: (attrs.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean) });
    if (!VIDES.has(nom.toLowerCase()) && !auto) prof++;
  }
  return out;
}

// print.html : version imprimable de la prose (suite continue, pas une pile de boîtes) ; hors contrôle.
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") && n !== "print.html" ? [p] : []; });

let site = iSite >= 0 ? args[iSite + 1] : null, temp = null;
if (!site) {
  // Construction dans un site jetable (copie de l'exampleSite, go.mod et go.work neufs) : jamais d'écriture dans le dépôt.
  temp = mkdtempSync(join(tmpdir(), "boites-"));
  const src = join(temp, "src"), sortie = join(temp, "out");
  cpSync(join(racine, "exampleSite"), src, { recursive: true, filter: (f) => !/[\\/]go\.(mod|sum)$/.test(f) });
  writeFileSync(join(src, "go.mod"), "module example.org/boites\n\ngo 1.20\n");
  writeFileSync(join(src, "go.work"), `go 1.20\n\nuse ${racine}\n`);
  const r = spawnSync("hugo", ["--noBuildLock", "-d", sortie], { cwd: src, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(src, "go.work") } });
  if (r.status !== 0) { console.log("boîtes : IGNORÉ (Hugo absent ou construction impossible)"); console.error(r.stderr?.slice(0, 400)); rmSync(temp, { recursive: true, force: true }); process.exit(77); }
  site = sortie;
}
// Boîtes : compositions, et gestes de l'étage d'expression (décision du 2026-12-16 ; une famille fermée, data/lowdit/expression.yaml).
const permises = boites(["compositions.css", "gestes.css"].map((f) => readFileSync(join(racine, "assets/css", f), "utf8")).join("\n"));
permises.delete("lowdit-main"); // la coque elle-même, pas une boîte de page
const fautes = [];
let pages = 0;
for (const f of walk(site)) {
  const kids = enfantsDeMain(readFileSync(f, "utf8"));
  if (!kids) continue;
  pages++;
  for (const k of kids) if (!k.classes.some((c) => permises.has(c))) fautes.push(`${relative(site, f)} : <${k.balise}${k.classes.length ? ` class="${k.classes.join(" ")}"` : ""}> n'est pas une boîte`);
}
if (temp) rmSync(temp, { recursive: true, force: true });

const baseFichier = join(racine, "data/lowdit/regles-composition-base.json");
const base = existsSync(baseFichier) ? JSON.parse(readFileSync(baseFichier, "utf8")) : {};
if (maj) { writeFileSync(baseFichier, JSON.stringify({ ...base, boites: fautes.length }, null, 2) + "\n"); console.log("base réécrite : boites =", fautes.length); process.exit(0); }
const max = base.boites ?? 0;
console.log(`${fautes.length <= max ? "OK   " : "ÉCHEC"} boîtes : ${pages} pages, ${fautes.length} enfant(s) de main hors boîte, base ${max} ; boîtes connues : ${[...permises].sort().join(", ")}`);
if (fautes.length > max || detail) fautes.forEach((x) => console.log(`       - ${x}`));
process.exit(fautes.length > max ? 1 : 0);
