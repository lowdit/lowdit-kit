// Candidat « graphique en barres accessible » (demande explicite de l'humain, 2026-12-22, point 9 de « asseoir et
// étendre »). Niveau candidat : du code qui tourne sur un site (exampleSite), pas encore une règle.
//
// Trois étages, du moins cher au plus cher :
//   1. la feuille CSS, lue comme du texte (aucun outil) ;
//   2. la construction Hugo d'une COPIE de exampleSite (données fictives → HTML ; refus des données fausses) ;
//   3. Chrome sans interface : 320 px, zoom 200 %, sombre, couleurs forcées, impression, sans CSS.
// Les étages 2 et 3 sont sautés, avec la raison écrite, si Hugo ou Chrome manque : jamais un vert à vide silencieux.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KIT } from "./lib/hugo-fixture.mjs";
import { servir } from "./lib/rendu.mjs";
import { findChrome, launchBrowser } from "./banc/lib/cdp.mjs";

const FEUILLE = join(KIT, "assets/css/candidats/graphique-barres.css");
const hugoAbsent = spawnSync("hugo", ["version"], { encoding: "utf8" }).status !== 0 && "hugo absent";
const chromeAbsent = !findChrome() && "Chrome absent";

/* ------------------------------------------------------------------------------------------------------------ 1 */

const css = existsSync(FEUILLE) ? readFileSync(FEUILLE, "utf8") : null;
const sansCommentaires = (css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");

test("la feuille candidats/graphique-barres.css existe", () => {
  assert.notEqual(css, null, "assets/css/candidats/graphique-barres.css manque");
});

test("aucun color-mix() : une règle de repli arrive (fil/D3-controle), un candidat n'en réclame pas", () => {
  assert.notEqual(css, null);
  assert.doesNotMatch(sansCommentaires, /color-mix\(/);
});

test("couleurs lues par rôle : pas de valeur littérale, pas de !important, pas de @layer", () => {
  assert.notEqual(css, null);
  assert.doesNotMatch(sansCommentaires, /#[0-9a-fA-F]{3,8}\b/, "couleur hexadécimale en dur");
  assert.doesNotMatch(sansCommentaires, /\b(rgb|rgba|hsl|hsla|oklch|oklab)\(/, "couleur fonctionnelle en dur");
  assert.doesNotMatch(sansCommentaires, /!important/);
  assert.doesNotMatch(sansCommentaires, /@layer/, "le kit range les feuilles dans leur couche à l'assemblage");
});

test("les modes particuliers sont prévus : couleurs forcées et impression", () => {
  assert.notEqual(css, null);
  assert.match(sansCommentaires, /@media \(forced-colors: active\)/);
  assert.match(sansCommentaires, /@media print/);
  assert.match(sansCommentaires, /print-color-adjust:\s*exact/);
});

test("aucune animation : le candidat ne bouge pas", () => {
  assert.notEqual(css, null);
  assert.doesNotMatch(sansCommentaires, /\b(transition|animation|@keyframes)\b/);
});

/* ------------------------------------------------------------------------------------------------------------ 2 */

const ROOT_SITE = join(KIT, "exampleSite");
const PAGE = "candidats/graphique-barres/index.html";
const tmps = [];

/** Copie exampleSite, y ajoute `ajouts` ({ chemin: contenu }), construit avec ce kit-ci (pas la copie principale). */
function construire(ajouts = {}, { marque = null } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), "graphique-"));
  tmps.push(tmp);
  const site = join(tmp, "site"), out = join(tmp, "out");
  cpSync(ROOT_SITE, site, { recursive: true, filter: (f) => !/[\\/](public|resources|\.hugo_build\.lock)([\\/]|$)/.test(f) });
  writeFileSync(join(site, "go.mod"), "module example.org/graphique\n\ngo 1.27\n");
  writeFileSync(join(tmp, "go.work"), `go 1.27\n\nuse ${KIT}\nuse ${site}\n`);
  if (marque) { mkdirSync(join(site, "data"), { recursive: true }); cpSync(join(KIT, "scripts/fixtures/marques", marque), join(site, "data/marque.yaml")); }
  for (const [chemin, texte] of Object.entries(ajouts)) { mkdirSync(join(site, chemin, ".."), { recursive: true }); writeFileSync(join(site, chemin), texte); }
  const r = spawnSync("hugo", ["--noBuildLock", "-d", out], {
    cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(tmp, "go.work"), GOPROXY: "off" },
  });
  return { r, sortie: r.stdout + r.stderr, out, html: r.status === 0 && existsSync(join(out, PAGE)) ? readFileSync(join(out, PAGE), "utf8") : "" };
}

