# Marque — schéma `lowdit-marque/1`

> **Statut : canon** (2026-11-26). Règle : `regles.yaml`, `produit.marque-donnees`
> (la marque est une donnée). Vocabulaire : `PHILOSOPHIE.md`.

Une marque, ce sont des **données** : l'identité (teintes, rôles de couleur,
polices) et le rythme (échelle, mesure, espacements,
rayons, interlignage, approche, courbes et durées). Aucune feuille ne se
recopie, aucun CSS de composant ne s'écrit pour décliner une marque.

## Où elle vit

| Fichier | Rôle |
| --- | --- |
| `lowdit-kit/data/lowdit/marque.yaml` | la marque par défaut, Lowdit, complète |
| `lowdit-kit/data/lowdit/marques/<nom>.yaml` | marques d'exemple (Terre, Ardoise), choisies par `[params.lowdit] marque = "<nom>"` ; fusionnées entre Lowdit et le site |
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
nom: Exemple                    # libre, repris dans l'en-tête de la feuille générée
color-scheme: light             # pas de thème sombre aujourd'hui

palette:                        # teintes nommées → --lowdit-<teinte>
  brun: "#6B3E26"
  sable: "#F3E9D8"

roles:                          # liste fermée du kit → --lowdit-color-<rôle>
  background: sable             # un nom de teinte (→ var(--lowdit-sable)),
  action: "#4A2B1A"             # une valeur hexadécimale,
  line-strong: "color-mix(in srgb, var(--lowdit-brun) 22%, transparent)"  # ou une expression CSS

polices:                        # piles CSS → --lowdit-font-<rôle>
  reading: '"Inter", system-ui, sans-serif'

rythme:                         # facultatif → --lowdit-<jeton>
  radius-md: "6px"
```

**Contraste (R3, 2026-12-09)** : `data/lowdit/contraste.yaml` contrôle à la construction, entre autres, `text-subtle` sur `background` et `surface` (4,5, R3t2), `accent` sur `background` et sur `surface` et `surface` sur fond d'`accent` (4,5 : les modules lisent l'accent en texte et en fond de bouton). Une marque à l'accent pâle est refusée.

**Thème sombre préparé, pas livré (BR2/charte, 2026-12-15)** : un rôle vaut une valeur simple, ou une paire
`{ clair: …, sombre: … }` (nom de teinte, hexadécimal ou expression CSS de couleur). `css/marque.css` écrit alors
`--lowdit-color-<rôle>: light-dark(<clair>, <sombre>)`, et `color-scheme: light dark` seulement si au moins un rôle
est en paire ; sans paire, la sortie est identique à celle d'avant. Le contraste est mesuré dans les deux
schémas (message « contraste a / b (sombre) = … ») : un rôle simple vaut pour les deux, donc tout rôle d'une paire
de `contraste.yaml` doit être en paire dès que le fond l'est. Une paire sans `clair` ou sans `sombre` arrête la
construction. Il n'y a ni bouton de bascule ni Lowdit sombre : `light-dark()` suit la préférence du système
(Baseline « largement disponible » depuis mai 2024, MDN, 2026-12-15). Exemple : `scripts/fixtures/marques/duo.yaml`.

**Échelle fermée (R3t2, 2026-12-12)** : le `rythme` est un ensemble fermé de pas nommés, et toute
taille de texte, tout espace, rayon, durée ou courbe d'une feuille en sort. Une marque de site règle la
valeur d'un pas ; elle n'en ajoute pas (la construction échoue sur une clé inconnue).

| Échelle | Pas |
| --- | --- |
| texte (fluide) | `type-xs`, `type-sm`, `type-base`, `type-md`, `type-lg`, `type-xl`, `type-2xl`, `type-3xl` |
| espaces | `space-unit` (fluide) et `page-gutter` ; pas dérivés `space-1` à `space-7` (`tokens/layout.css`) |
| rayons | `radius-sm`, `radius-md`, `radius-lg` |
| mouvement | `duration-micro`, `duration-ui`, `ease-out` |
| lecture | `measure`, `line-tight`, `line-body`, `tracking-tight` |

Exemple : une marque aux angles plus doux écrit `rythme: { radius-md: "10px" }` ; `radius-xl` est refusé.
Le cliquet `scripts/check-litteraux.mjs` interdit d'ajouter une taille ou un rayon littéral.

Rôles : `background`, `surface`, `text`, `text-muted`, `text-subtle`, `link`,
`link-hover`, `accent`, `brand`, `action`,
`action-foreground`, `action-hover`, `focus`, `line`, `line-strong`,
`line-control`, `success`, `success-line`, `warning`, `warning-line`, `error`,
`error-line`, `info`, `info-line`, `data-1`, `data-2`, `data-3`, `data-4`, `data-5`, `data-6`. Polices : `logo`, `display`, `expressive`,
`reading`, `mono`. Rythme : voir la clé `rythme` de la marque Lowdit.

**Rôles de données (BR2/charte, 2026-12-15)** : `data-1` à `data-6` colorent les graphiques et les
illustrations ; chacun tient 3:1 sur `surface` (`contraste.yaml`, seuil interface). Pas de rôle `highlight` :
il est fondu dans `accent`. `--lowdit-color-highlight` subsiste, déprécié, comme alias de
`--lowdit-color-accent` (généré par `lowdit/marque-css`) pour les sites qui le lisent encore ; une marque qui
écrit `highlight:` dans ses `roles` l'emporte sur l'alias.

**Surfaces (étage d'expression, 2026-12-16)** : la clé `surfaces` nomme des zones qui redéfinissent des
rôles pour tout ce qu'elles contiennent. `<section data-surface="nuit">` peint son fond et son texte, et un
bouton ou un lien posé dedans lit les rôles de la zone sans réglage. Ce n'est pas un thème : la page reste
claire. Une surface ne redéfinit que des rôles existants ; chaque paire de `contraste.yaml` dont les deux rôles
sont redéfinis est mesurée à la construction. Les rôles d'état (`success`…) et de données (`data-1`…) ne sont
pas redéfinis : messages d'état et graphiques restent sur les surfaces claires. Lowdit livre `nuit` (fond
`night`, texte `cream`, accent et action `turquoise`). Le rôle `signature` (dégradé) est retiré le 2026-12-16.
La composition `bande` garde ses deux réglages propres (`data-surface="surface"` ou `"accent"`).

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
- **Échelle monotone et fermée** : `scripts/check-fluid-scale.mjs` (lit la clé `rythme` : pas fluides croissants, tout pas lu par une feuille du kit est défini, tout pas défini est lu) ; une clé de rythme inconnue dans la marque d'un site fait échouer la construction (`lowdit/marque-css`).

## Décliner (prompt type)

```text
Décline la marque <nom> pour le site <dossier> : écris <dossier>/data/marque.yaml
au schéma lowdit-marque/1 (lowdit-kit/docs/MARQUE.md). N'écris que les clés
qui changent ; aucun CSS. Les teintes viennent de <source>. Lance la
construction : elle échoue si un contraste ne passe pas.
```
