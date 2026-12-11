import test from "node:test";
import assert from "node:assert/strict";
import { verifierFiche } from "./check-demonstration.mjs";

const page = (role, chemin) => ({ role, chemin, largeur: "standard", regions: ["en-tete", "corps", "pied"], titres: ["h1 A"] });
const bonne = () => ({ modele: "m", intention: "i", marques: ["a", "b"], composants: [], pages: [
  page("accueil", "/"), page("liste", "/l/"), page("lecture", "/l/x/"), page("page-simple", "/p/"), page("etat-limite", "/404.html")] });

test("une fiche complète est valide", () => assert.deepEqual(verifierFiche(bonne()), []));
test("la clé absente est signalée", () => assert.match(verifierFiche(undefined)[0], /absente/));
test("moins de 5 pages et une seule marque sont des écarts", () => {
  const d = bonne(); d.pages.pop(); d.marques = ["a"];
  const e = verifierFiche(d).join("|");
  assert.match(e, /4 page/); assert.match(e, /1 marque/);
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