after(() => { for (const t of tmps) rmSync(t, { recursive: true, force: true }); });

let clair; // construction de la démonstration, marque par défaut
let duo;   // même démonstration sous une marque à paires clair/sombre (thème sombre préparé)
before(() => { if (!hugoAbsent) { clair = construire(); duo = construire({}, { marque: "duo.yaml" }); } });

// Jamais vert à vide : une page sans figure fait échouer tout test qui les parcourt.
const figures = (html) => {
  const f = [...html.matchAll(/<figure class="lowdit-graphique"[\s\S]*?<\/figure>/g)].map((m) => m[0]);
  assert.ok(f.length >= 5, `${f.length} figure(s) trouvée(s) sur ${PAGE}, au moins 5 attendues`);
  return f;
};
const figure = (html, id) => figures(html).find((f) => f.includes(`data-graphique="${id}"`));
const lignes = (fig) => [...fig.matchAll(/<li class="lowdit-graphique__ligne"[\s\S]*?<\/li>/g)].map((m) => m[0]);
const texte = (h) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0|\u202f/g, " ").replace(/\s+/g, " ").trim();

test("la démonstration se construit et porte les cinq cas", { skip: hugoAbsent }, () => {
  assert.equal(clair.r.status, 0, clair.sortie.slice(-800));
  for (const id of ["usage", "zero", "absente", "libelle-long", "unique"]) assert.ok(figure(clair.html, id), `figure « ${id} » manque`);
});

test("chaque figure : titre, phrase à retenir, barres, tableau de données", { skip: hugoAbsent }, () => {
  for (const f of figures(clair.html)) {
    assert.match(f, /<figcaption[\s\S]*<h[2-6] class="lowdit-graphique__titre">[^<]{3,}<\/h[2-6]>/, "titre");
    assert.match(f, /<p class="lowdit-graphique__retenir">[\s\S]*?À retenir[\s\S]{15,}<\/p>/, "phrase à retenir");
    assert.match(f, /<ul class="lowdit-graphique__barres" role="list">/, "liste des barres");
    assert.match(f, /<table>[\s\S]*<caption>[^<]{3,}<\/caption>[\s\S]*<th scope="col">[\s\S]*<th scope="row">/, "tableau : légende, en-têtes de colonnes et de lignes");
  }
});

test("la valeur est écrite en texte à chaque ligne ; la barre est un décor masqué aux lecteurs d'écran", { skip: hugoAbsent }, () => {
  for (const f of figures(clair.html)) for (const l of lignes(f)) {
    assert.match(l, /<span class="lowdit-graphique__valeur">[^<]*[^<\s][^<]*<\/span>/, "valeur en texte");
    assert.match(l, /<span class="lowdit-graphique__piste" aria-hidden="true">/, "piste masquée");
    const piste = l.match(/<span class="lowdit-graphique__piste"[\s\S]*?<\/span>(?:\s*<\/span>)?/)[0];
    assert.equal(texte(piste), "", "aucun texte dans la piste : rien à lire deux fois");
  }
});

test("le tableau n'est pas lu deux fois : replié par défaut, sans attribut open ni aria-hidden", { skip: hugoAbsent }, () => {
  for (const f of figures(clair.html)) {
    assert.match(f, /<details class="lowdit-disclosure lowdit-graphique__tableau">/);
    assert.doesNotMatch(f, /<details[^>]*\sopen/);
    assert.doesNotMatch(f, /<table[^>]*aria-hidden/);
  }
});

