import test from "node:test";
import assert from "node:assert/strict";
import { controler } from "./check-titres.mjs";

const page = (corps) => `<html><body>${corps}</body></html>`;

test("une page propre ne donne aucun écart", () => {
  assert.deepEqual(controler(page("<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>")).ecarts, []);
});
test("deux h1 et zéro h1 sont des écarts", () => {
  assert.match(controler(page("<h1>A</h1><h1>B</h1>")).ecarts[0], /2 h1/);
  assert.match(controler(page("<h2>A</h2>")).ecarts[0], /0 h1/);
});
test("un niveau sauté en descendant est un écart, remonter non", () => {
  assert.match(controler(page("<h1>A</h1><h3>B</h3>")).ecarts[0], /h1 → h3/);
  assert.deepEqual(controler(page("<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>")).ecarts, []);
});
test("un titre vide est un écart ; script et template sont ignorés", () => {
  assert.ok(controler(page("<h1>A</h1><h2></h2>")).ecarts.some((e) => /vide/.test(e)));
  assert.deepEqual(controler(page("<h1>A</h1><script>'<h1>x</h1>'</script><template><h4>y</h4></template>")).ecarts, []);
});
test("une redirection est ignorée", () => {
  assert.equal(controler('<meta http-equiv="refresh" content="0">').redirection, true);
});
