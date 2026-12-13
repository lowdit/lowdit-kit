import test from "node:test";
import assert from "node:assert/strict";
import { ecarts } from "./check-bordure-arrondie.mjs";

test("côté seul sur coin arrondi : refusé", () => {
  assert.equal(ecarts(".a { border-radius: 8px; border-left: 4px solid var(--lowdit-color-accent); }").length, 1);
});
test("bordure entière de couleur d'accent sur coin arrondi : refusée", () => {
  assert.equal(ecarts(".a { border-radius: var(--lowdit-radius-md); border: 2px solid var(--lowdit-color-action); }").length, 1);
});
test("bordure entière neutre sur coin arrondi : acceptée", () => {
  assert.deepEqual(ecarts(".a { border-radius: var(--lowdit-radius-md); border: 1px solid var(--lowdit-color-line); }"), []);
});
test("coins droits : acceptés, même avec une barre de couleur", () => {
  assert.deepEqual(ecarts(".a { border-radius: 0; border-left: 4px solid var(--lowdit-color-accent); }"), []);
  assert.deepEqual(ecarts(".b { border-left: 4px solid var(--lowdit-color-accent); }"), []);
});
test("commentaires ignorés", () => {
  assert.deepEqual(ecarts("/* .a { border-radius: 8px; border-left: 1px solid red; } */"), []);
});
test("mélange de rôles neutres : accepté", () => {
  assert.deepEqual(ecarts(".a { border-radius: 8px; border: 1px solid color-mix(in srgb, var(--lowdit-color-text) 12%, transparent); }"), []);
});
test("mélange avec l'accent : refusé", () => {
  assert.equal(ecarts(".a { border-radius: 8px; border: 1px solid color-mix(in srgb, var(--lowdit-color-accent) 40%, transparent); }").length, 1);
});
