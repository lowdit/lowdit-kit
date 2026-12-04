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
| `data/lowdit/marque.yaml` | **la marque par défaut, Lowdit**, en données : palette, rôles de couleur, accents de module, polices, rythme (schéma : `docs/MARQUE.md`) ; le kit en génère la feuille à la construction et contrôle les contrastes (`data/lowdit/contraste.yaml`) |
| `assets/css/tokens/` | jetons dérivés du rythme : pas d'espacement, largeurs, gabarits, transitions, élévation (ne lisent que des rôles) |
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

Ses feuilles se déclarent en données (`data/lowdit/modules/<nom>.yaml`,
`feuilles[]`), y compris celles d'un document rendu hors de la coque (CV,
deck, document paginé) : le gabarit du document appelle
`lowdit/document-feuilles` (`docs/CSS.md`, « Documents autonomes »).
Démonstration : `exampleSite/`
(`HUGO_MODULE_WORKSPACE=../../bin/hugo.work hugo` dans ce dossier).

## Décliner une marque

Le kit porte **une marque par défaut, Lowdit**, en données :
`data/lowdit/marque.yaml`. Les feuilles du kit et des modules lisent des
**rôles**, jamais la palette. Un site décline la marque dans **son**
`data/marque.yaml`, fusionné clé par clé par-dessus celle du kit : il n'écrit
que ce qui change (schéma `lowdit-marque/1`, `docs/MARQUE.md`). Par exemple :

```yaml
nom: Potager
palette:
  encre: "#1f2d1a"
  lin: "#f4f1e6"
  feuille: "#2f6b39"
roles:
  text: encre
  background: lin
  accent: feuille
  action: feuille           # contraste ≥ 4,5:1 avec action-foreground
polices:
  reading: '"Literata", Georgia, serif'
  display: '"Literata", Georgia, serif'
```

- Le **rythme** (échelle, espacements, rayons, durées) est la clé `rythme` :
  une marque qui ne l'écrit pas garde celui de Lowdit.
- Les **contrastes** des rôles sont mesurés à chaque construction : sous le
  seuil, la construction échoue en nommant la paire.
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
# contraste des rôles : mesuré à chaque construction (data/lowdit/contraste.yaml)
node scripts/check-css-budget.mjs <public> <site>   # budget CSS par page (scripts/css-budget.json)
node scripts/check-css-layers.mjs        # base sans composant, pas de li + li global, pas de doublon
node scripts/check-component-contract.mjs
node scripts/check-fluid-scale.mjs
node scripts/check-layout-templates.mjs
node scripts/check-public-api.mjs        # contrat (contract/api.json) ↔ CHANGELOG
node scripts/check-coque.mjs <public>...    # coque présente (lang, titre, évitement, main) sur un build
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
