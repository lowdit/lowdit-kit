#!/usr/bin/env node
/* Un contrôle par écart des fiches de composant (BR2/ecarts), lus dans Chrome sur les feuilles du kit.
 * Fiches : lowtech-dev-method/plans/drafts/fiches/{bouton,case-a-cocher,carte}.md (brouillons BR1).
 *   bouton E1  réglages publics --lowdit-button-* : chacun agit, et sans eux le rendu du kit est inchangé
 *   bouton E2  le rayon vient de --lowdit-radius-md (l'axe « forme » agit sur le bouton)
 *   bouton E3  bordure de repos du bouton plein : transparente (css.bordure-arrondie, rayon posé)
 *   case  A    case ou radio d'un libellé (aperçu) alignée sur la première ligne : écart de centre ≤ 1 px, libellé court et sur 3 lignes
 *   carte E1   réglages publics --lowdit-card-* (sauf -line, voir card.css) : chacun agit, et sans eux le rendu du kit est inchangé
 *   carte E2   le <li> de la grille est un conteneur ; le texte reste entier à toute largeur (plus de coupe à 3 lignes sous 24rem : décision de l'humain, 2026-12-22)
 *   node scripts/check-ecarts-fiches.mjs      (code 77 si aucun Chrome : IGNORÉ)
 * Règles : css.repli-cinq-niveaux, css.valeurs-en-jetons, css.bordure-arrondie, css.rayons-concentriques ; guide principes 2 et 11. */
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseYaml } from "./lib/yaml-mini.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (p) => readFileSync(join(racine, p), "utf8");
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find((c) => existsSync(c));
if (!chrome) { console.log("écarts des fiches : IGNORÉ (aucun Chrome)"); process.exit(77); }

const rythme = parseYaml(lire("data/lowdit/marque.yaml")).rythme;
const jetons = Object.entries(rythme).map(([k, v]) => `--lowdit-${k}:${v};`).join("");
const roles = "--lowdit-color-action:rgb(0,0,200);--lowdit-color-action-foreground:rgb(255,255,255);--lowdit-color-surface:rgb(250,250,250);--lowdit-color-text:rgb(10,10,40);--lowdit-color-line:rgb(220,220,220);--lowdit-color-line-control:rgb(100,100,100);--lowdit-color-focus:rgb(0,120,0);--lowdit-color-text-muted:rgb(70,70,90);--lowdit-color-highlight:rgb(0,200,180);--lowdit-color-link-hover:rgb(0,0,120);--lowdit-color-text-subtle:rgb(80,80,90);--lowdit-transition-control:none;";
const feuilles = ["assets/css/tokens/layout.css", "assets/css/tokens/elevation.css", "assets/css/components/buttons.css", "assets/css/components/card.css", "assets/css/components/apercu.css"].map(lire).join("\n");

