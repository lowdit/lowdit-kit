// check-palette-use — la marque est une donnée (regles.yaml, produit.marque-donnees) :
// hors des jetons, le CSS lit des rôles (--lowdit-color-*), jamais une couleur
// de palette (--lowdit-night, --lowdit-violet-500…) ni une valeur hexadécimale.
//
// Usage : node scripts/check-palette-use.mjs [--exemptions fichier.json] [dossier-du-dépôt …]
//         (sans argument : le kit lui-même)
//
// Exemptions (D22, 2026-12-08) : un fichier JSON liste, par fichier, le nombre maximal de lectures
// tolérées et la raison (code importé, impression, thème de présentation, illustration). Un fichier
// absent de la liste ou au-dessus de son maximum fait échouer ; en dessous, la ligne dit de resserrer.
// { "fichiers": { "sligo/assets/css/deck/reveal.css": { "max": 58, "nature": "importé", "raison": "…" } } }
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, resolve, relative, basename } from "node:path";

const argv = process.argv.slice(2);
const ex = argv.indexOf("--exemptions");
const EXEMPT = ex >= 0 ? JSON.parse(readFileSync(argv.splice(ex, 2)[1], "utf8")).fichiers ?? {} : {};
const repos = argv.length ? argv : ["."];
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
// Lectures par fichier exempté : « dépôt/assets/css/… ».
const key = (h) => { const f = h.split(":")[0]; const m = f.match(/([\w.-]+)\/assets\/css\/(.*)$/); return m ? `${m[1]}/assets/css/${m[2]}` : f; };
const par = new Map();
for (const h of hits) par.set(key(h), (par.get(key(h)) ?? 0) + 1);
const rouge = hits.filter((h) => !(key(h) in EXEMPT) || par.get(key(h)) > EXEMPT[key(h)].max);
const trop = [...par].filter(([f, n]) => f in EXEMPT && n > EXEMPT[f].max).map(([f, n]) => `${f} : ${n} lecture(s) pour un maximum de ${EXEMPT[f].max}`);
if (rouge.length) {
  console.error(`check-palette-use : ${hits.length} lecture(s) hors rôles, ${rouge.length} non exemptée(s)\n  ${(trop.length ? trop : rouge).join("\n  ")}`);
  process.exit(1);
}
const exemptes = [...par].reduce((s, [, n]) => s + n, 0);
const lache = [...par].filter(([f, n]) => n < EXEMPT[f].max).map(([f, n]) => `${f} ${n} < ${EXEMPT[f].max}`);
console.log(`check-palette-use : OK (${repos.map((r) => basename(resolve(r))).join(", ")}) — ${exemptes} lecture(s) exemptée(s) (D22)${lache.length ? `\n  à resserrer : ${lache.join(" ; ")}` : ""}`);
