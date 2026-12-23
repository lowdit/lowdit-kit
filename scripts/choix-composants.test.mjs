import test from "node:test";
import assert from "node:assert/strict";
import { findChrome, launchBrowser, emulate } from "./banc/lib/cdp.mjs";
import { hugoAbsent } from "./lib/hugo-fixture.mjs";
import { siteJetable } from "./lib/site-jetable.mjs";

// Trois choix de l'humain (Plannotator, fil « Vacances », 2026-12-22) sur les écarts E2, E3 et E5 du rapport
// P-ecarts-composants-a11y : E2 lien désactivé annoncé « lien, indisponible » ; E3 `aria-current="page"` pour l'URL exacte et
// `aria-current="true"` pour la rubrique ancêtre, deux signes visibles hors couleur ; E5 plus de coupe du texte des cartes étroites.

const sansChrome = !findChrome() && "Chrome absent";
const AIDE = hugoAbsent || sansChrome;

test("E2 : un lien désactivé est exposé comme un lien indisponible (role=link, aria-disabled, sans href), hors de l'ordre de tabulation", { skip: AIDE }, async () => {
  const site = await siteJetable({ "x/_index.md": "---\ntitle: X\n---\n" }, "", {
    "layouts/x/list.html": '{{ define "main" }}{{ partial "components/button.html" (dict "text" "Lien indisponible" "href" "/ailleurs/" "disabled" true) }}{{ partial "components/button.html" (dict "text" "Lien actif" "href" "/ailleurs/") }}{{ end }}',
  });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await emulate(page, { width: 1280, height: 900, scheme: "light", reducedMotion: true });
    await page.goto(`${site.base}/x/`, 300);
    await page.send("Accessibility.enable");
    const { nodes } = await page.send("Accessibility.getFullAXTree");
    const portent = nodes.filter((x) => x.name?.value === "Lien indisponible" && !x.ignored);
    const n = portent.find((x) => x.role?.value === "link");
    assert.ok(n, `le lien désactivé n'a pas le rôle « link » (rôles vus : ${portent.map((x) => x.role?.value).join(", ")}) : il est lu comme du texte brut`);
    assert.equal(n.properties?.find((p) => p.name === "disabled")?.value.value, true, "l'état « indisponible » n'est pas exposé");
    const focalisable = await page.evaluate(`(() => { const a = document.querySelector('a[aria-disabled]'); a.focus(); return document.activeElement === a })()`);
    assert.equal(focalisable, false, "le lien désactivé ne prend pas le focus (pas de href)");
    assert.equal(await page.evaluate(`document.querySelector('a[aria-disabled]').hasAttribute('href')`), false);
  } finally { await browser.close(); site.fermer(); }
});

// --- E3 : la page exacte est « page », la rubrique ancêtre est « true », dans les trois navigations -------------------------
const TOML_NAV = `
[[menus.main]]
  name = "Accueil"
  url = "/"
  weight = 1
[[menus.main]]
  name = "Rubrique"
  url = "/rub/"
  weight = 2
[[menus.main]]
  name = "Autre"
  url = "/autre/"
  weight = 3
[[menus.footer]]
  name = "Rubrique pied"
  url = "/rub/"
  weight = 1
[[menus.footer]]
  name = "Autre pied"
  url = "/autre/"
  weight = 2
`;
const PAGES_NAV = {
  "_index.md": "---\ntitle: Accueil\n---\n",
  "rub/_index.md": "---\ntitle: Rubrique\n---\n",
  "rub/sous/_index.md": "---\ntitle: Sous-rubrique\n---\n",
  "rub/sous/feuille.md": "---\ntitle: Feuille\nlayout: doc\n---\ntexte\n",
  "rub/soeur.md": "---\ntitle: Soeur\n---\n",
  "autre/_index.md": "---\ntitle: Autre\n---\n",
};
// Une page de documentation d'essai (gabarit `doc` du site, qui remplace celui du kit) : navigation de doc sur les enfants de « rub »,
// la page affichée est dans la sous-rubrique ; la feuille doc.css est chargée parce que la page est en `layout: doc`.
const LAYOUT_NAVDOC = '{{ define "main" }}<div class="lowdit-doc">{{ partial "lowdit/doc-nav.html" (dict "page" . "titre" "Doc" "pages" (site.GetPage "/rub").Pages) }}</div>{{ end }}';

