#!/usr/bin/env node
/**
 * Contrôle minimal du contrat composant v2-04 (tokens attendus dans le CSS).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const buttons = readFileSync(join(root, "assets/css/components/buttons.css"), "utf8");
const nav = readFileSync(join(root, "assets/css/components/navigation.css"), "utf8");

const checks = [
  [buttons, "--lowdit-color-action"],
  [buttons, "--lowdit-color-line-control"],
  [buttons, "--lowdit-color-focus"],
  [buttons, "@media (hover: hover)"],
  [buttons, "border-color: var(--lowdit-color-action)"],
  [nav, "aria-current"],
  [nav, "text-decoration: underline"],
];

// Un nom de balise ne se pose pas avec `<{{ $x }}>` : Hugo échappe le « < » et affiche « &lt;h3> »
// (trouvé par la recette du 2026-12-11). Le niveau de titre passe par printf + safeHTML.
const accordion = readFileSync(join(root, "layouts/_partials/components/accordion.html"), "utf8");
const balisesDynamiques = /<\/?\{\{/.test(accordion.replace(/\{\{-?\s*\/\*[\s\S]*?\*\/\s*-?\}\}/g, ""));

let failed = 0;
if (balisesDynamiques) {
  console.error("accordion.html : nom de balise dynamique `<{{ … }}>` (échappé par Hugo) : utiliser printf + safeHTML");
  failed++;
}
for (const [css, needle] of checks) {
  if (!css.includes(needle)) {
    console.error(`MISSING in contract: ${needle}`);
    failed++;
  }
}

if (failed) {
  process.exit(1);
}
console.log("Contrat composant v2-04 OK.");
process.exit(0);
