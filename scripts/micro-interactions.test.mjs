import test from "node:test";
import assert from "node:assert/strict";
import { findChrome, launchBrowser, emulate } from "./banc/lib/cdp.mjs";
import { hugoAbsent } from "./lib/hugo-fixture.mjs";
import { siteJetable } from "./lib/site-jetable.mjs";

// Quatre micro-interactions choisies par l'humain (Plannotator, fil « Vacances », 2026-12-23) : liens de menu, menu sur
// téléphone, bouton « remplissage », volet. Chacune : l'état final est le bon, et rien ne bouge sous « réduire les animations ».

const AIDE = hugoAbsent || (!findChrome() && "Chrome absent");
const MENUS = '\n[[menus.main]]\n  name = "Un"\n  url = "/x/"\n[[menus.main]]\n  name = "Deux"\n  url = "/y/"\n[[menus.footer]]\n  name = "Pied"\n  url = "/y/"\n';
const GABARIT = '{{ define "main" }}{{ partial "components/button.html" (dict "text" "Plein") }} {{ partial "components/button.html" (dict "text" "Discret" "variant" "ghost") }}{{ partial "components/disclosure.html" (dict "id" "v" "title" "Volet" "body" "<p>Texte.</p>") }}{{ end }}';
const site = () => siteJetable({ "x/_index.md": "---\ntitle: X\n---\n", "y/_index.md": "---\ntitle: Y\n---\n" }, MENUS, { "layouts/x/list.html": GABARIT });

