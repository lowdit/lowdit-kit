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

// Expression par marque (décision du 2026-12-18) : signes et plafond d'énergie viennent de la marque active.
const marqueVive = "expression:\n  signes: [vagues]\n  energie: vive\n";
const affiche = "---\ntitle: V\nenergie: affiche\n---\nx\n";

test("une page d'affiche sous une marque plafonnée à vive arrête la construction, en nommant page, énergie et plafond", opts, () => {
  const { r, sortie } = construire("nom: Sobre\n" + marqueVive, { "vitrine.md": affiche });
  assert.notEqual(r.status, 0);
  assert.match(sortie, /vitrine\/.*énergie « affiche » au-dessus du plafond « vive » de la marque « Sobre »/);
});

test("la même page passe sous une marque plafonnée à affiche, et une page vive passe sous vive", opts, () => {
  const a = construire("nom: Large\nexpression:\n  signes: [vagues]\n  energie: affiche\n", { "vitrine.md": affiche });
  assert.equal(a.r.status, 0, a.sortie);
  const v = construire("nom: Sobre\n" + marqueVive, { "rubrique.md": "---\ntitle: R\nenergie: vive\n---\nx\n" });
  assert.equal(v.r.status, 0, v.sortie);
});

test("un plafond inconnu arrête la construction", opts, () => {
  const { r, sortie } = construire("nom: Folle\nexpression:\n  energie: folle\n", {});
  assert.notEqual(r.status, 0);
  assert.match(sortie, /plafond d'énergie « folle » inconnu/);
});

test("un signe absent de la marque active arrête la construction, en nommant la marque ; un signe connu passe", opts, () => {
  const catalogue = '\n[params.lowdit.catalogue]\n  chemin = ""\n';
  const accueil = (signe) => ({ "_index.md": `---\ntitle: A\ntype: catalogue\nlayout: accueil\nenergie: affiche\naccueil:\n  signe: ${signe}\n---\nx\n` });
  const bon = construire("expression:\n  signes: [vagues]\n", accueil("vagues"), catalogue);
  assert.equal(bon.r.status, 0, bon.sortie);
  assert.match(bon.lire("index.html"), /data-signe="vagues"/);
  const sans = construire("nom: Nue\nexpression:\n  signes: []\n", accueil("vagues"), catalogue);
  assert.notEqual(sans.r.status, 0);
  assert.match(sans.sortie, /marque « Nue » : signe « vagues » inconnu/);
});

test("une marque d'exemple n'hérite pas l'expression de Lowdit ; « marque » pose le signe de la marque active, ou rien", opts, () => {
  const catalogue = '\n[params.lowdit.catalogue]\n  chemin = ""\n';
  const accueil = { "_index.md": "---\ntitle: A\ntype: catalogue\nlayout: accueil\nenergie: affiche\naccueil:\n  signe: marque\n---\nx\n" };
  const lowdit = construire(null, accueil, catalogue);
  assert.equal(lowdit.r.status, 0, lowdit.sortie);
  assert.match(lowdit.lire("index.html"), /data-signe="vagues"/);
  const terre = construire(null, accueil, catalogue + '\n[params.lowdit]\n  marque = "terre"\n');
  assert.equal(terre.r.status, 0, terre.sortie);
  assert.doesNotMatch(terre.lire("index.html"), /data-signe=/);
  const explicite = construire(null, { "_index.md": accueil["_index.md"].replace("signe: marque", "signe: vagues") }, catalogue + '\n[params.lowdit]\n  marque = "terre"\n');
  assert.notEqual(explicite.r.status, 0);
  assert.match(explicite.sortie, /signe « vagues » inconnu/);
});