test("zéro est une valeur : « 0 » écrit, aucune barre, état « zero »", { skip: hugoAbsent }, () => {
  const l = lignes(figure(clair.html, "zero")).find((x) => x.includes('data-etat="zero"'));
  assert.ok(l, "ligne data-etat=zero");
  assert.match(texte(l), /\b0\b/);
  assert.doesNotMatch(l, /lowdit-graphique__barre"/);
});

test("valeur absente ≠ zéro : « absente » écrit, état « absente », ni « 0 » ni cellule vide dans le tableau", { skip: hugoAbsent }, () => {
  const f = figure(clair.html, "absente");
  const l = lignes(f).find((x) => x.includes('data-etat="absente"'));
  assert.ok(l, "ligne data-etat=absente");
  assert.match(texte(l), /absente/i);
  assert.doesNotMatch(texte(l.match(/<span class="lowdit-graphique__valeur">[\s\S]*?<\/span>/)[0]), /\b0\b/);
  assert.doesNotMatch(l, /lowdit-graphique__barre"/);
  const cellules = [...f.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => texte(m[1]));
  assert.ok(cellules.some((c) => /absente/i.test(c)), "le tableau dit « absente »");
  assert.ok(cellules.every((c) => c !== ""), "aucune cellule vide");
});

test("libellé long : écrit en entier dans la ligne et dans le tableau", { skip: hugoAbsent }, () => {
  const f = figure(clair.html, "libelle-long");
  const long = lignes(f).map((l) => texte(l.match(/<span class="lowdit-graphique__libelle">[\s\S]*?<\/span>/)[0])).sort((a, b) => b.length - a.length)[0];
  assert.ok(long.length > 80, `libellé le plus long : ${long.length} signes`);
  assert.ok(texte(f.match(/<table>[\s\S]*<\/table>/)[0]).includes(long), "le tableau porte le même libellé entier");
});

test("une seule donnée : une ligne, la barre en part du total visé (48 sur 60), pas une barre pleine sans sens", { skip: hugoAbsent }, () => {
  const l = lignes(figure(clair.html, "unique"));
  assert.equal(l.length, 1);
  assert.match(l[0], /--lowdit-graphique-part: 0\.8000"/);
});

test("les données fictives sont dites fictives, à l'écran (texte), pas dans un commentaire", { skip: hugoAbsent }, () => {
  for (const f of figures(clair.html)) assert.match(texte(f), /Données fictives/);
});

test("aucun JavaScript dans la page ni dans les figures", { skip: hugoAbsent }, () => {
  assert.ok(clair.html.length > 0, "page absente");
  assert.doesNotMatch(figures(clair.html).join(""), /<script/);
  // La coque du kit pose son propre nav-toggle.js (menu) : seul un script en ligne vient de la page.
  assert.doesNotMatch(clair.html, /<script(?![^>]*\ssrc=)/, "script en ligne dans la page");
  assert.deepEqual([...clair.html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]), ["/js/nav-toggle.min.js"], "seul script chargé : celui de la coque");
});

test("règle des boîtes : la page de démonstration n'ajoute aucun enfant de <main> hors boîte (le cliquet ne monte pas)", { skip: hugoAbsent }, () => {
  const r = spawnSync("node", [join(KIT, "scripts/check-boites.mjs"), "--site", clair.out], { encoding: "utf8" });
  const lignes = (r.stdout + r.stderr).split("\n").filter((l) => l.includes(PAGE));
  assert.deepEqual(lignes, [], "enfant(s) de main hors boîte sur la page de démonstration");
  assert.match(clair.html, /<main\b[^>]*>\s*<article class="stack"/, "la page est une pile de boîtes : <article class=\"stack\"> dans <main>");
});

test("la feuille est servie à cette page seulement", { skip: hugoAbsent }, () => {
  const css = (b, page) => [...(readFileSyncSafe(join(b.out, page)).matchAll(/href="([^"]+\.css)"/g))].map((m) => m[1]);
  const lien = css(clair, PAGE);
  assert.ok(lien.length > 0);
  const toutes = lien.map((h) => readFileSyncSafe(join(clair.out, h.split("?")[0]))).join("");
  assert.match(toutes, /\.lowdit-graphique__barre/);
  const autre = css(clair, "candidats/compteur-roulant/index.html").map((h) => readFileSyncSafe(join(clair.out, h.split("?")[0]))).join("");
  assert.doesNotMatch(autre, /\.lowdit-graphique__barre/, "la page du compteur ne charge pas la feuille du graphique");
});
function readFileSyncSafe(p) { try { return readFileSync(p, "utf8"); } catch { return ""; } }

test("frontières du kit (F1 à F8) : la variable lue par la feuille est déclarée dans le dépôt", { skip: hugoAbsent }, () => {
  const r = spawnSync("node", [join(KIT, "scripts/check-frontieres.mjs"), KIT], { encoding: "utf8" });
  assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-600));
});

/* Refus des données fausses : jamais « faux en silence ». */
const page = (id) => `---\ntitle: Essai\n---\n\n{{< graphique-barres jeu="${id}" >}}\n`;
const jeu = (corps) => `titre: Essai\nretenir: Une phrase assez longue pour dire quoi retenir ici.\nunite: "%"\nfictif: true\n${corps}`;

test("valeur négative : la construction s'arrête avec un message clair qui nomme la ligne", { skip: hugoAbsent }, () => {
  const b = construire({
    "data/graphiques/negatif.yaml": jeu("lignes:\n  - { libelle: Nord, valeur: 12 }\n  - { libelle: Sud, valeur: -3 }\n"),
    "content/essai.md": page("negatif"),
  });
  assert.notEqual(b.r.status, 0, "la construction aurait dû échouer");
  assert.match(b.sortie, /négative/);
  assert.match(b.sortie, /Sud/);
  assert.match(b.sortie, /negatif/);
});

test("valeur non numérique : refusée avec un message clair", { skip: hugoAbsent }, () => {
  const b = construire({
    "data/graphiques/texte.yaml": jeu("lignes:\n  - { libelle: Nord, valeur: beaucoup }\n"),
    "content/essai.md": page("texte"),
  });
  assert.notEqual(b.r.status, 0);
  assert.match(b.sortie, /pas un nombre/);
  assert.match(b.sortie, /Nord/);
});

test("titre ou phrase à retenir manquant : refusé (une figure sans message n'est pas livrée)", { skip: hugoAbsent }, () => {
  for (const [champ, jeuSans] of [["retenir", "titre: Essai\nunite: \"%\"\nfictif: true\nlignes:\n  - { libelle: A, valeur: 1 }\n"], ["titre", "retenir: Une phrase assez longue pour dire quoi retenir.\nunite: \"%\"\nfictif: true\nlignes:\n  - { libelle: A, valeur: 1 }\n"]]) {
    const b = construire({ "data/graphiques/sans.yaml": jeuSans, "content/essai.md": page("sans") });
    assert.notEqual(b.r.status, 0, `sans ${champ}`);
    assert.match(b.sortie, new RegExp(`« ${champ} »`));
  }
});

test("jeu de données inconnu : refusé", { skip: hugoAbsent }, () => {
  const b = construire({ "content/essai.md": page("introuvable") });
  assert.notEqual(b.r.status, 0);
  assert.match(b.sortie, /introuvable/);
});

test("toutes les valeurs à zéro : pas de division par zéro, barres vides", { skip: hugoAbsent }, () => {
  const b = construire({
    "data/graphiques/tout-zero.yaml": jeu("lignes:\n  - { libelle: A, valeur: 0 }\n  - { libelle: B, valeur: 0 }\n"),
    "content/essai.md": page("tout-zero"),
  });
  assert.equal(b.r.status, 0, b.sortie.slice(-400));
  const h = readFileSyncSafe(join(b.out, "essai/index.html"));
  assert.equal([...h.matchAll(/data-etat="zero"/g)].length, 2);
});

/* ------------------------------------------------------------------------------------------------------------ 3 */

/** Mesure dans Chrome. `scenario` : { build, largeur, zoom, scheme, media, forced, print, sansCss, page }. */
let navigateur, serveur, serveurDuo;
before(async () => {
  if (hugoAbsent || chromeAbsent) return;
  navigateur = await launchBrowser();
  serveur = await servir(clair.out);
  serveurDuo = await servir(duo.out);
});
after(async () => { serveur?.close(); serveurDuo?.close(); await navigateur?.close(); });

async function ouvrir({ largeur = 1280, zoom = 1, scheme = "light", features = [], media = "", sombre = false, sansCss = false, chemin = "/candidats/graphique-barres/" } = {}) {
  const p = await navigateur.newPage();
  await p.send("Emulation.setDeviceMetricsOverride", { width: Math.round(largeur / zoom), height: 1600, deviceScaleFactor: zoom, mobile: false });
  await p.send("Emulation.setScrollbarsHidden", { hidden: true }).catch(() => {});
  await p.send("Emulation.setEmulatedMedia", { media, features: [{ name: "prefers-color-scheme", value: scheme }, ...features] });
  const base = `http://127.0.0.1:${(sombre ? serveurDuo : serveur).address().port}`;
  await p.goto(base + chemin);
  if (sansCss) await p.evaluate(`document.querySelectorAll('link[rel=stylesheet], style').forEach((n) => n.remove())`);
  return p;
}

/** Fonctions de mesure injectées dans la page. */
const OUTILS = `
  const rgb = (c) => {
    let m = /^rgba?\\(([\\d.]+)[ ,]+([\\d.]+)[ ,]+([\\d.]+)(?:[ ,/]+([\\d.]+%?))?\\)/.exec(c);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4] };
    m = /^color\\(srgb ([\\d.]+) ([\\d.]+) ([\\d.]+)(?: \\/ ([\\d.]+))?\\)/.exec(c);
    if (m) return { r: m[1] * 255, g: m[2] * 255, b: m[3] * 255, a: m[4] === undefined ? 1 : +m[4] };
    throw new Error('couleur non lue : ' + c);
  };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const fond = (el) => { for (let n = el; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.a > 0.99) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const fig = (id) => document.querySelector('[data-graphique="' + id + '"]');
`;

test("320 px : aucun défilement horizontal, ni de la page ni d'une figure, valeur et barre visibles", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ largeur: 320 });
  const r = await p.evaluate(`(() => { ${OUTILS}
    const trop = [...document.querySelectorAll('.lowdit-graphique')].filter((f) => f.scrollWidth > f.clientWidth + 1).map((f) => f.dataset.graphique);
    const dehors = [...document.querySelectorAll('.lowdit-graphique__valeur')].filter((v) => v.getBoundingClientRect().right > innerWidth + 0.5).length;
    const barre = fig('usage').querySelector('.lowdit-graphique__barre').getBoundingClientRect();
    return { page: document.documentElement.scrollWidth - innerWidth, trop, dehors, barre: barre.width };
  })()`);
  assert.ok(r.page <= 0, `la page défile de ${r.page} px`);
  assert.deepEqual(r.trop, []);
  assert.equal(r.dehors, 0, "une valeur dépasse de l'écran");
  assert.ok(r.barre > 20, `barre trop étroite : ${r.barre} px`);
  await p.close();
});

