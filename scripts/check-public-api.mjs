#!/usr/bin/env node
/**
 * Contrôle de l'API publique d'un module Lowdit (contract/api.json).
 *
 *   node scripts/check-public-api.mjs [dossier-du-module]
 *
 * Échoue si :
 *  - un gabarit, partial ou bloc public a disparu sans être déclaré « removed »
 *    (et mentionné au CHANGELOG) ;
 *  - un partial existe sans être classé public ou interne (choix explicite) ;
 *  - une clé [params.lowdit] publique n'est plus lue nulle part ;
 *  - un élément déprécié n'émet pas son warning ou manque au CHANGELOG.
 * Politique : lowtech-dev-method/docs/TAGS-MODULES-HUGO.md
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..");
const contract = JSON.parse(readFileSync(join(root, "contract/api.json"), "utf8"));
const changelogPath = join(root, "CHANGELOG.md");
const changelog = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : "";
const layouts = join(root, "layouts");
const partialsDir = join(layouts, "_partials");

const errors = [];
const fail = (msg) => errors.push(msg);

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
      })
    : [];

const templates = walk(layouts).filter((f) => f.endsWith(".html"));
const source = templates.map((f) => readFileSync(f, "utf8")).join("\n");

// 1. Gabarits publics
for (const layout of contract.layouts ?? []) {
  if (!existsSync(join(layouts, layout))) fail(`gabarit public absent : layouts/${layout}`);
}

// 2. Blocs du gabarit de base
const baseof = join(layouts, "_default/baseof.html");
if (contract.blocks?.length) {
  const html = existsSync(baseof) ? readFileSync(baseof, "utf8") : "";
  for (const block of contract.blocks) {
    if (!html.includes(`block "${block}"`)) fail(`bloc public absent du baseof : ${block}`);
  }
}

// 3. Partials : publics présents, et tout partial classé
const declared = new Set([...(contract.partials ?? []), ...(contract.internal ?? [])]);
for (const name of contract.partials ?? []) {
  if (!existsSync(join(partialsDir, `${name}.html`))) {
    fail(`partial public absent : ${name} — le déclarer « removed » avec une entrée « Cassé » au CHANGELOG`);
  }
}
for (const file of walk(partialsDir).filter((f) => f.endsWith(".html"))) {
  const name = relative(partialsDir, file).replace(/\.html$/, "");
  if (!declared.has(name)) fail(`partial non classé (public ou internal) : ${name}`);
}

// 4. Clés [params.lowdit] encore lues
for (const key of contract.params ?? []) {
  const read = new RegExp(`(Params\\.lowdit\\.${key}\\b|\\.${key}\\b|"${key}")`);
  if (!read.test(source)) fail(`clé [params.lowdit] publique plus lue : ${key}`);
}

// 5. Dépréciations : warning émis + CHANGELOG
for (const dep of contract.deprecated ?? []) {
  const file = join(root, dep.file);
  const body = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (!body.includes(`"id" "${dep.id}"`)) fail(`déprécié sans warning : ${dep.old} (${dep.file})`);
  if (!changelog.includes(`lowdit-${dep.id}`)) fail(`déprécié absent du CHANGELOG : lowdit-${dep.id}`);
}

// 6. Retraits : annoncés au CHANGELOG, et vraiment retirés
for (const gone of contract.removed ?? []) {
  if (!changelog.includes(gone.name)) fail(`retrait absent du CHANGELOG (« Cassé ») : ${gone.name}`);
  if (existsSync(join(partialsDir, `${gone.name}.html`))) fail(`déclaré retiré mais encore présent : ${gone.name}`);
}

// 7. Couches CSS (K5) : l'ordre du contrat est celui de l'assemblage, et
//    chaque feuille de la table est rangée dans une couche déclarée.
if (contract.layers) {
  const sheetsFile = join(partialsDir, "lowdit/css-sheets.html");
  const sheets = existsSync(sheetsFile) ? readFileSync(sheetsFile, "utf8") : "";
  const order = contract.layers.order ?? [];
  const m = sheets.match(/\$order := "([^"]+)"/);
  if (!m || m[1].split(/\s*,\s*/).join(",") !== order.join(",")) {
    fail(`ordre des couches : contract/api.json (${order.join(", ")}) ≠ lowdit/css-sheets (${m ? m[1] : "absent"})`);
  }
  for (const [sheet, layer] of Object.entries(contract.layers.sheets ?? {})) {
    if (!order.includes(layer)) fail(`couche inconnue pour ${sheet} : ${layer}`);
    if (!sheets.includes(`"${sheet}" "${layer}"`) && !sheet.includes("*") && !sheet.startsWith("["))
      fail(`feuille ${sheet} : couche ${layer} absente de la table de lowdit/css-sheets`);
  }
}

