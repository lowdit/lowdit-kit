#!/usr/bin/env node
/* Contrôle du kit sur petit écran, dans Chrome, à 320 et 390 px (aucun émulateur Android ni iOS) — lot « tests mobile », 2026-12-22.
 *
 *   node scripts/check-mobile.mjs <dossier-construit> [--pages /a/,/b/] [--largeurs 320,390] [--json <sortie>]
 *   Sortie 0 : tout est vert ; 1 : au moins un contrôle rouge ; 2 : usage ; 77 : Chrome absent (jamais vert à vide).
 *
 * Par page et par largeur (la fenêtre émule un téléphone : `mobile`, viewport de la page respecté) :
 *   debordement   la page ne défile pas à l'horizontale et aucune boîte ne sort de la fenêtre sans qu'un ancêtre ne la coupe (WCAG 1.4.10)
 *   cibles        cibles tactiles d'au moins 24 × 24 px CSS, sauf exceptions du critère 2.5.8 (espacement, en ligne, natif, équivalent)
 *   clavier       parcours Tab (60 arrêts au plus) : le focus ne se perd pas, il se voit (contour ou ombre, sur l'élément ou son étiquette),
 *                 n'est pas masqué (2.4.11) et l'ordre ne revient pas en arrière de plus de 8 px
 * Par page, à 400 % (fenêtre de 1280 px zoomée à 400 % = 320 px CSS, vers le bas seulement) :
 *   reflow-400    pas de défilement horizontal, pas de texte rogné
 * Par composant (page /composants/<nom>/ ; la navigation sur la page « / »), au doigt (Input.dispatchTouchEvent) et au clavier :
 *   navigation    le bouton du menu : toucher ouvre, toucher referme ; Entrée ouvre, Échap referme et rend le focus au bouton ; cibles du menu ouvert ;
 *                 Tab et Maj+Tab qui sortent de l'en-tête referment le menu (le premier élément atteint n'est pas recouvert) ; l'ouverture au toucher tient
 *   accordeon     toucher, Entrée et Espace ouvrent et ferment un bloc
 *   disclosure    idem
 *   bouton        toucher, Entrée et Espace déclenchent le bouton ; un bouton désactivé ne déclenche rien
 *   carte         toucher dans le coin de la carte suit son lien (lien étendu à la carte)
 *   apercu        toucher choisit la largeur, les flèches changent de choix au clavier, le cadre reste dans la fenêtre
 * Ce que le contrôle ne couvre pas : vrai doigt (taille de la pointe, précision), Safari iOS, lecteurs d'écran, orientation paysage.
 */
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { findChrome, launchBrowser, emulate } from "./banc/lib/cdp.mjs";
import { servir } from "./lib/rendu.mjs";
import { MESURE, ciblesTropPetites, debordement } from "./lib/mobile.mjs";

export const PAGES = ["/", "/composants/accordeon/", "/composants/bouton/", "/composants/disclosure/", "/composants/carte/", "/composants/apercu/"];
const MAX_TAB = 60;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const TOUCHES = {
  Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }, Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" },
  Space: { key: " ", code: "Space", windowsVirtualKeyCode: 32, text: " " }, Escape: { key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 },
  "Maj+Tab": { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, modifiers: 8 },
};

