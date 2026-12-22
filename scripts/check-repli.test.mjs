import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readYaml } from "./lib/yaml-mini.mjs";
import { avant, compter, ecarts, juger, lireCible, manque, mesurer } from "./check-repli.mjs";

const KIT = fileURLToPath(new URL("..", import.meta.url));
const cible = lireCible();
const genres = (css) => ecarts(css, cible).map((e) => `${e.genre}:${e.id}`);

test("cible : chaque technique listée manque à au moins un navigateur visé, sinon elle sort de la liste", () => {
  for (const t of cible.absentes) assert.ok(manque(cible, t).length, `${t.id} est comprise par toute la cible : à retirer`);
  assert.equal(new Set(cible.absentes.map((t) => t.id)).size, cible.absentes.length);
  for (const t of cible.absentes) assert.ok(["valeur", "selecteur", "propriete", "regle-at", "element"].includes(t.genre), `${t.id} : genre ${t.genre}`);
});

test("cible : qui ne comprend pas quoi se déduit des versions", () => {
  const de = (id) => manque(cible, cible.absentes.find((t) => t.id === id));
  assert.deepEqual(de("focus-visible"), ["safari"]);
  assert.deepEqual(de("dialog"), ["firefox", "safari"]);
  assert.deepEqual(de("subgrid"), ["chrome", "safari"]);
  assert.deepEqual(de("cascade-layers"), ["chrome", "firefox", "safari"]);
});

test("versions comparées en nombres, pas en texte", () => {
  assert.ok(avant("15.2", "15.10") < 0);
  assert.ok(avant(96, 111) < 0);
  assert.ok(avant("aucun", 200) > 0);
  assert.equal(avant("16", 16), 0);
});

test("variable : rouge, même avec une valeur simple avant", () => {
  assert.deepEqual(genres(":root { --o: #ccc; --o: color-mix(in srgb, red, blue); }"), ["variables:color-mix"]);
});

test("déclaration : rouge sans valeur simple avant, vert avec", () => {
  assert.deepEqual(genres("a { color: color-mix(in srgb, red, blue); }"), ["declarations:color-mix"]);
  assert.deepEqual(genres("a { color: color-mix(in srgb, red, blue); color: red; }"), ["declarations:color-mix"]);
  assert.deepEqual(genres("a { color: red; color: color-mix(in srgb, red, blue); }"), []);
  assert.deepEqual(genres("a { color: red; } b { color: color-mix(in srgb, red, blue); }"), ["declarations:color-mix"]);
});

test("déclaration avec var() : la valeur simple du même bloc ne sauve rien, @supports oui", () => {
  const mix = "color: color-mix(in srgb, var(--t) 20%, transparent);";
  assert.deepEqual(genres(`a { color: red; ${mix} }`), ["declarations:color-mix"]);
  assert.deepEqual(genres(`a { color: var(--l); ${mix} }`), ["declarations:color-mix"]);
  assert.deepEqual(genres(`a { color: var(--l); } @supports (color: color-mix(in srgb, red, blue)) { a { ${mix} } }`), []);
  assert.deepEqual(genres("a { height: calc(var(--n) * 1em); height: 1lh; }"), [], "var() dans la valeur simple ne gêne pas");
});

