# État du projet — Lowdit Kit

Dernière vérification : **2026-12-08** (revue d'alignement ; `./test-all.sh` du 2026-12-07 15:44, 46 verts / 4 rouges ; faits Git relevés le 2026-12-08). Décisions : `../lowtech-dev-method/DECISIONS.md` (D13 : registre unique). Cap : `../lowtech-dev-method/plans/drafts/P-cap-decembre-2026.md`.

Rôle : couche 4 : coque HTML, framework CSS, marque par défaut.

## Faits vérifiés

- Branche `main`, dernier commit `ce4b79c` (2026-12-07 14:18), 1 commit non poussé, arbre propre.
- Tags : `pre-nettoyage`, `v0.1.0`, `v0.2.0` ; pas de `v1.0.0` (R7).
- Cascade : par défaut seule la couche `marque` est appliquée ; `[params.lowdit] cascade = "couches"` applique toute la table (D18 : défaut à la fin de la phase 2, non fait).
- `!important` dans `assets/css` : 41 (`checka11y` 33, `overgo/reset` 4, `mermaid`, `utils`, `tokens/motion` 1 chacun). Cap R2 : 0.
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

- **2026-12-08, voulu par l'humain** : `lowdit-kit/scripts/css-budget.json` (non commité) relève le plafond fromago de 65 à 71 Ko, exception temporaire datée. Inscrit dans D21 : exception maintenue, fromago sort des cibles de R2 (fonctionne seul, hors site). `./test-all.sh --sans-banc` du 2026-12-08 est vert sur ce pas à cause de ce relèvement, pas parce que le CSS a diminué (toujours 71 Ko).
- Cap R2 non atteint : couches non effectives par défaut, 41 `!important`.
- `hugo-pages.yml` suit les modules (`follow`, défaut) ; le workflow lowdit-site était appelé en `@v0.2.0` (corrigé en `@main` le 2026-12-08).

## Prochaine étape (cap)

R2 (`prompts/NEXT.md`, D21) : sortir `.doc-body` de `product-doc.css` vers le commun, déclarer `product-doc` et `zones` en feuilles de page, mesurer fromago.
