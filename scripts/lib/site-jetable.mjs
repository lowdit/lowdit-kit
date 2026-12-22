// Site Hugo jetable (thème = ce kit) construit et servi pour un test dans Chrome. Jamais dans un exampleSite.
//   const s = await siteJetable({ "_index.md": "---\n…" }, '[params.lowdit]\n  model = "brand"\n');  // s.base, s.fermer()
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { KIT } from "./hugo-fixture.mjs";
import { servir } from "./rendu.mjs";

/** pages : { "chemin.md": contenu } sous content/ ; tomlEnPlus : lignes ajoutées à hugo.toml ; fichiers : { "layouts/…": contenu } à la racine du site. Lève si Hugo échoue. */
export async function siteJetable(pages, tomlEnPlus = "", fichiers = {}) {
  const dir = mkdtempSync(join(tmpdir(), "site-jetable-"));
  const site = join(dir, "site");
  mkdirSync(join(site, "content"), { recursive: true });
  writeFileSync(join(site, "go.mod"), "module example.org/jetable\n\ngo 1.27\n");
  writeFileSync(join(dir, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
  writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ntheme = ["github.com/lowdit/lowdit-kit"]\ndefaultContentLanguage = "fr"\ndisableKinds = ["taxonomy", "term", "rss", "sitemap"]\n[markup.goldmark.renderer]\n  unsafe = true\n' + tomlEnPlus);
  for (const [chemin, texte] of Object.entries(pages)) { mkdirSync(dirname(join(site, "content", chemin)), { recursive: true }); writeFileSync(join(site, "content", chemin), texte); }
  for (const [chemin, texte] of Object.entries(fichiers)) { mkdirSync(dirname(join(site, chemin)), { recursive: true }); writeFileSync(join(site, chemin), texte); }
  const b = spawnSync("hugo", ["--noBuildLock", "-d", join(dir, "out")], { cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(dir, "go.work") } });
  if (b.status !== 0) { rmSync(dir, { recursive: true, force: true }); throw new Error(b.stdout + b.stderr); }
  const srv = await servir(join(dir, "out"));
  return { base: `http://127.0.0.1:${srv.address().port}`, dossier: join(dir, "out"), fermer: () => { srv.close(); rmSync(dir, { recursive: true, force: true }); } };
}
