import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { copierKit } from "./lib/kit-copie.mjs";

// Un contrôle `scripts/check-*` qui n'a jamais vu son erreur ne prouve rien. Chaque cas ci-dessous prend une COPIE du kit, y casse
// une chose, lance le contrôle dans la copie (jamais dans le kit) et exige qu'il sorte rouge (1) en disant pourquoi.
// Les contrôles qui ont déjà leur propre test d'échec (check-boites, -bordure-arrondie, -capitales, -coque, -demonstration, -energie,
// -fiches, -frontieres, -graisses, -mobile, -regles-composition, -titres) ne sont pas repris ici.
// Un contrôle qui ne voit pas son erreur n'est pas réécrit : son cas est marqué `aveugle` (todo), et listé dans docs/CAS-CASSES.md.

const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((c) => existsSync(c));

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)));
const lancer = (script, args) => { const r = spawnSync("node", [join(SCRIPTS, script), ...args], { encoding: "utf8" }); return { status: r.status, sortie: `${r.stdout}${r.stderr}` }; };

/** Un dossier jetable (fichiers donnés par chemin) pour les contrôles qui prennent un dépôt ou un site construit en argument. */
function dossier(fichiers, nom = "monmodule") {
  const racine = mkdtempSync(join(tmpdir(), "cas-casse-"));
  const d = join(racine, nom);
  for (const [chemin, contenu] of Object.entries(fichiers)) { mkdirSync(dirname(join(d, chemin)), { recursive: true }); writeFileSync(join(d, chemin), contenu); }
  const base = join(racine, "base.json");
  writeFileSync(base, JSON.stringify({ depots: { [nom]: { tailles: 0, rayons: 0 } } }));
  const baseCompte = join(racine, "base-compte.json");
  writeFileSync(baseCompte, JSON.stringify({ depots: { [nom]: 0 } }));
  return { d, base, baseCompte, ecrire: (chemin, contenu) => { mkdirSync(dirname(join(d, chemin)), { recursive: true }); writeFileSync(join(d, chemin), contenu); }, nettoyer: () => rmSync(racine, { recursive: true, force: true }) };
}

/** cas : { nom, script, args(k), casse(k), attendu, chrome?, aveugle? } */
const CAS = [
  { nom: "check-cascade-baseof : un marqueur hors ordre dans css-sheets.html", script: "check-cascade-baseof.mjs",
    casse: (k) => k.ecrire("layouts/_partials/lowdit/css-sheets.html", `{{/* "utils" */}}\n${k.lire("layouts/_partials/lowdit/css-sheets.html")}`), attendu: /avant le marqueur précédent/ },
  { nom: "check-component-contract : un jeton du contrat retiré du bouton", script: "check-component-contract.mjs",
    casse: (k) => k.remplacer("assets/css/components/buttons.css", "--lowdit-color-focus", "--lowdit-color-xx", true), attendu: /MISSING in contract: --lowdit-color-focus/ },
  { nom: "check-css-layers : un rythme global `li + li` dans la base", script: "check-css-layers.mjs",
    casse: (k) => k.ajouter("assets/css/overgo/elements.css", "\nli + li { margin: 0; }\n"), attendu: /rythme global/ },
  { nom: "check-layout-templates : un jeton de gabarit retiré", script: "check-layout-templates.mjs",
    casse: (k) => k.remplacer("assets/css/tokens/templates.css", "--lowdit-cq-sm", "--lowdit-cq-xx", true), attendu: /MISSING|FAIL/ },
  { nom: "check-fluid-scale : un pas de texte plus grand que le suivant", script: "check-fluid-scale.mjs",
    casse: (k) => k.remplacer("data/lowdit/marque.yaml", 'type-lg: "clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem)"', 'type-lg: "clamp(9rem, 9rem, 9rem)"'), attendu: /FAIL typo/ },
  { nom: "check-derivation-intention : une échelle de texte du rythme qui n'est plus croissante", script: "check-derivation-intention.mjs",
    casse: (k) => k.remplacer("data/lowdit/marque.yaml", 'type-lg: "clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem)"', 'type-lg: "clamp(9rem, 9rem, 9rem)"'), attendu: /<=/ },
  { nom: "check-public-api : un partial public déclaré dans le contrat a disparu", script: "check-public-api.mjs",
    casse: (k) => k.supprimer("layouts/_partials/components/accordion.html"), attendu: /accordion/ },
  { nom: "check-colonnes : la composition .columns ne donne plus les bonnes colonnes (Chrome)", script: "check-colonnes.mjs", chrome: true,
    casse: (k) => k.ajouter("assets/css/compositions.css", "\n.columns { grid-template-columns: 1fr !important; }\n"), attendu: /ROUGE/ },
  { nom: "check-ecarts-fiches : le rayon du bouton ne vient plus de --lowdit-radius-md (Chrome)", script: "check-ecarts-fiches.mjs", chrome: true, dejaRouge: true,
    casse: (k) => k.remplacer("assets/css/components/buttons.css", "var(--lowdit-radius-md)", "3px"), attendu: /./ },
];

