import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { findChrome, launchBrowser, emulate } from "./banc/lib/cdp.mjs";
import { servir } from "./lib/rendu.mjs";
import { KIT, hugoAbsent } from "./lib/hugo-fixture.mjs";

// Accueil du catalogue (layouts/catalogue/accueil.html) : trois cartes, chacune avec un spécimen posé sur un plateau.
// Défaut constaté à 1280 px sur Brand : le texte du spécimen « Éléments » et les boutons de « Composants » passaient une lettre par ligne,
// le spécimen « Compositions » restait vide (largeur 0). Le test construit la page dans un site jetable, la lit dans Chrome à cinq largeurs
// et mesure : aucun mot coupé au milieu, aucune boîte du spécimen de largeur nulle, rien qui sorte du plateau.

const ACCUEIL = `---
title: Accueil de test
type: catalogue
layout: accueil
energie: affiche
accueil:
  surtitre: Le design system
  titre: Une donnée entre. Une page sort.
  signe: marque
  actions:
    - { texte: Voir les composants, lien: /composants/ }
  entrees:
    titre: Ce que contient le kit
    texte: Trois portes d'entrée.
    liste:
      - { titre: Éléments, lien: /elements/, specimen: elements, texte: "Les balises HTML, habillées une fois pour toutes." }
      - { titre: Composants, lien: /composants/, specimen: composants, texte: "Bouton, carte, accordéon, avec leur aperçu vivant." }
      - { titre: Compositions, lien: /compositions/, specimen: compositions, texte: "La manière de poser les blocs : pile, colonnes, bande." }
---
`;

const MESURE = `(() => {
  const mots = (el) => (el.textContent || "").split(/\\s+/).filter((m) => m.length > 3);
  const lignes = (el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size; };
  return [...document.querySelectorAll('.lowdit-card[data-entree]')].map((carte) => {
    const plateau = carte.querySelector('.plateau'), sp = plateau.querySelector('[data-specimen]');
    const p = plateau.getBoundingClientRect(), s = sp.getBoundingClientRect();
    const feuilles = [...sp.querySelectorAll('*')].filter((e) => e.children.length === 0 || e.tagName === 'SPAN' || e.tagName === 'BUTTON');
    const coupes = [];
    for (const e of feuilles) {
      const texte = (e.textContent || '').trim(); if (!texte) continue;
      const nbMots = texte.split(/\\s+/).length, l = lignes(e);
      // Un mot par ligne au plus ; une boîte de texte plus haute que large est un texte écrit en colonne, une lettre par ligne.
      if (l > nbMots + 1 || (l > 1 && e.getBoundingClientRect().height > 4 * e.getBoundingClientRect().width)) coupes.push(texte.slice(0, 20) + ' : ' + l + ' lignes');
    }
    const nulles = [...sp.querySelectorAll('i,button,span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width < 1 && (e.textContent.trim() || e.tagName === 'I'); }).length;
    return { entree: carte.dataset.entree, coupes, nulles, specimenLargeur: Math.round(s.width), sort: s.right > p.right + 1 || s.left < p.left - 1 };
  });
})()`;

const sansChrome = !findChrome();

test("accueil du catalogue : les spécimens des trois cartes tiennent dans leur plateau à 320, 390, 768, 1280 et 1440 px", { skip: (sansChrome && "Chrome absent") || hugoAbsent }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "accueil-cartes-"));
  let srv, browser;
  try {
    const site = join(dir, "site");
    mkdirSync(join(site, "content"), { recursive: true });
    writeFileSync(join(site, "go.mod"), "module example.org/accueil\n\ngo 1.27\n");
    writeFileSync(join(dir, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
    writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ntheme = ["github.com/lowdit/lowdit-kit"]\ndefaultContentLanguage = "fr"\ndisableKinds = ["taxonomy", "term", "rss", "sitemap"]\n');
    writeFileSync(join(site, "content", "_index.md"), ACCUEIL);
    const b = spawnSync("hugo", ["--noBuildLock", "-d", join(dir, "out")], { cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(dir, "go.work") } });
    assert.equal(b.status, 0, b.stdout + b.stderr);
    srv = await servir(join(dir, "out"));
    browser = await launchBrowser();
    const defauts = [];
    for (const w of [320, 390, 768, 1280, 1440]) {
      const page = await browser.newPage();
      await emulate(page, { width: w, height: 900, scheme: "light", reducedMotion: true });
      await page.goto(`http://127.0.0.1:${srv.address().port}/`, 300);
      const cartes = await page.evaluate(MESURE);
      assert.equal(cartes.length, 3, `${w} px : trois cartes attendues`);
      for (const c of cartes) {
        if (c.coupes.length) defauts.push(`${w} px, ${c.entree} : texte coupé (${c.coupes.join(" ; ")})`);
        if (c.nulles) defauts.push(`${w} px, ${c.entree} : ${c.nulles} boîte(s) de largeur nulle`);
        if (c.specimenLargeur < 20) defauts.push(`${w} px, ${c.entree} : spécimen large de ${c.specimenLargeur} px`);
        if (c.sort) defauts.push(`${w} px, ${c.entree} : le spécimen sort du plateau`);
      }
      await page.close?.();
    }
    assert.deepEqual(defauts, [], defauts.join("\n"));
  } finally { await browser?.close(); srv?.close(); rmSync(dir, { recursive: true, force: true }); }
});