async function avecPage({ width, reducedMotion }, fn) {
  const s = await site(), browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await emulate(page, { width, height: 800, scheme: "light", reducedMotion });
    await page.goto(`${s.base}/x/`, 300);
    const style = (sel, props, pseudo = null) => page.evaluate(`(() => { const c = getComputedStyle(document.querySelector(${JSON.stringify(sel)}), ${JSON.stringify(pseudo)}); return ${JSON.stringify(props)}.map((p) => c[p]) })()`);
    const souris = async (type, sel) => {
      const p = await page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`);
      await page.send("Input.dispatchMouseEvent", { type, ...p, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
    };
    await fn({ page, style, souris, pause: (ms) => new Promise((r) => setTimeout(r, ms)) });
  } finally { await browser.close(); s.fermer(); }
}

for (const nav of [".lowdit-nav", ".lowdit-nav-secondaire"]) test(`lien de menu ${nav} : soulignement transparent au repos, coloré et remonté au survol`, { skip: AIDE }, () => avecPage({ width: 1280, reducedMotion: false }, async ({ style, souris, pause }) => {
  const a = `${nav} a[href*="/y/"]`, lire = () => style(a, ["textDecorationLine", "textDecorationColor", "textUnderlineOffset"]);
  const [ligne, couleur, bas] = await lire();
  assert.equal(ligne, "underline");
  assert.equal(couleur, "rgba(0, 0, 0, 0)", "le trait se voit au repos");
  await souris("mouseMoved", a); await pause(400);
  const [, survol, haut] = await lire();
  assert.notEqual(survol, "rgba(0, 0, 0, 0)", "le trait reste invisible au survol");
  assert.ok(parseFloat(haut) < parseFloat(bas), `le trait ne monte pas : ${bas} → ${haut}`);
}));

test("menu sur téléphone : trois barres puis une croix ; le menu ouvert est entier à la fin", { skip: AIDE }, () => avecPage({ width: 390, reducedMotion: false }, async ({ page, style, pause }) => {
  assert.equal(await page.evaluate(`document.querySelectorAll('.nav-toggle path').length`), 3);
  assert.deepEqual(await style(".nav-toggle path", ["transform"]), ["none"]);
  await page.evaluate(`document.querySelector('.nav-toggle').click()`); await pause(400);
  assert.notDeepEqual(await style(".nav-toggle path", ["transform"]), ["none"]);
  assert.deepEqual(await style(".nav-toggle path:nth-child(2)", ["opacity"]), ["0"]);
  assert.deepEqual(await style(".lowdit-nav", ["display", "opacity", "transform", "animationName"]), ["flex", "1", "none", "lowdit-menu-descendre"]);
}));

test("bouton : l'encre remplit au survol, le texte ne change pas de couleur, plus de grossissement", { skip: AIDE }, () => avecPage({ width: 1280, reducedMotion: false }, async ({ page, style, souris, pause }) => {
  for (const b of [".lowdit-main .lowdit-btn--primary", ".lowdit-main .lowdit-btn--ghost"]) {
    const [taille, texte] = await style(b, ["backgroundSize", "color"]);
    assert.equal(taille, "0px 100%");
    await souris("mouseMoved", b); await pause(400);
    assert.deepEqual(await style(b, ["backgroundSize", "color", "transform"]), ["100% 100%", texte, "none"]);
    await souris("mousePressed", b);
    await page.evaluate(`Promise.all(document.querySelector(${JSON.stringify(b)}).getAnimations().map((x) => x.finished))`); // la fin de la transition, pas une durée devinée
    assert.deepEqual(await style(b, ["backgroundSize", "transform"]), ["100% 100%", "matrix(0.96, 0, 0, 0.96, 0, 0)"], "l'encre reste pendant l'appui");
    await souris("mouseReleased", b);
  }
}));

test("volet : la hauteur passe par des valeurs intermédiaires, à l'ouverture et à la fermeture", { skip: AIDE }, () => avecPage({ width: 1280, reducedMotion: false }, async ({ page }) => {
  // Transitions vingt fois plus lentes, puis arrêtées en chemin : la mesure ne dépend pas de la vitesse de la machine.
  await page.send("Animation.enable");
  await page.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
  const basculer = () => page.evaluate(`(async () => {
    const d = document.querySelector('.lowdit-disclosure'), h = () => d.getBoundingClientRect().height, avant = h();
    d.open = !d.open;
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const t = document.getAnimations().find((x) => x.transitionProperty === 'block-size' || x.transitionProperty === 'height');
    if (!t) return { avant, milieu: null, apres: h() };
    t.pause(); t.currentTime = t.effect.getTiming().duration / 5; const milieu = h();
    document.getAnimations().forEach((x) => x.finish()); return { avant, milieu, apres: h() };
  })()`);
  for (const sens of ["ouverture", "fermeture"]) {
    const { avant, milieu, apres } = await basculer();
    assert.ok(Math.abs(apres - avant) > 20, `${sens} : le volet ne change pas de hauteur (${avant} → ${apres})`);
    assert.ok(milieu !== null && milieu > Math.min(avant, apres) + 5 && milieu < Math.max(avant, apres) - 5, `${sens} : la hauteur saute (${avant} → ${milieu} → ${apres})`);
  }
}));

test("« réduire les animations » : tout est à sa place, rien ne bouge", { skip: AIDE }, async () => {
  await avecPage({ width: 1280, reducedMotion: true }, async ({ page, style, souris }) => {
    await page.evaluate(`document.querySelector('.lowdit-disclosure').open = true`);
    assert.deepEqual(await style(".lowdit-disclosure > div", ["animationName", "clipPath"]), ["none", "none"]);
    assert.deepEqual(await style(".lowdit-disclosure > div", ["animationName"], "::before"), ["none"]);
    const b = ".lowdit-main .lowdit-btn--primary";
    await souris("mouseMoved", b); await souris("mousePressed", b);
    assert.deepEqual(await style(b, ["transform"]), ["none"]);
    await souris("mouseReleased", b);
  });
  await avecPage({ width: 390, reducedMotion: true }, async ({ page, style }) => {
    await page.evaluate(`document.querySelector('.nav-toggle').click()`);
    assert.deepEqual(await style(".lowdit-nav", ["display", "animationName"]), ["flex", "none"]);
  });
});