test("zoom 200 % (fenêtre de 640 px CSS) et 400 % (320 px CSS) : la mise en page se reflue", { skip: hugoAbsent || chromeAbsent }, async () => {
  for (const [largeur, zoom] of [[1280, 2], [1280, 4]]) {
    const p = await ouvrir({ largeur, zoom });
    const r = await p.evaluate(`(() => ({ page: document.documentElement.scrollWidth - innerWidth, vw: innerWidth,
      trop: [...document.querySelectorAll('.lowdit-graphique')].filter((f) => f.scrollWidth > f.clientWidth + 1).length }))()`);
    assert.ok(r.page <= 0, `zoom ${zoom * 100} % (${r.vw} px CSS) : la page défile de ${r.page} px`);
    assert.equal(r.trop, 0, `zoom ${zoom * 100} % : une figure déborde`);
    await p.close();
  }
});

test("les barres sont proportionnelles à la valeur, départ à zéro", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ largeur: 1280 });
  const r = await p.evaluate(`(() => { ${OUTILS}
    return [...fig('usage').querySelectorAll('.lowdit-graphique__ligne')].map((l) => {
      const part = parseFloat(l.style.getPropertyValue('--lowdit-graphique-part'));
      const piste = l.querySelector('.lowdit-graphique__piste'); const cadre = piste.getBoundingClientRect();
      const cs = getComputedStyle(piste); const interieur = cadre.width - parseFloat(cs.borderInlineStartWidth) - parseFloat(cs.borderInlineEndWidth);
      const barre = l.querySelector('.lowdit-graphique__barre')?.getBoundingClientRect();
      return { part, rapport: barre ? barre.width / interieur : 0 };
    });
  })()`);
  assert.ok(r.length >= 3);
  const max = Math.max(...r.map((x) => x.part));
  assert.ok(max <= 1.0001 && max > 0.99, "la plus grande barre vaut 1");
  for (const x of r) assert.ok(Math.abs(x.rapport - x.part) < 0.03, `part ${x.part} rendue ${x.rapport.toFixed(3)}`);
  await p.close();
});

