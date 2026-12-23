# lowdit-kit
Le module Hugo commun : la coque HTML, le CSS et la marque par défaut de tous les sites Lowdit · Couche : 4 (kit) · Statut : périmètre v1 (branche `v1`) · Dépend de : aucun dépôt (`go.mod` sans `require`)

## À quoi ça sert
Un **module Hugo** est un dossier de gabarits, de CSS et de données qu'un site importe au lieu de le copier.
Le kit apporte ce dont toute page a besoin : la coque (`layouts/_default/baseof.html`), les jetons et le CSS en couches, les composants bouton, accordéon, disclosure et carte (plus une feuille de navigation), et la marque Lowdit en données (`data/lowdit/marque.yaml`).
Il porte aussi les règles de l'univers (`data/lowdit/regles.yaml`) et leurs contrôles (`scripts/check-*.mjs`).
Un module (repogo) ou un site l'importe ; rien n'est recopié.
Ne fait pas : de contenu, de marque client, ni de page propre à un seul module.

## Lancer
Depuis `lowdit-kit` :
- `cd exampleSite && HUGO_MODULE_WORKSPACE=../../bin/hugo.work hugo --noBuildLock -d /tmp/kit-demo` : construit le site de démonstration du kit (lancé, sortie 0).
- `hugo server` dans le même dossier : non vérifié.

## Vérifier
- `node --test scripts/` : 29 tests, 0 échec.
- `node --test scripts/cas-casses.test.mjs` : une casse par contrôle `check-*` sans test d'échec, qui doit les faire passer au rouge (`docs/CAS-CASSES.md`).
- `node scripts/check-mobile.mjs <dossier-construit>` : le kit à 320 et 390 px dans Chrome (débordement, reflow 400 %, cibles 24 px, clavier, toucher) ; `docs/MOBILE.md`.
- `node scripts/banc/banc.mjs --etats tous --avant … --apres … <sites>` : le banc de rendu dans les états survol, focus, menu ouvert, `<details>` ouverts, thème sombre, impression (`docs/ETATS-APLATISSEMENT.md`).
- `node scripts/check-css-layers.mjs`, `check-component-contract.mjs`, `check-fluid-scale.mjs`, `check-layout-templates.mjs`, `check-public-api.mjs`, `check-cascade-baseof.mjs` : chacun écrit `OK` et sort 0.
- Sur un site construit : `node scripts/check-coque.mjs <dossier-construit>` écrit « 0 manque(s) ».
- `check-litteraux.mjs` demande une base et des dépôts en arguments : lancé par `test-all.sh` de lowdit-univers, il y est rouge aujourd'hui.

## Ne pas faire
- Ne pas recopier le kit dans un module ou un site : on surcharge par un point d'accroche, un bloc ou un réglage.
- Ne pas y mettre une marque client, du contenu ou un composant à usage unique : un seul usage va dans son module.
- Ne pas retirer ce que `contract/api.json` liste sans le déprécier puis l'inscrire « Cassé » au `CHANGELOG.md`.
- Ne pas rendre une couleur par sa palette : les feuilles lisent des rôles (`lowdit-univers/bin/check-color-roles.mjs`).
- Ne pas réintroduire le code retiré de la v1 (étiquette `avant-refonte`) sans décision humaine.

## Où reprendre
- État : `lowtech-dev-method/plans/ETAT.yaml`, étapes KitV1 et Recentrage ; commande `bin/reprise`.
- À lire d'abord : `data/lowdit/regles.yaml`, `PHILOSOPHIE.md`, `contract/api.json`, `docs/MARQUE.md`.
