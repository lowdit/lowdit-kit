#!/usr/bin/env node
/**
 * Sondes d'acceptation dans Chrome (kit v1) : 5 pages × 1 marque (Lowdit) × 7 sondes = 35.
 *
 *   node scripts/check-sondes.mjs <build-lowdit> [--brand <build-brand>]
 *
 * Avec --brand : 3 sondes de plus, « tableau large » sur la page Règles de Brand v1 (/regles/), la plus
 * large du site (code long dans des cellules) : pas de défilement horizontal de la page à 390, 768 et
 * 1280 px [css.largeurs] ; un tableau trop large défile dans sa propre boîte. Puis 4 sondes « tableau »
 * (Règles, Marque, Modèle, Contrôles) : chaque <table> est dans un [data-defile] focusable, nommé, rôle
 * region, et garde display: table ; et 1 sonde « démonstrations » : chaque partial public components/* et
 * catalog/card de contract/api.json a une démo rendue (classe lowdit-*) dans [data-demo] sur /composants/.
 * Puis 1 sonde « liste des composants » sur /composants/ : un h1, une rangée par composant avec sa classe racine
 * .lowdit-* et sa feuille CSS, un rôle, aucun « {{ » dans la page, plateaux inertes et cachés, rien de focalisable hors des titres, une seule surface [html.titres].
 * Puis 7 sondes de revue d'accessibilité (RGAA) : lien d'évitement (premier Tab, visible, non recouvert, sans décalage),
 * plateaux décoratifs cachés (inert + aria-hidden), menu (survol et focus : couleur + soulignement ; page courante : deux signes
 * hors couleur), menu replié ouvert à 390 px, repères nommés sans doublon ni « navigation », prompts « Donner à l'IA » sans syntaxe
 * Hugo, contour de focus du kit sur chaque élément interactif.
 *
 * L'argument est le dossier produit par `hugo` pour la marque Lowdit ; il est servi par un petit serveur
 * statique local. Chrome : variable CHROME, sinon le premier trouvé (macOS, google-chrome, chromium).
 * Sans Chrome : « ignorée », sortie 77 (jamais verte à vide). Rouge : sortie 1.
 *
 * Chaque sonde prouve une règle de data/lowdit/regles.yaml :
 *   largeur 390 / 768 / 1280  → css.largeurs      (pas de défilement horizontal)
 *   clavier                   → a11y.focus-visible (Tab atteint un lien au contour visible)
 *   sans-js                   → html.sans-js       (un seul h1, visible, script coupé)
 *   reduced-motion            → a11y.mouvement     (aucune animation infinie sous « reduce »)
 *   forced-colors             → a11y.focus-visible (contour de focus en couleurs forcées)
 */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, extname, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { createServer as net } from "node:net";

const PAGES = ["/", "/constats/", "/constats/c-007/", "/annexes/methode/", "/404.html"];
const MARQUE_PAGES = ["couleurs", "typographie", "espacement", "logos", "langue"];
const BRAND_PAGES = ["/regles/", "/marque/langue/", "/modele/", "/controles/", "/marque/couleurs/", "/marque/typographie/", "/marque/espacement/"];
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain" };

const argv = process.argv.slice(2);
const iBrand = argv.indexOf("--brand");
const brand = iBrand >= 0 ? argv.splice(iBrand, 2)[1] : null;
if (iBrand >= 0 && (!brand || !existsSync(brand))) { console.error(`build Brand introuvable : ${brand}`); process.exit(2); }
const iDoc = argv.indexOf("--doc");
const doc = iDoc >= 0 ? argv.splice(iDoc, 2)[1] : null;
if (iDoc >= 0 && (!doc || !existsSync(doc))) { console.error(`build du exampleSite introuvable : ${doc}`); process.exit(2); }
const builds = argv;
if (builds.length !== 1) { console.error("usage : check-sondes.mjs <build-lowdit> (une seule marque : décliner des marques est un chemin annexe)"); process.exit(2); }
for (const b of builds) if (!existsSync(b)) { console.error(`build introuvable : ${b}`); process.exit(2); }