test("contraste de la barre sur son fond : au moins 3:1 (WCAG 1.4.11), en clair", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({});
  const r = await p.evaluate(`(() => { ${OUTILS}
    const b = document.querySelector('[data-graphique="usage"] .lowdit-graphique__barre');
    return contraste(rgb(getComputedStyle(b).backgroundColor), fond(b.parentElement));
  })()`);
  assert.ok(r >= 3, `contraste ${r.toFixed(2)}:1`);
  await p.close();
});

test("texte en clair : titre, phrase à retenir, libellé, valeur et note à 4,5:1 au moins ; titre et phrase en texte courant", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({});
  const r = await p.evaluate(`(() => { ${OUTILS}
    const f = fig('usage'); const bg = fond(f);
    const c = (s) => getComputedStyle(f.querySelector(s));
    const t = (s) => contraste(rgb(c(s).color), bg);
    return { titre: t('.lowdit-graphique__titre'), retenir: t('.lowdit-graphique__retenir'), libelle: t('.lowdit-graphique__libelle'),
      valeur: t('.lowdit-graphique__valeur'), note: t('.lowdit-graphique__note'),
      memeCouleur: c('.lowdit-graphique__titre').color === getComputedStyle(f).color && c('.lowdit-graphique__retenir').color === getComputedStyle(f).color };
  })()`);
  for (const k of ["titre", "retenir", "libelle", "valeur", "note"]) assert.ok(r[k] >= 4.5, `${k} : ${r[k].toFixed(2)}:1`);
  assert.ok(r.memeCouleur, "titre ou phrase à retenir en texte discret (hérite du figcaption du kit)");
  await p.close();
});

