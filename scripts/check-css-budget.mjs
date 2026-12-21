// check-css-budget — budget CSS par page d'un site construit (plan Brand,
// « Budgets ») : nombre de feuilles liées et poids total non compressé.
// Cible : 60 Ko et 3 feuilles. Les dépassements sont écrits dans
// scripts/css-budget.json (plafond par site, qui ne peut que baisser).
//
// Aplatissement des couches (D2, 2026-12-21) : aucune feuille liée ne contient `@layer` ; sortie 1 sinon.
//
// Usage : node scripts/check-css-budget.mjs <dossier-public> <nom-du-site> [--report]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [dir, site, flag] = process.argv.slice(2);
if (!dir || !site) { console.error("usage : check-css-budget.mjs <public> <site> [--report]"); process.exit(2); }
const budgets = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "css-budget.json"), "utf8"));
const cap = { ...budgets.default, ...(budgets.sites[site] || {}) };

const pages = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n); const s = statSync(p);
  return s.isDirectory() ? pages(p) : n.endsWith(".html") ? [p] : [];
});
let worst = { kb: 0, sheets: 0, page: "" }, worstSheets = { kb: 0, sheets: 0, page: "" };
const layered = new Set();
for (const p of pages(dir)) {
  const html = readFileSync(p, "utf8");
  if (/http-equiv="?refresh/i.test(html)) continue; // alias
  const hrefs = [...html.matchAll(/<link[^>]+rel="?stylesheet"?[^>]*href="?([^" >]+)/g)].map((m) => m[1]);
  let bytes = 0;
  for (const h of hrefs) {
    if (/^https?:/.test(h)) continue;
    const f = join(dir, h.replace(/^\//, "").split("?")[0]);
    if (existsSync(f)) {
      bytes += statSync(f).size;
      if (/@layer\b/.test(readFileSync(f, "utf8"))) layered.add(h);
    }
  }
  const kb = Math.round(bytes / 1024);
  const row = { kb, sheets: hrefs.length, page: p.slice(dir.length) };
  if (kb > worst.kb) worst = row;
  if (hrefs.length > worstSheets.sheets) worstSheets = row;
}
const line = `check-css-budget ${site} : max ${worst.kb} Ko non compressés (${worst.page}), max ${worstSheets.sheets} feuilles (${worstSheets.page}) — plafond ${cap.kb} Ko non compressés, ${cap.sheets} feuilles ; périmètre : feuilles CSS liées de chaque page du build ${site}`;
if (layered.size && flag !== "--report") { console.error(`check-css-budget ${site} : @layer dans une feuille servie (couches aplaties, D2) : ${[...layered].join(", ")}`); process.exit(1); }
if (flag === "--report") { console.log(line); process.exit(0); }
if (worst.kb > cap.kb || worstSheets.sheets > cap.sheets) { console.error(line); process.exit(1); }
console.log(line);
