import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Preuve que la construction échoue quand une paire de data/lowdit/contraste.yaml passe sous son seuil.
// Le site est une fixture jetable, créée puis supprimée par le test : jamais dans un exampleSite.
const KIT = resolve(new URL("..", import.meta.url).pathname);
const hugo = spawnSync("hugo", ["version"], { encoding: "utf8" });

test("une marque sous le seuil de contraste fait échouer la construction", { skip: hugo.status !== 0 && "hugo absent" }, () => {
  const site = mkdtempSync(join(tmpdir(), "contraste-fixture-"));
  try {
    mkdirSync(join(site, "data")); mkdirSync(join(site, "content"));
    writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.20\n");
    writeFileSync(join(site, "go.work"), `go 1.20\n\nuse ${KIT}\n`);
    writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ntheme = ["github.com/lowdit/lowdit-kit"]\n');
    writeFileSync(join(site, "content", "_index.md"), "---\ntitle: A\n---\nx\n");
    writeFileSync(join(site, "data", "marque.yaml"), 'roles:\n  text-subtle: "#cccccc"\n'); // gris clair : ~1,5:1 sur fond clair
    const r = spawnSync("hugo", ["--noBuildLock", "-d", join(site, "out")], {
      cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(site, "go.work") },
    });
    assert.notEqual(r.status, 0, "la construction aurait dû échouer");
    assert.match(r.stdout + r.stderr, /Lowdit marque : contraste text-subtle \/ background = [\d.]+, sous 4\.5/);
  } finally { rmSync(site, { recursive: true, force: true }); }
});
