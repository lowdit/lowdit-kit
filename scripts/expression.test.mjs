import test from "node:test";
import assert from "node:assert/strict";
import { construire, hugoAbsent } from "./lib/hugo-fixture.mjs";

// Étage d'expression (décision du 2026-12-16) : l'énergie de la page décide des feuilles chargées ;
// le signe est une forme de la marque, décorative, en liste fermée.
const opts = { skip: hugoAbsent };
const feuillesDe = (html) => [...html.matchAll(/href="(\/css\/[^"]+\.css)"/g)].map((m) => m[1]);

test("une page calme ne charge ni gestes ni mouvements ; une page d'affiche les charge", opts, () => {
  const b = construire(null, { "vitrine.md": "---\ntitle: V\nenergie: affiche\n---\nx\n" });
  assert.equal(b.r.status, 0, b.sortie);
  const calme = b.lire("index.html"), affiche = b.lire("vitrine/index.html");
  assert.match(calme, /data-energie="calme"/);
  assert.match(affiche, /data-energie="affiche"/);
  const css = (html) => feuillesDe(html).map((h) => b.lire(h.slice(1))).join("\n");
  assert.doesNotMatch(css(calme), /\.manchette|lowdit-monter/);
  assert.match(css(affiche), /\.manchette/);
  assert.match(css(affiche), /lowdit-monter/);
});

test("une énergie inconnue arrête la construction", opts, () => {
  const { r, sortie } = construire(null, { "x.md": "---\ntitle: X\nenergie: folle\n---\nx\n" });
  assert.notEqual(r.status, 0);
  assert.match(sortie, /energie « folle » inconnue/);
});

test("le geste habits génère une zone par marque montrée, sur la seule page qui la demande", opts, () => {
  const b = construire(null, { "h.md": "---\ntitle: H\nenergie: affiche\naccueil:\n  habits:\n    marques: [lowdit, terre]\n---\nx\n" });
  assert.equal(b.r.status, 0, b.sortie);
  const css = (html) => feuillesDe(html).map((h) => b.lire(h.slice(1))).join("\n");
  const h = css(b.lire("h/index.html"));
  assert.match(h, /\[data-marque=["']?terre["']?\]\{[^}]*--lowdit-color-accent:var\(--lowdit-brique\)/);
  assert.match(h, /\[data-marque=["']?terre["']?\]\{[^}]*--lowdit-radius-lg:4px/);
  assert.match(h, /\[data-marque=["']?lowdit["']?\]\{background-color/);
  assert.doesNotMatch(css(b.lire("index.html")), /data-marque/);
});

test("un habit qui nomme une marque inconnue arrête la construction", opts, () => {
  const { r, sortie } = construire(null, { "h.md": "---\ntitle: H\nenergie: affiche\naccueil:\n  habits:\n    marques: [lune]\n---\nx\n" });
  assert.notEqual(r.status, 0);
  assert.match(sortie, /marque « lune » inconnue/);
});
