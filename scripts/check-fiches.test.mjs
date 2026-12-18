import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { frontMatter, juger } from "./check-fiches.mjs";

const NOMS = ["repos", "focus"];
const bonne = { etats: ["repos", "focus"], contrat_montre: "HTML, classe racine et feuille CSS" };

test("une fiche complète est conforme", () => assert.deepEqual(juger(bonne, NOMS), []));

test("fiche.etats absent, vide ou à nom inconnu est refusé, un message par écart", () => {
  assert.match(juger({ contrat_montre: "x" }, NOMS).join("\n"), /fiche\.etats absent ou vide/);
  assert.match(juger({ etats: [], contrat_montre: "x" }, NOMS).join("\n"), /fiche\.etats absent ou vide/);
  const f = juger({ etats: ["repos", "lune", "mars"], contrat_montre: "x" }, NOMS);
  assert.equal(f.length, 2);
  assert.match(f[0], /« lune » inconnu/);
});

test("contrat_montre absent ou blanc est refusé", () => {
  assert.match(juger({ etats: ["repos"] }, NOMS).join("\n"), /contrat_montre/);
  assert.match(juger({ etats: ["repos"], contrat_montre: "  " }, NOMS).join("\n"), /contrat_montre/);
});

test("le front matter se lit ; sans lui, null", () => {
  assert.deepEqual(frontMatter("---\ntitle: A\nfiche:\n  etats: [repos]\n---\ncorps\n"), { title: "A", fiche: { etats: [ "repos" ] } });
  assert.equal(frontMatter("pas de front matter"), null);
});

test("en ligne de commande : 0 si vert, 1 si rouge, 2 sans dossier ; une page sans fiche n'est pas jugée", () => {
  const d = mkdtempSync(join(tmpdir(), "fiches-"));
  try {
    mkdirSync(join(d, "a"));
    writeFileSync(join(d, "libre.md"), "---\ntitle: L\n---\nx\n");
    writeFileSync(join(d, "a", "_index.md"), "---\ntitle: A\nfiche:\n  etats: [repos, focus]\n  contrat_montre: \"HTML et classe\"\n---\nx\n");
    const run = (...a) => spawnSync("node", [new URL("./check-fiches.mjs", import.meta.url).pathname, ...a], { encoding: "utf8" });
    assert.equal(run(d).status, 0);
    writeFileSync(join(d, "a", "_index.md"), "---\ntitle: A\nfiche:\n  etats: [repos, lune]\n---\nx\n");
    const r = run(d);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /ROUGE a\/_index\.md : fiche\.etats : état « lune » inconnu/);
    assert.match(r.stderr, /ROUGE a\/_index\.md : fiche\.contrat_montre/);
    assert.equal(run().status, 2);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
