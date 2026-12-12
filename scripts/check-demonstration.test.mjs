import test from "node:test";
import assert from "node:assert/strict";
import { verifierFiche } from "./check-demonstration.mjs";

const page = (role, chemin) => ({ role, chemin, largeur: "standard", regions: ["en-tete", "corps", "pied"], titres: ["h1 A"] });
const bonne = () => ({ modele: "m", intention: "i", marques: ["a", "b"], composants: [], pages: [
  page("accueil", "/"), page("liste", "/l/"), page("lecture", "/l/x/"), page("page-simple", "/p/"), page("etat-limite", "/404.html")] });

test("une fiche complète est valide", () => assert.deepEqual(verifierFiche(bonne()), []));
test("la clé absente est signalée", () => assert.match(verifierFiche(undefined)[0], /absente/));
test("moins de 5 pages et aucune marque sont des écarts ; une seule marque suffit", () => {
  const d = bonne(); d.pages.pop(); d.marques = [];
  const e = verifierFiche(d).join("|");
  assert.match(e, /4 page/); assert.match(e, /0 marque\(s\) : au moins 1 attendue/);
  const u = bonne(); u.marques = ["a"];
  assert.deepEqual(verifierFiche(u), []);
});
test("région inconnue et ordre non canonique", () => {
  const d = bonne(); d.pages[0].regions = ["corps", "en-tete"]; d.pages[1].regions = ["haut"];
  const e = verifierFiche(d).join("|");
  assert.match(e, /ordre canonique/); assert.match(e, /région inconnue/);
});
test("rôle en double et largeur inconnue", () => {
  const d = bonne(); d.pages[1].role = "accueil"; d.pages[2].largeur = "géant";
  const e = verifierFiche(d).join("|");
  assert.match(e, /double/); assert.match(e, /largeur inconnue/);
});

test("les anciens noms de largeur sont refusés", () => {
  for (const ancien of ["reading", "default", "wide", "full"]) {
    const d = bonne(); d.pages[1].largeur = ancien;
    assert.match(verifierFiche(d).join("|"), /largeur inconnue/);
  }
});

// --- classes `lowdit-*` hors `composants:` ni coque (R4, classes-hors-composants) ---
import { classesHorsListe, classesDeCoque, verifierBuild } from "./check-demonstration.mjs";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const coque = { exactes: new Set(["lowdit-header", "lowdit-main"]), prefixes: ["lowdit--"] };

test("une classe lowdit-* inconnue est un écart, avec l'élément", () => {
  const r = classesHorsListe('<main class="lowdit-main"><div class="lowdit-inconnu x">a</div></main>', ["lowdit-btn"], coque);
  assert.equal(r.length, 1);
  assert.equal(r[0].classe, "lowdit-inconnu");
  assert.match(r[0].element, /<div class="lowdit-inconnu x">/);
});
test("une classe déclarée dans composants: est acceptée", () => {
  assert.deepEqual(classesHorsListe('<a class="lowdit-btn lowdit-btn--primary">', ["lowdit-btn", "lowdit-btn--primary"], coque), []);
});
test("une classe de coque (exacte ou à préfixe) est acceptée", () => {
  assert.deepEqual(classesHorsListe('<body class="lowdit lowdit--home"><header class=lowdit-header>', [], coque), []);
});
test("les classes sans préfixe lowdit- ne sont pas contrôlées", () => {
  assert.deepEqual(classesHorsListe('<div class="stack feature-grid">', [], coque), []);
});
test("la coque se lit dans les gabarits du kit listés par contract/api.json", () => {
  const c = classesDeCoque(new URL("..", import.meta.url).pathname);
  assert.ok(c.exactes.has("lowdit-header") && c.exactes.has("lowdit-page-header"));
  assert.ok(c.prefixes.includes("lowdit--"));
  assert.ok(!c.exactes.has("lowdit-btn"), "un composant n'est pas de la coque");
});
test("verifierBuild nomme la page et la classe hors liste", () => {
  const dir = mkdtempSync(join(tmpdir(), "demo-"));
  mkdirSync(join(dir, "l"));
  const h = (c) => `<html><body><h1>A</h1><div class="${c}"></div></body></html>`;
  writeFileSync(join(dir, "index.html"), h("lowdit-zzz"));
  writeFileSync(join(dir, "l", "index.html"), h("lowdit-main"));
  const d = { pages: [{ chemin: "/", titres: ["h1 A"] }, { chemin: "/l/", titres: ["h1 A"] }], composants: [] };
  const e = verifierBuild(d, dir, coque).join("|");
  assert.match(e, /\/ : classe lowdit-zzz hors composants/);
  assert.doesNotMatch(e, /\/l\//);
});

// --- classes `lowdit-*` d'un site de contrôle (Brand v1) ⊂ classes du kit (feuilles + coque) ---
import { classesDuKit, classesHorsKit } from "./check-demonstration.mjs";
test("les classes du kit : feuilles .lowdit-* et coque", () => {
  const k = classesDuKit(new URL("..", import.meta.url).pathname);
  assert.ok(k.exactes.has("lowdit-btn") && k.exactes.has("lowdit-header"));
  assert.ok(k.prefixes.includes("lowdit--"));
  assert.ok(!k.exactes.has("lowdit-zzz"));
});
test("classesHorsKit lit tous les .html du dossier, sous-dossiers compris", () => {
  const dir = mkdtempSync(join(tmpdir(), "horskit-"));
  mkdirSync(join(dir, "a"));
  writeFileSync(join(dir, "index.html"), '<body class="lowdit--home"><a class="lowdit-btn">x</a></body>');
  writeFileSync(join(dir, "a", "autre.html"), '<p class="lowdit-zzz">y</p>');
  const r = classesHorsKit(dir, new URL("..", import.meta.url).pathname);
  assert.equal(r.pages, 2);
  assert.deepEqual(r.hors.map((h) => [h.page, h.classe]), [["a/autre.html", "lowdit-zzz"]]);
});
