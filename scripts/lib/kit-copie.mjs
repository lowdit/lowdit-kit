// Copie jetable du kit pour y casser une chose et regarder un contrôle `scripts/check-*` devenir rouge.
// Les contrôles lisent leurs fichiers à partir de leur propre emplacement : on les lance DANS la copie. Jamais dans le kit.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

export const KIT = resolve(new URL("../..", import.meta.url).pathname);
const EXCLUS = /(^|\/)(\.git|node_modules|public|resources|\.refonte)(\/|$)|mermaid\.min\.js$|css-doodle\.min\.js$/;

export function copierKit() {
  const dir = mkdtempSync(join(tmpdir(), "kit-casse-"));
  cpSync(KIT, dir, { recursive: true, filter: (src) => !EXCLUS.test(src.slice(KIT.length)) });
  const lire = (chemin) => readFileSync(join(dir, chemin), "utf8");
  return {
    dir, lire,
    /** Remplace `avant` par `apres` dans un fichier de la copie ; lève une erreur si `avant` n'y est pas (un cas cassé ne doit pas être un cas qui ne casse rien). */
    remplacer(chemin, avant, apres, toutes = false) {
      const t = lire(chemin);
      if (!t.includes(avant)) throw new Error(`${chemin} : « ${String(avant).slice(0, 60)} » absent, le cas casse déjà plus rien`);
      writeFileSync(join(dir, chemin), toutes ? t.split(avant).join(apres) : t.replace(avant, apres));
    },
    /** Ajoute `texte` à la fin d'un fichier de la copie (le crée au besoin). */
    ajouter(chemin, texte) { mkdirSync(dirname(join(dir, chemin)), { recursive: true }); let t = ""; try { t = lire(chemin); } catch { /* nouveau */ } writeFileSync(join(dir, chemin), t + texte); },
    supprimer(chemin) { rmSync(join(dir, chemin)); },
    ecrire(chemin, texte) { mkdirSync(dirname(join(dir, chemin)), { recursive: true }); writeFileSync(join(dir, chemin), texte); },
    /** Lance un contrôle de la copie. Rend { status, sortie }. */
    lancer(script, args = [], env = {}) {
      const r = spawnSync("node", [join(dir, "scripts", script), ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, ...env }, timeout: 120000 });
      return { status: r.status, sortie: `${r.stdout}${r.stderr}` };
    },
    nettoyer() { rmSync(dir, { recursive: true, force: true }); },
  };
}
