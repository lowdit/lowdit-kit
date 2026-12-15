// Construit un site jetable (hugo, thème = ce kit) et rend la sortie et le CSS produit. Jamais dans un exampleSite.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const KIT = resolve(new URL("../..", import.meta.url).pathname);
export const hugoAbsent = spawnSync("hugo", ["version"], { encoding: "utf8" }).status !== 0 && "hugo absent";

export function lireCss(dir) {
  let s = "";
  for (const e of readdirSync(dir, { withFileTypes: true, recursive: true }))
    if (e.isFile() && e.name.endsWith(".css")) s += readFileSync(join(e.parentPath ?? e.path, e.name), "utf8");
  return s;
}

/** siteMarque : contenu de data/marque.yaml du site (ou null). */
export function construire(siteMarque) {
  const site = mkdtempSync(join(tmpdir(), "charte-fixture-"));
  try {
    mkdirSync(join(site, "data")); mkdirSync(join(site, "content"));
    writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.20\n");
    writeFileSync(join(site, "go.work"), `go 1.20\n\nuse ${KIT}\n`);
    writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ntheme = ["github.com/lowdit/lowdit-kit"]\n');
    writeFileSync(join(site, "content", "_index.md"), "---\ntitle: A\n---\nx\n");
    if (siteMarque) writeFileSync(join(site, "data", "marque.yaml"), siteMarque);
    const r = spawnSync("hugo", ["--noBuildLock", "-d", join(site, "out")], {
      cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(site, "go.work") },
    });
    return { r, sortie: r.stdout + r.stderr, css: r.status === 0 ? lireCss(join(site, "out")) : "" };
  } finally { rmSync(site, { recursive: true, force: true }); }
}
