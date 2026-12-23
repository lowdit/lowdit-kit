#!/usr/bin/env node
/**
 * check-repli — repli des techniques que la cible « 5 ans » ne comprend pas (regles.yaml, css.repli-cinq-niveaux),
 * niveaux 1 (variable) et 2 (déclaration), sur les feuilles SOURCES. La liste vient de data/lowdit/cible-navigateurs.yaml.
 *
 *   variables     --x: color-mix(…)                      : rien ne sauve une variable, sa valeur doit être simple
 *   declarations  border-color: color-mix(…) seul        : il manque une valeur simple plus haut dans le même bloc
 *                 color-mix(… var(--x) …)                : la valeur simple du même bloc ne sauve rien, il faut `@supports`
 *                 (avec `var()`, la ligne est acceptée à la lecture, efface la précédente, puis tombe au calcul)
 *   selecteurs    a:hover, a:focus-visible { … }         : un sélecteur inconnu fait tomber toute la liste
 *
 * Hors compte : ce qui est dans un `@supports` (ou `@container`…) que seuls comprennent des navigateurs qui
 * connaissent aussi la technique. Un `@supports` négatif ou avec `or` ne protège rien.
 *
 * Cliquet (décision du 2026-12-22) : le nombre par dépôt ne peut que baisser. Base : scripts/repli-base.json.
 *   node scripts/check-repli.mjs [--detail] <dépôt>…     (sortie 1 si un dépôt dépasse sa base ; défaut : le kit)
 *   node scripts/check-repli.mjs --maj <dépôt>…          (réécrit la base de ces dépôts ; refuse une hausse)
 * Un dépôt absent de la base part de zéro.
 * Hors compte : impression, débogage et code importé (mêmes exclusions que check-litteraux, sauf les jetons, lus ici).
 * Non vu : les couleurs écrites en données (marque.yaml), le CSS des gabarits, les niveaux bloc et page. Le niveau feuille (@layer) : check-css-budget.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml } from "./lib/yaml-mini.mjs";
import { fichiersCss } from "./lib/css-blocs.mjs";

const KIT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = join(KIT, "scripts/repli-base.json");
const HORS = /(checka11y|debug|reveal\.css|keyboard\.css|paged|\/print\/)/; // mêmes feuilles que check-litteraux, jetons compris ici
const GENRES = ["variables", "declarations", "selecteurs"];
const NAVIGATEURS = ["chrome", "firefox", "safari"];

/** « 15.4 » → [15, 4] ; « aucun » → jamais. */
const rang = (v) => v === "aucun" ? [Infinity, 0] : String(v).split(".").map(Number).concat(0).slice(0, 2);
export const avant = (a, b) => { const [x, y] = [rang(a), rang(b)]; return x[0] - y[0] || x[1] - y[1]; };
export const manque = (cible, t) => NAVIGATEURS.filter((n) => avant(cible.versions[n], t.depuis[n]) < 0);

export function lireCible(fichier = join(KIT, "data/lowdit/cible-navigateurs.yaml")) {
  const c = readYaml(fichier);
  return { ...c, absentes: c.absentes.map((t) => ({ ...t, re: new RegExp(t.motif) })) };
}

/** Arbre CSS : { p, enfants } pour un bloc, { d } pour une déclaration ou une règle sans bloc. */
export function arbre(css) {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, " ");
  let i = 0;
  const bloc = () => {
    const out = [];
    let cur = "", q = null, par = 0;
    const pose = () => { if (cur.trim()) out.push({ d: cur.trim().replace(/\s+/g, " ") }); cur = ""; };
    for (; i < s.length; i++) {
      const c = s[i];
      if (c === "\\") { cur += c + (s[++i] ?? ""); continue; }
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === "(") par++;
      if (c === ")") par--;
      if (par > 0) { cur += c; continue; }
      if (c === "{") { i++; const p = cur.trim().replace(/\s+/g, " "); cur = ""; out.push({ p, enfants: bloc() }); continue; }
      if (c === "}") { pose(); return out; }
      if (c === ";") { pose(); continue; }
      cur += c;
    }
    pose();
    return out;
  };
  return bloc();
}

const liste = (sel) => { // découpe aux virgules de premier niveau : `:is(a, b)` reste entier
  const out = [""]; let par = 0;
  for (const c of sel) { if (c === "(") par++; if (c === ")") par--; if (c === "," && !par) out.push(""); else out[out.length - 1] += c; }
  return out;
};

