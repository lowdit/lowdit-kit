import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { construire, hugoAbsent, KIT } from "./lib/hugo-fixture.mjs";

// BR2/charte, partie B : le thème sombre est PRÉPARÉ :
// un rôle vaut une valeur ou une paire { clair, sombre } rendue par light-dark(). Aucun thème sombre livré.
const duo = readFileSync(join(KIT, "scripts/fixtures/marques/duo.yaml"), "utf8");
const opts = { skip: hugoAbsent };

test("sans paire : color-scheme: light et aucun light-dark()", opts, () => {
  const { r, css } = construire(null);
  assert.equal(r.status, 0, r.stderr);
  assert.match(css, /color-scheme:light;/);
  assert.doesNotMatch(css, /color-scheme:light dark/);
  assert.doesNotMatch(css, /light-dark\(/);
});

test("avec des paires : light-dark() et color-scheme: light dark", opts, () => {
  const { r, css, sortie } = construire(duo);
  assert.equal(r.status, 0, sortie);
  assert.match(css, /color-scheme:light dark;/);
  assert.match(css, /--lowdit-color-text:light-dark\(var\(--lowdit-night\),\s*var\(--lowdit-brume\)\)/i);
  assert.match(css, /--lowdit-color-text-muted:light-dark\(#4a5c75,\s*#B8C4D6\)/i);
});

test("une paire incomplète (sans sombre) arrête la construction", opts, () => {
  const { r, sortie } = construire('roles:\n  accent: { clair: violet }\n');
  assert.notEqual(r.status, 0);
  assert.match(sortie, /rôle « accent » en paire : clair et sombre sont requis/);
});

test("un contraste qui échoue en sombre arrête la construction", opts, () => {
  const { r, sortie } = construire(duo.replace('text-subtle: { clair: neutral-700, sombre: "#A3B0C4" }', 'text-subtle: { clair: neutral-700, sombre: "#222222" }'));
  assert.notEqual(r.status, 0);
  assert.match(sortie, /contraste text-subtle \/ background \(sombre\) = [\d.]+, sous 4\.5/);
});

test("un rôle simple dont la valeur claire échoue sur le fond sombre est refusé", opts, () => {
  const { r, sortie } = construire(duo.replace(/  success: \{[^\n]*\n/, '  success: "#1a7a52"\n'));
  assert.notEqual(r.status, 0);
  assert.match(sortie, /contraste success \/ surface \(sombre\)/);
});
