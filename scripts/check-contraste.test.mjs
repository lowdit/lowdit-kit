import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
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
    writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.27\n");
    writeFileSync(join(site, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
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

// Preuve que lowdit/marque-mesures (public) donne les rôles et les ratios mesurés, tels que le contrôle les calcule.
test("lowdit/marque-mesures rend les rôles et le ratio de chaque paire", { skip: hugo.status !== 0 && "hugo absent" }, () => {
  const site = mkdtempSync(join(tmpdir(), "mesures-fixture-"));
  try {
    mkdirSync(join(site, "content")); mkdirSync(join(site, "layouts"));
    writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.27\n");
    writeFileSync(join(site, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
    writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ndisableKinds = ["taxonomy", "term", "rss", "sitemap", "404"]\ntheme = ["github.com/lowdit/lowdit-kit"]\n');
    writeFileSync(join(site, "content", "_index.md"), "---\ntitle: A\n---\n");
    writeFileSync(join(site, "layouts", "index.html"),
      '{{ $m := partial "lowdit/marque-mesures.html" . }}nom={{ $m.nom }}\n'
      + '{{ range $m.roles }}{{ if eq .nom "text" }}role={{ .nom }}:{{ .hex }}{{ end }}{{ end }}\n'
      + '{{ range $m.contraste }}{{ if and (eq .avant "text") (eq .fond "background") }}paire={{ printf "%.2f" .ratio }}:{{ .ok }}{{ end }}{{ end }}\n'
      + 'pas={{ len $m.rythme }}\n');
    const r = spawnSync("hugo", ["--noBuildLock", "-d", join(site, "out")], {
      cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(site, "go.work") },
    });
    assert.equal(r.status, 0, r.stderr);
    const html = readFileSync(join(site, "out", "index.html"), "utf8");
    assert.match(html, /nom=Lowdit/);
    assert.match(html, /role=text:#[0-9a-fA-F]{6}/);
    assert.match(html, /paire=\d+\.\d\d:true/);
    assert.match(html, /pas=[1-9]\d*/);
  } finally { rmSync(site, { recursive: true, force: true }); }
});

// Thème sombre préparé (BR2/charte) : marque-mesures mesure chaque paire dans les deux schémas quand un rôle est en paire,
// et dans le seul schéma clair sinon. La marque de fixture est scripts/fixtures/marques/duo.yaml.
function mesures(siteMarque) {
  const site = mkdtempSync(join(tmpdir(), "mesures-sombre-"));
  try {
    mkdirSync(join(site, "content")); mkdirSync(join(site, "layouts")); mkdirSync(join(site, "data"));
    writeFileSync(join(site, "go.mod"), "module example.org/fixture\n\ngo 1.27\n");
    writeFileSync(join(site, "go.work"), `go 1.27\n\nuse ${KIT}\n`);
    writeFileSync(join(site, "hugo.toml"), 'baseURL = ""\ndisableKinds = ["taxonomy", "term", "rss", "sitemap", "404"]\ntheme = ["github.com/lowdit/lowdit-kit"]\n');
    writeFileSync(join(site, "content", "_index.md"), "---\ntitle: A\n---\n");
    if (siteMarque) writeFileSync(join(site, "data", "marque.yaml"), siteMarque);
    writeFileSync(join(site, "layouts", "index.html"),
      '{{ $m := partial "lowdit/marque-mesures.html" . }}'
      + '{{ range $m.contraste }}{{ if and (eq .avant "text") (eq .fond "background") }}paire={{ .scheme }}:{{ printf "%.2f" .ratio }}:{{ .ok }}\n{{ end }}{{ end }}'
      + '{{ range $m.roles }}{{ if eq .nom "text" }}role={{ .hex }}:{{ .hexSombre }}\n{{ end }}{{ end }}');
    const r = spawnSync("hugo", ["--noBuildLock", "-d", join(site, "out")], {
      cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: join(site, "go.work") },
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return readFileSync(join(site, "out", "index.html"), "utf8");
  } finally { rmSync(site, { recursive: true, force: true }); }
}

test("marque-mesures : un schéma sans paire, deux schémas avec paire", { skip: hugo.status !== 0 && "hugo absent" }, () => {
  const sans = mesures(null);
  assert.match(sans, /paire=clair:\d+\.\d\d:true/);
  assert.doesNotMatch(sans, /paire=sombre/);
  const avec = mesures(readFileSync(join(KIT, "scripts/fixtures/marques/duo.yaml"), "utf8"));
  assert.match(avec, /paire=clair:\d+\.\d\d:true/);
  assert.match(avec, /paire=sombre:\d+\.\d\d:true/);
  assert.match(avec, /role=#0B2545:#F2F5FA/i);
});
