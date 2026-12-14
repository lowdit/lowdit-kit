#!/usr/bin/env node
/* Contrôle de la composition .columns (colonnes selon le nombre d'éléments).
 * Construit une page d'essai avec compositions.css, la fait lire par Chrome et compare le
 * nombre de colonnes réellement calculé au tableau attendu.
 *   node scripts/check-colonnes.mjs      (code 77 si aucun Chrome : IGNORÉ)
 * Règle : css.structure-avant-classe (le nombre d'enfants décide), css.echelle-fermee. */
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(racine, "assets/css/compositions.css"), "utf8");
const chromes = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
].filter(Boolean);
const chrome = chromes.find((c) => existsSync(c));
if (!chrome) { console.log("colonnes : IGNORÉ (aucun Chrome)"); process.exit(77); }

// Attendu à 1000 px de large (boîte large) : nombre d'enfants → colonnes.
const attendu = { 1: 1, 2: 2, 3: 3, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4, 9: 3, 10: 3, 12: 3 };
// Attendu dans une boîte étroite (280 px) : une seule colonne, quel que soit le nombre.
const attenduEtroit = { 2: 1, 3: 1, 6: 1 };

const cas = [];
for (const [n, c] of Object.entries(attendu)) cas.push({ n: +n, w: 1000, c });
for (const [n, c] of Object.entries(attenduEtroit)) cas.push({ n: +n, w: 280, c });

const corps = cas.map((x, i) =>
  `<div style="width:${x.w}px"><div class="columns" id="k${i}">${"<p>x</p>".repeat(x.n)}</div></div>`).join("");
const html = `<!doctype html><meta charset="utf-8"><style>:root{--lowdit-space-4:1rem}body{margin:0}p{margin:0}${css}</style>
${corps}<pre id="out"></pre><script>
const r=[...document.querySelectorAll('.columns')].map(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);
document.getElementById('out').textContent='RESULT'+JSON.stringify(r)+'END';</script>`;
const dossier = mkdtempSync(join(tmpdir(), "colonnes-"));
const page = join(dossier, "essai.html");
writeFileSync(page, html);
const run = spawnSync(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=1100,900",
  "--virtual-time-budget=2000", "--dump-dom", "file://" + page], { encoding: "utf8", timeout: 30000 });
const m = /RESULT(\[[^\]]*\])END/.exec(run.stdout || "");
if (!m) { console.log("colonnes : ROUGE (aucun résultat lu)", (run.stderr || "").slice(0, 200)); process.exit(1); }
const mesure = JSON.parse(m[1]);
let rouge = 0;
cas.forEach((x, i) => {
  const ok = mesure[i] === x.c;
  if (!ok) rouge++;
  console.log(`${ok ? "OK   " : "ROUGE"} ${x.n} élément(s), boîte ${x.w}px : ${mesure[i]} colonne(s), attendu ${x.c}`);
});
console.log(rouge ? `colonnes : ${rouge} écart(s)` : `colonnes : OK (${cas.length} cas, ${chrome})`);
process.exit(rouge ? 1 : 0);
