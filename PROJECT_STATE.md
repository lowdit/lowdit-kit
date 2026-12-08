# État du projet — Lowdit Kit

Dernière vérification : **2026-12-08** (revue d'alignement ; `./test-all.sh` du 2026-12-07 15:44, 46 verts / 4 rouges ; faits Git relevés le 2026-12-08). Décisions : `../lowtech-dev-method/DECISIONS.md` (D13 : registre unique). Cap : `../lowtech-dev-method/plans/drafts/P-cap-decembre-2026.md`.

Rôle : couche 4 : coque HTML, framework CSS, marque par défaut.

## Faits vérifiés

- Branche `main`, dernier commit `ce4b79c` (2026-12-07 14:18), 1 commit non poussé, arbre propre.
- Tags : `pre-nettoyage`, `v0.1.0`, `v0.2.0` ; pas de `v1.0.0` (R7).
- Cascade : par défaut seule la couche `marque` est appliquée ; `[params.lowdit] cascade = "couches"` applique toute la table (D18 : défaut à la fin de la phase 2, non fait).
- `!important` déclarés dans `assets/css` : 4, tous dans `overgo/reset.css` (`prefers-reduced-motion`). `checka11y.css` (33) est hors cascade ; le reste est en commentaire (recompté le 2026-12-08 ; l'état du matin disait 41).
- **R2 fait le 2026-12-08 (non commité)** : `product-doc` et `zones` hors du groupe « shell » ; base `.doc-body` dans `doc-body.css` ; `product-doc` en feuille de page du kit (`layouts: [product]`, `data/lowdit/modules/lowdit-kit.yaml`) ; feuilles déclarées placées avant `utils` ; plafond fromago maintenu à 71 Ko (D21 : fromago hors cible de R2) ; mesuré 65 Ko. Banc kit avant/après sur 12 sites : 0 écart. Non fait : couches par défaut, régions, `!important` (suite de R2).
- D7 à moitié : le bloc `accents:` de `data/lowdit/marque.yaml:87` génère encore `--lowdit-accent-*`.
- Régions : liste dans `contract/api.json` (clé `regions`). Pas de `PROJECT_STATE`, `DECISIONS` ni `AGENTS` jusqu'ici.

## Contrôles exécutés (2026-12-07, `./test-all.sh`)

- Verts : `check-css-layers` (27 fichiers), `check-component-contract`, `check-fluid-scale`, `check-layout-templates`, `check-public-api` (41 partials, 15 clés), `check-cascade-baseof`, `check-coque` (sites du cœur).
- Frontières : 7 violations (F2 3, F3 4), dans la base du cliquet (88 au total, 0 nouvelle).
- Rouge côté univers : `check-palette-use` (217 lectures hors rôles, toutes dans resugo et sligo).

## Non exécuté ou non vérifié

- `./test-all.sh --render` (ui-check, rendu servi) ; lecteur d'écran et utilisateurs ; CI distante (GitHub Actions).
- Retrait de `view-*` et de `resolve-view` (K6) : non vérifié.

## Écarts connus

- Exception fromago 71 Ko (2026-12-08, D21) maintenue ; fromago mesure 65 Ko après R2.
- Cap R2 partiel : couches non effectives par défaut ; 4 `!important` (cap : 0).
- `hugo-pages.yml` suit les modules (`follow`, défaut) ; le workflow lowdit-site était appelé en `@v0.2.0` (corrigé en `@main` le 2026-12-08).

## Prochaine étape (cap)

R2 (`prompts/NEXT.md`, D21) : sortir `.doc-body` de `product-doc.css` vers le commun, déclarer `product-doc` et `zones` en feuilles de page, mesurer fromago.
