import test from "node:test";
import assert from "node:assert/strict";
import { construire, hugoAbsent } from "./lib/hugo-fixture.mjs";

// Étage d'expression, surfaces (décision du 2026-12-16) : une zone data-surface="<nom>" redéfinit des rôles
// pour ce qu'elle contient ; les paires de contraste.yaml dont les deux rôles sont redéfinis sont mesurées.
const opts = { skip: hugoAbsent };

test("la surface nuit de Lowdit redéfinit ses rôles et se peint", opts, () => {
  const { r, css, sortie } = construire(null);
  assert.equal(r.status, 0, sortie);
  const bloc = css.match(/\[data-surface=["']?nuit["']?\]\{([^}]*)\}/);
  assert.ok(bloc, "bloc [data-surface=nuit] absent du CSS");
  assert.match(bloc[1], /--lowdit-color-text:var\(--lowdit-cream\)/);
  assert.match(bloc[1], /--lowdit-color-accent:var\(--lowdit-turquoise\)/);
  assert.match(bloc[1], /background-color:var\(--lowdit-color-background\)/);
  assert.match(bloc[1], /color:var\(--lowdit-color-text\)/);
});

test("le rôle signature (dégradé) n'existe plus", opts, () => {
  const { r, css, sortie } = construire(null);
  assert.equal(r.status, 0, sortie);
  assert.doesNotMatch(css, /--lowdit-color-signature/);
});

test("un contraste qui échoue sur une surface arrête la construction", opts, () => {
  const { r, sortie } = construire('surfaces:\n  nuit:\n    text-muted: "#2A3B55"\n');
  assert.notEqual(r.status, 0);
  assert.match(sortie, /surface « nuit » : contraste text-muted \/ background = [\d.]+, sous 4\.5/);
});

test("une surface qui nomme un rôle inconnu arrête la construction", opts, () => {
  const { r, sortie } = construire('surfaces:\n  nuit:\n    texte: cream\n');
  assert.notEqual(r.status, 0);
  assert.match(sortie, /surface « nuit » : rôle « texte » inconnu/);
});

test("une valeur non mesurable sur une surface arrête la construction", opts, () => {
  const { r, sortie } = construire('surfaces:\n  nuit:\n    text: "color-mix(in srgb, white 90%, black)"\n');
  assert.notEqual(r.status, 0);
  assert.match(sortie, /surface « nuit » : paire text \/ background non mesurable/);
});
