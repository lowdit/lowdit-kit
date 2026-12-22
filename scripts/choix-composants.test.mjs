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
