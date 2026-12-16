#!/usr/bin/env node
/* Contrôles de rendu du kit, déterministes, dans Chrome (aucun juge, aucun score global). Les cas sont déclarés dans
 * scripts/fixtures/rendu/cas.yaml ; l'instrument de construction et de mesure est celui de la matrice (lib/rendu.mjs).
 *   recouvrement      les boîtes englobantes des liens et boutons visibles de l'en-tête ne se coupent pas
 *   ecart-intentions  d'une intention à la suivante (sobre-dense < normale < monumental-aeree), la hauteur de la page et
 *                     l'interligne de la prose augmentent d'au moins les seuils du cas (la densité atteint la page)
 *   rythme            marges, remplissages et écarts verticaux/latéraux de la page suivent l'unité d'espacement de l'intention :
 *                     entre sobre-dense et monumental-aeree, une valeur écrite en dur (qui ne bouge pas) est signalée
 *   demo-unique       chaque démonstration (data-demo) n'apparaît qu'une fois par page
 *   apercu-cadre      le document montré dans un cadre d'aperçu a un fond de page distinct du fond de la page qui le porte (il ne « flotte » pas)
 *   menu              menu principal et pied listent exactement les entrées du cas, dans l'ordre (une entrée par couche ou par définition), les entrées
 *                     retirées sont absentes et leurs pages n'existent plus (404)
 *   accueil           l'accueil dit tout de suite ce que c'est : un seul <h1>, une seule action principale, de vrais composants du kit dans le
 *                     haut de page (.manchette, ou [data-hero]) — un spécimen inerte ([inert]) n'est pas une action —, trois entrées ([data-entree]) avec lien, aucun mot du jargon interne, une date de génération,
 *                     la langue du cas (<html lang>) ; page d'affiche (étage d'expression, 2026-12-16) : énergie « affiche », un titre au moins
 *                     « rapport-titre-min » fois le corps, un signe ou une surface de marque dans le premier écran (900 px),
 *                     et la même largeur d'en-tête et de contenu que les pages internes (page de référence du cas)
 *   teinte            les zones d'aperçu n'ont ni orbe teintée (pseudo-éléments du fond de page) ni fond hors palette
 *   node scripts/check-kit-rendu.mjs --site <site> --workspace <go.work> [--cas <fichier>] [--json <sortie>] [--seulement <id>]
 *   Code 0 vert, 1 rouge, 77 IGNORÉ (Chrome ou Hugo absent), 2 usage. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "./lib/yaml-mini.mjs";
import { construire, mesurerCadres, racine, trouverChrome } from "./lib/rendu.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const site = arg("--site"), workspace = arg("--workspace"), fichier = arg("--cas", join(racine, "scripts/fixtures/rendu/cas.yaml")), sortie = arg("--json"), seul = arg("--seulement");
if (!site || !workspace) { console.error("usage : check-kit-rendu.mjs --site <site> --workspace <go.work> [--cas <fichier>] [--json <sortie>] [--seulement <id>]"); process.exit(2); }
const chrome = trouverChrome();
if (!chrome) { console.log("check-kit-rendu : IGNORÉ (Chrome ou Hugo absent)"); process.exit(77); }

/* Mesures lues dans le cadre : tout est mesuré, chaque contrôle en tire ce qu'il juge. */
const script = `async function mesurer(f, W) {
  const d = f.contentDocument, w = f.contentWindow; await w.document.fonts.ready;
  const cs = (x, p) => w.getComputedStyle(x, p);
  const nom = (x) => x.tagName.toLowerCase() + (x.className && typeof x.className === "string" ? "." + x.className.split(" ")[0] : "") + ":" + (x.textContent.trim().slice(0, 24) || x.getAttribute("aria-label") || "");
  const boites = [...d.querySelectorAll(".lowdit-header a, .lowdit-header button, .lowdit-header input, .lowdit-header select")]
    .map((x) => ({ nom: nom(x), r: x.getBoundingClientRect(), v: cs(x).visibility })).filter((b) => b.r.width > 0 && b.r.height > 0 && b.v !== "hidden")
    .map((b) => ({ nom: b.nom, x: Math.round(b.r.left * 10) / 10, y: Math.round(b.r.top * 10) / 10, w: Math.round(b.r.width * 10) / 10, h: Math.round(b.r.height * 10) / 10 }));
  const p = d.querySelector(".lowdit-body p, main p");
  const interligne = p ? parseFloat(cs(p).lineHeight) / parseFloat(cs(p).fontSize) : null;
  const noms = new Set();
  for (const s of d.styleSheets) { try { for (const r of s.cssRules) for (const m of r.cssText.matchAll(/--lowdit-color-[a-z0-9-]+/g)) noms.add(m[0]); } catch (e) {} }
  const sonde = d.createElement("i"); d.body.appendChild(sonde);
  const palette = new Set(); for (const n of noms) { sonde.style.background = "var(" + n + ")"; palette.add(cs(sonde).backgroundColor); } sonde.remove();
  const cadres = [...d.querySelectorAll(".lowdit-apercu iframe")];
  await Promise.all(cadres.map((fr) => new Promise((ok) => { fr.loading = "eager"; const pret = () => fr.contentWindow && fr.contentWindow.location.href !== "about:blank" && fr.contentDocument.readyState === "complete"; if (pret()) return ok(); fr.addEventListener("load", ok, { once: true }); setTimeout(ok, 4000); })));
  const fondDe = (dd, ww) => { const bg = dd.querySelector(".lowdit-page-bg"); if (!bg) return null;
    const orbes = ["::before", "::after"].map((q) => { const s = ww.getComputedStyle(bg, q); return { q, rendu: s.content !== "none" && s.display !== "none", fond: s.backgroundColor, flou: s.filter }; }).filter((o) => o.rendu && o.fond !== "rgba(0, 0, 0, 0)");
    return { fond: ww.getComputedStyle(bg).backgroundColor, orbes }; };
  const zones = cadres.map((fr) => {
    const dd = fr.contentDocument; if (!dd || fr.contentWindow.location.href === "about:blank") return { titre: fr.title, erreur: "cadre non chargé" };
    return { titre: fr.title, ...(fondDe(dd, fr.contentWindow) ?? { fond: null, orbes: [] }) };
  });
  const hote = fondDe(d, w);
  const PROPS = ["marginTop", "marginBottom", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "rowGap", "columnGap"];
  const espaces = [...d.body.querySelectorAll("*")].map((x) => {
    const st = cs(x), fs = parseFloat(st.fontSize), r = x.getBoundingClientRect();
    return { n: x.tagName.toLowerCase() + (typeof x.className === "string" && x.className ? "." + x.className.trim().split(/\\s+/)[0] : ""), fs, v: r.width > 0 ? PROPS.map((p) => parseFloat(st[p]) || 0) : null };
  });
  const demos = [...d.querySelectorAll("[data-demo]")].map((x) => x.getAttribute("data-demo"));
  const fondEffectif = (x) => { for (let e = x; e; e = e.parentElement) { const c = cs(e).backgroundColor; if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c; } return "rgba(0, 0, 0, 0)"; };
  const cadresApercu = cadres.map((fr) => { const dd = fr.contentDocument; const x = fr.closest(".lowdit-apercu__cadre"); const ww = fr.contentWindow;
    return { titre: fr.title, fondHote: fondEffectif(x), fondDocument: dd && ww.location.href !== "about:blank" ? ww.getComputedStyle(dd.documentElement).backgroundColor : null }; });
  const liensNav = [...d.querySelectorAll(".lowdit-nav a")].map((a) => a.textContent.trim());
  const liensPied = [...d.querySelectorAll(".lowdit-nav-secondaire a")].map((a) => a.textContent.trim());
  const introuvable = d.body.textContent.trim() === "404";
  const entrees = [...d.querySelectorAll("[data-entree]")].map((x) => ({ nom: x.getAttribute("data-entree"), lien: !!x.querySelector("a[href]") }));
  const hero = d.querySelector(".manchette, [data-hero]"), KIT = ".lowdit-btn, .lowdit-accordion, details.lowdit-disclosure, .lowdit-card";
  const logo = d.querySelector(".lowdit-logo"), inner = d.querySelector(".lowdit-header__inner"), principal = d.querySelector("main, .lowdit-main");
  const accueil = { h1: d.querySelectorAll("h1").length, principales: [...d.querySelectorAll("main .lowdit-btn--primary, .lowdit-main .lowdit-btn--primary")].filter((x) => !x.closest("[inert]")).length,
    heroKit: hero ? hero.querySelectorAll(KIT).length : 0, texte: principal ? principal.innerText.toLowerCase() : "", date: !!d.querySelector("main time[datetime]"),
    lang: d.documentElement.lang, energie: d.body.dataset.energie ?? null,
    rapportTitre: (() => { const h = d.querySelector("h1"); return h ? +(parseFloat(cs(h).fontSize) / parseFloat(cs(d.body).fontSize)).toFixed(2) : 0; })(),
    marqueHaut: [...d.querySelectorAll("[data-signe], [data-surface]")].some((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.top < 900; }),
    logoX: logo ? Math.round(logo.getBoundingClientRect().left) : null, enteteL: inner ? Math.round(inner.getBoundingClientRect().width) : null,
    contenuL: principal ? Math.round(principal.getBoundingClientRect().width) : null, defile: d.documentElement.scrollWidth - W };
  return { W, entrees, accueil, liensNav, liensPied, introuvable, cadresApercu, demos, boites, hauteur: Math.round(d.body.getBoundingClientRect().height), interligne, palette: [...palette], zones, hote, espaces };
}`;