export function ecarts(css, cible) {
  const out = [];
  const valeurs = cible.absentes.filter((t) => t.genre === "valeur");
  const selecteurs = cible.absentes.filter((t) => t.genre === "selecteur");
  // Une porte protège t si tout navigateur qui la passe comprend aussi t.
  const protege = (portes, t) => portes.some((g) => NAVIGATEURS.every((n) => avant(g.depuis[n], t.depuis[n]) >= 0));
  const portesDe = (p) => {
    if (/^@supports/.test(p)) {
      if (/\b(not|or)\b/.test(p)) return [];
      const conditions = p.replace(/^@supports\s*/, "").split(/\s+and\s+/).map((c) => c.replace(/^\(\s*/, "").replace(/\s*:\s*/, ":"));
      return cible.absentes.filter((t) => conditions.some((c) => t.re.test(c)));
    }
    if (/^@container\b/.test(p)) return cible.absentes.filter((t) => t.id === "container-queries");
    return cible.absentes.filter((t) => t.genre === "regle-at" && t.re.test(p));
  };
  const visite = (noeuds, portes, sel) => {
    const simples = new Set();
    for (const n of noeuds) {
      if (n.enfants) {
        if (n.p.startsWith("@")) { visite(n.enfants, [...portes, ...portesDe(n.p)], sel); continue; }
        const parts = liste(n.p);
        const inconnus = (x) => selecteurs.filter((t) => t.re.test(x) && !protege(portes, t)).map((t) => t.id);
        const ids = parts.map(inconnus);
        if (ids.some((x) => x.length) && ids.some((x) => !x.length)) out.push({ genre: "selecteurs", id: [...new Set(ids.flat())].join(", "), ou: n.p });
        visite(n.enfants, portes, n.p);
        continue;
      }
      const j = n.d.indexOf(":");
      if (j < 0 || n.d.startsWith("@")) continue;
      const prop = n.d.slice(0, j).trim(), val = n.d.slice(j + 1).trim();
      const nom = prop.startsWith("--") ? prop : prop.toLowerCase();
      const t = valeurs.find((v) => v.re.test(`${nom}: ${val}`) && !protege(portes, v));
      if (!t) { if (!valeurs.some((v) => v.re.test(`${nom}: ${val}`))) simples.add(nom); continue; }
      if (nom.startsWith("--")) out.push({ genre: "variables", id: t.id, ou: `${sel} { ${nom} }` });
      else if (!simples.has(nom) || /\bvar\(/i.test(val)) out.push({ genre: "declarations", id: t.id, ou: `${sel} { ${nom} }` });
    }
  };
  visite(arbre(css), [], "");
  return out;
}

export function mesurer(depot, cible) {
  const d = join(depot, "assets/css");
  if (!existsSync(d)) return [];
  return fichiersCss(d).filter((f) => !HORS.test(f)).flatMap((f) => ecarts(readFileSync(f, "utf8"), cible).map((e) => ({ ...e, fichier: relative(depot, f) })));
}
export const compter = (es) => Object.fromEntries(GENRES.map((g) => [g, es.filter((e) => e.genre === g).length]));
/** Dépassements de la base, en clair. */
export const juger = (nom, compte, base = {}) => GENRES.filter((g) => compte[g] > (base[g] ?? 0)).map((g) => `${nom} : ${compte[g]} ${g} sans repli (base ${base[g] ?? 0})`);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const options = args.filter((a) => a.startsWith("--"));
  const iBase = options.find((o) => o.startsWith("--base="));
  if (options.some((o) => !["--maj", "--detail"].includes(o) && o !== iBase)) { console.error("usage : check-repli.mjs [--detail|--maj] [--base=<json>] <dépôt>…"); process.exit(2); }
  const fichierBase = iBase ? iBase.slice(7) : BASE;
  const depots = args.filter((a) => !a.startsWith("--"));
  if (!depots.length) depots.push(KIT);
  const absents = depots.filter((d) => !existsSync(d));
  if (absents.length) { console.error(`check-repli : dépôt introuvable : ${absents.join(", ")}`); process.exit(2); }
  const cible = lireCible();
  const base = JSON.parse(readFileSync(fichierBase, "utf8"));
  // Un worktree du kit porte un autre nom de dossier : le kit se reconnaît à ses règles.
  const nomDe = (d) => existsSync(join(d, "data/lowdit/regles.yaml")) ? "lowdit-kit" : basename(resolve(d));
  const mesures = depots.map((d) => { const es = mesurer(d, cible); return { nom: nomDe(d), es, compte: compter(es) }; });
  if (options.includes("--detail")) for (const m of mesures) for (const e of m.es) console.log(`${m.nom}/${e.fichier} : ${e.genre} [${e.id}] ${e.ou}`);
  const rouges = mesures.flatMap((m) => juger(m.nom, m.compte, base.depots[m.nom]));
  if (options.includes("--maj")) {
    const hausses = mesures.filter((m) => base.depots[m.nom]).flatMap((m) => juger(m.nom, m.compte, base.depots[m.nom]));
    if (hausses.length) { console.error(`check-repli : la base ne peut que baisser\n- ${hausses.join("\n- ")}`); process.exit(1); }
    for (const m of mesures) base.depots[m.nom] = m.compte;
    writeFileSync(fichierBase, JSON.stringify(base, null, 2) + "\n");
    console.log(`base écrite : ${mesures.map((m) => m.nom).join(", ")}`);
    process.exit(0);
  }
  if (rouges.length) { console.error(`check-repli : ${rouges.length} dépassement(s)\n- ${rouges.join("\n- ")}\nDétail : --detail`); process.exit(1); }
  const v = cible.versions;
  console.log(`check-repli : OK (cible Chrome ${v.chrome}, Firefox ${v.firefox}, Safari ${v.safari})`);
  for (const m of mesures) console.log(`  ${m.nom} : ${GENRES.map((g) => `${m.compte[g]} ${g}`).join(", ")}${GENRES.some((g) => m.compte[g] < (base.depots[m.nom]?.[g] ?? 0)) ? " ; sous la base : resserrer avec --maj" : ""}`);
}
