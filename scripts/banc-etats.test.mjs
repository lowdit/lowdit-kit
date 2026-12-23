import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servir } from "./lib/rendu.mjs";
import { findChrome, launchBrowser } from "./banc/lib/cdp.mjs";
import { ETATS, LARGEUR_IMPRESSION, largeursDe, lireEtats, snapshotEtats } from "./banc/etats-snapshot.mjs";
import { diffSnapshots } from "./banc/style-snapshot.mjs";

// Le banc d'états (scripts/banc/etats-snapshot.mjs) doit VOIR une différence dans chaque état : on lui donne une page
// et sa copie où une seule règle change par état, et il doit sortir un écart dans survol, focus, menu, ouvert, sombre,
// impression. Sans Chrome, seules les fonctions pures tournent.

test("lireEtats : liste, « tous », nom inconnu refusé", () => {
  assert.deepEqual(lireEtats("survol, focus"), ["survol", "focus"]);
  assert.deepEqual(lireEtats("tous"), ETATS);
  assert.deepEqual(lireEtats("focus,focus"), ["focus"]);
  assert.throws(() => lireEtats("lune"), /état « lune » inconnu/);
  assert.throws(() => lireEtats(" , "), /attend une liste/);
});

test("largeursDe : l'impression a la sienne, le menu replié n'existe que sous 48 rem", () => {
  assert.deepEqual(largeursDe("impression", [390, 1280]), [LARGEUR_IMPRESSION]);
  assert.deepEqual(largeursDe("menu", [390, 1280]), [390]);
  assert.deepEqual(largeursDe("survol", [390, 1280]), [390, 1280]);
});

const CSS = (v) => `
body{margin:0;background:#fff;color:#111;font:16px sans-serif}
.nav-toggle{display:none}
@media (max-width:48rem){.nav-toggle{display:inline-flex}.lowdit-nav{display:none}.is-open .lowdit-nav{display:flex;background:${v.menu}}}
.lien{color:rgb(10,10,10)}
.lien:hover{color:${v.survol}}
a:focus-visible{outline:${v.focus}}
@media (prefers-color-scheme:dark){body{background:${v.sombre};color:#fff}}
@media print{${v.impression}}
details[open]{background:${v.ouvert}}`;
const BON = { menu: "#eee", survol: "rgb(200,0,0)", focus: "3px solid rgb(0,0,200)", sombre: "#000", impression: ".lowdit-nav{display:none}", ouvert: "rgb(250,250,200)" };
const CASSE = { menu: "#ccc", survol: "rgb(0,0,0)", focus: "none", sombre: "#111", impression: ".nothing{display:none}", ouvert: "rgb(200,250,200)" };
const PAGE = (v) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title><style>${CSS(v)}</style></head><body>
<header id="h"><button class="nav-toggle" type="button" aria-expanded="false">Menu</button><nav class="lowdit-nav"><a href="#a">A</a></nav></header>
<main><p><a class="lien" href="#x">Lien</a></p><details><summary>Plus</summary><p>Texte</p></details></main>
<script>document.querySelector('.nav-toggle').addEventListener('click', function () { var h = document.getElementById('h'); var o = h.classList.toggle('is-open'); this.setAttribute('aria-expanded', String(o)); });</script>
</body></html>`;

const sansChrome = !findChrome() && "Chrome absent";

async function relever(v) {
  const dir = mkdtempSync(join(tmpdir(), "banc-etats-"));
  const srv = await servir(dir);
  const browser = await launchBrowser();
  try {
    writeFileSync(join(dir, "index.html"), PAGE(v));
    return await snapshotEtats(`http://127.0.0.1:${srv.address().port}/`, ["/"], { widths: [390], browser, warn: () => {} });
  } finally { await browser.close(); srv.close(); rmSync(dir, { recursive: true, force: true }); }
}

test("banc d'états : deux relevés de la même page ne diffèrent nulle part, et chaque état a relevé quelque chose", { skip: sansChrome }, async () => {
  const [a, b] = [await relever(BON), await relever(BON)];
  for (const e of ETATS) assert.ok(Object.keys(a.snap[`${e === "impression" ? LARGEUR_IMPRESSION : 390}|/|${e}`] ?? {}).length > 0, `état « ${e} » : rien relevé`);
  const d = diffSnapshots(a.snap, b.snap, { presence: true });
  assert.deepEqual([d.rows.length, d.structural], [0, 0]);
  assert.deepEqual(a.defauts, []);
});

test("banc d'états : une règle changée dans un seul état donne un écart dans cet état, et dans lui seul", { skip: sansChrome }, async () => {
  const [a, b] = [await relever(BON), await relever(CASSE)];
  const d = diffSnapshots(a.snap, b.snap, { presence: true });
  const vues = new Set(d.rows.map(([, e]) => e.view.split("|")[2]));
  // `view` n'est que le premier exemple d'un groupe : on compte donc aussi par état les groupes qui portent la propriété attendue.
  const dit = (etat, prop) => d.rows.some(([g, e]) => e.view.endsWith(`|${etat}`) && g.includes(` · ${prop} :`));
  assert.ok(dit("survol", "color"), "survol : couleur au survol non vue");
  assert.ok(dit("focus", "outline-style"), "focus : contour non vu");
  assert.ok(dit("menu", "background-color"), "menu : fond du menu ouvert non vu");
  assert.ok(dit("ouvert", "background-color"), "ouvert : fond du <details> ouvert non vu");
  assert.ok(dit("sombre", "background-color"), "sombre : fond sombre non vu");
  assert.ok(dit("impression", "présence"), "impression : règle d'impression non vue (le menu n'est plus masqué)");
  assert.deepEqual([...vues].sort(), ["focus", "impression", "menu", "ouvert", "sombre", "survol"]);
  // Le focus sans contour est aussi un défaut à lui seul, relevé côté cassé et jamais côté sain.
  assert.deepEqual(a.defauts, []);
  assert.ok(b.defauts.some((x) => /le focus clavier ne change rien/.test(x)), b.defauts.join("\n"));
});
