import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { findChrome, launchBrowser } from "./banc/lib/cdp.mjs";
import { servir } from "./lib/rendu.mjs";
import { KIT, hugoAbsent } from "./lib/hugo-fixture.mjs";
import { CIBLE_MIN, ciblesTropPetites } from "./lib/mobile.mjs";
import { PAGES, controler } from "./check-mobile.mjs";

// --- Cibles de 24 px (WCAG 2.2, 2.5.8) : la règle et ses exceptions, sans Chrome --------------------------------
const c = (nom, x, y, w, h, plus = {}) => ({ nom, x, y, w, h, ...plus });

test("cibles : 24 px suffit, 23 ne suffit pas quand une autre cible est à côté", () => {
  assert.equal(CIBLE_MIN, 24);
  assert.deepEqual(ciblesTropPetites([c("a", 0, 0, 24, 24), c("b", 24, 0, 24, 24)]), []);
  const r = ciblesTropPetites([c("a", 0, 0, 23, 24), c("b", 23, 0, 24, 24)]);
  assert.deepEqual(r.map((x) => x.nom), ["a"]);
});

test("cibles : exception d'espacement (cercle de 24 px sans autre cible) ; deux petites cibles trop proches échouent toutes deux", () => {
  const exc = {};
  assert.deepEqual(ciblesTropPetites([c("seule", 0, 0, 10, 10), c("loin", 100, 0, 24, 24)], exc), []);
  assert.equal(exc.seule, "espacement");
  const proches = ciblesTropPetites([c("g", 0, 0, 10, 10), c("d", 14, 0, 10, 10)]);
  assert.deepEqual(proches.map((x) => x.nom).sort(), ["d", "g"]);
  assert.equal(ciblesTropPetites([c("g", 0, 0, 10, 10), c("d", 40, 0, 10, 10)]).length, 0);
});

test("cibles : exceptions en ligne, natif et équivalent ; une cible trop petite contre une grande qui la touche échoue", () => {
  const exc = {};
  const voisine = c("grande", 10, 0, 40, 40);
  assert.deepEqual(ciblesTropPetites([c("phrase", 0, 0, 10, 10, { inline: true }), voisine], exc), []);
  assert.equal(exc.phrase, "en ligne");
  assert.deepEqual(ciblesTropPetites([c("case", 0, 0, 13, 13, { natif: true }), voisine], exc), []);
  assert.equal(exc.case, "natif");
  assert.deepEqual(ciblesTropPetites([c("icone", 0, 0, 10, 10, { href: "/x" }), c("texte", 10, 0, 60, 30, { href: "/x" })], exc), []);
  assert.equal(exc.icone, "équivalent");
  assert.deepEqual(ciblesTropPetites([c("collee", 0, 0, 10, 10), voisine]).map((x) => x.nom), ["collee"]);
});

