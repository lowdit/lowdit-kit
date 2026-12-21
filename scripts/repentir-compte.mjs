#!/usr/bin/env node
/* Méthode Repentir (RP1) : compte les repentirs par motif dans data/repentir/repentirs.yaml et signale les motifs
 * répétés 3 fois ou plus sans règle dans regles.yaml (candidats à une ligne « à préciser »). Lecture seule.
 *   node scripts/repentir-compte.mjs [--depots <dossier racine>]   --depots : vérifie aussi que chaque SHA existe */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEUIL = 3;

export function lire(texte) {
  return texte.split("\n").filter((l) => /^\s*- \{.*\}\s*$/.test(l)).map((l) => {
    const o = {};
    for (const [, k, v] of l.matchAll(/(\w+): ("[^"]*"|[^,}]+)/g)) o[k] = v.trim() === "null" ? null : v.trim().replace(/^"|"$/g, "");
    return o;
  });
}

export function compter(lignes, regles) {
  const par = new Map();
  for (const r of lignes) {
    const m = par.get(r.motif) ?? { motif: r.motif, famille: r.famille ?? "technique", n: 0, regles: new Set(), gardes: new Set(), sha: [] };
    m.n++; m.sha.push(r.corrige); if (r.regle) m.regles.add(r.regle); if (r.garde) m.gardes.add(r.garde); par.set(r.motif, m);
  }
  const res = [...par.values()].sort((a, b) => a.famille.localeCompare(b.famille) || b.n - a.n);
  for (const m of res) {
    m.inconnues = [...m.regles].filter((id) => !regles.has(id));
    m.candidat = m.n >= SEUIL && m.regles.size === 0 && m.gardes.size === 0;
  }
  return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lignes = lire(readFileSync(join(racine, "data/repentir/repentirs.yaml"), "utf8"));
  const regles = new Set([...readFileSync(join(racine, "data/lowdit/regles.yaml"), "utf8").matchAll(/^\s*- id: (\S+)/gm)].map((m) => m[1]));
  const i = process.argv.indexOf("--depots");
  let absents = 0;
  if (i > 0) for (const r of lignes) {
    if (!/^[0-9a-f]{7,40}$/.test(r.corrige)) continue;
    const ok = spawnSync("git", ["-C", join(process.argv[i + 1], r.depot), "cat-file", "-e", `${r.corrige}^{commit}`]).status === 0;
    if (!ok) { absents++; console.log(`SHA introuvable : ${r.depot} ${r.corrige}`); }
  }
  const res = compter(lignes, regles);
  console.log(`${lignes.length} repentirs, ${res.length} motifs`);
  for (const m of res) console.log(`${m.famille.padEnd(9)} ${String(m.n).padStart(3)}  ${m.motif.padEnd(17)} ${m.regles.size ? [...m.regles].join(", ") : m.gardes.size ? `garde : ${[...m.gardes].join(" ; ")}` : "(rien ne le couvre)"}${m.candidat ? (m.famille === "regard" ? "  ← À L'HUMAIN au jalon" : "  ← CANDIDAT à une règle") : ""}${m.inconnues.length ? `  ! règle inconnue : ${m.inconnues}` : ""}`);
  const cand = res.filter((m) => m.candidat);
  console.log(cand.length ? `Candidats : ${cand.map((m) => `${m.motif} (${m.sha.join(" ")})`).join(" ; ")}` : "Aucun motif répété sans règle.");
  process.exit(absents || res.some((m) => m.inconnues.length) ? 1 : 0);
}
