import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, ligne } from "./repentir-releve.mjs";
import { lire } from "./repentir-compte.mjs";

test("lit motif, famille et composant", () => {
  assert.deepEqual(analyser("[x] titre\n\nRepentir : densite [regard] (carte)\n"), { motif: "densite", famille: "regard", composant: "carte" });
});
test("famille technique par défaut, composant facultatif", () => {
  assert.deepEqual(analyser("Repentir : lien-casse"), { motif: "lien-casse", famille: "technique", composant: "inconnu" });
});
test("sans mention, rien", () => { assert.equal(analyser("Choix : rien"), null); });
test("la ligne produite se relit par le compteur", () => {
  const l = ligne({ date: "2026-12-19", famille: "regard", depot: "lowdit-kit", sha: "abc1234", composant: "carte", motif: "densite" });
  assert.equal(lire(l)[0].motif, "densite"); assert.equal(lire(l)[0].corrige, "abc1234");
});
