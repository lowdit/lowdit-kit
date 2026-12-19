import { test } from "node:test";
import assert from "node:assert/strict";
import { lire, compter } from "./repentir-compte.mjs";

const y = `repentirs:
  - { date: 2026-12-01, depot: k, corrige: a1, composant: c, motif: lien-casse, regle: null }
  - { date: 2026-12-02, depot: k, corrige: a2, composant: c, motif: lien-casse, regle: null }
  - { date: 2026-12-03, depot: k, corrige: a3, composant: c, motif: lien-casse, regle: null }
  - { date: 2026-12-03, depot: k, corrige: a4, composant: c, motif: focus, regle: a11y.focus-visible }
`;
test("un motif répété 3 fois sans règle est candidat", () => {
  const r = compter(lire(y), new Set(["a11y.focus-visible"]));
  assert.equal(r[0].motif, "lien-casse"); assert.equal(r[0].n, 3); assert.equal(r[0].candidat, true);
  assert.equal(r[1].candidat, false);
});
test("une règle citée qui n'existe pas est signalée", () => {
  const r = compter(lire(y), new Set());
  assert.deepEqual(r.find((m) => m.motif === "focus").inconnues, ["a11y.focus-visible"]);
});

test("un garde-fou existant hors regles.yaml retire le motif des candidats", () => {
  const z = `  - { famille: methode, corrige: x, motif: plans, regle: null, garde: "cap §8 : une étape" }\n`.repeat(3);
  const r = compter(lire(z), new Set());
  assert.equal(r[0].n, 3); assert.equal(r[0].candidat, false); assert.equal([...r[0].gardes][0], "cap §8 : une étape");
});
