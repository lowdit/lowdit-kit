import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Preuve que params.lowdit.marque choisit une marque d'exemple du kit (data/lowdit/marques/<nom>.yaml),
// fusionnée par-dessus Lowdit, puis sous data/marque.yaml du site. Fixture jetable, jamais un exampleSite.
const KIT = resolve(new URL("..", import.meta.url).pathname);
const hugo = spawnSync("hugo", ["version"], { encoding: "utf8" });

function construire(marque, siteMarque) {
  const site = mkdtempSync(join(tmpdir(), "marques-fixture-"));
  mkdirSync(join(site, "data")); mkdirSync(join(site, "content"));
  writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.20\n");
  writeFileSync(join(site, "go.work"), `go 1.20\n\nuse ${KIT}\n`);
  writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ntheme = ["github.com/lowdit/lowdit-kit"]\n');
  writeFileSync(join(site, "content", "_index.md"), "---\ntitle: A\n---\nx\n");
  if (siteMarque) writeFileSync(join(site, "data", "marque.yaml"), siteMarque);
  const env = { ...process.env, HUGO_MODULE_WORKSPACE: join(site, "go.work") };
  if (marque) env.HUGO_PARAMS_LOWDIT_MARQUE = marque;
  const r = spawnSync("hugo", ["--noBuildLock", "-d", join(site, "out")], { cwd: site, encoding: "utf8", env });
  const css = r.status === 0 ? lireCss(join(site, "out")) : "";
  rmSync(site, { recursive: true, force: true });
  return { r, css };
}
function lireCss(dir) {
  let s = "";
  for (const e of readdirSync(dir, { withFileTypes: true, recursive: true }))
    if (e.isFile() && e.name.endsWith(".css")) s += readFileSync(join(e.parentPath ?? e.path, e.name), "utf8");
  return s;
}

for (const [nom, teinte] of [["terre", "--lowdit-brique"], ["ardoise", "--lowdit-ciel"]]) {
  test(`params.lowdit.marque = ${nom} habille le site sans CSS`, { skip: hugo.status !== 0 && "hugo absent" }, () => {
    const { r, css } = construire(nom);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(css.includes(teinte), `${teinte} absent de la feuille générée`);
  });
}

test("une marque inconnue arrête la construction", { skip: hugo.status !== 0 && "hugo absent" }, () => {
  const { r } = construire("inconnue");
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /marque « inconnue »/);
});

test("data/marque.yaml du site l'emporte sur la marque choisie", { skip: hugo.status !== 0 && "hugo absent" }, () => {
  const { r, css } = construire("terre", 'palette:\n  brique: "#7a2e1c"\n');
  assert.equal(r.status, 0, r.stderr);
  assert.match(css, /--lowdit-brique:\s*#7a2e1c/i);
});