const LIRE_NAV = `(() => {
  const val = (sel) => { const a = document.querySelector(sel); return a ? a.getAttribute('aria-current') : 'absent'; };
  const style = (sel) => { const a = document.querySelector(sel); if (!a) return null; const s = getComputedStyle(a);
    return { graisse: +s.fontWeight, souligne: s.textDecorationLine.includes('underline') && !/^rgba\\(.*, 0\\)$|^transparent$/.test(s.textDecorationColor), /* un trait transparent ne se voit pas */ epaisseur: parseFloat(s.textDecorationThickness) || 0 }; };
  return {
    principal: [...document.querySelectorAll('#main-nav a')].map((a) => [a.textContent.trim(), a.getAttribute('aria-current')]),
    pied: [...document.querySelectorAll('.lowdit-nav-secondaire a')].map((a) => [a.textContent.trim(), a.getAttribute('aria-current')]),
    doc: [...document.querySelectorAll('.lowdit-doc__nav a')].map((a) => [a.textContent.trim(), a.getAttribute('aria-current')]),
    styles: { principal: style('#main-nav a[aria-current="true"]'), repos: style('#main-nav a:not([aria-current])'),
      pied: style('.lowdit-nav-secondaire a[aria-current="true"]'), piedRepos: style('.lowdit-nav-secondaire a:not([aria-current])'),
      doc: style('.lowdit-doc__nav a[aria-current="true"]'), docRepos: style('.lowdit-doc__nav a:not([aria-current])') },
  };
})()`;

test("E3 : page exacte = aria-current=page, rubrique ancêtre = true, jamais deux « page » ; l'ancêtre se voit sans la couleur", { skip: AIDE }, async () => {
  const site = await siteJetable(PAGES_NAV, TOML_NAV, { "layouts/_default/doc.html": LAYOUT_NAVDOC });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await emulate(page, { width: 1280, height: 900, scheme: "light", reducedMotion: true });
    const lire = async (chemin) => { await page.goto(`${site.base}${chemin}`, 300); return page.evaluate(LIRE_NAV); };
    const dict = (l) => Object.fromEntries(l);

    // Page exacte : « page » pour elle, rien pour les autres.
    const rub = await lire("/rub/");
    assert.equal(dict(rub.principal).Rubrique, "page");
    assert.equal(dict(rub.principal).Accueil, null, "l'accueil n'est pas courant sur /rub/");
    assert.equal(dict(rub.pied)["Rubrique pied"], "page");

    // Page plus bas dans la rubrique : « true » pour la rubrique, jamais « page ».
    const feuille = await lire("/rub/sous/feuille/");
    assert.equal(dict(feuille.principal).Rubrique, "true", "menu principal : la rubrique ancêtre porte aria-current=true");
    assert.equal(dict(feuille.principal).Autre, null);
    assert.equal(feuille.principal.filter(([, v]) => v === "page").length, 0, "aucun lien « page » : aucune de ces adresses n'est la page affichée");
    assert.equal(dict(feuille.pied)["Rubrique pied"], "true", "menu de pied : même règle");
    assert.equal(dict(feuille.doc)["Sous-rubrique"], "true", "navigation de doc : même règle");

    // Au moins deux signes visibles hors couleur pour « true » par rapport à un lien de repos : graisse, soulignement (ou, quand le lien
    // de repos est déjà souligné comme au pied de page, un soulignement plus épais).
    for (const [nom, vrai, repos] of [["principal", feuille.styles.principal, feuille.styles.repos], ["pied", feuille.styles.pied, feuille.styles.piedRepos], ["doc", feuille.styles.doc, feuille.styles.docRepos]]) {
      assert.ok(vrai && repos, `${nom} : lien courant ou lien de repos absent`);
      const signes = [vrai.graisse > repos.graisse, vrai.souligne && (!repos.souligne || vrai.epaisseur > repos.epaisseur)].filter(Boolean).length;
      assert.equal(signes, 2, `${nom} : ${signes} signe(s) hors couleur au lieu de 2 (${JSON.stringify(vrai)} contre ${JSON.stringify(repos)})`);
    }

    // Sur petit écran, menu replié ouvert, en clair comme en sombre : la rubrique ancêtre garde ses deux signes hors couleur.
    for (const scheme of ["light", "dark"]) {
      await emulate(page, { width: 390, height: 800, scheme, reducedMotion: true });
      await page.goto(`${site.base}/rub/sous/feuille/`, 300);
      await page.evaluate(`document.querySelector('.nav-toggle').click()`);
      const m = await page.evaluate(LIRE_NAV);
      const vrai = m.styles.principal, repos = m.styles.repos;
      assert.ok(vrai && repos, `${scheme} 390 px : lien de rubrique ou de repos absent`);
      const signes = [vrai.graisse > repos.graisse, vrai.souligne && !repos.souligne].filter(Boolean).length;
      assert.equal(signes, 2, `${scheme} 390 px, menu ouvert : ${signes} signe(s) hors couleur au lieu de 2 (${JSON.stringify(vrai)} contre ${JSON.stringify(repos)})`);
      assert.equal(await page.evaluate(`document.querySelector('#main-nav a[aria-current="true"]').checkVisibility()`), true, `${scheme} : la rubrique courante n'est pas visible dans le menu ouvert`);
    }
  } finally { await browser.close(); site.fermer(); }
});

