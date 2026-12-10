#!/usr/bin/env node
/**
 * Contrôle des titres d'un site construit (R4.0, contrat de parcours de démonstration) :
 * un seul `h1` par page, aucun niveau sauté en descendant (h2 → h4), titre non vide.
 * Lit les `index.html` d'un dossier de build ; ignore ce qui est hors `<body>`, `<script>`,
 * `<style>`, `<template>` et les pages de redirection (`http-equiv="refresh"`).
 *
 *   node scripts/check-titres.mjs <dossier> [--detail]     (sortie 1 s'il y a un écart)
 *
 * L'ordre des régions n'est pas contrôlé ici : une région vide ne laisse aucune enveloppe dans la
 * page (lowdit/region.html), l'ordre ne se lit donc pas dans le HTML. Voir docs/PARCOURS-DEMONSTRATION.md.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : n === "index.html" ? [p] : []; });
const nettoie = (h) => h.replace(/<(script|style|template|noscript)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
const texte = (h) => h.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();

export function controler(html) {
  if (/http-equiv=["']refresh["']/i.test(html)) return { redirection: true, ecarts: [] };
  const corps = nettoie(html.slice(Math.max(0, html.search(/<body/i))));
  const titres = [...corps.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ n: +m[1], t: texte(m[2]) }));
  const ecarts = [];
  const h1 = titres.filter((t) => t.n === 1);
  if (h1.length !== 1) ecarts.push(`${h1.length} h1 (attendu : 1)`);
  let prec = 0;
  for (const t of titres) {
    if (!t.t) ecarts.push(`h${t.n} vide`);
    if (prec && t.n > prec + 1) ecarts.push(`niveau sauté : h${prec} → h${t.n} « ${t.t.slice(0, 40)} »`);
    prec = t.n;
  }
  return { titres, ecarts };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dossier, ...opts] = process.argv.slice(2);
  if (!dossier || !existsSync(dossier)) { console.error("Usage : check-titres.mjs <dossier> [--detail]"); process.exit(2); }
  let pages = 0, redir = 0, mauvaises = 0;
  for (const f of walk(dossier)) {
    const r = controler(readFileSync(f, "utf8"));
    if (r.redirection) { redir++; continue; }
    pages++;
    if (r.ecarts.length) { mauvaises++; if (opts.includes("--detail")) console.log(`${relative(dossier, f)} : ${r.ecarts.join(" ; ")}`); }
  }
  console.log(`${pages} pages, ${redir} redirections ignorées, ${mauvaises} pages en écart`);
  process.exit(mauvaises ? 1 : 0);
}