test("la règle : son exemple « bon » passe le contrôle, un repli dans le même bloc non", () => {
  const regle = readYaml(join(KIT, "data/lowdit/regles.yaml")).regles.find((r) => r.id === "css.repli-cinq-niveaux");
  assert.deepEqual(genres(regle.bon.replaceAll("`", "")), []);
  assert.deepEqual(genres(regle.mauvais.match(/`([^`]+)`/)[1]), ["declarations:color-mix"]);
});

test("les techniques que le brouillon oubliait sont vues : contenu alternatif, lh, clip", () => {
  assert.deepEqual(genres('li::before { content: counter(n) / ""; }'), ["declarations:alt-text-generated-content"]);
  assert.deepEqual(genres('li::before { content: counter(n); content: counter(n) / ""; }'), []);
  assert.deepEqual(genres("i { height: 1lh; overflow: clip; }"), ["declarations:lh", "declarations:overflow-clip"]);
});

test("pas de faux positif : commentaire, texte, background-clip, chemin d'image", () => {
  assert.deepEqual(genres("/* color-mix(in srgb, red, blue) */ a { background-clip: text; overflow: hidden; }"), []);
  assert.deepEqual(genres('a { content: "color; } b {"; background: url("a/b.png"); }'), []);
});

test("sélecteurs : une liste mêlée est rouge ; seule, ou dans :is(), elle passe", () => {
  assert.deepEqual(genres("a:hover, a:focus-visible { color: red; }"), ["selecteurs:focus-visible"]);
  assert.deepEqual(genres("a:hover { color: red; } a:focus-visible { color: red; }"), []);
  assert.deepEqual(genres("a:focus-visible, b:has(i) { color: red; }"), []);
  assert.deepEqual(genres("a:is(:hover, .x) { color: red; }"), []);
});

test("@supports : protège s'il teste la technique, pas s'il teste autre chose, ni en négatif, ni avec or", () => {
  const corps = "{ :root { --o: color-mix(in srgb, red, blue); } }";
  assert.deepEqual(genres(`@supports (color: color-mix(in srgb, red, blue)) ${corps}`), []);
  assert.deepEqual(genres(`@supports (display: grid) and (color: color-mix(in srgb, red, blue)) ${corps}`), []);
  for (const c of ["(display: grid)", "selector(:scope)", "not (color: color-mix(in srgb, red, blue))", "(display: grid) or (color: color-mix(in srgb, red, blue))"])
    assert.deepEqual(genres(`@supports ${c} ${corps}`), ["variables:color-mix"], c);
});

test("une technique plus récente protège une plus ancienne, pas l'inverse", () => {
  assert.deepEqual(genres("@supports selector(::details-content) { a { overflow: clip; } }"), []);
  assert.deepEqual(genres("@container (min-width: 1px) { a { color: color-mix(in srgb, red, blue); } }"), ["declarations:color-mix"]);
});

test("cliquet : une hausse est rouge et nommée, une baisse passe", () => {
  const compte = compter(ecarts("a { color: color-mix(in srgb, red, blue); }", cible));
  assert.deepEqual(juger("m", compte, { declarations: 1 }), []);
  assert.deepEqual(juger("m", compte, { declarations: 5 }), []);
  assert.deepEqual(juger("m", compte), ["m : 1 declarations sans repli (base 0)"]);
});

test("en ligne de commande : vert, puis rouge après un ajout ; --maj refuse la hausse", () => {
  const racine = mkdtempSync(join(tmpdir(), "repli-"));
  try {
    const d = join(racine, "monmodule"), base = join(racine, "base.json");
    mkdirSync(join(d, "assets/css"), { recursive: true });
    writeFileSync(base, JSON.stringify({ depots: { monmodule: { variables: 0, declarations: 0, selecteurs: 0 } } }));
    const lancer = (...a) => spawnSync("node", [join(KIT, "scripts/check-repli.mjs"), `--base=${base}`, ...a, d], { encoding: "utf8" });
    writeFileSync(join(d, "assets/css/a.css"), "a { color: red; }");
    assert.equal(lancer().status, 0);
    writeFileSync(join(d, "assets/css/a.css"), "a { color: light-dark(red, blue); }");
    const r = lancer();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /monmodule : 1 declarations sans repli \(base 0\)/);
    assert.equal(lancer("--maj").status, 1);
    assert.equal(JSON.parse(readFileSync(base, "utf8")).depots.monmodule.declarations, 0);
  } finally { rmSync(racine, { recursive: true, force: true }); }
});

test("le kit tient son cliquet", () => {
  const base = JSON.parse(readFileSync(join(KIT, "scripts/repli-base.json"), "utf8"));
  assert.ok(base.depots["lowdit-kit"], "base du kit absente");
  assert.deepEqual(juger("lowdit-kit", compter(mesurer(KIT, cible)), base.depots["lowdit-kit"]), []);
});
