#!/usr/bin/env node
/** Vérifie l’ordre des couches dans layouts/_default/baseof.html du kit (ITCSS : utilitaires en dernier, puis feuilles du site) */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "layouts/_default/baseof.html"), "utf8");

const markers = [
  "lowdit/head.html",
  "view-styles",
  // Entrées de la boucle range slice : guillemets inclus pour ne pas
  // confondre avec le commentaire qui la précède.
  '"lowdit-shell"',
  '"components/forms"',
  '"product-doc"',
  '"zones"',
  '"utils"',
  "site.Params.lowdit.styles",
];

let last = -1;
let failed = 0;
for (const m of markers) {
  const idx = html.indexOf(m);
  if (idx < 0) {
    console.error(`MISSING marker in baseof: ${m}`);
    failed++;
    continue;
  }
  if (idx < last) {
    console.error(`Ordre cascade: ${m} avant le marqueur précédent`);
    failed++;
  }
  last = idx;
}

if (failed) process.exit(1);
console.log("check-cascade-baseof: OK");