// Une page Éléments écrite par le site (content/elements/x.md) est listée sur /elements/ : jamais orpheline (BR4, humain 2026-12-21).
// Le test construit Brand en copie, avec le kit qu'il teste (pas celui du disque voisin), en ajoutant une page Éléments.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const KIT = resolve(import.meta.dirname, "..");
const ROOT = process.env.LOWDIT_ROOT ?? resolve(KIT, "..");
const hugo = spawnSync("hugo", ["version"]).status === 0;

// bin/hugo.work en absolu, avec ce kit à la place de celui du disque.
function espaceDeTravail(dossier) {
  const src = readFileSync(join(ROOT, "bin/hugo.work"), "utf8");
  const lignes = src.split("\n").map((l) => {
    const m = l.match(/^use\s+(\S+)/);
    if (!m) return l;
    return m[1].endsWith("/lowdit-kit") ? `use ${KIT}` : `use ${resolve(ROOT, "bin", m[1])}`;
  });
  const f = join(dossier, "hugo.work");
  writeFileSync(f, lignes.join("\n"));
  return f;
}

function construire(site, work) {
  const out = join(site, "public");
  const r = spawnSync("hugo", ["--noBuildLock", "-d", out], { cwd: site, encoding: "utf8", env: { ...process.env, HUGO_MODULE_WORKSPACE: work } });
  assert.equal(r.status, 0, r.stderr);
  return readFileSync(join(out, "elements/index.html"), "utf8");
}

test("une page de content/elements/ apparaît dans la liste de /elements/", { skip: !hugo && "hugo absent" }, () => {
  const tmp = mkdtempSync(join(tmpdir(), "elements-"));
  try {
    const site = join(tmp, "brand");
    cpSync(join(ROOT, "lowdit-brand"), site, { recursive: true, filter: (s) => !/\/(public|resources|\.git)(\/|$)/.test(s) });
    mkdirSync(join(site, "content/elements"), { recursive: true });
    writeFileSync(join(site, "content/elements/barre.md"), "---\ntitle: Texte barré\ndescription: La balise del.\n---\n\nLe texte retiré est barré.\n");
    const html = construire(site, espaceDeTravail(tmp));
    assert.match(html, /<h2 id="element-pages">Autres éléments<\/h2>/);
    assert.match(html, /<a href="\/elements\/barre\/">Texte barré<\/a> : La balise del\./);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("sans page Éléments écrite par le site, la liste « Autres éléments » n'apparaît pas", { skip: !hugo && "hugo absent" }, () => {
  const tmp = mkdtempSync(join(tmpdir(), "elements-"));
  try {
    const site = join(tmp, "brand");
    cpSync(join(ROOT, "lowdit-brand"), site, { recursive: true, filter: (s) => !/\/(public|resources|\.git)(\/|$)/.test(s) });
    rmSync(join(site, "content/elements"), { recursive: true, force: true });
    mkdirSync(join(site, "content/elements"));
    writeFileSync(join(site, "content/elements/_index.md"), readFileSync(join(ROOT, "lowdit-brand/content/elements/_index.md")));
    const html = construire(site, espaceDeTravail(tmp));
    assert.doesNotMatch(html, /id="element-pages"/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
