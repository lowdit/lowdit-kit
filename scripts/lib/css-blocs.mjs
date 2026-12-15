// Lecture commune des contrôles de charte : blocs CSS, liste de fichiers, contextes de regles.yaml.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "./yaml-mini.mjs";

export const fichiersCss = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? fichiersCss(p) : p.endsWith(".css") ? [p] : [];
});

/** [{ sel, decls: [[propriete, valeur]] }] pour chaque bloc sans accolade imbriquée (commentaires ôtés). */
export function blocs(css) {
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...sans.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    sel: m[1].trim().replace(/\s+/g, " "),
    decls: m[2].split(";").map((d) => d.trim()).filter(Boolean).map((d) => {
      const i = d.indexOf(":");
      return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()];
    }),
  }));
}

/** Contextes d'une règle (liste fermée de regles.yaml) : [{ id, bloc }] où `bloc` est une expression
 *  régulière testée sur le sélecteur du bloc CSS. Un bloc qui correspond est hors contrôle. */
export function contextesDeRegle(fichierRegles, idRegle) {
  const regle = (parseYaml(readFileSync(fichierRegles, "utf8")).regles ?? []).find((r) => r.id === idRegle);
  if (!regle) throw new Error(`règle ${idRegle} absente de ${fichierRegles}`);
  return (regle.contextes ?? []).map((c) => ({ id: c.id, bloc: new RegExp(c.bloc) }));
}

export const dansContexte = (sel, contextes) => contextes.some((c) => c.bloc.test(sel));
