// Le contrôle F1 lit les appels `partial "nom"`, pas un champ `.partial` ni une clé
// de dictionnaire "partial" suivis d'une chaîne (faux positif du 2026-12-18 :
// layouts/catalogue/composants.html, clé "demos").
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const SCRIPT = new URL("./check-frontieres.mjs", import.meta.url).pathname;

function violationsF1(gabarit) {
  const d = mkdtempSync(join(tmpdir(), "frontieres-"));
  try {
    mkdirSync(join(d, "layouts"), { recursive: true });
    writeFileSync(join(d, "hugo.toml"), 'baseURL = "/"\n');
    writeFileSync(join(d, "layouts/index.html"), gabarit);
    const sortie = join(d, "out.json");
    spawnSync("node", [SCRIPT, d, "--role", "site", "--json", sortie], { encoding: "utf8" });
    return JSON.parse(require_(sortie)).violations.filter((v) => v.regle === "F1").map((v) => v.detail);
  } finally { rmSync(d, { recursive: true, force: true }); }
}
import { readFileSync } from "node:fs";
const require_ = (f) => readFileSync(f, "utf8");

test("un champ .partial suivi d'une chaîne n'est pas un appel de partial", () => {
  const f1 = violationsF1('{{ partial "lowdit/a.html" (dict "composant" (dict "partial" $c.partial "demos" (first 1 $c.demos))) }}');
  assert.ok(!f1.some((d) => d.includes("demos.html")), f1.join("\n"));
});

test("un vrai appel partial absent reste signalé", () => {
  const f1 = violationsF1('{{ partial "lowdit/a.html" . }}');
  assert.ok(f1.some((d) => d.includes("lowdit/a.html")), f1.join("\n"));
});

test("partialCached reste lu comme un appel", () => {
  const f1 = violationsF1('{{ partialCached "lowdit/b.html" . }}');
  assert.ok(f1.some((d) => d.includes("lowdit/b.html")), f1.join("\n"));
});
