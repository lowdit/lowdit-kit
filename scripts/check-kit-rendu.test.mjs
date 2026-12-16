import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./lib/yaml-mini.mjs";

const ici = dirname(fileURLToPath(import.meta.url));
const { cas } = parseYaml(readFileSync(join(ici, "fixtures/rendu/cas.yaml"), "utf8"));
const intentions = (n) => readFileSync(join(ici, "fixtures/intentions", `${n}.yaml`), "utf8");

test("cas de rendu : identifiants uniques, contrôle connu, page et largeur posées", () => {
  const ids = cas.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of cas) {
    assert.ok(["recouvrement", "ecart-intentions", "teinte", "rythme", "demo-unique", "apercu-cadre", "menu", "accueil"].includes(c.controle), `${c.id} : contrôle ${c.controle}`);
    assert.ok(String(c.page).startsWith("/"), `${c.id} : page`);
    assert.ok(Number.isFinite(Number(c.largeur)), `${c.id} : largeur`);
  }
});

test("cas de rendu : chaque intention nommée existe dans les fixtures", () => {
  for (const c of cas) for (const n of [c.intention, ...(c.intentions ?? [])].filter(Boolean)) assert.ok(intentions(n), `${c.id} : ${n}`);
});

test("cas de rendu : un écart d'intentions déclare ses deux seuils et au moins deux intentions", () => {
  for (const c of cas.filter((x) => x.controle === "ecart-intentions")) {
    assert.ok(c.intentions.length >= 2, c.id);
    assert.ok(c["ecart-hauteur-min-pct"] > 0 && c["ecart-interligne-min"] > 0, c.id);
  }
});