async function appuyer(page, nom) {
  const t = TOUCHES[nom];
  await page.send("Input.dispatchKeyEvent", { type: t.text ? "keyDown" : "rawKeyDown", ...t });
  await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: t.key, code: t.code, windowsVirtualKeyCode: t.windowsVirtualKeyCode, modifiers: t.modifiers ?? 0 });
  await pause(70);
}
/** Centre d'un élément (après l'avoir amené à l'écran), en coordonnées de la fenêtre. */
const centre = (page, sel, i = 0, dx = 0.5, dy = 0.5) => page.evaluate(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if (!e) return null;
  e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width * ${dx}, y: r.top + r.height * ${dy} } })()`);
async function toucher(page, p) {
  await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y }] });
  await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await pause(120);
}
const SONDE_CLICS = `(() => { window.__clics = []; document.addEventListener('click', (e) => { const c = e.target.closest('a, button, summary, label'); window.__clics.push(c ? c.tagName.toLowerCase() : null); if (e.target.closest('a[href]')) e.preventDefault(); }, true); })()`;

const FOCUS = `(() => {
  const e = document.activeElement;
  if (!e || e === document.body || e === document.documentElement) return { fin: true };
  if (e.tagName === 'IFRAME') return { fin: true, cadre: true };
  const nom = e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '') + ':' + (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 24);
  const r = e.getBoundingClientRect();
  const marque = (x) => { const s = getComputedStyle(x); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; };
  const porteurs = [e, ...(e.labels ? [...e.labels] : []), e.closest('label, summary, .lowdit-card'), e.closest('[tabindex], details')].filter(Boolean);
  const voit = e.matches(':focus-visible') && porteurs.some(marque);
  const lab = e.labels && e.labels[0], z = (lab && r.width < 2) ? lab.getBoundingClientRect() : r;
  const cx = z.left + z.width / 2, cy = z.top + z.height / 2;
  const dans = cx >= 0 && cx <= innerWidth && cy >= 0 && cy <= innerHeight;
  const t = dans ? document.elementFromPoint(cx, cy) : null;
  const masque = !dans ? 'hors de la fenêtre' : (t && (t === e || e.contains(t) || t.contains(e) || (lab && (lab === t || lab.contains(t))))) ? null : 'recouvert par ' + (t ? t.tagName.toLowerCase() + (t.className && typeof t.className === 'string' ? '.' + t.className.split(' ')[0] : '') : 'rien');
  return { fin: false, nom, voit, masque, haut: z.top + scrollY, gauche: z.left };
})()`;

/** Contrôle une page à une largeur : débordement, cibles, parcours clavier. */
async function generiques(page, url, largeur, sortie) {
  const ok = (controle, bon, detail) => sortie.push({ controle, page: new URL(url).pathname, largeur, ok: bon, detail: detail ?? "" });
  const m = await page.evaluate(MESURE);
  const deb = debordement(m);
  ok("debordement", !deb.length, deb.join(" ; "));
  const exc = {};
  const petites = ciblesTropPetites(m.cibles, exc);
  ok("cibles", !petites.length, petites.length ? petites.map((c) => `${c.nom} ${c.w}×${c.h}`).join(" ; ") : `${m.cibles.length} cibles` + (Object.keys(exc).length ? `, ${Object.keys(exc).length} sous 24 px par exception (${[...new Set(Object.values(exc))].join(", ")})` : ""));
  // Parcours clavier, sur une page rechargée : la mesure des cibles a fait défiler la page, et Chrome part alors de là pour la touche Tab.
  await page.goto(url, 300);
  const pb = [], suite = []; let n = 0, prec = null, cadre = false;
  for (; n < MAX_TAB; n++) {
    await appuyer(page, "Tab");
    const f = await page.evaluate(FOCUS);
    if (f.fin) { cadre = !!f.cadre; break; }
    suite.push(`${f.nom}@${Math.round(f.haut)}`);
    if (!f.voit) pb.push(`${f.nom} : focus invisible`);
    if (f.masque) pb.push(`${f.nom} : ${f.masque}`);
    if (prec && f.haut < prec.haut - 8) pb.push(`${f.nom} : l'ordre revient en arrière (${Math.round(prec.haut)} → ${Math.round(f.haut)} px)`);
    prec = f;
  }
  ok("clavier", !pb.length && n > 0, pb.length ? `${pb.join(" ; ")} — parcours : ${suite.slice(0, 6).join(" > ")}` : n ? `${n} arrêts${cadre ? " (jusqu'au cadre d'aperçu)" : ""}` : "aucun élément ne prend le focus");
}

/** Reflow à 400 % : fenêtre de 1280 px zoomée à 400 %. */
async function reflow(page, url, sortie) {
  const m = await page.evaluate(MESURE);
  const pb = [...debordement(m), ...m.rogne.map((r) => `${r.nom} rogné (${r.visible} px vus sur ${r.voulu})`)];
  sortie.push({ controle: "reflow-400", page: new URL(url).pathname, largeur: 320, ok: !pb.length, detail: pb.join(" ; ") });
}