test("mode sombre (marque à paires clair/sombre, préférence du système) : texte 4,5:1, barre 3:1, fond sombre", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ scheme: "dark", sombre: true });
  const r = await p.evaluate(`(() => { ${OUTILS}
    const f = fig('usage'); const bg = fond(f);
    const t = (s) => contraste(rgb(getComputedStyle(f.querySelector(s)).color), bg);
    const b = f.querySelector('.lowdit-graphique__barre');
    return { fondLum: lum(bg), valeur: t('.lowdit-graphique__valeur'), libelle: t('.lowdit-graphique__libelle'), retenir: t('.lowdit-graphique__retenir'), titre: t('.lowdit-graphique__titre'), note: t('.lowdit-graphique__note'), barre: contraste(rgb(getComputedStyle(b).backgroundColor), bg) };
  })()`);
  assert.ok(r.fondLum < 0.2, `le fond n'est pas sombre (luminance ${r.fondLum.toFixed(2)})`);
  for (const k of ["valeur", "libelle", "retenir", "titre", "note"]) assert.ok(r[k] >= 4.5, `${k} : ${r[k].toFixed(2)}:1`);
  assert.ok(r.barre >= 3, `barre : ${r.barre.toFixed(2)}:1`);
  await p.close();
});

test("surface « nuit » du kit : la figure y garde texte 4,5:1 et barre 3:1", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({});
  const r = await p.evaluate(`(() => { ${OUTILS}
    const f = fig('sur-nuit'); const bg = fond(f);
    const b = f.querySelector('.lowdit-graphique__barre');
    return { fondLum: lum(bg), valeur: contraste(rgb(getComputedStyle(f.querySelector('.lowdit-graphique__valeur')).color), bg), barre: contraste(rgb(getComputedStyle(b).backgroundColor), bg) };
  })()`);
  assert.ok(r.fondLum < 0.2, "fond de la surface nuit");
  assert.ok(r.valeur >= 4.5, `valeur ${r.valeur.toFixed(2)}:1`);
  assert.ok(r.barre >= 3, `barre ${r.barre.toFixed(2)}:1`);
  await p.close();
});

