# CSS du kit — couches, conventions, état

> **Statut : canon** (2026-11-26). Fusion de quatre docs de `lowdit-brand`
> (`MODELE-CSS-MODULAIRE`, `CSS-COMPOSITION`, `CSS-CUBE-CONVENTIONS`,
> `CSS-MAINTENANCE`), recalée sur l'état réel : le kit est importé, rien n'est
> recopié. Vocabulaire : `lowdit-brand/docs/GRAMMAIRE.md`. Contrat HTML :
> `lowdit-brand/docs/CONTRAT-HTML-CSS.md`. Navigateurs :
> `lowdit-brand/docs/BROWSER-POLICY.md`. Mouvement : `lowdit-brand/docs/MOUVEMENT.md`.

## 1. Couches et chargement

ITCSS organise la cascade ; CUBE CSS organise l'intention des règles ; Every
Layout fournit les compositions. Pas d'Atomic Design (`atom-*`, `molecule-*`) :
les fichiers se nomment par couche et par rôle.

| Couche | Fichier du kit | Chargé par |
| --- | --- | --- |
| Marque (identité et rythme) | générée depuis `data/lowdit/marque.yaml` + `data/marque.yaml` du site (`docs/MARQUE.md`) | `lowdit/marque-css`, en tête de la feuille « base » |
| Jetons dérivés | `assets/css/tokens/*.css` (pas d'espacement, transitions, largeurs, ombres) | `lowdit/view-tokens.html` |
| Base | `assets/css/overgo/` (`reset`, `elements`, `prose`) | `lowdit/overgo.html` |
| Compositions | `assets/css/compositions.css` | `lowdit/head.html` |
| Modèle | `assets/css/views/<modèle>.css` du module qui le sert | `lowdit/view-styles.html` |
| Coque, composants, documentation, zones, utilitaires | `lowdit-shell.css`, `components/*.css`, `product-doc.css`, `charte-premium.css`, `zones.css`, `utils.css` | `_default/baseof.html` |
| Site | `[params.lowdit] styles` (défaut `site-overrides`) | `_default/baseof.html` |

La liste et l'ordre vivent dans `layouts/_partials/lowdit/css-sheets.html`.
La coque ne lie pas ces fichiers un à un : `lowdit/css-bundle` les assemble
(`resources.Concat`, minifiées, empreinte) en **deux feuilles** — « base »
(polices → marque → rythme → jetons → overgo → compositions) dans
`lowdit/head.html`, puis « page » (system → modèle → coque, composants,
documentation, zones, utilitaires → feuilles du site) après les accroches
`head`. Entre les deux : les accroches (Pagefind, coloration du code…) ;
après : le bloc `head` d'une page. Ordre contrôlé par
`scripts/check-cascade-baseof.mjs` et `check-css-layers.mjs` ; budget par page
par `scripts/check-css-budget.mjs` (`scripts/css-budget.json`, dans
`test-all.sh`). Les partials `view-tokens`, `overgo`, `view-styles` émettent
encore des liens séparés pour les gabarits qui les appellent (lowtus).
Chaque fichier existe une fois ; `config.toml` l'expose aussi sous
`static/assets/css/` pour les liens directs.

### Couches CSS (`@layer`) — mise en service progressive

Ordre déclaré une fois, en tête de la feuille « base » :

```css
@layer reset, marque, base, compositions, elements, patterns, modeles, site;
```

Le kit range chaque feuille dans sa couche **à l'assemblage**
(`lowdit/css-sheets`, table `$layers`) : il écrit `@layer <couche> { … }`
autour du contenu. Les feuilles sources n'écrivent jamais `@layer`.

| Couche | Feuilles (table cible) |
| --- | --- |
| `reset` | `overgo/reset` |
| `marque` | `fonts`, marque et rythme générés, `tokens/*` |
| `base` | `overgo/elements`, `overgo/prose` |
| `compositions` | `compositions` |
| `elements` | `lowdit-system`, `components/forms`, `buttons`, `card` |
| `patterns` | `lowdit-shell`, `components/navigation`, `accordion`, `disclosure`, `charte-premium` |
| `modeles` | `views/<modèle>` (feuille du modèle), `product-doc`, `zones` ; feuilles déclarées par un module (défaut) |
| `site` | `utils`, feuilles du site (`[params.lowdit] styles`) |

**État (R2a, 2026-11-27)** : par défaut seule la couche `marque` est
appliquée ; le reste est assemblé hors couche, dans l'ordre d'avant
(styles calculés identiques sur lowdit-site, Brand et les sites de démo de
minigo, repogo, sligo). `[params.lowdit] cascade = "couches"` applique toute
la table, pour voir l'effet. Elle deviendra le défaut quand ces conflits
seront levés (R2b) :

1. **Feuilles hors assemblage** : tout ce qui n'est pas dans la table passe
   après toutes les couches. Relevé : Brand lie `views/marque` à part ;
   sligo pose un `<style>` en ligne (page Decks). À inscrire par donnée.
2. **Feuille de modèle au-dessus de la coque** : les feuilles `views/*` des
   modules comptaient sur passer avant les composants (ex. minigo, en-tête
   `.lowdit-hero` : marges et couleur de l'eyebrow ; lowdit-site et sligo :
   `margin-inline` de `.lowdit-main` et `.lowdit-header__inner`).
3. **Spécificité entre couches** : une règle plus spécifique d'une couche
   basse perd contre une règle simple d'une couche haute. Ex. :
   `.with-sidebar > :last-child { min-inline-size: 100% }` (compositions)
   contre `.doc-body { min-width: 0 }` (product-doc) : colonne écrasée à
   390 px sur les pages Installation.
4. **Règles mortes du site qui se réveillent** : dans la couche `site`, une
   règle jusque-là battue par la spécificité gagne. Ex. lowdit-site
   `.lowdit--model-catalog .lowdit-main { max-width: none }`.

**`!important`** (hors `checka11y`, outil de debug) : seuls restent les
quatre de `overgo/reset` (mouvement réduit : dans la couche la plus basse,
un `!important` l'emporte sur toutes les couches) et un dans `mermaid.css`
(il bat les styles que Mermaid écrit dans le SVG). Les trois de
`tokens/motion.css` doublaient `reset` : retirés.

**Inscription d'un module** (`data/lowdit/modules/<nom>.yaml`, fusionné par
Hugo entre modules) :

```yaml
nom: minigo
modeles:
  catalog: { feuille: views/catalog }      # lu par lowdit/resolve-view
feuilles:
  - { feuille: components/x, couche: elements }   # défaut : modeles
```

`[params.lowdit.models.<nom>] sheet` reste lu en premier, tant que les
modules ne sont pas inscrits.

**Outils de test** (`debug/*`, `checka11y.css`, `debug-test-assist.css`) :
jamais dans le chargement normal ; seulement avec `[params.lowdit] debug =
true` ou `HUGO_LOWDIT_DEBUG=1`. `HUGO_ENV=dev` marche encore, déprécié
(warning `lowdit-hugo-env-dev`, retrait en v0.4.0).

## 2. Les quatre sortes de règles

| Sorte | Définition | Exemples | Interdit |
| --- | --- | --- | --- |
| **Composition** | relation de mise en page entre éléments, sans métier ni couleur | `.stack[data-space]`, `.cluster`, `.grid[data-fit]`, `.wrapper[data-width]`, `.with-sidebar`, `.region` | une classe par valeur de marge |
| **Utilitaire** | exception transverse, atomique, rare | `.visually-hidden`, `.skip-links`, `.flow-root` | `.mt-4`, `.mb-6` |
| **Composant** (block) | contrat stable : sémantique, comportement, états | `.lowdit-btn`, `.lowdit-disclosure`, `.lowdit-accordion`, `.lowdit-field` | une classe sur chaque élément natif |
| **Exception** | locale à un modèle ou un module, préfixée et commentée par son propriétaire | `.repogo-*`, `.sligo-*`, `.resugo-*` | redéfinir compositions, rôles ou composants |

Avant de créer une classe : relation entre éléments → composition ; minuscule
exception transverse → utilitaire ; contrat réutilisable → composant ; propre à
un modèle ou un module → exception ; sinon, **pas de classe** : HTML et structure.
Une valeur répétée à trois endroits devient un jeton ; une marque ne s'écrit
que dans la marque (`data/marque.yaml`).

## 3. Nommage

| Élément | Convention | Exemple |
| --- | --- | --- |
| Jeton | `--lowdit-<domaine>-<rôle>` | `--lowdit-color-action` |
| Composant | `.lowdit-<nom>` | `.lowdit-btn` |
| Variante | `.lowdit-<nom>--<variante>` | `.lowdit-btn--ghost` |
| Partie | `.lowdit-<nom>__<partie>`, seulement si la structure ne suffit pas | `.lowdit-card__title` |
| Modèle | `.lowdit--model-<feuille>` sur `body` | `.lowdit--model-thinktank` |

Les enfants d'un composant se ciblent par la structure avant d'ajouter une
classe : `.lowdit-field > label`, `.lowdit-field:has(input:user-invalid)`.
Le Markdown ne contient ni style inline ni bloc CSS.

## 4. États

Du plus stable au plus optionnel : pseudo-classes (`:hover`, `:focus-visible`,
`:checked`) → attributs ARIA et HTML (`[aria-expanded]`, `[aria-invalid]`,
`[open]`) → variables dérivées d'un rôle sur le composant → attributs de
réglage (`data-width`, `data-space`) → état runtime expérimental (site Brand
seulement, `lowdit-brand/docs/CSS-RUNTIME-STATE.md`). Le JS pose des
attributs ; le CSS les lit. Jamais de `style=""` ni de classe ponctuelle pour
piloter un composant.

```css
.lowdit-example { --example-accent: var(--lowdit-color-action); }
.lowdit-example[aria-pressed="true"] { --example-accent: var(--lowdit-color-link); }
```

`:has()`, container queries et `@scope` sont des améliorations progressives :
le rendu de base fonctionne avec des sélecteurs descendants classiques.

## 5. Modifier une feuille

1. Quelle boîte possède la règle (kit, minigo, module, site) ? Qui en consomme le HTML ?
2. Quelle sorte de règle (§2) ? Quelle couche (§1) ?
3. Comment arrive-t-elle dans la page, à quelle place de la cascade ?
4. Lit-elle seulement des rôles et des jetons ? (`scripts/check-palette-use.mjs`)
5. Clavier, adaptatif, `prefers-reduced-motion` et impression tiennent-ils ?
6. `./test-all.sh` reste-t-il vert (tous les sites qui importent le kit se construisent) ?

En-tête utile d'une feuille, lignes pertinentes seulement :

```css
/* Rôle : composant | modèle | coque | utilitaire | impression.
   Consommé par : partial, gabarit ou classe HTML.
   Dépend de : rôles, jetons, parent, JS éventuel. */
```

Hors du kit : `higo` (Sass autonome) et `frago` (Overgo historique) sont gelés
jusqu'à la v1 et n'importent pas le kit ; repogo choisit ses feuilles
d'impression par document et par organisation (`css/print/<org>.css`), contrat
documenté près du gabarit.
