# lowdit-kit

Kit générique de l'univers Lowdit : **jetons, base, compositions, composants,
modèles (vues), coque CSS, polices**. Aucune marque client, aucun contenu.

C'est un module Hugo. Chaque site ou module l'importe ; rien n'est recopié.

```text
Marque (réglages, optionnelle) ─┐
                                ▼
Kit (ce dépôt) ──► Modules (minigo, repogo, sligo, resugo, fromago, pedago, quizago) ──► Sites
```

## Contrat

Règle de rangement : **toute page de tout site en a besoin → kit** ; il faut
plusieurs pages et des rubriques → minigo ; un seul usage → son module ;
service tiers (partage, commentaires, statistiques) → non fourni.

| Dossier | Contenu |
| --- | --- |
| `assets/css/marque.css` | **la marque par défaut, Lowdit** : palette, rôles de couleur (chacun déclaré une fois), familles de polices |
| `assets/css/tokens/` | rythme et structure : échelle typographique, espacements, gabarits, mouvement, élévation (ne lisent que des rôles) |
| `assets/css/overgo/` | **Overgo**, la base de base, sans aucune classe : `reset`, `elements`, `prose` (la prose ne stylise que les éléments sans classe) |
| `assets/css/compositions.css` | compositions Every Layout (`stack`, `cluster`, `grid`, …) via `data-*` |
| `assets/css/components/` | composants `lowdit-*` |
| `assets/css/views/` | feuilles de modèle (`lowdit--model-*`) |
| `assets/css/lowdit-shell.css`, `zones.css`, `product-doc.css` | coque et zones de page |
| `static/assets/fonts/` | polices autorisées |
| `data/lowdit-theme-presets.yaml` | préréglages de surfaces |
| `layouts/_default/` | **gabarit de base** (`baseof`) et replis `single`, `list`, `single.product` ; `section/installation` |
| `layouts/_partials/lowdit/hooks/` | points d'accroche vides du gabarit : `head`, `header`, `body-end` (minigo y branche la recherche) |
| `i18n/` | libellés de la coque (lien d'évitement, liens d'export) |
| `layouts/_partials/lowdit/` | coque et tête : `overgo` (charge la base), `view-tokens`, `theme-vars`, `logo`, `favicon`, `social-meta`, `hub-shell`… |
| `layouts/_partials/components/` | composants : `button`, `accordion`, `disclosure`, `error-summary`, `field` |
| `layouts/_partials/debug/` | outils de test et de débogage (développement) |

Chaque fichier existe une fois ; `config.toml` l'expose aussi sous
`static/assets/css/` (liens directs). Plus d'alias : `lowdit-colors.css` et
`minigo.css` sont retirés (voir CHANGELOG).

## Étendre sans recopier

Un module hérite du gabarit de base du kit. Il ne le réécrit pas : il redéfinit
un point d'accroche (`lowdit/hooks/*.html`) ou un bloc (`title`, `head`,
`main`, `footer`, `script`). Logo et favicons se règlent par la config
(`[params.lowdit] logo`, `faviconDir`) ; le module peut fournir sa valeur par
défaut dans sa propre config (c'est ce que fait minigo).

## Décliner une marque

Le kit porte **une marque par défaut, Lowdit**, dans un seul fichier :
`assets/css/marque.css`. Les feuilles du kit et des modules lisent des
**rôles**, jamais la palette. Une autre marque **remplace** ce fichier : le
site (ou un module placé avant le kit) fournit le même chemin
`assets/css/marque.css` et y déclare **tous** les rôles. Partir d'une copie
de celui du kit et changer les valeurs, par exemple :

```css
:root {
  --lowdit-color-text: #1f2d1a;          /* texte, encre */
  --lowdit-color-text-muted: #4a5a44;    /* texte secondaire */
  --lowdit-color-text-subtle: #5d6b55;   /* dates, légendes */
  --lowdit-color-background: #f4f1e6;    /* fond de page */
  --lowdit-color-surface: #fffdf6;       /* cartes, blocs */
  --lowdit-color-accent: #3a7d44;        /* accent principal */
  --lowdit-color-highlight: #c07a00;     /* second accent, survol */
  --lowdit-color-brand: #3a7d44;         /* filets de marque */
  --lowdit-color-action: #2f6b39;        /* boutons (contraste ≥ 4.5:1 avec action-foreground) */
  --lowdit-color-line: #ddd6c4;          /* traits */
  --lowdit-font-reading: "Literata", Georgia, serif;
  --lowdit-font-display: "Literata", Georgia, serif;
}
```

- Le **rythme** (échelle, espacements, rayons) se redéfinit de la même façon
  (`--lowdit-type-*`, `--lowdit-space-*`, `--lowdit-radius-*`).
- Le rythme n'est pas encore dans `marque.css` : un site le règle en
  fournissant le même chemin qu'un fichier de `assets/css/tokens/`.
- Pas de mode sombre (retiré le 2026-11-26 : jamais activé). Une vue ne
  redéclare jamais un rôle : `bin/check-color-roles.mjs`.
- Ce qui manque de vocabulaire va en CSS « candidat » (règles de l'univers).

## Utiliser le kit

Un site le place en dernier dans sa liste de thèmes
(`theme = ["github.com/lowdit/repogo", "github.com/lowdit/lowdit-kit"]`) ;
un module chargé par chemin peut aussi l'importer dans sa config :

```toml
[[module.imports]]
  path = "github.com/lowdit/lowdit-kit"
```

En local, l'espace de travail `../bin/hugo.work` résout le kit sur ce dépôt
(réglé dans la config de chaque site : `[module] workspace = …`). En CI, la
version est épinglée par `go.mod`.

## Contrôles

```sh
node scripts/check-contrast.mjs          # contraste mesuré sur les jetons réels ; échec si un jeton est déclaré deux fois
node scripts/check-css-layers.mjs        # base sans composant, pas de li + li global, pas de doublon
node scripts/check-component-contract.mjs
node scripts/check-fluid-scale.mjs
node scripts/check-layout-templates.mjs
node scripts/check-public-api.mjs        # contrat (contract/api.json) ↔ CHANGELOG
```

## Versions et ruptures

Le kit promet la compatibilité : ce que liste `contract/api.json` ne disparaît
pas sans passer par « Déprécié » (warning `lowdit-<id>` au build, partial
`lowdit/deprecated`) puis « Cassé » au [CHANGELOG](CHANGELOG.md). Nos sites
suivent `main` ; un site qui veut figer sa version le fait par son `go.mod`.
Politique : `lowtech-dev-method/docs/TAGS-MODULES-HUGO.md`. Version : `bin/release`.

## Lignée

> *Rien ne se perd, tout se compose.*

La couche `overgo/` porte le nom du framework CSS
[Overgo](https://github.com/bertrandkeller/overgo) (2020) : un thème minimal,
« base de base », pensé dès le départ pour être partagé entre tous les projets.
Il lui manquait le moyen de ce partage ; c'est ce que fait ce kit, importé comme
module au lieu d'être recopié. Plusieurs fichiers du kit (`debug.css`,
`checka11y.css`, `mermaid.css`) en descendent directement.

Origine : extrait de `lowdit-brand` (commit `1f11366`) et de `minigo`
(commit `1fcd9ad`) le 2026-11-24 ; l'historique des fichiers reste
consultable dans ces dépôts.
