import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { construire, hugoAbsent } from "./lib/hugo-fixture.mjs";

// BR2/charte, partie A : `highlight` fondu dans `accent`, rôles `data-1` … `data-6` (graphiques, illustrations).
const KIT = resolve(new URL("..", import.meta.url).pathname);
const lire = (f) => readFileSync(join(KIT, f), "utf8");
const marque = parseYaml(lire("data/lowdit/marque.yaml"));
const contraste = parseYaml(lire("data/lowdit/contraste.yaml"));
const DATA = [1, 2, 3, 4, 5, 6].map((n) => `data-${n}`);

const fichiers = (d, ext) => readdirSync(join(KIT, d)).flatMap((n) => {
  const p = join(d, n);
  return statSync(join(KIT, p)).isDirectory() ? fichiers(p, ext) : ext.some((e) => n.endsWith(e)) ? [p] : [];
});

test("le rôle highlight n'existe plus dans les marques du kit", () => {
  assert.equal("highlight" in marque.roles, false);
  for (const f of fichiers("data/lowdit/marques", [".yaml"])) assert.equal("highlight" in (parseYaml(lire(f)).roles ?? {}), false, f);
});

test("aucune feuille ni aucun gabarit du kit ne lit --lowdit-color-highlight", () => {
  const lecteurs = [...fichiers("assets/css", [".css"]), ...fichiers("layouts", [".html"])].filter((f) => /--lowdit-color-highlight/.test(lire(f)));
  assert.deepEqual(lecteurs, []);
});

test("data-1 … data-6 sont des rôles de la marque Lowdit (valeurs de la palette)", () => {
  for (const r of DATA) {
    assert.ok(r in marque.roles, `${r} absent de marque.yaml`);
    const v = marque.roles[r];
    assert.ok(v in marque.palette || /^#[0-9a-fA-F]{6}$/.test(v), `${r} : ${v} n'est ni une teinte ni un hexadécimal`);
  }
  assert.equal(new Set(DATA.map((r) => marque.roles[r])).size, 6, "les six teintes de données doivent différer");
});

test("data-n / surface au seuil interface dans contraste.yaml", () => {
  for (const r of DATA) assert.ok(contraste.paires.some(([a, b, s]) => a === r && b === "surface" && s === "interface"), `paire ${r} / surface manquante`);
});

test("docs/MARQUE.md liste data-1 … data-6 et plus highlight", () => {
  const roles = lire("docs/MARQUE.md").split("Rôles :")[1].split("Polices :")[0];
  assert.doesNotMatch(roles, /highlight/);
  for (const r of DATA) assert.match(roles, new RegExp(r));
});

test("alias déprécié : --lowdit-color-highlight suit l'accent (sites hors kit : fromago, pedago, repogo, lowdit-site)", { skip: hugoAbsent }, () => {
  const { r, css } = construire(null);
  assert.equal(r.status, 0, r.stderr);
  assert.match(css, /--lowdit-color-highlight:var\(--lowdit-color-accent\)/);
});


