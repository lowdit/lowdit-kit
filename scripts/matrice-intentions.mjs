#!/usr/bin/env node
/* Matrice page × 3 intentions extrêmes × 3 largeurs (BR3). Une page de site Hugo est construite sous chaque intention
 * (jetons dérivés par intention-vers-jetons.mjs, posés dans data/marque.yaml d'une COPIE du site), puis lue par Chrome
 * dans un cadre de 320, 768 et 1440 px. Chaque cellule contrôle :
 *   débordement  pas de défilement horizontal du document
 *   titre        le <h1> a la taille calculée de type-3xl à cette largeur (l'intention atteint la page), un seul <h1>
 *   cible        tout .lowdit-btn mesure au moins 24 px de haut et tient dans la largeur
 *   mesure       aucun paragraphe de .lowdit-body ne dépasse 75 ch
 * Avec --planche <dossier> : une capture PNG par intention (les 3 largeurs côte à côte) et planche.html.
 *   node scripts/matrice-intentions.mjs --site <site> --workspace <go.work> [--page /composants/bouton/] [--planche <dossier>]
 *   (code 77 si aucun Chrome ou Hugo : IGNORÉ)  Règles : css.echelle-fluide, css.mesure-prose, a11y cible ≥ 24 px (WCAG 2.5.8). */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { construire, lancer, mesurerCadres, trouverChrome } from "./lib/rendu.mjs";
import { evalPx } from "./lib/fluid.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };
const site = arg("--site"), workspace = arg("--workspace"), page = arg("--page", "/composants/bouton/"), planche = arg("--planche"), repere = arg("--repere", "");
if (!site || !workspace) { console.error("usage : matrice-intentions.mjs --site <site> --workspace <go.work> [--page /chemin/] [--planche <dossier>]"); process.exit(2); }
const chrome = trouverChrome();
if (!chrome) { console.log("matrice : IGNORÉ (Chrome ou Hugo absent)"); process.exit(77); }

const INTENTIONS = ["sobre-dense", "normale", "monumental-aeree"];
const LARGEURS = [320, 768, 1440];

const mesures = `const REPERE = ${JSON.stringify(repere)};
async function mesurer(f, W) {
  const d = f.contentDocument, w = f.contentWindow; await w.document.fonts.ready;
  const e = []; const cs = (x) => w.getComputedStyle(x);
  const trop = d.documentElement.scrollWidth - W; if (trop > 0) { const f1 = [...d.body.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > W + 0.5 && !x.closest("[tabindex],.lowdit-table-scroll") ).slice(0, 3).map((x) => x.tagName.toLowerCase() + (x.className ? "." + String(x.className).split(" ")[0] : "")); e.push("débordement de " + trop + " px" + (f1.length ? " (" + f1.join(", ") + ")" : "")); }
  const h1 = d.querySelectorAll("h1"); if (h1.length !== 1) e.push(h1.length + " <h1>");
  const taille = h1[0] ? parseFloat(cs(h1[0]).fontSize) : 0;
  for (const b of d.querySelectorAll(".lowdit-btn")) { const r = b.getBoundingClientRect(); if (r.height < 24 || r.right > W + 0.5 || r.left < -0.5) e.push("bouton « " + b.textContent.trim() + " » " + Math.round(r.width) + "×" + Math.round(r.height) + " à " + Math.round(r.left)); }
  for (const p of d.querySelectorAll(".lowdit-body p")) { const s = d.createElement("i"); s.style.cssText = "display:inline-block;width:1ch;height:0"; p.appendChild(s); const ch = s.getBoundingClientRect().width; s.remove(); const n = p.getBoundingClientRect().width / ch; if (n > 75.5 && p.textContent.length > 150) e.push("paragraphe de " + n.toFixed(0) + " ch"); }
  const titre = [...d.querySelectorAll("h2,h3")].find((x) => x.textContent.trim() === REPERE);
  return { taille, e, utile: d.documentElement.clientWidth, hauteur: Math.round(d.body.getBoundingClientRect().height), y: titre ? Math.round(titre.getBoundingClientRect().top + w.scrollY) : null };
}`;

async function pourIntention(nom) {
  const bat = await construire({ site, workspace, intention: nom });
  const { I, rythme } = bat;
  let lu;
  try { lu = await mesurerCadres({ chrome, base: bat.base, out: bat.out, page, largeurs: LARGEURS, script: mesures, etiquette: nom }); }
  catch (e) { bat.fermer(); throw e; }
  const url = lu.url;
  const cellules = lu.resultats.map((r, i) => {
    // vw se lit sur la largeur du cadre, avec ou sans sa barre de défilement selon le navigateur : on accepte l'intervalle.
    const W = LARGEURS[i], e = [...r.e], a1 = evalPx(rythme["type-3xl"], W), a2 = Math.min(evalPx(rythme["type-3xl"], r.utile), evalPx(rythme["type-3xl"], W - 17)), attendu = a1;
    if (r.taille < Math.min(a1, a2) - 0.5 || r.taille > Math.max(a1, a2) + 0.5) e.push(`h1 ${r.taille.toFixed(1)} px, attendu ${Math.min(a1, a2).toFixed(1)} à ${Math.max(a1, a2).toFixed(1)} px (type-3xl de l'intention)`);
    return { W, taille: r.taille, attendu, e, hauteur: r.hauteur, y: r.y };
  });
  if (planche) {
    mkdirSync(planche, { recursive: true });
    await lancer(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=2800,2500", "--virtual-time-budget=8000", `--screenshot=${resolve(planche, nom + ".png")}`, url]);
  }
  bat.fermer();
  return { nom, I, rythme, cellules };
}

const resultats = [];
let rouge = 0;
for (const nom of INTENTIONS) {
  const r = await pourIntention(nom); resultats.push(r);
  for (const c of r.cellules) {
    const ok = c.e.length === 0; if (!ok) rouge++;
    console.log(`${ok ? "OK   " : "ROUGE"} ${nom} · ${c.W} px · h1 ${c.taille.toFixed(1)} px (attendu ${c.attendu.toFixed(1)}) · page ${c.hauteur} px${c.y == null ? "" : ` · « ${repere} » y=${c.y}`}${ok ? "" : "  [" + c.e.join(" ; ") + "]"}`);
  }
}
if (planche) {
  const lignes = resultats.map((r) => `<section><h2>${r.nom}</h2><p>titrage ${r.I.intention.titrage} · densité ${r.I.intention.densite} · mesure ${r.I.intention.mesure} · forme ${r.I.intention.forme}. ${r.cellules.map((c) => `${c.W} px : ${c.e.length ? "ROUGE" : "vert"}`).join(", ")}.</p><img src="${r.nom}.png" alt="${r.nom} : la page ${page} à 320, 768 et 1440 px" style="max-width:100%;border:1px solid #888"></section>`).join("\n");
  writeFileSync(resolve(planche, "planche.html"), `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Planche ${page}</title><body style="font:16px/1.5 system-ui;margin:16px;max-width:1500px"><h1>Planche : ${page}</h1><p>Trois intentions extrêmes, trois largeurs. Une page construite une fois, aucune retouche entre les intentions. Questions : le goût (police, couleur, proportion) ; la page se lit-elle ; une intention casse-t-elle un composant ?</p>\n${lignes}</body></html>\n`);
}
console.log(rouge ? `matrice : ${rouge} cellule(s) rouge(s) sur ${INTENTIONS.length * LARGEURS.length}` : `matrice : OK (${INTENTIONS.length * LARGEURS.length} cellules, ${page}, ${chrome})`);
process.exit(rouge ? 1 : 0);
