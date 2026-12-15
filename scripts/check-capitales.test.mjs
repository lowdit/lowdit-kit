import test from "node:test";
import assert from "node:assert/strict";
import { ecarts } from "./check-capitales.mjs";

test("uppercase : refusé", () => {
  assert.equal(ecarts(".a { text-transform: uppercase; }").length, 1);
});
test("capitalize, none, lowercase : acceptés", () => {
  assert.deepEqual(ecarts(".a { text-transform: none; } .b { text-transform: capitalize; } .c { text-transform: lowercase; }"), []);
});
test("letter-spacing au-delà de 0.02em : refusé, repli de jeton compris", () => {
  assert.equal(ecarts(".a { letter-spacing: 0.06em; }").length, 1);
  assert.equal(ecarts(".a { letter-spacing: var(--lowdit-tracking-eyebrow, 0.06em); }").length, 1);
  assert.equal(ecarts(".a { letter-spacing: 1px; }").length, 1);
});
test("letter-spacing jusqu'à 0.02em, négatif, normal, jeton sans repli : acceptés", () => {
  assert.deepEqual(ecarts(".a { letter-spacing: 0.02em; } .b { letter-spacing: -0.02em; } .c { letter-spacing: normal; } .d { letter-spacing: 0; } .e { letter-spacing: var(--lowdit-tracking-tight, -0.01em); } .f { letter-spacing: var(--x); }"), []);
});
test("contexte déclaré : hors contrôle ; hors liste : refusé", () => {
  const ctx = [{ id: "touche", bloc: /^kbd$/ }];
  assert.deepEqual(ecarts("kbd { text-transform: uppercase; letter-spacing: 0.1em; }", "", ctx), []);
  assert.equal(ecarts(".a { text-transform: uppercase; }", "", ctx).length, 1);
});
test("commentaires ignorés", () => {
  assert.deepEqual(ecarts("/* .a { text-transform: uppercase; } */"), []);
});