// --- Chrome : le contrôle voit-il une page cassée ? Et une page saine ? ------------------------------------------------
const sansChrome = !findChrome() && "Chrome absent";
const HEAD = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title>`;
const STYLE_SAIN = `<style>body{margin:0;font:16px sans-serif}summary,button,a.b{display:block;min-width:44px;min-height:44px;margin:4px}*:focus-visible{outline:3px solid #00c}
.nav-toggle{display:none}.lowdit-nav{display:block}@media (max-width:48rem){.nav-toggle{display:inline-block;min-width:44px;min-height:44px}.lowdit-nav{display:none}.is-open .lowdit-nav{display:block}}
.lowdit-card{position:relative;border:1px solid #888;padding:12px;margin:8px}.lowdit-card a::after{content:"";position:absolute;inset:0}</style>`;
const NAV = `<a class="b" href="#m">Aller au contenu</a><header id="h" class="lowdit-header"><button class="nav-toggle" type="button" aria-expanded="false" hidden>Menu</button><nav class="lowdit-nav"><a class="b" href="/a">A</a></nav></header>`;
const NAV_JS = (escape, sortie = true) => `<script>var b=document.querySelector('.nav-toggle'),h=document.getElementById('h');b.hidden=false;
function set(o){b.setAttribute('aria-expanded',String(o));h.classList.toggle('is-open',o)}b.addEventListener('click',function(){set(b.getAttribute('aria-expanded')!=='true')});
${escape ? "document.addEventListener('keydown',function(e){if(e.key==='Escape'){set(false);b.focus()}});" : ""}
${sortie ? "h.addEventListener('focusout',function(e){if(e.relatedTarget&&!h.contains(e.relatedTarget))set(false)});" : ""}</script>`;
const page = (corps, style = STYLE_SAIN, js = "") => `${HEAD}${style}</head><body>${NAV}<main id="m">${corps}</main>${js}</body></html>`;
const ACCORDEON = (bloque) => `<details class="lowdit-accordion"><summary>Un</summary><div>texte</div></details><details class="lowdit-accordion"><summary>Deux</summary><div>texte</div></details>${bloque ? `<script>document.querySelectorAll('summary').forEach(function(s){s.addEventListener('click',function(e){e.preventDefault()})})</script>` : ""}`;
const CARTE = (etendue) => `<article class="lowdit-card"><h3><a href="/c" ${etendue ? "" : 'style="position:static"'}>Titre</a></h3><p>Texte de la carte, assez long pour la remplir.</p></article>${etendue ? "" : "<style>.lowdit-card a::after{display:none}</style>"}`;

function ecrire(dir, pages) {
  for (const [chemin, html] of Object.entries(pages)) { mkdirSync(join(dir, chemin), { recursive: true }); writeFileSync(join(dir, chemin, "index.html"), html); }
}
async function jouer(pages, liste) {
  const dir = mkdtempSync(join(tmpdir(), "check-mobile-"));
  const srv = await servir(dir), browser = await launchBrowser();
  try { ecrire(dir, pages); return await controler(`http://127.0.0.1:${srv.address().port}/`, { pages: liste, largeurs: [320], browser }); }
  finally { await browser.close(); srv.close(); rmSync(dir, { recursive: true, force: true }); }
}
const rouges = (r) => r.filter((x) => !x.ok).map((x) => x.controle).sort();

test("check-mobile : des pages saines (menu, accordéon, carte) sont vertes", { skip: sansChrome }, async () => {
  const r = await jouer({ "": page('<p>Bonjour <a class="b" href="/z">suite</a></p>', STYLE_SAIN, NAV_JS(true)), "composants/accordeon": page(ACCORDEON(false)), "composants/carte": page(CARTE(true)) },
    ["/", "/composants/accordeon/", "/composants/carte/"]);
  assert.deepEqual(rouges(r), [], JSON.stringify(r.filter((x) => !x.ok)));
  assert.ok(r.some((x) => x.controle === "navigation-clavier" && x.ok) && r.some((x) => x.controle === "accordeon" && x.ok) && r.some((x) => x.controle === "carte" && x.ok));
});

test("check-mobile : une page cassée donne rouge au débordement, aux cibles, au clavier et au reflow à 400 %", { skip: sansChrome }, async () => {
  const casse = page(`<div style="width:700px;background:#eee">trop large</div><p><button type="button" style="width:12px;height:12px;min-width:0;min-height:0;margin:0;outline:none">x</button><button type="button" style="width:12px;height:12px;min-width:0;min-height:0;margin:0;outline:none">y</button></p>`,
    STYLE_SAIN + "<style>button:focus-visible{outline:none}</style>");
  const r = await jouer({ "casse": casse }, ["/casse/"]);
  assert.deepEqual(rouges(r), ["cibles", "clavier", "debordement", "reflow-400"], JSON.stringify(r));
});

test("check-mobile : un menu qui ne se ferme pas à Échap, un accordéon bloqué et une carte non étendue sont rouges", { skip: sansChrome }, async () => {
  const r = await jouer({ "": page('<p>Bonjour <a class="b" href="/z">suite</a></p>', STYLE_SAIN, NAV_JS(false)), "composants/accordeon": page(ACCORDEON(true)), "composants/carte": page(CARTE(false)) },
    ["/", "/composants/accordeon/", "/composants/carte/"]);
  const ko = r.filter((x) => !x.ok).map((x) => x.controle).sort();
  assert.deepEqual(ko, ["accordeon", "carte", "navigation-clavier"], JSON.stringify(r.filter((x) => !x.ok)));
});

test("check-mobile : un menu qui reste ouvert quand le focus sort de l'en-tête (Tab, Maj+Tab) est rouge, et Échap seul ne suffit pas", { skip: sansChrome }, async () => {
  const r = await jouer({ "": page('<p>Bonjour <a class="b" href="/z">suite</a></p>', STYLE_SAIN, NAV_JS(true, false)) }, ["/"]);
  assert.deepEqual(rouges(r), ["navigation-sortie-maj-tab", "navigation-sortie-tab"], JSON.stringify(r.filter((x) => !x.ok)));
  assert.ok(r.some((x) => x.controle === "navigation-clavier" && x.ok), "Échap ferme bien le menu : seul le focus sortant est en cause");
});

// --- Le kit lui-même : son site de démonstration, à 320 et 390 px ----------------------------------------------------
test("check-mobile : les composants du kit (accordéon, bouton, disclosure, carte, aperçu, navigation) passent à 320 et 390 px", { skip: sansChrome || hugoAbsent }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "check-mobile-kit-"));
  const srv = await (async () => {
    cpSync(join(KIT, "exampleSite"), join(dir, "site"), { recursive: true });
    writeFileSync(join(dir, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
    const b = spawnSync("hugo", ["--noBuildLock", "-d", join(dir, "out")], { cwd: join(dir, "site"), encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(dir, "go.work") } });
    assert.equal(b.status, 0, b.stdout + b.stderr);
    return servir(join(dir, "out"));
  })();
  const browser = await launchBrowser();
  try {
    const r = await controler(`http://127.0.0.1:${srv.address().port}/`, { pages: PAGES, largeurs: [320, 390], browser });
    assert.deepEqual(r.filter((x) => !x.ok), [], r.filter((x) => !x.ok).map((x) => `${x.controle} ${x.largeur} ${x.page} : ${x.detail}`).join("\n"));
    // Rien n'a été sauté : 5 contrôles généraux ou composants par page et largeur, plus le reflow.
    for (const n of ["debordement", "cibles", "clavier", "navigation-tactile", "navigation-clavier", "navigation-sortie-tab", "navigation-sortie-maj-tab", "navigation-tactile-ouverture", "accordeon", "disclosure", "bouton", "carte", "apercu", "reflow-400"])
      assert.ok(r.some((x) => x.controle === n), `contrôle « ${n} » absent`);
  } finally { await browser.close(); srv.close(); rmSync(dir, { recursive: true, force: true }); }
});