const etat = (page, expr) => page.evaluate(expr);

/** Scénarios au doigt et au clavier d'un composant. `ok(nom, bon, detail)` ajoute une ligne. */
const SCENARIOS = {
  async navigation(page, ok) {
    const visible = await etat(page, `(() => { const b = document.querySelector('.nav-toggle'); return !!b && b.checkVisibility() })()`);
    if (!visible) return ok("navigation", false, "le bouton du menu n'est pas affiché à cette largeur");
    const ouvert = () => etat(page, `document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true' && document.querySelector('.lowdit-nav').checkVisibility()`);
    await toucher(page, await centre(page, ".nav-toggle"));
    const a = await ouvert();
    // Menu ouvert : ses cibles tiennent en 24 px.
    const m = await page.evaluate(MESURE);
    const petites = ciblesTropPetites(m.cibles);
    await toucher(page, await centre(page, ".nav-toggle"));
    const b = !(await ouvert());
    ok("navigation-tactile", a && b && !petites.length, [!a && "toucher n'ouvre pas le menu", !b && "toucher ne referme pas le menu", ...petites.map((c) => `${c.nom} ${c.w}×${c.h}`)].filter(Boolean).join(" ; "));
    await page.evaluate("document.querySelector('.nav-toggle').focus()");
    await appuyer(page, "Enter");
    const c = await ouvert();
    await appuyer(page, "Escape");
    const d = !(await ouvert()), f = await etat(page, "document.activeElement === document.querySelector('.nav-toggle')");
    ok("navigation-clavier", c && d && f, [!c && "Entrée n'ouvre pas le menu", !d && "Échap ne referme pas le menu", !f && "le focus ne revient pas au bouton"].filter(Boolean).join(" ; "));
    // Sortie du focus (WCAG 2.4.11) : un menu ouvert flotte sur la page ; quand Tab ou Maj+Tab sort de l'en-tête, il se referme, et
    // le premier élément atteint n'est pas recouvert. Au toucher, le focus d'ouverture peut manquer (relatedTarget nul) : le menu reste ouvert.
    const dansEntete = "document.activeElement && !!document.activeElement.closest('.lowdit-header')";
    for (const [nom, touche] of [["Tab", "Tab"], ["Maj+Tab", "Maj+Tab"]]) {
      // Départ d'un état connu (menu fermé), même si Échap n'a pas fermé le menu au scénario précédent.
      await page.evaluate("(() => { const b = document.querySelector('.nav-toggle'); if (b.getAttribute('aria-expanded') === 'true') b.click(); b.focus() })()");
      await appuyer(page, "Enter");
      const avant = await ouvert();
      let pas = 0, recouvert = null;
      for (; pas < 20 && await etat(page, dansEntete); pas++) await appuyer(page, touche);
      const hors = !(await etat(page, dansEntete));
      const ferme = !(await ouvert());
      if (hors) recouvert = await page.evaluate(`(() => { const e = document.activeElement, r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && t !== e && !e.contains(t) && !t.contains(e) ? t.tagName.toLowerCase() : null })()`);
      ok(`navigation-sortie-${nom === "Tab" ? "tab" : "maj-tab"}`, avant && hors && ferme && !recouvert, [!avant && "Entrée n'ouvre pas le menu", !hors && `le focus ne sort pas de l'en-tête en ${pas} pas`, hors && !ferme && `le menu reste ouvert quand ${nom} sort de l'en-tête`, recouvert && `le premier élément atteint est recouvert par ${recouvert}`].filter(Boolean).join(" ; "));
      if (!ferme) await appuyer(page, "Escape");
    }
    await page.evaluate("document.activeElement && document.activeElement.blur()");
    await toucher(page, await centre(page, ".nav-toggle"));
    await pause(300);
    const t1 = await ouvert();
    await toucher(page, await centre(page, ".nav-toggle"));
    ok("navigation-tactile-ouverture", t1, t1 ? "" : "le toucher n'ouvre pas le menu, ou un focus sans relatedTarget le referme");
  },
  async accordeon(page, ok) { await details(page, ok, "accordeon", ".lowdit-accordion"); },
  async disclosure(page, ok) { await details(page, ok, "disclosure", "details.lowdit-disclosure"); },
  async bouton(page, ok) {
    await page.evaluate(SONDE_CLICS);
    const clics = () => page.evaluate("window.__clics.length");
    const p = await centre(page, ".lowdit-btn:not([disabled])");
    await toucher(page, p);
    const a = await clics();
    await page.evaluate("document.querySelector('button.lowdit-btn:not([disabled])').focus()");
    await appuyer(page, "Enter"); const b = await clics();
    await appuyer(page, "Space"); const c = await clics();
    const off = await centre(page, ".lowdit-btn[disabled]");
    if (off) await toucher(page, off);
    const d = await clics();
    ok("bouton", a === 1 && b === 2 && c === 3 && d === 3, [a !== 1 && `toucher : ${a} clic(s)`, b !== 2 && "Entrée ne déclenche pas le bouton", c !== 3 && "Espace ne déclenche pas le bouton", d !== 3 && "le bouton désactivé a réagi"].filter(Boolean).join(" ; "));
  },
  async carte(page, ok) {
    await page.evaluate(SONDE_CLICS);
    const r = await etat(page, `(() => { const c = document.querySelector('.lowdit-card'); c.scrollIntoView({ block: 'center' }); const b = c.getBoundingClientRect(); return { x: b.right - 6, y: b.bottom - 6, haut: c.querySelector('a').textContent } })()`);
    await toucher(page, r);
    const t = await page.evaluate("window.__clics");
    ok("carte", t.length === 1 && t[0] === "a", t.length === 1 ? (t[0] === "a" ? "" : `le toucher en bas à droite de la carte tombe sur « ${t[0]} », pas sur son lien`) : `${t.length} clic(s)`);
  },
  async apercu(page, ok) {
    const choix = () => etat(page, `document.querySelector('.lowdit-apercu input:checked').value`);
    const dedans = () => etat(page, `(() => { const c = document.querySelector('.lowdit-apercu__cadre').getBoundingClientRect(); return c.left >= -1 && c.right <= document.documentElement.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 })()`);
    const pb = [];
    for (const v of ["tablette", "telephone", "bureau"]) {
      const p = await etat(page, `(() => { const l = document.querySelector('.lowdit-apercu input[value="${v}"]').labels[0]; l.scrollIntoView({ block: 'center' }); const b = l.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })()`);
      await toucher(page, p);
      if ((await choix()) !== v) pb.push(`toucher « ${v} » ne choisit pas la largeur`);
      if (!(await dedans())) pb.push(`le cadre sort de la fenêtre avec « ${v} »`);
    }
    await page.evaluate(`document.querySelector('.lowdit-apercu input[value="bureau"]').focus()`);
    await appuyer(page, "ArrowRight");
    if ((await choix()) !== "tablette") pb.push("la flèche droite ne passe pas au choix suivant");
    ok("apercu", !pb.length, pb.join(" ; "));
  },
};

