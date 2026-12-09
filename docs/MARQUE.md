# Marque — schéma `lowdit-marque/1`

> **Statut : canon** (2026-11-26). Règle : `lowtech-dev-method/docs/REGLES-UNIVERS-LOWDIT.md`
> §4 (la marque est une donnée). Vocabulaire : `lowdit-brand/docs/GRAMMAIRE.md`.

Une marque, ce sont des **données** : l'identité (teintes, rôles de couleur,
accents de module, polices) et le rythme (échelle, mesure, espacements,
rayons, interlignage, approche, courbes et durées). Aucune feuille ne se
recopie, aucun CSS de composant ne s'écrit pour décliner une marque.

## Où elle vit

| Fichier | Rôle |
| --- | --- |
| `lowdit-kit/data/lowdit/marque.yaml` | la marque par défaut, Lowdit, complète |
| `<site>/data/marque.yaml` | la marque du site : **seulement ce qui change** |
| `lowdit-kit/data/lowdit/contraste.yaml` | les paires de rôles à contrôler et leurs seuils |

Le kit fusionne les deux premiers clé par clé (`lowdit/marque`, `merge`
profond) et en génère deux feuilles à la construction (`lowdit/marque-css`) :
`css/marque.css` (identité) et `css/rythme.css` (rythme), placées en tête de la
feuille assemblée « base » (`lowdit/css-bundle`). Une marque qui n'écrit pas
`rythme` garde celui de Lowdit.

## Clés

```yaml
schema: lowdit-marque/1
nom: Terre                      # libre, repris dans l'en-tête de la feuille générée
color-scheme: light             # pas de thème sombre aujourd'hui

palette:                        # teintes nommées → --lowdit-<teinte>
  terre: "#6B3E26"
  sable: "#F3E9D8"

roles:                          # liste fermée du kit → --lowdit-color-<rôle>
  background: sable             # un nom de teinte (→ var(--lowdit-sable)),
  action: "#4A2B1A"             # une valeur hexadécimale,
  line-strong: "color-mix(in srgb, var(--lowdit-terre) 22%, transparent)"  # ou une expression CSS

accents:                        # teinte de chaque module → --lowdit-accent-<module>
  repogo: terre

polices:                        # piles CSS → --lowdit-font-<rôle>
  reading: '"Inter", system-ui, sans-serif'

rythme:                         # facultatif → --lowdit-<jeton>
  radius-md: "6px"
```

**Contraste (R3, 2026-12-09)** : `data/lowdit/contraste.yaml` contrôle à la construction, entre autres, `accent` sur `background` et sur `surface` et `surface` sur fond d'`accent` (4,5 : les modules lisent l'accent en texte et en fond de bouton). Une marque à l'accent pâle est refusée.

**R3 (2026-12-08)** : l'échelle de texte gagne trois pas fixes, `type-sm-1` (0,85 rem), `type-sm-2` (0,9 rem)
et `type-sm-3` (0,95 rem), qui reprennent des valeurs déjà écrites en dur ; ils seront repliés sur les pas
fluides au temps 2 (simplification validée à l'écran). Les rayons gagnent `radius-pill` (999 px). Le cliquet
`scripts/check-litteraux.mjs` interdit d'ajouter une taille ou un rayon littéral.

Rôles : `background`, `surface`, `text`, `text-muted`, `text-subtle`, `link`,
`link-hover`, `accent`, `highlight`, `brand`, `signature`, `action`,
`action-foreground`, `action-hover`, `focus`, `line`, `line-strong`,
`line-control`, `success`, `success-line`, `warning`, `warning-line`, `error`,
`error-line`, `info`, `info-line`. Polices : `logo`, `display`, `expressive`,
`reading`, `mono`. Rythme : voir la clé `rythme` de la marque Lowdit.

Les polices sont servies par le site : une autre famille ajoute ses
`@font-face` (fichiers dans `static/assets/fonts/`, déclarations dans la
feuille du site). Les logos suivent le même principe : `assets/logos/<nom>.png`
et `assets/favicons/<nom>/` au même chemin que ceux du kit
(`[params.lowdit] logo`, `faviconDir`).

## Contrôles

- **Contraste** : chaque paire de `contraste.yaml` (texte 4,5:1, interface
  3:1) est mesurée sur la marque fusionnée **à chaque construction**
  (`lowdit/marque-contraste`). Sous le seuil, ou rôle non mesurable (pas
  hexadécimal), la construction échoue avec le nom de la paire.
- **Personne d'autre ne déclare un rôle** : `bin/check-color-roles.mjs`.
- **Les feuilles ne lisent que des rôles** : `scripts/check-palette-use.mjs`.
- **Échelle monotone** : `scripts/check-fluid-scale.mjs` (lit la clé `rythme`).

## Décliner (prompt type)

```text
Décline la marque <nom> pour le site <dossier> : écris <dossier>/data/marque.yaml
au schéma lowdit-marque/1 (lowdit-kit/docs/MARQUE.md). N'écris que les clés
qui changent ; aucun CSS. Les teintes viennent de <source>. Lance la
construction : elle échoue si un contraste ne passe pas.
```
