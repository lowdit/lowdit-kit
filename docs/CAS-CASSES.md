# Cas cassés : chaque contrôle `scripts/check-*` doit pouvoir passer au rouge — mesure du 2026-12-22

Un contrôle qui n'a jamais vu son erreur ne prouve rien : il peut être vert parce que tout va bien, ou parce qu'il ne regarde plus rien. `scripts/cas-casses.test.mjs` prend une **copie** du kit (`scripts/lib/kit-copie.mjs`, jamais le kit lui-même), y casse une chose, lance le contrôle dans la copie et exige : sortie 1, et le message attendu. Pour ceux qui prennent un dossier en argument, un petit dossier sain doit être vert, le même cassé doit être rouge.

`node --test scripts/cas-casses.test.mjs` : 16 tests, 0 échec (Chrome 159.0.8154.113, Node 26.15.1).

## Les 14 contrôles qui n'avaient aucun test d'échec

| Contrôle | Ce qu'on casse | Ce qu'il dit |
| --- | --- | --- |
| `check-cascade-baseof` | un marqueur `"utils"` en tête de `css-sheets.html` | `avant le marqueur précédent` |
| `check-component-contract` | `--lowdit-color-focus` renommé dans `buttons.css` | `MISSING in contract` |
| `check-css-layers` | `li + li { margin: 0 }` ajouté à la base | `rythme global` |
| `check-layout-templates` | `--lowdit-cq-sm` retiré de `tokens/templates.css` | `MISSING` ou `FAIL` |
| `check-fluid-scale` | `type-lg` à 9 rem (plus grand que `type-xl`) | `FAIL typo` |
| `check-derivation-intention` | même casse, lue par la dérivation | `<=` (échelle plus croissante) |
| `check-public-api` | partial public `components/accordion.html` supprimé | `accordion` |
| `check-colonnes` (Chrome) | `.columns { grid-template-columns: 1fr !important }` | `ROUGE` |
| `check-ecarts-fiches` (Chrome) | rayon du bouton écrit en dur (`3px`) | une ligne `ROUGE` de plus (voir plus bas) |
| `check-css-budget` | 4 feuilles liées pour un plafond de 3 ; puis un `@layer` dans une feuille servie | `4 feuilles` ; `@layer dans une feuille servie` |
| `check-litteraux` | `font-size: 13px` et `border-radius: 7px` en dur | `1 tailles littéraux`, `1 rayons littéraux` |
| `check-un-composant` | `.nav .lowdit-btn` écrit hors de `buttons.css` | `bouton` |
| `check-palette-use` | `var(--lowdit-night)` ; puis `#ff0000` | `hors rôles` |
| `check-sondes` (Chrome) | une boîte de 2000 px de large et un lien sans contour de focus | sondes « défilement horizontal 390 » et « clavier » ROUGE (sur la page saine : VERT) |

## Déjà couverts avant ce lot (non repris)

`check-boites`, `-bordure-arrondie`, `-capitales`, `-coque`, `-demonstration`, `-energie`, `-fiches`, `-frontieres`, `-graisses`, `-regles-composition`, `-titres`, `-mobile` ont chacun un `*.test.mjs` avec un cas rouge.

## Contrôles aveugles (qui ne voient pas leur erreur)

Aucun trouvé : les 16 casses font passer leur contrôle au rouge. Rien n'a été réécrit.

## Signalé, non couvert

- **`check-kit-rendu`** : son test (`check-kit-rendu.test.mjs`) ne vérifie que la structure. Un cas rouge demande Hugo, Chrome et un site construit ; il est déjà rouge sur `main` (le fichier non suivi `lowdit-brand/data/marque.yaml`), donc un cas cassé ne se distinguerait pas d'un rouge habituel. À faire quand ce rouge est levé.
- **`check-ecarts-fiches` est déjà rouge sur `main`**, à l'identique : `bouton E1 défaut : le rendu du kit est inchangé` (mesure `44px | 15px | 15px | 15px | 700 | 2px …`) et `case A alignement première ligne, libellé sur 3 lignes` (écart de centre 23.25 px). Cause non cherchée, non touchée. Son cas cassé exige donc une ligne `ROUGE` que la copie saine n'avait pas, au lieu d'un contrôle vert au départ.
- **`check-sondes`** : le cas utilise 5 pages nues, pas le site rapport de `repogo` ; les 3 sondes « tableau large », « menu », « RGAA » n'y sont pas jouées.
- **`check-fluid-scale`** : la branche `measure` (mesure hors 30–72 ch) n'est lue que si la valeur est un `clamp()`. La valeur actuelle est `68ch`, donc cette branche ne s'exécute pas dans le kit ; aucun cas ne la couvre.
