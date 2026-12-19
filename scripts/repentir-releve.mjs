#!/usr/bin/env node
/* Méthode Repentir (RP2) : relève les repentirs écrits dans les messages de commit, sans crochet ni saisie.
 * Convention : une ligne « Repentir : <motif> [famille] (composant) » dans le corps du commit qui corrige,
 * comme « Choix : … ». famille vaut technique par défaut ; composant est facultatif.
 *   node scripts/repentir-releve.mjs <racine des dépôts>            liste les lignes absentes du carnet
 *   node scripts/repentir-releve.mjs <racine des dépôts> --ecrire   les ajoute à data/repentir/repentirs.yaml
 * Lecture seule des dépôts. Un SHA déjà dans le carnet n'est jamais ajouté deux fois. */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const racineKit = join(dirname(fileURLToPath(import.meta.url)), "..");
const carnet = join(racineKit, "data/repentir/repentirs.yaml");

export function analyser(message) {
  const m = message.match(/^Repentir\s*:\s*([a-z0-9-]+)(?:\s*\[(technique|regard|methode)\])?(?:\s*\(([^)]+)\))?/m);
  return m ? { motif: m[1], famille: m[2] ?? "technique", composant: m[3]?.trim() ?? "inconnu" } : null;
}

export function ligne(r) {
  return `  - { date: ${r.date}, famille: ${r.famille}, depot: ${r.depot}, corrige: ${r.sha}, composant: ${r.composant}, motif: ${r.motif}, regle: null }`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const racine = process.argv[2];
  if (!racine) { console.error("usage : repentir-releve.mjs <racine des dépôts> [--ecrire]"); process.exit(2); }
  const connus = readFileSync(carnet, "utf8");
  const nouveaux = [];
  for (const depot of readdirSync(racine).sort()) {
    if (!existsSync(join(racine, depot, ".git"))) continue;
    const log = spawnSync("git", ["-C", join(racine, depot), "log", "--all", "--grep=^Repentir *:", "--format=%h%x1f%ad%x1f%B%x1e", "--date=short"], { encoding: "utf8" }).stdout ?? "";
    for (const bloc of log.split("\x1e")) {
      const [sha, date, corps] = bloc.trim().split("\x1f");
      if (!sha || connus.includes(`corrige: ${sha}`)) continue;
      const r = analyser(corps ?? "");
      if (r) nouveaux.push({ ...r, sha, date, depot });
    }
  }
  for (const r of nouveaux) console.log(ligne(r));
  console.log(`${nouveaux.length} repentir(s) nouveau(x)`);
  if (process.argv.includes("--ecrire") && nouveaux.length) appendFileSync(carnet, "\n" + nouveaux.map(ligne).join("\n") + "\n");
}
