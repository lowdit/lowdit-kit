// check-palette-use — la marque est une donnée (REGLES-UNIVERS-LOWDIT §4) :
// hors des jetons, le CSS lit des rôles (--lowdit-color-*), jamais une couleur
// de palette (--lowdit-night, --lowdit-violet-500…) ni une valeur hexadécimale.
//
// Usage : node scripts/check-palette-use.mjs [dossier-du-dépôt …]
//         (sans argument : le kit lui-même)
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve, relative } from "node:path";

const repos = process.argv.slice(2).length ? process.argv.slice(2) : ["."];
// Outils de débogage et rendus tiers (mermaid, thèmes Chroma générés par
// `hugo gen chromastyles` : syntax.css) : hors périmètre de la marque.
const skip = /\/(debug|vendor)\/|\/marque\.css$|checka11y\.css$|debug[^/]*\.css$|mermaid\.css$|syntax\.css$|\.min\.css$/;
// Exception documentée : feuilles que le blog personnel lit sans le kit (il
// charge repogo et resugo par nom de thème, sans la marque du kit). Là seulement,
// une valeur d'origine est tolérée comme repli d'un rôle : var(--lowdit-color-x, #hex).
// À retirer quand le blog importe le kit (resugo/layouts/_partials/lowdit/favicon.html).
const sansKit = /repogo\/assets\/css\/pagejs(-screen)?\.css$|resugo\/assets\/css\/components\/resume-gallery\.css$/;
const roleFallback = /var\(--lowdit-(?:color|accent)-[\w-]+,\s*#[0-9a-fA-F]{3,8}\)/g;
const palette = /var\(--lowdit-(night|turquoise|coral|cream|sage|gold|ember|violet|repogo|white|neutral)(-\d+)?\b/;
const hex = /#[0-9a-fA-F]{3,8}\b/;

const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  const s = statSync(p, { throwIfNoEntry: false });
  if (!s || s.isSymbolicLink?.()) return [];
  return s.isDirectory() ? walk(p) : p.endsWith(".css") ? [p] : [];
});

const hits = [];
for (const repo of repos) {
  const root = join(resolve(repo), "assets/css");
  if (!existsSync(root)) continue;
  for (const f of walk(root)) {
    if (skip.test(f)) continue;
    readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
      .split("\n").forEach((line, i) => {
        const seen = sansKit.test(f) ? line.replace(roleFallback, "") : line;
        if (palette.test(seen) || hex.test(seen)) {
          hits.push(`${relative(process.cwd(), f)}:${i + 1}: ${line.trim().slice(0, 110)}`);
        }
      });
  }
}
if (hits.length) {
  console.error(`check-palette-use : ${hits.length} lecture(s) hors rôles\n  ${hits.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-palette-use : OK (${repos.join(", ")})`);