// 8. Régions (K6) : liste fermée, identique dans le contrat et dans le code
//    (lowdit/regions) ; chaque région est posée par un gabarit de la coque.
if (contract.regions) {
  const names = contract.regions.names ?? [];
  for (const r of names) {
    if (!/^[a-z][a-z-]*$/.test(r)) fail(`nom de région invalide : ${r}`);
  }
  const regionsFile = join(partialsDir, "lowdit/regions.html");
  const m = existsSync(regionsFile) && readFileSync(regionsFile, "utf8").match(/return slice ((?:"[^"]+"\s*)+)/);
  const code = m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
  if (code.join(",") !== names.join(",")) {
    fail(`régions : contract/api.json (${names.join(", ")}) ≠ lowdit/regions (${code.join(", ") || "absent"})`);
  }
  for (const r of names) {
    if (!source.includes(`"name" "${r}"`)) fail(`région ${r} posée par aucun gabarit (lowdit/region)`);
  }
}

// 9. Ponts dépréciés sans warning (lowtus gelé) : toujours présents,
//    annoncés au CHANGELOG (« Déprécié »).
for (const b of contract.bridges ?? []) {
  const present = b.kind === "param"
    ? (contract.params ?? []).includes(b.name)
    : existsSync(join(partialsDir, `${b.name}.html`));
  if (!present) fail(`pont déclaré mais absent : ${b.name} — le passer en « removed »`);
  if (!changelog.includes(b.name)) fail(`pont absent du CHANGELOG (« Déprécié ») : ${b.name}`);
}

// 10. Réglages CSS publics (variables) : chacun est encore lu par une feuille.
{
  const css = walk(join(root, "assets")).filter((f) => f.endsWith(".css")).map((f) => readFileSync(f, "utf8")).join("\n");
  const vars = contract.variables ?? {};
  for (const v of (Array.isArray(vars) ? vars : Object.keys(vars)).filter((k) => k.startsWith("--"))) {
    if (!css.includes(`var(${v}`)) fail(`réglage CSS public plus lu : ${v} — le retirer du contrat (« Cassé » au CHANGELOG)`);
  }
}

// 11. Feuilles et règles dépréciées (layers.deprecatedSheets / deprecatedRules) :
//     présentes tant qu'elles sont listées, marquées dans leur fichier, au CHANGELOG.
for (const [sheet, d] of Object.entries(contract.layers?.deprecatedSheets ?? {})) {
  if (sheet.startsWith("$")) continue;
  const file = join(root, "assets/css", `${sheet}.css`);
  if (!existsSync(file)) { fail(`feuille dépréciée absente : ${sheet} — la retirer de deprecatedSheets (« Cassé » au CHANGELOG)`); continue; }
  if (!/DÉPRÉCIÉ|Pont déprécié/.test(readFileSync(file, "utf8").slice(0, 600))) fail(`feuille dépréciée sans en-tête « DÉPRÉCIÉ » : ${sheet}`);
  if (!d.owner) fail(`feuille dépréciée sans propriétaire cible : ${sheet}`);
  if (!changelog.includes(sheet)) fail(`feuille dépréciée absente du CHANGELOG : ${sheet}`);
}
for (const r of contract.layers?.deprecatedRules ?? []) {
  const file = join(root, r.file);
  const body = existsSync(file) ? readFileSync(file, "utf8") : "";
  const at = body.indexOf(`${r.selector} {`);
  if (at < 0) { fail(`règle dépréciée absente : ${r.selector} (${r.file}) — la retirer de deprecatedRules`); continue; }
  if (!body.slice(Math.max(0, at - 400), at).includes("DÉPRÉCIÉ")) fail(`règle dépréciée sans commentaire « DÉPRÉCIÉ » : ${r.selector}`);
  if (!changelog.includes(r.selector)) fail(`règle dépréciée absente du CHANGELOG : ${r.selector}`);
}

// 12. Conditions des feuilles (modules.feuilles.quand) : la liste du contrat
//     est celle que lowdit/feuille-quand connaît ($known), ni plus ni moins ;
//     chaque clé d'une entrée feuilles[] du contrat est lue par le code.
const quand = contract.modules?.feuilles?.quand;
if (quand) {
  const fq = join(partialsDir, "lowdit/feuille-quand.html");
  const m = existsSync(fq) && readFileSync(fq, "utf8").match(/\$known := slice ([^}]*)/);
  const known = m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
  const listed = Object.keys(quand).filter((k) => !k.startsWith("$"));
  for (const k of listed) if (!known.includes(k)) fail(`condition « quand.${k} » au contrat, inconnue de lowdit/feuille-quand`);
  for (const k of known) if (!listed.includes(k)) fail(`condition « quand.${k} » connue du code, absente du contrat (modules.feuilles.quand)`);
  for (const key of Object.keys(contract.modules?.keys ?? {})) {
    const f = key.match(/^feuilles\[\]\.(.+)$/)?.[1];
    if (f && !source.includes(`"${f}"`) && !source.includes(`.${f}`)) fail(`clé « ${key} » au contrat, lue nulle part dans les gabarits`);
  }
}

if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log(`check-public-api: OK (${relative(process.cwd(), root) || "."} — ${(contract.partials ?? []).length} partials, ${(contract.params ?? []).length} clés)`);