test("couleurs forcées : la barre reste visible (contraste 3:1 avec le fond), contour de piste visible", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ features: [{ name: "forced-colors", value: "active" }] });
  const r = await p.evaluate(`(() => { ${OUTILS}
    const l = fig('usage').querySelector('.lowdit-graphique__ligne');
    const b = l.querySelector('.lowdit-graphique__barre');
    const piste = getComputedStyle(l.querySelector('.lowdit-graphique__piste'));
    return { actif: matchMedia('(forced-colors: active)').matches, contraste: contraste(rgb(getComputedStyle(b).backgroundColor), fond(b.parentElement)),
      largeur: b.getBoundingClientRect().width, piste: piste.borderInlineStartStyle };
  })()`);
  assert.ok(r.actif, "forced-colors non émulé");
  assert.ok(r.contraste >= 3, `la barre se confond avec le fond (${r.contraste.toFixed(2)}:1) : elle disparaît en couleurs forcées`);
  assert.ok(r.largeur > 10);
  assert.notEqual(r.piste, "none");
  await p.close();
});

test("impression : la barre s'imprime même sans fond (contour) et la figure ne se coupe pas", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ media: "print", largeur: 760 });
  const r = await p.evaluate(`(() => {
    const f = document.querySelector('.lowdit-graphique'); const b = f.querySelector('.lowdit-graphique__barre'); const s = getComputedStyle(b);
    return { exact: s.printColorAdjust || s.webkitPrintColorAdjust, bordure: s.borderTopStyle, coupe: getComputedStyle(f).breakInside, large: b.getBoundingClientRect().width };
  })()`);
  assert.equal(r.exact, "exact");
  assert.notEqual(r.bordure, "none", "sans fond imprimé, la barre n'a plus de contour");
  assert.equal(r.coupe, "avoid");
  assert.ok(r.large > 10);
  await p.close();
});

test("sans CSS : chaque ligne se lit « libellé, valeur », titre et phrase à retenir présents, rien de masqué à l'écrit", { skip: hugoAbsent || chromeAbsent }, async () => {
  const p = await ouvrir({ sansCss: true });
  const r = await p.evaluate(`(() => [...document.querySelectorAll('.lowdit-graphique')].map((f) => ({
    id: f.dataset.graphique,
    titre: !!f.querySelector('.lowdit-graphique__titre')?.innerText.trim(),
    retenir: !!f.querySelector('.lowdit-graphique__retenir')?.innerText.trim(),
    lignes: [...f.querySelectorAll('.lowdit-graphique__ligne')].map((l) => l.innerText.replace(/\\s+/g, ' ').trim()),
    libelles: [...f.querySelectorAll('.lowdit-graphique__libelle')].map((x) => x.textContent.replace(/\\s+/g, ' ').trim()),
    valeurs: [...f.querySelectorAll('.lowdit-graphique__valeur')].map((x) => x.textContent.replace(/\\s+/g, ' ').trim()),
  })))()`);
  assert.ok(r.length >= 5);
  for (const f of r) {
    assert.ok(f.titre && f.retenir, `${f.id} : titre ou phrase invisible sans CSS`);
    f.lignes.forEach((t, i) => {
      assert.ok(t.startsWith(f.libelles[i]), `${f.id} : « ${t} » ne commence pas par le libellé`);
      assert.ok(t.endsWith(f.valeurs[i]), `${f.id} : « ${t} » ne finit pas par la valeur`);
    });
  }
  await p.close();
});