for (const c of CAS) {
  test(c.nom, { skip: c.chrome && !CHROME && "Chrome absent", todo: c.aveugle }, () => {
    const k = copierKit();
    try {
      const avant = k.lancer(c.script);
      // Un contrôle déjà rouge sur main (c.dejaRouge) : la casse doit ajouter une ligne ROUGE que la copie saine n'avait pas.
      if (!c.dejaRouge) assert.equal(avant.status, 0, `le contrôle doit être vert avant la casse : ${avant.sortie}`);
      c.casse(k);
      const r = k.lancer(c.script);
      assert.equal(r.status, 1, `le contrôle n'a pas vu l'erreur (sortie ${r.status}) : ${r.sortie}`);
      if (c.dejaRouge) {
        const connues = new Set(avant.sortie.split("\n").filter((l) => l.startsWith("ROUGE")));
        const nouvelles = r.sortie.split("\n").filter((l) => l.startsWith("ROUGE") && !connues.has(l));
        assert.ok(nouvelles.length > 0, `aucune ligne ROUGE de plus que la copie saine : ${r.sortie}`);
      }
      assert.match(r.sortie, c.attendu);
    } finally { k.nettoyer(); }
  });
}

// Contrôles qui prennent un dossier en argument : un dossier sain doit être vert, le même dossier cassé doit être rouge.
const SAIN = ".lowdit-card { border-radius: var(--lowdit-radius-md); font-size: var(--lowdit-type-sm); color: var(--lowdit-color-text); }\n";
const page = (feuilles) => `<!doctype html><html><head>${feuilles.map((f) => `<link rel="stylesheet" href="/${f}">`).join("")}</head><body></body></html>`;

test("check-css-budget : quatre feuilles liées pour un plafond de trois", () => {
  const sain = dossier({ "index.html": page(["a.css", "b.css"]), "a.css": "a{}", "b.css": "b{}" });
  const casse = dossier({ "index.html": page(["a.css", "b.css", "c.css", "d.css"]), "a.css": "a{}", "b.css": "b{}", "c.css": "c{}", "d.css": "d{}" });
  try {
    assert.equal(lancer("check-css-budget.mjs", [sain.d, "site-test"]).status, 0);
    const r = lancer("check-css-budget.mjs", [casse.d, "site-test"]);
    assert.equal(r.status, 1, r.sortie);
    assert.match(r.sortie, /4 feuilles/);
  } finally { sain.nettoyer(); casse.nettoyer(); }
});

test("check-css-budget : un @layer dans une feuille servie", () => {
  const sain = dossier({ "index.html": page(["a.css"]), "a.css": "a{}" });
  const casse = dossier({ "index.html": page(["a.css"]), "a.css": "@layer base { a{} }" });
  try {
    assert.equal(lancer("check-css-budget.mjs", [sain.d, "site-test"]).status, 0);
    const r = lancer("check-css-budget.mjs", [casse.d, "site-test"]);
    assert.equal(r.status, 1, r.sortie);
    assert.match(r.sortie, /@layer dans une feuille servie/);
  } finally { sain.nettoyer(); casse.nettoyer(); }
});

