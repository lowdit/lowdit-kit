import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Chaque règle de check-regles-composition est vue rouge sur une feuille fautive, et verte sur une feuille propre.
const script = join(dirname(fileURLToPath(import.meta.url)), "check-regles-composition.mjs");
function lancer(feuilles) {
  const racine = mkdtempSync(join(tmpdir(), "regles-compo-"));
  for (const [chemin, css] of Object.entries(feuilles)) {
    mkdirSync(dirname(join(racine, "assets/css", chemin)), { recursive: true });
    writeFileSync(join(racine, "assets/css", chemin), css);
  }
  const r = spawnSync("node", [script, "--racine", racine], { encoding: "utf8" });
  rmSync(racine, { recursive: true, force: true });
  return r;
}
const propre = { "components/card.css": ".lowdit-card { margin: 0; display: grid; gap: var(--lowdit-space-3); --lowdit-card-surface: white; }\n:root { --lowdit-space-9: 3rem; }" };

test("feuille propre : verte", () => assert.equal(lancer(propre).status, 0, lancer(propre).stdout));
const fautes = {
  "espace-parent": { "components/card.css": ".lowdit-card { margin-block: 1rem; }" },
  "doublon (même déclaration deux fois)": { "components/card.css": ".lowdit-card { padding: 1rem; display: grid; padding: 1rem; }" },
  "doublon (même règle dans deux feuilles)": { "components/card.css": ".lowdit-card .x { color: red; }", "doc.css": ".lowdit-card .x { color: red; }" },
  "surcharge (variable mal nommée)": { "components/card.css": ".lowdit-card { --couleur: red; }" },
  "surcharge (pas de l'échelle posé dans une zone)": { "compositions.css": ".bande { --lowdit-space-4: 9rem; }" },
};
for (const [nom, feuilles] of Object.entries(fautes))
  test(`${nom} : rouge`, () => { const r = lancer(feuilles); assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /ÉCHEC/); });
