import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findChrome, launchBrowser, emulate } from "./banc/lib/cdp.mjs";
import { hugoAbsent } from "./lib/hugo-fixture.mjs";
import { siteJetable } from "./lib/site-jetable.mjs";

// Écarts relevés sur les pages du catalogue (rapport P-ecarts-composants-a11y, 2026-12-22), revérifiés avant correction :
//   E4  titres de la démo accordéon et carte : même niveau que le titre « En situation » au-dessus d'eux ;
//   E6  démo « pile » : une action est un <button>, pas un lien sans destination ;
//   E7  nettoyage : h6 dans l'accordéon, transition sans effet retirée, lien de la méta de carte au-dessus de l'étirement du titre.
// Le catalogue vient des données du kit : un site jetable avec le modèle « brand » le produit en entier.

const TOML = '\n[params.lowdit]\n  model = "brand"\n[params.lowdit.catalogue]\n  chemin = ""\n  titre = "Catalogue"\n[params.lowdit.models.brand]\n  sheet = "none"\n';
const sansChrome = !findChrome() && "Chrome absent";
const AIDE = hugoAbsent || sansChrome;

async function avecCatalogue(f) {
  const site = await siteJetable({ "_index.md": "---\ntitle: A\n---\nx\n" }, TOML);
  try { return await f(site); } finally { site.fermer(); }
}
const lire = (site, chemin) => readFileSync(join(site.dossier, chemin, "index.html"), "utf8");

test("E4 : dans « En situation » (h3), les titres de la démo accordéon et carte sont des h4", { skip: hugoAbsent }, () => avecCatalogue(async (site) => {
  for (const c of ["accordeon", "carte"]) {
    const html = lire(site, `composants/${c}`);
    const zone = html.slice(html.indexOf('id="variantes"'), html.indexOf('<h3 id="quand"'));
    const niveaux = [...zone.matchAll(/<h([1-6])\b/g)].map((m) => +m[1]);
    assert.ok(niveaux.length >= 1, `${c} : la démo n'a pas de titre`);
    assert.deepEqual(niveaux.filter((n) => n !== 4), [], `${c} : titres de la démo en h${[...new Set(niveaux)].join(", h")} sous le h3 « En situation »`);
  }
}));

test("E6 : la démo « pile » n'a aucun lien sans destination (href=\"#\"), son action est un bouton", { skip: hugoAbsent }, () => avecCatalogue(async (site) => {
  for (const chemin of ["compositions/apercu-pile", "compositions"]) {
    const html = lire(site, chemin);
    assert.ok(html.includes("stack"), `${chemin} : la démo « pile » est absente`);
    assert.doesNotMatch(html, /<a[^>]*href="#"/, `${chemin} : lien sans destination`);
  }
  assert.match(lire(site, "compositions/apercu-pile"), /<button type="button" class="lowdit-btn lowdit-btn--ghost">/);
}));

test("E7 : h6 dans l'accordéon, pas de transition sans effet, lien de la méta de carte au-dessus du titre étiré", { skip: AIDE }, () => avecCatalogue(async (site) => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await emulate(page, { width: 1280, height: 900, scheme: "light", reducedMotion: false });
    await page.goto(`${site.base}/composants/accordeon/`, 300);
    const acc = await page.evaluate(`(() => {
      const s = document.querySelector('details.lowdit-accordion > summary'), h = document.createElement('h6'); h.textContent = 'Titre en h6'; s.append(h);
      const c = getComputedStyle(h), p = getComputedStyle(s), d = getComputedStyle(s.parentElement, '::details-content');
      return { marge: c.marginTop, taille: c.fontSize, tailleSummary: p.fontSize, graisse: c.fontWeight, transition: d.transitionDuration };
    })()`);
    assert.equal(acc.marge, "0px", "h6 sans marge dans le résumé");
    assert.equal(acc.taille, acc.tailleSummary, "h6 à la taille du résumé");
    assert.equal(acc.graisse, "700");
    assert.equal(acc.transition, "0s", "::details-content ne déclare pas de transition que le navigateur n'anime pas (hauteur instantanée mesurée dans Chrome 159)");
    await page.goto(`${site.base}/composants/carte/`, 300);
    const lien = await page.evaluate(`(() => {
      const meta = document.querySelector('.lowdit-card__meta'); if (!meta) return { absent: true };
      const a = document.createElement('a'); a.href = '/ailleurs/'; a.textContent = 'lien de la méta'; meta.append(a); a.scrollIntoView({ block: 'center' });
      const r = a.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { sur: t === a ? 'lui-même' : t.tagName.toLowerCase() + (t.closest('h2,h3,h4') ? ' du titre' : '') };
    })()`);
    assert.ok(!lien.absent, "la démo carte n'a pas de méta");
    assert.equal(lien.sur, "lui-même", "un lien dans la méta est recouvert par l'étirement du titre");
  } finally { await browser.close(); }
}));