test("check-litteraux : une taille de texte et un rayon écrits en dur dépassent la base", () => {
  const sain = dossier({ "assets/css/components/x.css": SAIN });
  const casse = dossier({ "assets/css/components/x.css": `${SAIN}.lowdit-x { font-size: 13px; border-radius: 7px; }\n` });
  try {
    assert.equal(lancer("check-litteraux.mjs", [sain.base, sain.d]).status, 0);
    const r = lancer("check-litteraux.mjs", [casse.base, casse.d]);
    assert.equal(r.status, 1, r.sortie);
    assert.match(r.sortie, /1 tailles littéraux/);
    assert.match(r.sortie, /1 rayons littéraux/);
  } finally { sain.nettoyer(); casse.nettoyer(); }
});

test("check-un-composant : une règle du bouton écrite hors de buttons.css", () => {
  const sain = dossier({ "assets/css/components/buttons.css": ".lowdit-btn { color: red; }\n", "assets/css/components/nav.css": ".nav a { color: blue; }\n" }, "lowdit-kit");
  const casse = dossier({ "assets/css/components/buttons.css": ".lowdit-btn { color: red; }\n", "assets/css/components/nav.css": ".nav .lowdit-btn { color: blue; }\n" }, "lowdit-kit");
  try {
    assert.equal(lancer("check-un-composant.mjs", [sain.baseCompte, sain.d]).status, 0);
    const r = lancer("check-un-composant.mjs", [casse.baseCompte, casse.d]);
    assert.equal(r.status, 1, r.sortie);
    assert.match(r.sortie, /bouton/);
  } finally { sain.nettoyer(); casse.nettoyer(); }
});

for (const [nom, ligne] of [["une couleur de palette lue hors des jetons", "a { color: var(--lowdit-night); }"], ["une valeur hexadécimale", "a { color: #ff0000; }"]]) {
  test(`check-palette-use : ${nom}`, () => {
    const sain = dossier({ "assets/css/components/x.css": SAIN });
    const casse = dossier({ "assets/css/components/x.css": `${SAIN}${ligne}\n` });
    try {
      assert.equal(lancer("check-palette-use.mjs", [sain.d]).status, 0);
      const r = lancer("check-palette-use.mjs", [casse.d]);
      assert.equal(r.status, 1, r.sortie);
      assert.match(r.sortie, /hors rôles/);
    } finally { sain.nettoyer(); casse.nettoyer(); }
  });
}

// check-sondes (Chrome) : cinq petites pages statiques tiennent lieu du site construit. Une page saine a un lien au contour de focus
// visible ; la page cassée a une boîte de 2000 px de large et un lien sans contour. Seules les lignes visées sont comparées : les
// autres sondes (menu, RGAA) ne s'appliquent pas à une page aussi nue.
test("check-sondes : un débordement horizontal et un focus sans contour passent au rouge (Chrome)", { skip: !CHROME && "Chrome absent" }, () => {
  const page = (corps, style) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title><style>${style}</style></head><body><main><h1>Titre</h1>${corps}</main></body></html>`;
  const noms = ["index.html", "constats/index.html", "constats/c-007/index.html", "annexes/methode/index.html", "404.html"];
  const site = (corps, style) => dossier(Object.fromEntries(noms.map((n) => [n, page(corps, style)])));
  const sain = site('<a href="#x">lien</a>', "a:focus-visible{outline:3px solid #036}");
  const casse = site('<a href="#x">lien</a><div style="width:2000px">large</div>', "a:focus-visible{outline:none}a:focus{outline:none}");
  const lire = (r, motif) => r.sortie.split("\n").filter((l) => l.startsWith("lowdit | / |") && motif.test(l));
  try {
    const a = lancer("check-sondes.mjs", [sain.d]);
    const b = lancer("check-sondes.mjs", [casse.d]);
    assert.ok(lire(a, /défilement horizontal 390/).every((l) => l.includes("VERT")), a.sortie);
    assert.ok(lire(a, /clavier/).every((l) => l.includes("VERT")), a.sortie);
    assert.equal(b.status, 1, b.sortie);
    assert.ok(lire(b, /défilement horizontal 390/).every((l) => l.includes("ROUGE")), b.sortie);
    assert.ok(lire(b, /clavier/).every((l) => l.includes("ROUGE")), b.sortie);
  } finally { sain.nettoyer(); casse.nettoyer(); }
});
