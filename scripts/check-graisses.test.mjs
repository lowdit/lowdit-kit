import test from "node:test";
import assert from "node:assert/strict";
import { ecarts } from "./check-graisses.mjs";

test("600, 500, 300, 800, 900 : refusés", () => {
  for (const w of [300, 500, 600, 800, 900]) assert.equal(ecarts(`.a { font-weight: ${w}; }`).length, 1, String(w));
});
test("bolder et lighter : refusés (relatifs)", () => {
  assert.equal(ecarts(".a { font-weight: bolder; }").length, 1);
  assert.equal(ecarts(".a { font-weight: lighter; }").length, 1);
});
test("400, 700, normal, bold, inherit : acceptés", () => {
  assert.deepEqual(ecarts(".a { font-weight: 400; } .b { font-weight: 700; } .c { font-weight: normal; } .d { font-weight: bold; } .e { font-weight: inherit; }"), []);
});
test("jeton : le repli est contrôlé, un var() sans repli passe", () => {
  assert.deepEqual(ecarts(".a { font-weight: var(--lowdit-card-title-weight, 700); } .b { font-weight: var(--x); }"), []);
  assert.equal(ecarts(".a { font-weight: var(--lowdit-button-font-weight, 600); }").length, 1);
});
test("jeton de graisse déclaré : contrôlé", () => {
  assert.equal(ecarts(":root { --lowdit-card-title-weight: 600; }").length, 1);
});
test("raccourci font : graisse contrôlée, taille et inherit non", () => {
  assert.equal(ecarts(".a { font: 600 1rem/1.5 serif; }").length, 1);
  assert.deepEqual(ecarts(".a { font: inherit; } .b { font: 700 1rem/1.5 serif; } .c { font: 100% serif; }"), []);
});
test("contexte déclaré (@font-face) : hors contrôle ; hors liste : refusé", () => {
  const ctx = [{ id: "face-police", bloc: /^@font-face$/ }];
  assert.deepEqual(ecarts("@font-face { font-family: X; font-weight: 300; }", "", ctx), []);
  assert.equal(ecarts(".a { font-weight: 300; }", "", ctx).length, 1);
});
test("commentaires ignorés", () => {
  assert.deepEqual(ecarts("/* .a { font-weight: 600; } */"), []);
});