function trouverChrome() {
  const candidats = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"].filter(Boolean);
  for (const c of candidats) if (existsSync(c)) return c;
  for (const n of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const r = spawnSync("which", [n], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}
const chrome = trouverChrome();
if (!chrome) { console.log("sondes Chrome : IGNORÉES (aucun Chrome/Chromium trouvé)"); process.exit(77); }

const libre = () => new Promise((r) => { const s = net(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
function servir(racine) {
  const base = resolve(racine);
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let f = resolve(join(base, p));
    if (f !== base && !f.startsWith(base + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
    if (!existsSync(f)) { f = join(base, "404.html"); res.statusCode = 404; }
    res.setHeader("content-type", MIME[extname(f)] || "application/octet-stream");
    res.end(readFileSync(f));
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ srv, port: srv.address().port })));
}

const profil = mkdtempSync(join(tmpdir(), "sondes-chrome-"));
const dbg = await libre();
const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${profil}`, "--disable-gpu", "--no-first-run", "about:blank"], { stdio: "ignore" });
const fin = (code) => { try { proc.kill(); } catch {} try { rmSync(profil, { recursive: true, force: true }); } catch {} process.exit(code); };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs = null;
for (let i = 0; i < 40 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${dbg}/json`)).json(); } catch { await wait(250); } }
if (!tabs) { console.log("sondes Chrome : IGNORÉES (Chrome n'a pas démarré)"); fin(77); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = {};
ws.onmessage = (e) => { const m = JSON.parse(e.data); pend[m.id]?.(m); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => (await send("Runtime.evaluate", { expression: x, returnByValue: true })).result.result.value;
const key = async (k, code, vk) => { for (const t of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type: t, key: k, code, windowsVirtualKeyCode: vk }); };

const sorties = [];
const R = (m, pg, regle, t, v, d) => sorties.push({ ok: v, pg, m, ligne: [m, pg, `${t} [${regle}]`, v ? "VERT" : "ROUGE", d].join(" | ") });
const noms = ["lowdit"];

for (const [n, dossier] of builds.entries()) {
  const m = noms[n] ?? `marque${n + 1}`;
  const { srv, port } = await servir(dossier);
  for (const pg of PAGES) {
    const go = async () => { await send("Page.navigate", { url: `http://127.0.0.1:${port}${pg}` }); await wait(900); };
    // css.largeurs
    for (const w of [390, 768, 1280]) {
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await go();
      const j = JSON.parse(await ev(`JSON.stringify({sw:document.documentElement.scrollWidth,iw:innerWidth})`));
      R(m, pg, "css.largeurs", `pas de défilement horizontal ${w}`, j.sw <= j.iw, JSON.stringify(j));
    }
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    // La 404 n'a que deux éléments focalisables : 2 Tab (4 sortiraient de la page).
    const tabs404 = pg === "/404.html" ? 2 : 4;
    // a11y.focus-visible : clavier
    await go(); for (let i = 0; i < tabs404; i++) await key("Tab", "Tab", 9);
    const d = await ev(`(()=>{const a=document.activeElement,s=getComputedStyle(a);return JSON.stringify({tag:a.tagName,fv:a.matches(':focus-visible'),outline:s.outlineStyle+' '+s.outlineWidth})})()`);
    const j = JSON.parse(d);
    R(m, pg, "a11y.focus-visible", "clavier : focus visible après Tab", j.tag !== "BODY" && j.fv && !j.outline.startsWith("none"), d);
    // html.sans-js
    await send("Emulation.setScriptExecutionDisabled", { value: true }); await go();
    const t = await ev(`JSON.stringify({h1:document.querySelectorAll('h1').length,visible:document.querySelector('h1')?.checkVisibility()})`);
    R(m, pg, "html.sans-js", "sans JavaScript : titre visible", JSON.parse(t).h1 === 1 && JSON.parse(t).visible === true, t);
    await send("Emulation.setScriptExecutionDisabled", { value: false });
    // a11y.mouvement
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await go();
    const a = await ev(`JSON.stringify({anim:document.getAnimations().filter(x=>x.playState==='running'&&x.effect.getTiming().iterations===Infinity).length})`);
    R(m, pg, "a11y.mouvement", "reduced-motion : aucune animation infinie", JSON.parse(a).anim === 0, a);
    // a11y.focus-visible : forced-colors
    await send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] }); await go();
    for (let i = 0; i < tabs404; i++) { await key("Tab", "Tab", 9); await wait(60); }
    const f = await ev(`(()=>{const a=document.activeElement,s=getComputedStyle(a);return JSON.stringify({fc:matchMedia('(forced-colors: active)').matches,tag:a.tagName,outline:s.outlineStyle+' '+s.outlineWidth})})()`);
    const fj = JSON.parse(f);
    R(m, pg, "a11y.focus-visible", "forced-colors : contour de focus", fj.fc && fj.tag !== "BODY" && !fj.outline.startsWith("none"), f);
    await send("Emulation.setEmulatedMedia", { features: [] });
  }
  srv.close();
}
// Tableau large (Brand v1, page Règles) : la page ne défile pas, le tableau défile dans sa boîte.
if (brand) {
  const { srv, port } = await servir(brand);
  for (const w of [390, 768, 1280]) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/regles/` }); await wait(900);
    const j = JSON.parse(await ev(`JSON.stringify({sw:document.documentElement.scrollWidth,iw:innerWidth,tables:document.querySelectorAll('table').length})`));
    R("brand", "/regles/", "css.largeurs", `tableau large : pas de défilement horizontal ${w}`, j.tables > 0 && j.sw <= j.iw, JSON.stringify(j));
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  // Tableau défilant sans perte de rôle : chaque <table> est dans un [data-defile] focusable, nommé,
  // rôle region, et garde display: table (un display: block peut lui retirer son rôle « table »).
  for (const pg of BRAND_PAGES) {
    await send("Page.navigate", { url: `http://127.0.0.1:${port}${pg}` }); await wait(600);
    const t = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('table')].map(t=>{const d=t.parentElement;const nom=d?.getAttribute('aria-label')||(d?.getAttribute('aria-labelledby')&&document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.trim());return {display:getComputedStyle(t).display,defile:!!d?.matches('[data-defile]'),tab:d?.tabIndex,role:d?.getAttribute('role'),nom:!!nom}}))`));
    const bad = t.filter((x) => !(x.display === "table" && x.defile && x.tab === 0 && x.role === "region" && x.nom));
    R("brand", pg, "css.largeurs", "tableau : dans [data-defile] focusable nommé, display: table", t.length > 0 && bad.length === 0, JSON.stringify({ tables: t.length, ecarts: bad.slice(0, 2) }));
  }
  // Une démonstration par composant public (api.json : components/*, catalog/card), sur la page du
  // composant dans Brand (/composants/<ancre>/, ancre lue dans data/lowdit/composants.yaml).
  // Un composant public sans entrée dans composants.yaml compte comme sans démo.
  const publics = JSON.parse(readFileSync(new URL("../contract/api.json", import.meta.url), "utf8")).partials.filter((p) => p.startsWith("components/") || p === "catalog/card");
  const ancres = {};
  for (const bloc of readFileSync(new URL("../data/lowdit/composants.yaml", import.meta.url), "utf8").split(/\n  - /).slice(1)) {
    const a = bloc.match(/^\s*ancre:\s*(\S+)/m), p = bloc.match(/^\s*partial:\s*(\S+)/m);
    if (a && p) ancres[p[1]] = a[1];
  }
  // Aperçu (composant components/apercu) sans script : trois largeurs au clavier (boutons radio natifs),
  // le cadre prend la largeur choisie, le code est dans un <details>. Page : /composants/bouton/.
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/composants/bouton/` }); await wait(900);
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await wait(300);
  const iframeW = `Math.round(document.querySelector('.lowdit-apercu iframe').getBoundingClientRect().width)`;
  const av = JSON.parse(await ev(`JSON.stringify({radios:document.querySelectorAll('.lowdit-apercu input[type=radio]').length,iframe:!!document.querySelector('.lowdit-apercu iframe'),details:!!document.querySelector('.lowdit-apercu details > pre'),bureau:${iframeW}})`));
  await ev(`document.querySelector('.lowdit-apercu input[type=radio]').focus()`);
  await key("ArrowRight", "ArrowRight", 39); await wait(150);
  const tab = JSON.parse(await ev(`JSON.stringify({valeur:document.querySelector('.lowdit-apercu input:checked')?.value,focus:document.activeElement.matches(':focus-visible'),w:${iframeW}})`));
  await key("ArrowRight", "ArrowRight", 39); await wait(150);
  const tel = JSON.parse(await ev(`JSON.stringify({valeur:document.querySelector('.lowdit-apercu input:checked')?.value,w:${iframeW}})`));
  await send("Emulation.setScriptExecutionDisabled", { value: false });
  const okAv = av.radios === 3 && av.iframe && av.details && tab.valeur === "tablette" && tab.focus && Math.abs(tab.w - 768) <= 2 && tel.valeur === "telephone" && Math.abs(tel.w - 384) <= 2 && av.bureau > 768;
  R("brand", "/composants/bouton/", "html.sans-js", "aperçu sans script : 3 largeurs au clavier, cadre à 768 puis 384 px, code dans <details>", okAv, JSON.stringify({ av, tab, tel }));
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  // Marque en cinq pages (B5) : couleurs, typographie, espacement, logos, langue. Chacune a un seul h1, un lien
  // dans la navigation de la marque (la page courante marquée aria-current) et le menu « Marque » les liste toutes.
  const absentes = [];
  for (const nom of MARQUE_PAGES) {
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/marque/${nom}/` }); await wait(500);
    const m = JSON.parse(await ev(`JSON.stringify({h1:document.querySelectorAll('h1').length,titre:document.querySelector('h1')?.textContent.trim(),courant:document.querySelector('.lowdit-doc__nav [aria-current]')?.textContent.trim(),liens:[...document.querySelectorAll('main a[href^="/marque/"]')].map(a=>a.getAttribute('href'))})`));
    if (m.h1 !== 1 || !m.courant) absentes.push(`${nom} : h1 ${m.h1}, page courante ${m.courant ?? "absente de la navigation"}`);
  }
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/marque/` }); await wait(500);
  const idx = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('.lowdit-doc__article a[href^="/marque/"]')].map(a=>a.getAttribute('href')))`));
  for (const nom of MARQUE_PAGES) if (!idx.includes(`/marque/${nom}/`)) absentes.push(`${nom} : pas listée sur /marque/`);
  R("brand", "/marque/<page>/", "html.titres", `marque en ${MARQUE_PAGES.length} pages : un h1 chacune, toutes listées sur /marque/`, absentes.length === 0, JSON.stringify({ absentes }));
  // Page composant complète (B3) : chaque composant de composants.yaml a, sur sa page de Brand, les quatre blocs
  // (voir, intégrer, programmer, ia), « Quand l'utiliser » (oui et non), « Accessibilité » et « Paramètres » en
  // tableaux focalisables nommés, et une navigation précédent / suivant (sauf avant le premier, après le dernier).
  const nomsAncres = Object.values(ancres);
  const manque = [];
  for (const [i, anc] of nomsAncres.entries()) {
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/composants/${anc}/` }); await wait(500);
    const pg = JSON.parse(await ev(`JSON.stringify({blocs:['voir','integrer','programmer','ia'].filter(x=>!document.getElementById(x)),quand:['quand-oui','quand-non'].filter(x=>!document.getElementById(x)),acc:!!document.querySelector('#accessibilite ~ [data-defile] table'),param:!!document.querySelector('#parametres ~ [data-defile] table'),prec:!!document.querySelector('nav[aria-label="Composants voisins"] [rel=prev]'),suiv:!!document.querySelector('nav[aria-label="Composants voisins"] [rel=next]')})`));
    const att = [];
    if (pg.blocs.length) att.push("blocs " + pg.blocs);
    if (pg.quand.length) att.push("quand " + pg.quand);
    if (!pg.acc) att.push("tableau accessibilité");
    if (!pg.param) att.push("tableau paramètres");
    if (i > 0 && !pg.prec) att.push("précédent");
    if (i < nomsAncres.length - 1 && !pg.suiv) att.push("suivant");
    if (att.length) manque.push(`${anc} : ${att.join(", ")}`);
  }
  R("brand", "/composants/<ancre>/", "produit.sans-copie", `page composant complète : quatre blocs, quand l'utiliser, accessibilité, paramètres, voisins (${nomsAncres.length} composants)`, nomsAncres.length > 0 && manque.length === 0, JSON.stringify({ manque }));
  const sans = [];
  for (const p of publics) {
    if (!ancres[p]) { sans.push(p); continue; }
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/composants/${ancres[p]}/` }); await wait(600);
    const ok = JSON.parse(await ev(`JSON.stringify(!!document.querySelector('[data-demo="${p}"] [class^="lowdit-"], [data-demo="${p}"] [class*=" lowdit-"]'))`));
    if (!ok) sans.push(p);
  }
  R("brand", "/composants/<ancre>/", "produit.sans-copie", `démonstrations : une démo lowdit-* par composant public (${publics.length})`, sans.length === 0, JSON.stringify({ sans }));
  // Page /composants/ (BR4/pages) : un seul h1 ; une rangée par composant de composants.yaml, avec sa classe racine .lowdit-* et sa feuille
  // CSS (la page n'affiche ni partial ni syntaxe Hugo) et un texte de rôle ; tous les plateaux (et le rendu du bandeau) inertes et cachés ; rien de focalisable dans la liste
  // hors des liens de titre ; une seule surface de marque.
  const partials = Object.keys(ancres);
  const feuilles = [...readFileSync(new URL("../data/lowdit/composants.yaml", import.meta.url), "utf8").matchAll(/^\s*feuille:\s*assets\/css\/(\S+)/gm)].map((m) => m[1]);
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/composants/` }); await wait(600);
  const cp = JSON.parse(await ev(`JSON.stringify((()=>{
    const rangees=[...document.querySelectorAll('.lowdit-body ul > li > article.lowdit-card')];
    const focalisables=[...document.querySelectorAll('.lowdit-body ul a[href], .lowdit-body ul button, .lowdit-body ul input, .lowdit-body ul select, .lowdit-body ul textarea, .lowdit-body ul summary, .lowdit-body ul iframe, .lowdit-body ul [tabindex]')]
      .filter((e)=>!e.closest('[inert]') && !e.matches('h2 > a')).map((e)=>e.tagName+(e.className?'.'+e.className:''));
    const plateaux=[...document.querySelectorAll('.plateau')];
    return {h1:document.querySelectorAll('h1').length,rangees:rangees.length,
      sansClasse:rangees.filter((r)=>!/\\.lowdit-[a-z0-9_-]+/.test(r.querySelector('.lowdit-composants__classe')?.textContent||'')).length,
      sansFeuille:${JSON.stringify(feuilles)}.filter((f)=>!rangees.some((r)=>(r.querySelector('.lowdit-composants__classe')?.textContent||'').includes(f))),
      accolades:document.body.textContent.includes('{{'),
      sansRole:rangees.filter((r)=>!(r.querySelector('.lowdit-card__body')?.textContent.trim())).length,
      plateaux:plateaux.length,plateauxOuverts:plateaux.filter((p)=>!(p.hasAttribute('inert')&&p.getAttribute('aria-hidden')==='true')).length,
      rendusOuverts:[...document.querySelectorAll('[data-surface] [inert]')].filter((p)=>p.getAttribute('aria-hidden')!=='true').length,
      focalisables,surfaces:document.querySelectorAll('[data-surface]').length};
  })())`));
  const cpOk = cp.h1 === 1 && cp.rangees === partials.length && partials.length > 0 && cp.sansClasse === 0 && cp.sansFeuille.length === 0 && !cp.accolades && feuilles.length === partials.length && cp.sansRole === 0
    && cp.plateaux === cp.rangees && cp.plateauxOuverts === 0 && cp.rendusOuverts === 0 && cp.focalisables.length === 0 && cp.surfaces === 1;
  R("brand", "/composants/", "html.titres", `liste des composants : un h1, une rangée par composant (${partials.length}) avec classe racine et feuille CSS, aucun « {{ », rôle, plateaux inertes et cachés, rien de focalisable hors des titres, une surface`, cpOk, JSON.stringify(cp));
  // --- Revue d'accessibilité de la navigation (fil a11y-brand-nav) : chaque sonde échoue sur un défaut réel. ---
  const aller = async (pg, w = 1280) => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await send("Page.navigate", { url: `http://127.0.0.1:${port}${pg}` }); await wait(700); };
  const PAGES_NAV = ["/", "/composants/", "/composants/bouton/", "/regles/"];
  // Lien d'évitement [RGAA 12.7, 10.7] : au premier Tab, c'est lui, il est entièrement visible, rien ne le recouvre
  // (l'en-tête collant le cachait) et il ne décale ni l'en-tête ni le contenu (une règle perdue le laissait dans le flux).
  const evitement = [];
  for (const pg of PAGES_NAV) {
    await aller(pg);
    const avant = JSON.parse(await ev(`JSON.stringify({h:document.querySelector('.lowdit-header').getBoundingClientRect().top,m:document.getElementById('main').getBoundingClientRect().top})`));
    await key("Tab", "Tab", 9); await wait(150);
    const a = JSON.parse(await ev(`JSON.stringify((()=>{const el=document.activeElement;const r=el.getBoundingClientRect();const pts=[[.5,.5],[.1,.2],[.9,.2],[.1,.8],[.9,.8]].map(([x,y])=>document.elementFromPoint(r.left+r.width*x,r.top+r.height*y));return {lien:el.getAttribute('href'),dansEcran:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.width>1,recouvert:pts.filter((p)=>!(p===el||el.contains(p))).length,h:document.querySelector('.lowdit-header').getBoundingClientRect().top,m:document.getElementById('main').getBoundingClientRect().top}})())`));
    const pbs = [];
    if (a.lien !== "#main") pbs.push(`premier Tab : ${a.lien}`);
    if (!a.dansEcran) pbs.push("hors de l'écran");
    if (a.recouvert) pbs.push(`recouvert en ${a.recouvert} point(s) sur 5`);
    if (a.h !== avant.h || a.m !== avant.m) pbs.push(`décale la page (en-tête ${avant.h}→${a.h}, contenu ${avant.m}→${a.m})`);
    await key("Tab", "Tab", 9); await wait(150);
    const b = JSON.parse(await ev(`JSON.stringify((()=>{const el=document.activeElement;const r=el.getBoundingClientRect();const pts=[[.5,.5],[.1,.2],[.9,.8]].map(([x,y])=>document.elementFromPoint(r.left+r.width*x,r.top+r.height*y));return {lien:el.getAttribute('href'),dansEcran:r.top>=0&&r.bottom<=innerHeight&&r.width>1,recouvert:pts.filter((p)=>!(p===el||el.contains(p))).length}})())`));
    if (b.lien !== "#main-nav" || !b.dansEcran || b.recouvert) pbs.push(`second lien « menu » : ${JSON.stringify(b)}`);
    if (pbs.length) evitement.push(`${pg} : ${pbs.join(", ")}`);
  }
  R("brand", PAGES_NAV.join(" "), "html.coque", "lien d'évitement : premier Tab, entièrement visible, non recouvert, sans décaler la page", evitement.length === 0, JSON.stringify({ evitement }));
  // Plateaux décoratifs [RGAA 1.2 par analogie ; règle proposée a11y.decor-cache] : cachés des aides techniques (inert ET aria-hidden)
  // sur toutes les pages qui en ont ; l'accueil et /composants/ en ont, la sonde n'est jamais vide.
  const pagesPlateaux = ["/", "/composants/", "/marque/", "/elements/", "/compositions/", "/patterns/", ...BRAND_PAGES];
  let nPlateaux = 0; const ouverts = [];
  for (const pg of pagesPlateaux) {
    await aller(pg);
    const p = JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll('.plateau')].map((e)=>({inert:e.inert,ah:e.getAttribute('aria-hidden')==='true'})))`));
    nPlateaux += p.length;
    const n = p.filter((x) => !(x.inert && x.ah)).length;
    if (n) ouverts.push(`${pg} : ${n}/${p.length} plateau(x) non caché(s)`);
  }
  R("brand", "/ /composants/ …", "html.images", "plateaux décoratifs : inert et aria-hidden sur chaque page, au moins un plateau vérifié", nPlateaux > 0 && ouverts.length === 0, JSON.stringify({ plateaux: nPlateaux, ouverts }));
  // Menu principal [RGAA 10.7, 3.1] : survol réel et focus clavier changent la couleur ET soulignent ; la page courante se
  // distingue par au moins deux signes qui ne sont pas la couleur (soulignement, graisse, fond). Mesuré au rendu :
  // une règle de coque dans une couche plus tardive annulait les états du composant.
  const style = (sel) => `JSON.stringify((()=>{const a=${sel};const s=getComputedStyle(a);return {t:a.textContent.trim(),couleur:s.color,souligne:s.textDecorationLine.includes('underline'),poids:+s.fontWeight,fond:s.backgroundColor,contour:s.outlineStyle,fv:a.matches(':focus-visible')}})())`;
  await aller("/composants/");
  const lien = `[...document.querySelectorAll('#main-nav a')].find((x)=>!x.hasAttribute('aria-current'))`;
  const repos = JSON.parse(await ev(style(lien)));
  const pos = JSON.parse(await ev(`JSON.stringify((()=>{const r=(${lien}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})())`));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y });
  // Force le recalcul de style avant la pause : sans cela, sous charge, la transition ne démarre qu'au
  // premier getComputedStyle (la mesure lisait alors la couleur de départ, le soulignement déjà posé).
  await ev(style(lien)); await wait(400);
  const survol = JSON.parse(await ev(style(lien)));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: 600 }); await wait(200);
  await key("Tab", "Tab", 9); await ev(`(${lien}).focus()`); await wait(400);
  const focus = JSON.parse(await ev(style(lien)));
  const courant = JSON.parse(await ev(style(`document.querySelector('#main-nav a[aria-current=page]')`)));
  const signesCourant = [courant.souligne && !repos.souligne, courant.poids > repos.poids, courant.fond !== repos.fond].filter(Boolean).length;
  const courantPied = JSON.parse(await ev(`JSON.stringify((()=>{const a=document.querySelector('body > footer nav[aria-label=Secondaire] a[aria-current=page]');if(!a)return null;const s=getComputedStyle(a);return {souligne:s.textDecorationLine.includes('underline'),poids:+s.fontWeight,fond:s.backgroundColor}})())`));
  const signesPied = courantPied ? [courantPied.souligne && !repos.souligne, courantPied.poids > repos.poids].filter(Boolean).length : -1;
  const pbMenu = [];
  if (!(survol.couleur !== repos.couleur && survol.souligne)) pbMenu.push(`survol : couleur ${repos.couleur}→${survol.couleur}, souligné ${survol.souligne}`);
  if (!(focus.fv && focus.couleur !== repos.couleur && focus.souligne && focus.contour === "solid")) pbMenu.push(`focus : couleur ${repos.couleur}→${focus.couleur}, souligné ${focus.souligne}, contour ${focus.contour}, focus-visible ${focus.fv}`);
  if (signesCourant < 2) pbMenu.push(`page courante : ${signesCourant} signe(s) hors couleur`);
  if (courantPied && signesPied < 2) pbMenu.push(`page courante du pied : ${signesPied} signe(s) hors couleur`);
  R("brand", "/composants/", "a11y.focus-visible", "menu principal : survol et focus changent la couleur et soulignent ; page courante en deux signes hors couleur au moins", pbMenu.length === 0, JSON.stringify({ pbMenu, repos, survol, focus, signesCourant }));
  // Flash police [perf.polices : « chaque fichier de police retarde le texte »] : la police arrive
  // après le premier rendu (font-display: swap) ; le décalage de mise en page qu'elle provoque se
  // mesure (API Layout Instability, cache désactivé pour repartir d'un premier chargement).
  // Le préchargement dans la tête du kit raccourcit la fenêtre ; un contenu monté en retard est rouge ici.
  await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
  const sauts = [];
  try {
    for (const pg of ["/", "/composants/", "/regles/"]) {
      await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await send("Page.navigate", { url: `http://127.0.0.1:${port}${pg}` }); await wait(900);
      const s = JSON.parse((await send("Runtime.evaluate", { expression: `new Promise((res)=>{let v=0;new PerformanceObserver((l)=>{for(const e of l.getEntries())if(!e.hadRecentInput)v+=e.value}).observe({type:'layout-shift',buffered:true});document.fonts.ready.then(()=>setTimeout(()=>res(JSON.stringify({saut:Math.round(v*10000)/10000})),400))})`, returnByValue: true, awaitPromise: true })).result.result.value);
      if (s.saut > 0.005) sauts.push(`${pg} : décalage ${s.saut}`);
    }
  } finally {
    await send("Network.setCacheDisabled", { cacheDisabled: false });
  }
  R("brand", "/ /composants/ /regles/", "perf.polices", "chargement des polices : décalage de mise en page négligeable (swap, cache désactivé)", sauts.length === 0, JSON.stringify({ sauts }));
  // Pied [RGAA 12.6] : un seul repère contentinfo (<footer> hors <main>) sur chaque page, qui contient la navigation secondaire.
  const pieds = [];
  for (const pg of PAGES_NAV) {
    await aller(pg);
    const f = JSON.parse(await ev(`JSON.stringify({n:[...document.querySelectorAll('footer')].filter((e)=>!e.closest('main,article,section,aside,nav')).length,nav:!!document.querySelector('body > footer nav[aria-label=Secondaire]')})`));
    if (f.n !== 1 || !f.nav) pieds.push(`${pg} : ${JSON.stringify(f)}`);
  }
  R("brand", PAGES_NAV.join(" "), "html.coque", "pied : un seul <footer> contentinfo, qui contient la navigation secondaire", pieds.length === 0, JSON.stringify({ pieds }));
  // Menu replié ouvert (390 px) : le focus clavier y change aussi la couleur et souligne.
  await aller("/composants/", 390);
  await ev(`document.querySelector('.nav-toggle')?.click()`); await wait(300);
  const reposM = JSON.parse(await ev(style(lien)));
  await key("Tab", "Tab", 9); await ev(`(${lien}).focus()`); await wait(400);
  const focusM = JSON.parse(await ev(style(lien)));
  R("brand", "/composants/ (390 px)", "a11y.focus-visible", "menu replié ouvert : le focus change la couleur et souligne", focusM.fv && focusM.couleur !== reposM.couleur && focusM.souligne, JSON.stringify({ reposM, focusM }));
  await aller("/composants/");
  // Repères [RGAA 12.6] : chaque nav et région a un nom, qui ne répète pas son rôle, et aucun nom n'est porté par deux repères.
  const reperes = [];
  for (const pg of [...new Set([...PAGES_NAV, "/composants/carte/", ...BRAND_PAGES])]) {
    await aller(pg);
    const r = JSON.parse(await ev(`JSON.stringify((()=>{const nom=(e)=>(e.getAttribute('aria-label')||(e.getAttribute('aria-labelledby')&&document.getElementById(e.getAttribute('aria-labelledby'))?.textContent.trim())||'').replace(/\s+/g,' ').trim();const liste=[...document.querySelectorAll('nav,[role=region],section[aria-label],section[aria-labelledby],aside,form')].map((e)=>({r:e.tagName.toLowerCase()+(e.getAttribute('role')?'[region]':''),n:nom(e)}));const vus={};const doubles=[];for(const x of liste){if(x.n&&vus[x.n]&&!doubles.includes(x.n))doubles.push(x.n);vus[x.n]=1}return {sansNom:liste.filter((x)=>!x.n&&x.r.startsWith('nav')||!x.n&&x.r.includes('[region]')).length,repeteRole:liste.filter((x)=>x.r==='nav'&&/navigation/i.test(x.n)).map((x)=>x.n),doubles,total:liste.length}})())`));
    if (r.sansNom || r.repeteRole.length || r.doubles.length) reperes.push(`${pg} : ${JSON.stringify(r)}`);
  }
  R("brand", "/ /composants/ …", "html.regions", "repères : chaque nav et région est nommée, sans répéter « navigation », sans nom en double", reperes.length === 0, JSON.stringify({ reperes }));
  // Prompts « Donner à l'IA » : aucune syntaxe Hugo, la classe racine du composant y est.
  const promptsAvecHugo = [];
  for (const anc of nomsAncres) {
    await aller(`/composants/${anc}/`);
    const texte = await ev(`document.querySelector('#ia ~ [data-defile] pre')?.textContent ?? null`);
    const x = { trouve: texte !== null, hugo: /\{\{|\}\}|\bpartial\b|\bdict\b|\.Params|\.Site\b|\bprintf\b/.test(texte ?? ""), classe: /\.lowdit-[a-z0-9_-]+/.test(texte ?? "") };
    if (!x.trouve || x.hugo || !x.classe) promptsAvecHugo.push(`${anc} : ${JSON.stringify(x)}`);
  }
  R("brand", "/composants/<ancre>/", "produit.sans-copie", `prompts « Donner à l'IA » : sans syntaxe Hugo, avec la classe racine (${nomsAncres.length} composants)`, nomsAncres.length > 0 && promptsAvecHugo.length === 0, JSON.stringify({ promptsAvecHugo }));
  // Contour de focus du kit [RGAA 10.7] : chaque lien, bouton, résumé, champ ou élément tabindex atteint au clavier porte un contour plein
  // de la couleur --lowdit-color-focus (pas le contour par défaut du navigateur).
  const horsKit = [];
  for (const pg of ["/", "/composants/bouton/", "/regles/"]) {
    await aller(pg);
    const jeton = await ev(`(()=>{const d=document.createElement('i');d.style.color='var(--lowdit-color-focus)';document.body.append(d);const c=getComputedStyle(d).color;d.remove();return c})()`);
    for (let i = 0; i < 90; i++) {
      await key("Tab", "Tab", 9); await wait(20);
      const o = JSON.parse(await ev(`JSON.stringify((()=>{const a=document.activeElement;if(a===document.body)return {fin:true};const s=getComputedStyle(a);return {tag:a.tagName,interactif:/^(A|BUTTON|SUMMARY|INPUT|SELECT|TEXTAREA)$/.test(a.tagName)||a.hasAttribute('tabindex'),style:s.outlineStyle,largeur:parseFloat(s.outlineWidth),couleur:s.outlineColor,txt:(a.textContent||'').trim().slice(0,24)}})())`));
      if (o.fin) break;
      if (o.tag === "PRE") horsKit.push(`${pg} PRE « ${o.txt} » : un bloc de code ne doit pas être un second arrêt clavier dans son enveloppe [data-defile]`);
      if (o.interactif && !(o.style === "solid" && o.largeur >= 2 && o.couleur === jeton)) horsKit.push(`${pg} ${o.tag} « ${o.txt} » ${o.style} ${o.largeur}px ${o.couleur}`);
    }
  }
  R("brand", "/ /composants/bouton/ /regles/", "a11y.focus-visible", "contour de focus du kit (2 px, --lowdit-color-focus) sur chaque élément interactif atteint au clavier", horsKit.length === 0, JSON.stringify({ n: horsKit.length, exemples: horsKit.slice(0, 3) }));
  srv.close();
}
// Page de documentation (css.doc-large) : sur la page /guide/un/ de l'exampleSite du kit (layout: doc).
// 1280 px : main à la largeur `large` (jeton), navigation à gauche, article au centre, sommaire à droite.
// 390 px : une colonne (navigation, article, sommaire dans l'ordre), pas de défilement horizontal.
if (doc) {
  const { srv, port } = await servir(doc);
  const mesure = `JSON.stringify((()=>{const r=(s)=>document.querySelector(s)?.getBoundingClientRect();const m=document.querySelector('.lowdit-main');const probe=document.createElement('div');probe.style.width='var(--lowdit-width-doc)';document.body.append(probe);const large=probe.getBoundingClientRect().width;probe.remove();return {large:Math.round(large),main:Math.round(parseFloat(getComputedStyle(m).maxWidth)),nav:r('.lowdit-doc__nav'),art:r('.lowdit-doc__article'),toc:r('.lowdit-doc__toc'),sw:document.documentElement.scrollWidth,iw:innerWidth}})())`;
  const lire = async (w) => {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/guide/un/` }); await wait(900);
    return JSON.parse(await ev(mesure));
  };
  const g = await lire(1280);
  R("doc", "/guide/un/", "css.doc-large", "1280 : main à la largeur doc, article d'au moins 576 px (36rem), dans le gabarit doc", !!g.art && g.main === g.large && g.art.width >= 576, JSON.stringify({ main: g.main, doc: g.large, article: g.art && Math.round(g.art.width) }));
  R("doc", "/guide/un/", "css.doc-large", "1280 : navigation à gauche, article au centre, sommaire à droite", !!(g.nav && g.art && g.toc && g.nav.right <= g.art.left && g.art.right <= g.toc.left), JSON.stringify({ nav: g.nav && [g.nav.left, g.nav.right], art: g.art && [g.art.left, g.art.right], toc: g.toc && [g.toc.left, g.toc.right] }));
  const p = await lire(390);
  R("doc", "/guide/un/", "css.doc-large", "390 : une colonne dans l'ordre, pas de défilement horizontal", !!(p.nav && p.art && p.toc && p.nav.bottom <= p.art.top + 1 && p.art.bottom <= p.toc.top + 1 && p.sw <= p.iw), JSON.stringify({ sw: p.sw, iw: p.iw }));
  srv.close();
}
for (const s of sorties) console.log(s.ligne);
const rouges = sorties.filter((s) => !s.ok).length;
const pagesDe = (f) => new Set(sorties.filter(f).map((s) => s.pg)).size;
const perimetre = brand ? `${pagesDe((s) => s.m !== "brand" && s.m !== "doc")} pages du rapport × ${builds.length} marque + ${pagesDe((s) => s.m === "brand")} pages Brand v1` : `${pagesDe((s) => s.m !== "doc")} pages × ${builds.length} marque`;
const perimetreDoc = doc ? " + 1 page de doc du kit (/guide/un/)" : "";
const chromeVersion = (spawnSync(chrome, ["--version"], { encoding: "utf8" }).stdout || "Chrome (version inconnue)").trim();
console.log(`sondes Chrome : ${sorties.length} sondes, ${sorties.length - rouges} vertes, ${rouges} rouges — périmètre : ${perimetre}${perimetreDoc}, 3 largeurs d'écran (390/768/1280 px), ${chromeVersion}`);
fin(rouges ? 1 : 0);