async function details(page, ok, nom, sel) {
  const ouvert = (i) => etat(page, `document.querySelectorAll(${JSON.stringify(sel)})[${i}].open`);
  const pb = [];
  await toucher(page, await centre(page, `${sel} > summary`, 0));
  if (!(await ouvert(0))) pb.push("toucher n'ouvre pas le bloc");
  await toucher(page, await centre(page, `${sel} > summary`, 0));
  if (await ouvert(0)) pb.push("toucher ne referme pas le bloc");
  const i = Math.min(1, (await etat(page, `document.querySelectorAll(${JSON.stringify(sel)}).length`)) - 1);
  for (const k of ["Enter", "Space"]) {
    await page.evaluate(`document.querySelectorAll(${JSON.stringify(sel)})[${i}].querySelector('summary').focus()`);
    await appuyer(page, k);
    if (!(await ouvert(i))) pb.push(`${k === "Enter" ? "Entrée" : "Espace"} n'ouvre pas le bloc`);
    await appuyer(page, k);
    if (await ouvert(i)) pb.push(`${k === "Enter" ? "Entrée" : "Espace"} ne referme pas le bloc`);
  }
  // Un bloc ouvert ne fait pas défiler la page à l'horizontale.
  await etat(page, `document.querySelectorAll(${JSON.stringify(sel)}).forEach((d) => d.open = true)`);
  const deb = debordement(await page.evaluate(MESURE));
  pb.push(...deb.map((d) => `bloc ouvert : ${d}`));
  ok(nom, !pb.length, pb.join(" ; "));
}

