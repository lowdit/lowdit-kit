# Processus : mettre en page un composant conforme

Le processus qui rend un composant conforme, pas une liste de règles : chaque étape
produit un fichier et passe par un contrôle qui échoue si l'étape est sautée.
Une donnée entre dans un gabarit et devient une page ; le composant est cette boîte.

Source de vérité : `data/lowdit/composants.yaml` (la seule liste, règle
`produit.sans-copie`), `data/lowdit/regles.yaml`, `contract/api.json`. Contrôles
cités par leur sonde ou script réel ; un contrôle qui ne peut pas échouer ne compte pas.

## Les six étapes

| # | Étape | Fichiers produits | Contrôle qui échoue si l'étape est sautée |
| --- | --- | --- | --- |
| 1 | La fiche | `data/lowdit/composants.yaml` (bloc du composant) | `check-sondes.mjs`, « page composant complète » : sans fiche, la page de Brand perd un bloc (quand, accessibilité, limites, paramètres) |
| 2 | Le gabarit | `layouts/_partials/components/<nom>.html` | `check-public-api.mjs` : un partial public absent de `contract/api.json` est un écart |
| 3 | La feuille | `assets/css/components/<nom>.css` | `check-demonstration.mjs --classes-kit <build>` : une classe `lowdit-*` du HTML absente des feuilles du kit est un écart |
| 4 | Les états | la feuille (bloques `:hover`, `:focus-visible`, `[aria-current]`) | `check-sondes.mjs`, sondes a11y (états, focus, clavier sans script) : un état non dessiné est rouge |
| 5 | La démonstration | `demos:` dans la fiche | `check-kit-rendu` (`demo-unique`) : une démonstration `[data-demo]` présente deux fois sur une page est un écart (l'absence de démo n'est pas contrôlée) |
| 6 | La validation | `CHANGELOG.md` « Non publié » + relecture humaine | `test-all.sh` : tout rouge bloque la fusion |

## Étape 1 — La fiche (composants.yaml)

Un bloc par composant, les champs du contrat de Brand (B3) :

- `nom`, `ancre`, `partial`, `feuille`, `role` : ce que c'est ;
- `demos` : les arguments passés au partial, en HTML réel (pas de capture, pas de copie) ;
- `contrat` : HTML servi, paramètres, réglages (jetons), états ;
- `quand` (oui / non), `accessibilite` (touche → effet), `limites` (ce qu'on sait ne pas tenir), `parametres`.

Écrire `contrat` d'abord, gabarit ensuite : la fiche est le contrat, le gabarit l'exécute.

## Étape 2 — Le gabarit

Un partial public `layouts/_partials/components/<nom>.html`, arguments = ceux du `contrat`.
Il lit les données, ne recopie rien (`produit.sans-copie`), ne contient aucun
texte d'IA ni syntaxe Hugo dans un prompt (`ia.prompt-sans-hugo`).
Il est ajouté à `contract/api.json` (publics) : ce qui y entre ne disparaît
que par « Déprécié » puis « Cassé » au CHANGELOG.

## Étape 3 — La feuille

Une feuille par composant, déclarée dans `data/lowdit/modules/lowdit-kit.yaml`
(famille `components/*`, `quand` si une page précise la demande). Elle lit les
rôles de marque (`--lowdit-color-*`, `--lowdit-font-*`) et le rythme
(`--lowdit-space-*`, `--lowdit-radius-*`), jamais les hexadécimaux (`produit.marque-donnees`).

## Étape 4 — Les états

Quatre états dessinés dans la feuille, pas dans un gabarit ni en JavaScript :
repos, survol, focus clavier, page ou valeur courante. Le contrat du kit
(`a11y.etats-menu`) : au survol et au focus, la couleur change ET le texte se
souligne ; l'état courant se distingue par au moins deux signes hors couleur
(graisse, soulignement, fond). Le contour de focus est celui du kit
(2 px, `--lowdit-color-focus`, `a11y.focus-visible`). Le composant reste
utilisable sans JavaScript (`html.sans-js`) et au clavier seul.
Les sondes du kit échouent sur un état manquant : elles ont échoué sur les
états réels avant chaque correction (fil a11y-brand-nav, fil menus-etats).

## Étape 5 — La démonstration

`demos:` dans la fiche alimente la page du composant dans l'exampleSite du kit
et dans Brand : la démonstration est le composant en situation, dans un cadre
Aperçu à trois largeurs. `check-kit-rendu` (`demo-unique`) échoue si une
démonstration est dupliquée dans la page. Les prompts « Donner à l'IA » de la page
restent sans syntaxe Hugo (`ia.prompt-sans-hugo`).

## Étape 6 — La validation

`node --test scripts/` puis `./test-all.sh --sans-banc` verts ; le banc de rendu
compare les styles calculés (un écart de rendu demande un regard humain) ;
l'humain relit le rendu et valide. Entrée au CHANGELOG « Non publié », puis fusion.
Une fiche de composant (BR1) se rédige avec ce même processus : la fiche est
l'étape 1 relue en profondeur, pas un document à part.

## Ce qui n'est pas couvert

- Un composant public sans `demos:` : aucun contrôle ne l'attrape aujourd'hui (seule la duplication d'une démo est vue). À brancher ; d'ici là l'étape 5 repose sur la relecture.
- Les lecteurs d'écran et Firefox/Safari : les sondes sont Chrome, le contraste
  est mesuré sur les rôles, pas au rendu réel.
- Une nouvelle boîte de composition ou une nouvelle règle cœur : décision humaine
  (regles.yaml, couche Kit), pas une conséquence du processus.