const LONG = "Un libellé assez long pour qu'il passe à la ligne plusieurs fois dans une boîte étroite, afin de vérifier l'alignement de la case sur la première ligne seulement.";
const html = `<!doctype html><meta charset="utf-8"><style>:root{${jetons}${roles}}body{margin:0;font:16px/1.5 sans-serif}${feuilles}</style>
<div id="z"></div><pre id="out"></pre><script>
const z = document.getElementById("z");
const cs = (e, p) => getComputedStyle(e)[p];
const monter = (h, vars = "") => { const d = document.createElement("div"); d.setAttribute("style", vars); d.innerHTML = h; z.appendChild(d); return d; };
const sonde = (decl) => { const s = document.createElement("i"); s.setAttribute("style", decl); z.appendChild(s); const v = getComputedStyle(s); return v; };
const R = [];
const test = (id, ok, detail) => R.push({ id, ok: !!ok, detail });

// ---- bouton ----
const btn = (vars, cls = "lowdit-btn lowdit-btn--primary") => monter('<button class="' + cls + '">Envoyer</button>', vars).firstChild;
{ const b = btn(""); const g = btn("", "lowdit-btn lowdit-btn--ghost");
  const sm = sonde("font-size:var(--lowdit-type-sm)").fontSize;
  test("bouton E1 défaut : le rendu du kit est inchangé", cs(b,"minHeight")==="44px" && cs(b,"paddingLeft")==="18px" && cs(b,"fontSize")===sm && cs(b,"fontWeight")==="600" && cs(b,"borderTopWidth")==="2px" && cs(b,"backgroundColor")==="rgb(0, 0, 200)" && cs(g,"borderTopColor")==="rgb(100, 100, 100)",
    [cs(b,"minHeight"),cs(b,"paddingLeft"),cs(b,"fontSize"),sm,cs(b,"fontWeight"),cs(b,"borderTopWidth"),cs(b,"backgroundColor"),cs(g,"borderTopColor")].join(" | ")); }
for (const [v, val, prop, att, cible] of [
  ["--lowdit-button-min-size","3rem","minHeight","48px"], ["--lowdit-button-padding-inline","2rem","paddingLeft","32px"],
  ["--lowdit-button-radius","2px","borderTopLeftRadius","2px"], ["--lowdit-button-font-size","20px","fontSize","20px"],
  ["--lowdit-button-font-weight","400","fontWeight","400"], ["--lowdit-button-border-width","4px","borderTopWidth","4px"],
  ["--lowdit-button-bg","rgb(255, 0, 0)","backgroundColor","rgb(255, 0, 0)"], ["--lowdit-button-fg","rgb(0, 255, 0)","color","rgb(0, 255, 0)"],
  ["--lowdit-button-border","rgb(0, 0, 255)","borderTopColor","rgb(0, 0, 255)"] ]) {
  const b = btn(v + ":" + val); test("bouton E1 " + v, cs(b, prop) === att, prop + " = " + cs(b, prop) + ", attendu " + att);
}
{ // :focus-visible ne se déclenche pas sans clavier : la règle réelle du kit est relue et posée sur une sonde.
  const regle = [...document.styleSheets[0].cssRules].find((r) => r.selectorText === ".lowdit-btn:focus-visible");
  const st = document.createElement("style"); st.textContent = regle ? ".lowdit-btn.sonde-focus { " + regle.style.cssText + " }" : ""; document.head.appendChild(st);
  const b = btn("--lowdit-button-focus-offset:6px"); b.classList.add("sonde-focus"); const n = btn(""); n.classList.add("sonde-focus");
  test("bouton E1 --lowdit-button-focus-offset", cs(b,"outlineOffset")==="6px" && cs(n,"outlineOffset")==="2px", "outline-offset = " + cs(b,"outlineOffset") + " (réglé), " + cs(n,"outlineOffset") + " (défaut)"); }
{ const b = btn(""); const att = sonde("border-radius:var(--lowdit-radius-md)").borderTopLeftRadius;
  test("bouton E2 le rayon suit --lowdit-radius-md", cs(b,"borderTopLeftRadius")===att && att!=="0px", "border-radius = " + cs(b,"borderTopLeftRadius") + ", attendu " + att);
  const c = monter('<button class="lowdit-btn lowdit-btn--primary">x</button>', "--lowdit-radius-md:20px").firstChild;
  test("bouton E2 l'axe forme agit (radius-md = 20px)", cs(c,"borderTopLeftRadius")==="20px", cs(c,"borderTopLeftRadius")); }
{ const b = btn(""); test("bouton E3 bordure de repos du bouton plein transparente", cs(b,"borderTopColor")==="rgba(0, 0, 0, 0)", cs(b,"borderTopColor")); }

// ---- case à cocher (radios de l'aperçu) ----
for (const [nom, txt, w] of [["libellé court", "Bureau", 390], ["libellé sur 3 lignes", "Largeur de bureau, libellé assez long pour passer à la ligne", 240]]) {
  const d = monter('<div class="lowdit-apercu"><fieldset class="lowdit-apercu__largeur" style="width:' + w + 'px"><label><input type="radio" name="n' + w + '"> ' + txt + '</label></fieldset></div>');
  const i = d.querySelector("input"), l = d.querySelector("label"), t = [...l.childNodes].find((n) => n.nodeType === 3);
  const r = document.createRange(); r.selectNodeContents(t); const lignes = r.getClientRects(), ligne1 = lignes[0], ri = i.getBoundingClientRect();
  const ecart = Math.abs((ri.top + ri.height / 2) - (ligne1.top + ligne1.height / 2));
  test("case A alignement première ligne, " + nom, ecart <= 1 && (nom === "libellé court" || lignes.length >= 3), "écart de centre " + ecart.toFixed(2) + " px, " + lignes.length + " ligne(s)");
}

// ---- carte ----
const carte = (vars, w = 600) => { const d = monter('<ul class="lowdit-cards" style="width:' + w + 'px"><li><div class="lowdit-card"><h3><a href="#">Titre</a></h3><p class="lowdit-card__body">' + ${JSON.stringify(LONG + " " + LONG + " " + LONG)} + '</p></div></li></ul>', vars); return { li: d.querySelector("li"), c: d.querySelector(".lowdit-card"), h: d.querySelector("h3"), p: d.querySelector(".lowdit-card__body") }; };
{ const { c, h } = carte("");
  const sp5 = sonde("padding:var(--lowdit-space-5)").paddingTop, sp3 = sonde("gap:var(--lowdit-space-3)").rowGap, ombre = sonde("box-shadow:var(--lowdit-shadow-card)").boxShadow, lg = sonde("font-size:var(--lowdit-type-lg)").fontSize;
  test("carte E1 défaut : le rendu du kit est inchangé", cs(c,"paddingTop")===sp5 && cs(c,"rowGap")===sp3 && cs(c,"borderTopLeftRadius")==="14px" && cs(c,"boxShadow")===ombre && cs(h,"fontSize")===lg && cs(h,"fontWeight")==="700",
    [cs(c,"paddingTop"),sp5,cs(c,"rowGap"),sp3,cs(c,"borderTopLeftRadius"),cs(c,"boxShadow")===ombre,cs(h,"fontSize"),lg,cs(h,"fontWeight")].join(" | ")); }
for (const [v, val, qui, prop, att] of [
  ["--lowdit-card-padding","10px","c","paddingTop","10px"], ["--lowdit-card-gap","5px","c","rowGap","5px"], ["--lowdit-card-radius","3px","c","borderTopLeftRadius","3px"],
  ["--lowdit-card-surface","rgb(255, 0, 0)","c","backgroundColor","rgb(255, 0, 0)"], ["--lowdit-card-shadow","rgb(1, 2, 3) 0px 0px 4px 0px","c","boxShadow","rgb(1, 2, 3) 0px 0px 4px 0px"],
  ["--lowdit-card-title-size","30px","h","fontSize","30px"], ["--lowdit-card-title-weight","300","h","fontWeight","300"] ]) {
  const e = carte(v + ":" + val)[qui]; test("carte E1 " + v, cs(e, prop) === att, prop + " = " + cs(e, prop) + ", attendu " + att);
}
{ const { li } = carte(""); test("carte E2 le <li> de la grille est un conteneur", cs(li,"containerType")==="inline-size", "container-type = " + cs(li,"containerType")); }
{ const etroit = carte("", 300), large = carte("", 1000);
  test("carte E2 texte entier sous 24rem de place (plus de coupe)", cs(etroit.p,"webkitLineClamp")==="none", "line-clamp = " + cs(etroit.p,"webkitLineClamp"));
  test("carte E2 texte entier au-delà de 24rem", cs(large.p,"webkitLineClamp")==="none", "line-clamp = " + cs(large.p,"webkitLineClamp")); }
document.getElementById("out").textContent = "RESULT" + JSON.stringify(R) + "END";
</script>`;
const dossier = mkdtempSync(join(tmpdir(), "ecarts-fiches-"));
const page = join(dossier, "essai.html");
writeFileSync(page, html);
const run = spawnSync(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=1100,900", "--virtual-time-budget=2000", "--dump-dom", "file://" + page], { encoding: "utf8", timeout: 30000 });
const m = /RESULT(\[[\s\S]*\])END/.exec((run.stdout || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
if (!m) { console.log("écarts des fiches : ROUGE (aucun résultat lu)", (run.stderr || "").slice(0, 300)); process.exit(1); }
const R = JSON.parse(m[1]);
let rouge = 0;
for (const r of R) { if (!r.ok) rouge++; console.log(`${r.ok ? "OK   " : "ROUGE"} ${r.id}${r.ok ? "" : "  [" + r.detail + "]"}`); }
console.log(rouge ? `écarts des fiches : ${rouge} rouge(s) sur ${R.length}` : `écarts des fiches : OK (${R.length} cas, ${chrome})`);
process.exit(rouge ? 1 : 0);
