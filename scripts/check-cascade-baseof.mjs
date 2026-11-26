#!/usr/bin/env node
/** Ordre de la cascade du kit (ITCSS : marque et jetons d'abord, utilitaires
 *  puis feuilles du site en dernier). La liste vit dans
 *  layouts/_partials/lowdit/css-sheets.html ; la coque charge deux feuilles
 *  assemblées : « base » dans lowdit/head.html, « page » après les accroches. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
let failed = 0;
const inOrder = (label, text, markers) => {
  let last = -1;
  for (const m of markers) {
    const idx = text.indexOf(m);
    if (idx < 0) { console.error(`${label} : marqueur absent ${m}`); failed++; continue; }
    if (idx < last) { console.error(`${label} : ${m} avant le marqueur précédent`); failed++; }
    last = idx;
  }
};
const sheets = read("layouts/_partials/lowdit/css-sheets.html");
inOrder("css-sheets (feuilles)", sheets, ['"fonts"', '"marque"', '"rythme"', '"tokens/layout"', '"overgo/reset"', '"overgo/prose"', '"lowdit-system"', '"lowdit-shell"', '"components/forms"', '"product-doc"', '"zones"', '"utils"', "site.Params.lowdit.styles"]);
inOrder("css-sheets (groupes)", sheets, ['"base" (slice "fonts" "tokens" "overgo" "compositions")', '"page" (slice "system" "model" "shell" "site")']);
inOrder("head", read("layouts/_partials/lowdit/head.html"), ['lowdit/favicon.html', '"which" "base"']);
inOrder("baseof", read("layouts/_default/baseof.html"), ['partial "lowdit/head.html"', 'partial "lowdit/hooks/head.html"', '"which" "page"', 'block "head"']);
if (failed) process.exit(1);
console.log("check-cascade-baseof: OK");
