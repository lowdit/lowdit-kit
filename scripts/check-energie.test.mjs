import test from "node:test";
import assert from "node:assert/strict";
import { mesurer, juger } from "./check-energie.mjs";

const page = (energie, corps) => `<html><body class="lowdit" data-energie="${energie}"><main>${corps}</main></body></html>`;
const accueil = `
  <header class="manchette"><div><h1>Titre</h1></div><div><p>Texte</p></div>
    <div data-signe="vagues" aria-hidden="true" data-mouvement="monter"><svg></svg></div></header>
  <section class="aplat" data-surface="nuit"><ol class="suite" data-mouvement="tracer"><li>a</li></ol></section>
  <div class="feature-grid"><article><div class="plateau" data-mouvement="soulever"></div></article>
  <article><div class="plateau" data-mouvement="soulever"></div></article></div>
  <a href="/" data-mouvement="avancer">Lire <span aria-hidden="true">→</span></a>`;

test("l'accueil d'affiche tient ses plafonds", () => {
  const m = mesurer(page("affiche", accueil));
  assert.deepEqual([m.surfaces, m.signes, m.mouvements, m.manchettes], [1, 1, 2, 1]);
  assert.deepEqual(juger(m), []);
});

test("les réponses au survol ne comptent pas comme mouvements autonomes", () => {
  assert.equal(mesurer(page("affiche", accueil)).reponses, 3);
});

test("la bande garde ses réglages surface et accent, qui ne sont pas des surfaces", () => {
  assert.equal(mesurer(page("calme", '<div class="bande" data-surface="accent"></div>')).surfaces, 0);
});

test("une page calme qui emploie un geste est refusée", () => {
  assert.match(juger(mesurer(page("calme", accueil))).join("\n"), /page calme/);
});

test("une page vive n'a pas de manchette ni deux mouvements autonomes", () => {
  const f = juger(mesurer(page("vive", accueil))).join("\n");
  assert.match(f, /manchettes : 1 pour 0 au plus/);
  assert.match(f, /mouvements : 2 pour 1 au plus/);
});

test("trois mouvements autonomes dépassent l'affiche", () => {
  const m = mesurer(page("affiche", accueil + '<p data-mouvement="monter tracer"></p><div data-signe="vagues"></div><div data-signe="vagues"></div>'));
  assert.match(juger(m).join("\n"), /signes : 3 pour 2 au plus/);
});

test("un mouvement inconnu est refusé", () => {
  assert.match(juger(mesurer(page("affiche", '<p data-mouvement="tourner"></p>'))).join("\n"), /mouvement inconnu « tourner »/);
});

test("une page sans data-energie n'est pas jugée", () => {
  assert.deepEqual(juger(mesurer("<html><body><main><p data-mouvement=\"tourner\"></p></main></body></html>")), []);
});
