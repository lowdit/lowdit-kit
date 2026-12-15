import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { deriver, lireTable } from "./intention-vers-jetons.mjs";
import { evalPx } from "./lib/fluid.mjs";

// BR2/charte, partie C : une seule densité. L'axe `densite` des intentions règle `space-unit` ; l'écart des compositions
// (--lowdit-composition-gap) en dérive, sans échelle parallèle calm|balanced|dense|immersive.
const KIT = resolve(new URL("..", import.meta.url).pathname);
const layout = readFileSync(join(KIT, "assets/css/tokens/layout.css"), "utf8");

test("l'échelle --lowdit-composition-gap-calm|balanced|dense|immersive n'existe plus", () => {
  assert.doesNotMatch(layout, /--lowdit-composition-gap-(calm|balanced|dense|immersive)/);
});

test("--lowdit-composition-gap dérive du pas d'espace, donc de space-unit", () => {
  const m = layout.match(/--lowdit-composition-gap:\s*var\(--lowdit-space-(\d)\)/);
  assert.ok(m, "--lowdit-composition-gap doit lire un pas --lowdit-space-N");
  assert.match(layout, new RegExp(`--lowdit-space-${m[1]}:\\s*calc\\(var\\(--lowdit-space-unit\\)`));
});

test("l'écart des compositions croît avec la densité de l'intention (dense < normale < aérée)", () => {
  const table = lireTable();
  const [, large] = table["ecran-px"];
  const ecart = (densite) => {
    const { rythme } = deriver({ intention: { titrage: "sobre", densite, mesure: "standard", forme: "douce" } }, null, table);
    return 4 * evalPx(rythme["space-unit"], large); // --lowdit-space-4 = 4 unités
  };
  assert.ok(ecart("dense") < ecart("normale") && ecart("normale") < ecart("aeree"));
});

test("contract/api.json ne déclare aucune variante de l'écart", () => {
  assert.doesNotMatch(readFileSync(join(KIT, "contract/api.json"), "utf8"), /composition-gap-(calm|balanced|dense|immersive)/);
});