/**
 * Contrôle `pages` de la construction `base` (adresse). Rend [{ controle, page, largeur, ok, detail }].
 * Les pages sans composant connu ne passent que les contrôles généraux.
 */
export async function controler(base, { pages = PAGES, largeurs = [320, 390], browser } = {}) {
  const own = !browser;
  browser = browser ?? (await launchBrowser());
  const sortie = [];
  try {
    for (const largeur of largeurs) {
      for (const p of pages) {
        // Un onglet par page et par largeur : le focus et le défilement d'une page ne se retrouvent pas dans la suivante.
        const page = await browser.newPage();
        await emulate(page, { width: largeur, height: 800, scheme: "light", reducedMotion: true });
        await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
        const url = new URL(p, base).href;
        try {
          await page.goto(url, 300);
          await generiques(page, url, largeur, sortie);
          const nom = p === "/" ? "navigation" : p.split("/").filter(Boolean).pop();
          const ok = (controle, bon, detail) => sortie.push({ controle, page: p, largeur, ok: bon, detail: detail ?? "" });
          // La navigation est sur toutes les pages ; on la joue sur l'accueil seulement.
          if (SCENARIOS[nom]) {
            await page.goto(url, 300);
            try { await SCENARIOS[nom](page, ok); } catch (e) { ok(nom, false, `scénario interrompu : ${e.message}`); }
          }
        } catch (e) { sortie.push({ controle: "page", page: p, largeur, ok: false, detail: e.message }); }
        await page.close();
      }
    }
    // Reflow à 400 % : 1280 px zoomés à 400 % = 320 px CSS, sans mode téléphone.
    const page = await browser.newPage();
    await page.send("Emulation.setDeviceMetricsOverride", { width: 320, height: 800, deviceScaleFactor: 4, mobile: false });
    await page.send("Emulation.setScrollbarsHidden", { hidden: true }).catch(() => {});
    for (const p of pages) {
      const url = new URL(p, base).href;
      try { await page.goto(url, 300); await reflow(page, url, sortie); } catch (e) { sortie.push({ controle: "reflow-400", page: p, largeur: 320, ok: false, detail: e.message }); }
    }
    await page.close();
  } finally { if (own) await browser.close(); }
  return sortie;
}

async function principal(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) opt[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
  if (pos.length !== 1 || !existsSync(pos[0]) || Object.keys(opt).some((k) => !["pages", "largeurs", "json"].includes(k))) {
    console.error("usage : check-mobile.mjs <dossier-construit> [--pages /a/,/b/] [--largeurs 320,390] [--json <sortie>]"); return 2;
  }
  if (!findChrome()) { console.log("check-mobile : IGNORÉ (Chrome absent)"); return 77; }
  const srv = await servir(resolve(pos[0]));
  let r;
  try {
    r = await controler(`http://127.0.0.1:${srv.address().port}/`, { pages: opt.pages ? opt.pages.split(",") : PAGES, largeurs: opt.largeurs ? opt.largeurs.split(",").map(Number) : [320, 390] });
  } finally { srv.close(); }
  for (const x of r) console.log(`${x.ok ? "OK " : "KO "} ${x.controle.padEnd(20)} ${String(x.largeur).padStart(3)} px  ${x.page.padEnd(26)} ${x.detail}`);
  const ko = r.filter((x) => !x.ok).length;
  console.log(`check-mobile : ${r.length} contrôles, ${ko} rouge(s)`);
  if (opt.json) writeFileSync(opt.json, JSON.stringify({ date: new Date().toISOString(), dossier: resolve(pos[0]), resultats: r }, null, 2) + "\n");
  return ko ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await principal(process.argv.slice(2)));