// --- E5 : plus de coupe du texte de la carte dans une grille étroite --------------------------------------------------------
const LONG = "Un texte de carte assez long pour tenir sur bien plus de trois lignes dans une colonne de vingt rem : il décrit la page, son contexte, ce que le lecteur y trouvera, et il ne doit pas être coupé après la troisième ligne, sinon la suite n'est lisible nulle part ailleurs que sur la page cible.";

test("E5 : le texte d'une carte dans une grille étroite (sous 24 rem) n'est pas coupé à 3 lignes", { skip: AIDE }, async () => {
  const site = await siteJetable({ "x/_index.md": `---\ntitle: Carte\ndescription: "${LONG}"\n---\n` }, "", {
    "layouts/x/list.html": '{{ define "main" }}<ul class="lowdit-cards" style="max-width:19rem;margin-inline:0"><li>{{ partial "catalog/card.html" (dict "page" . "heading" "h2") }}</li></ul>{{ end }}',
  });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await emulate(page, { width: 320, height: 900, scheme: "light", reducedMotion: true });
    await page.goto(`${site.base}/x/`, 300);
    const m = await page.evaluate(`(() => { const p = document.querySelector('.lowdit-card__body'), s = getComputedStyle(p), lh = parseFloat(s.lineHeight);
      return { clamp: s.webkitLineClamp, lignes: Math.round(p.getBoundingClientRect().height / lh), coupe: p.scrollHeight > p.clientHeight + 1, largeurLi: Math.round(p.closest('li').getBoundingClientRect().width) }; })()`);
    assert.ok(m.largeurLi < 24 * 16, `la grille d'essai doit être sous 24 rem (${m.largeurLi} px)`);
    assert.equal(m.clamp, "none", "line-clamp ne doit plus s'appliquer");
    assert.ok(m.lignes > 3, `le texte doit occuper plus de 3 lignes dans une colonne étroite (${m.lignes})`);
    assert.equal(m.coupe, false, "du texte est caché par overflow");
  } finally { await browser.close(); site.fermer(); }
});
