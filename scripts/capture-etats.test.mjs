import test from "node:test";
import assert from "node:assert/strict";
import { readYaml } from "./lib/yaml-mini.mjs";
import { lireEtats, planDeCapture, lireArgs, parseMedia, urlSousMarque } from "./capture-etats.mjs";

// Sans Chrome : la lecture d'etats.yaml et le plan de capture sont purs.
const { etats } = lireEtats();
const URL_PAGE = "http://localhost:1393/composants/";
const noms = (p) => [...new Set(p.prises.map((x) => x.etat))];

test("etats.yaml : les treize états attendus, noms uniques, regles toutes connues de regles.yaml", () => {
  assert.deepEqual(etats.map((e) => e.nom), ["repos", "contenu-long", "vide", "etroit", "survol", "focus", "ouvert", "desactive", "sans-script", "mouvement-reduit", "couleurs-forcees", "zoom", "marques"]);
  const ids = new Set(readYaml(new URL("../data/lowdit/regles.yaml", import.meta.url).pathname).regles.map((r) => r.id));
  for (const e of etats) for (const r of e.regles) assert.ok(ids.has(r), `${e.nom} : règle « ${r} » absente de regles.yaml`);
});

test("lireEtats refuse un état qui mêle capture et donnee", () => {
  assert.throws(() => lireEtats(new URL("fixtures/etats-mixte.yaml", import.meta.url).pathname), /capture OU donnee/);
});

test("plan : un fichier par état et par largeur, nommé <etat>-<largeur>.png", () => {
  const p = planDeCapture(etats, URL_PAGE);
  assert.deepEqual(p.prises.filter((x) => x.etat === "repos").map((x) => x.fichier), ["repos-390.png", "repos-768.png", "repos-1440.png"]);
  assert.deepEqual(p.prises.filter((x) => x.etat === "etroit").map((x) => x.largeur), [320, 390]);
});

test("plan : les états donnee et les marques sans adresse sont listés non capturés, avec leur raison", () => {
  const p = planDeCapture(etats, URL_PAGE);
  assert.deepEqual(p.sans.map((s) => s.etat), ["contenu-long", "vide", "desactive", "marques"]);
  assert.match(p.sans.find((s) => s.etat === "vide").raison, /donnée/);
  assert.match(p.sans.find((s) => s.etat === "marques").raison, /--marque/);
});

test("plan : émulation, script, zoom et geste viennent de l'état", () => {
  const p = planDeCapture(etats, URL_PAGE);
  const un = (n) => p.prises.find((x) => x.etat === n);
  assert.deepEqual(un("mouvement-reduit").media, [{ name: "prefers-reduced-motion", value: "reduce" }]);
  assert.deepEqual(un("couleurs-forcees").media, [{ name: "forced-colors", value: "active" }]);
  assert.equal(un("sans-script").script, false);
  assert.equal(un("repos").script, true);
  assert.deepEqual([un("zoom").zoom, un("zoom").largeur], [2, 1280]);
  assert.deepEqual([un("survol").action, un("focus").action, un("ouvert").action], ["survol", "tab", "ouvrir"]);
});

test("plan : --marque donne une capture par marque et par largeur, sur le chemin de la page", () => {
  const p = planDeCapture(etats, URL_PAGE, { etats: ["marques"], marques: { Lowdit: "http://a:1/", Terre: "http://b:2" } });
  assert.deepEqual(p.prises.map((x) => x.fichier), ["marques-lowdit-390.png", "marques-lowdit-1440.png", "marques-terre-390.png", "marques-terre-1440.png"]);
  assert.equal(p.prises[2].url, "http://b:2/composants/");
  assert.deepEqual(p.sans, []);
});

test("plan : --etats ne garde que les états nommés ; un nom inconnu est refusé", () => {
  assert.deepEqual(noms(planDeCapture(etats, URL_PAGE, { etats: ["focus", "repos"] })), ["repos", "focus"]);
  assert.throws(() => planDeCapture(etats, URL_PAGE, { etats: ["lune"] }), /état « lune » inconnu/);
});

test("arguments : usage, options et adresse invalide", () => {
  assert.deepEqual(lireArgs([URL_PAGE, "out", "--etats", "a,b", "--marque", "Terre=http://x:1/?q=1"]), { url: URL_PAGE, sortie: "out", etats: ["a", "b"], marques: { Terre: "http://x:1/?q=1" } });
  assert.throws(() => lireArgs([URL_PAGE]), /attendu/);
  assert.throws(() => lireArgs(["pas-une-url", "out"]), /invalide/);
  assert.throws(() => lireArgs([URL_PAGE, "out", "--x"]), /inconnue/);
  assert.throws(() => lireArgs([URL_PAGE, "out", "--marque", "sansurl"]), /nom=url/);
});

test("média et adresse de marque", () => {
  assert.deepEqual(parseMedia("forced-colors: active"), { name: "forced-colors", value: "active" });
  assert.equal(urlSousMarque("http://h:1/a/b/?x=1", "http://z:9/"), "http://z:9/a/b/?x=1");
});