const coupe = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
const batis = new Map();
async function mesure(intention, page, largeur) {
  const cle = intention ?? "defaut";
  if (!batis.has(cle)) batis.set(cle, await construire({ site, workspace, intention }));
  const b = batis.get(cle);
  const { resultats } = await mesurerCadres({ chrome, base: b.base, out: b.out, page, largeurs: [largeur], script, etiquette: cle });
  return resultats[0];
}

const controles = {
  async recouvrement(c) {
    const m = await mesure(c.intention, c.page, c.largeur), e = [];
    for (let i = 0; i < m.boites.length; i++) for (let j = i + 1; j < m.boites.length; j++) if (coupe(m.boites[i], m.boites[j])) e.push(`« ${m.boites[i].nom} » (${m.boites[i].x},${m.boites[i].y} ${m.boites[i].w}×${m.boites[i].h}) recouvre « ${m.boites[j].nom} » (${m.boites[j].x},${m.boites[j].y} ${m.boites[j].w}×${m.boites[j].h})`);
    if (m.boites.length < 2) e.push(`${m.boites.length} élément(s) visible(s) dans l'en-tête : rien à contrôler, le cas est mal posé`);
    return { mesures: { elements: m.boites.length }, e };
  },
  async "ecart-intentions"(c) {
    const lignes = [];
    for (const nom of c.intentions) { const m = await mesure(nom, c.page, c.largeur); lignes.push({ nom, hauteur: m.hauteur, interligne: m.interligne }); }
    const e = [];
    for (let i = 1; i < lignes.length; i++) {
      const a = lignes[i - 1], b = lignes[i], pct = (100 * (b.hauteur - a.hauteur)) / a.hauteur, di = b.interligne - a.interligne;
      if (!(pct >= c["ecart-hauteur-min-pct"])) e.push(`hauteur ${a.nom} ${a.hauteur} px → ${b.nom} ${b.hauteur} px : ${pct.toFixed(1)} % (minimum ${c["ecart-hauteur-min-pct"]} %)`);
      if (!(di >= c["ecart-interligne-min"] - 1e-6)) e.push(`interligne ${a.nom} ${a.interligne?.toFixed(2)} → ${b.nom} ${b.interligne?.toFixed(2)} : ${Number.isFinite(di) ? di.toFixed(2) : "illisible"} (minimum ${c["ecart-interligne-min"]})`);
    }
    return { mesures: lignes, e };
  },
  async rythme(c) {
    const [a, b] = await Promise.all([mesure(c.intentions[0], c.page, c.largeur), mesure(c.intentions[1], c.page, c.largeur)]);
    const NOMS = ["margin-top", "margin-bottom", "padding-top", "padding-bottom", "padding-left", "padding-right", "row-gap", "column-gap"];
    const fixes = new Map(), exempt = new Set(c.exemptions ?? []);
    if (a.espaces.length !== b.espaces.length) return { mesures: {}, e: [`structure différente entre les deux intentions (${a.espaces.length} contre ${b.espaces.length} éléments) : cas mal posé`] };
    a.espaces.forEach((x, i) => {
      const y = b.espaces[i]; if (!x.v || !y.v) return;
      x.v.forEach((v, k) => {
        const w = y.v[k]; if (v < 1 || w < 1 || Math.abs(v - w) >= 0.5) return;
        if (Math.abs(v / x.fs - w / y.fs) > 0.01 && Math.abs(x.fs - y.fs) > 0.01) return; // suit la taille du texte (em) : hors échelle d'espacement, pas une valeur en dur
        if (exempt.has(x.n)) return;
        const cle = `${x.n} ${NOMS[k]} ${v}px`; fixes.set(cle, (fixes.get(cle) ?? 0) + 1);
      });
    });
    const e = [...fixes].sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k} identique sous les deux intentions (${n}×)`);
    return { mesures: { elements: a.espaces.length, valeursFixes: fixes.size }, e };
  },
  async "demo-unique"(c) {
    const m = await mesure(c.intention, c.page, c.largeur), n = new Map();
    for (const x of m.demos) n.set(x, (n.get(x) ?? 0) + 1);
    const e = [...n].filter(([, k]) => k > 1).map(([x, k]) => `démonstration « ${x} » présente ${k} fois`);
    if (!m.demos.length) e.push("aucune démonstration ([data-demo]) dans la page : cas mal posé");
    return { mesures: { demos: m.demos.length }, e };
  },
  async "apercu-cadre"(c) {
    const m = await mesure(c.intention, c.page, c.largeur), e = [];
    if (!m.cadresApercu.length) e.push("aucun cadre d'aperçu (.lowdit-apercu__cadre) : cas mal posé");
    for (const z of m.cadresApercu) {
      if (z.fondDocument === null) e.push(`aperçu « ${z.titre} » : document non chargé`);
      else if (z.fondDocument === z.fondHote || z.fondDocument === "rgba(0, 0, 0, 0)") e.push(`aperçu « ${z.titre} » : fond du document ${z.fondDocument} identique à celui de la page (${z.fondHote}), le contenu flotte`);
    }
    return { mesures: m.cadresApercu, e };
  },
  async menu(c) {
    const m = await mesure(c.intention, c.page, c.largeur), e = [];
    for (const nom of c.absents ?? []) if (m.liensNav.includes(nom)) e.push(`menu principal : « ${nom} » est encore présent (${m.liensNav.join(" · ")})`);
    for (const p of c["pages-absentes"] ?? []) { const x = await mesure(c.intention, p, c.largeur); if (!x.introuvable) e.push(`la page ${p} existe encore`); }
    const meme = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    if (c.principal && !meme(m.liensNav, c.principal)) e.push(`menu principal : ${m.liensNav.join(" · ")} (attendu : ${c.principal.join(" · ")})`);
    if (c.pied && !meme(m.liensPied, c.pied)) e.push(`pied : ${m.liensPied.join(" · ")} (attendu : ${c.pied.join(" · ")})`);
    if (!m.liensNav.length) e.push("aucun lien dans le menu principal : cas mal posé");
    return { mesures: { liens: m.liensNav }, e };
  },
  async accueil(c) {
    const m = await mesure(c.intention, c.page, c.largeur), e = [], a = m.accueil;
    if (a.h1 !== 1) e.push(`${a.h1} <h1> (un seul attendu)`);
    if (a.principales !== 1) e.push(`${a.principales} action(s) principale(s) (une seule attendue)`);
    if (a.heroKit < (c["hero-kit-min"] ?? 3)) e.push(`${a.heroKit} composant(s) du kit dans [data-hero] (minimum ${c["hero-kit-min"] ?? 3}) : le haut de page ne montre pas le kit`);
    if (m.entrees.length !== (c.entrees ?? 3)) e.push(`${m.entrees.length} entrée(s) [data-entree] (${c.entrees ?? 3} attendues)`);
    for (const x of m.entrees) if (!x.lien) e.push(`entrée « ${x.nom} » sans lien`);
    for (const mot of c["mots-interdits"] ?? []) if (new RegExp(`(^|[^\\p{L}])${mot}`, "u").test(a.texte)) e.push(`mot du jargon interne « ${mot} » dans la page`);
    if (!a.date) e.push("pas de date de génération (main time[datetime])");
    if (c.lang && a.lang !== c.lang) e.push(`<html lang="${a.lang}"> (« ${c.lang} » attendu)`);
    if (c.energie && a.energie !== c.energie) e.push(`énergie « ${a.energie} » (« ${c.energie} » attendue)`);
    if (c["rapport-titre-min"] && a.rapportTitre < c["rapport-titre-min"]) e.push(`titre à ${a.rapportTitre} fois le corps (au moins ${c["rapport-titre-min"]}) : pas de point focal`);
    if (c["marque-haut"] && !a.marqueHaut) e.push("ni signe ni surface de marque dans le premier écran (900 px)");
    if (a.defile > 0) e.push(`défilement horizontal de ${a.defile} px`);
    if (c.reference) {
      const r = (await mesure(c.intention, c.reference, c.largeur)).accueil;
      if (a.logoX !== r.logoX) e.push(`logo à x=${a.logoX} px, ${r.logoX} px sur ${c.reference}`);
      if (a.enteteL !== r.enteteL) e.push(`en-tête large de ${a.enteteL} px, ${r.enteteL} px sur ${c.reference}`);
    }
    return { mesures: { ...a, texte: undefined, entrees: m.entrees.length }, e };
  },
  async teinte(c) {
    const m = await mesure(c.intention, c.page, c.largeur), e = [];
    if (!m.zones.length) e.push("aucune zone d'aperçu (.lowdit-apercu iframe) dans la page : le cas est mal posé");
    const juger = (qui, z) => {
      if (z.erreur) return e.push(`${qui} : ${z.erreur}`);
      if (z.fond === null) return; // pas de couche de fond de page : rien ne teinte
      for (const o of z.orbes) e.push(`${qui} : orbe ${o.q} teintée ${o.fond}${o.flou !== "none" ? ` (filtre ${o.flou})` : ""}`);
      if (!m.palette.includes(z.fond)) e.push(`${qui} : fond ${z.fond} hors de la palette (${m.palette.length} rôles de couleur)`);
    };
    if (!m.hote && !m.zones.some((z) => z.fond)) e.push("aucun fond de page (.lowdit-page-bg) mesuré : le cas est mal posé");
    if (m.hote) juger("page", m.hote);
    for (const z of m.zones) juger(`aperçu « ${z.titre} »`, z);
    return { mesures: { zones: m.zones.length, palette: m.palette.length }, e };
  },
};

const { cas } = parseYaml(readFileSync(fichier, "utf8"));
const sortieJson = []; let rouge = 0;
try {
  for (const c of cas) {
    if (seul && c.id !== seul) continue;
    const f = controles[c.controle]; if (!f) { console.error(`cas ${c.id} : contrôle « ${c.controle} » inconnu`); process.exit(2); }
    const r = await f(c), ok = r.e.length === 0; if (!ok) rouge++;
    console.log(`${ok ? "OK   " : "ROUGE"} ${c.id} (${c.controle}, ${c.largeur} px)${ok ? "" : "\n       " + r.e.join("\n       ")}`);
    sortieJson.push({ id: c.id, controle: c.controle, ok, mesures: r.mesures, erreurs: r.e });
  }
} finally { for (const b of batis.values()) b.fermer(); }
if (sortie) writeFileSync(sortie, JSON.stringify(sortieJson, null, 2) + "\n");
console.log(rouge ? `check-kit-rendu : ${rouge} cas rouge(s) sur ${sortieJson.length}` : `check-kit-rendu : OK (${sortieJson.length} cas, ${chrome})`);
process.exit(rouge ? 1 : 0);
