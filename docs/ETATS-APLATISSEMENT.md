# États et aplatissement des couches CSS (D2) — mesure du 2026-12-22

**Question** : le banc de rendu ne regarde que l'état par défaut d'une page. Quand `fil/couches-aplaties` supprime les `@layer`, les états (souris dessus, clavier, menu ouvert, thème sombre, impression) changent-ils ?

**Réponse** : oui, à trois endroits, tous corrigés sur `fil/etats-couches`. Après correction, le relevé donne 0 écart sur les 13 sites mesurés (voir « Preuve »).

## Ce qui est mesuré

`node scripts/banc/banc.mjs --etats tous …` : même banc, même comparaison avant/après, mais au lieu de l'état par défaut il relève les styles calculés (plus de propriétés : contour, ombre, bordures, fond image, filtre) après une action. Détail : `scripts/banc/etats-snapshot.mjs`.

| État | Geste | Largeurs |
| --- | --- | --- |
| survol | souris au centre de chaque élément interactif (le premier de chaque signature, 40 au plus par page) | 390, 1280 |
| focus | touche Tab de proche en proche (le vrai parcours clavier, donc `:focus-visible`), 80 arrêts au plus | 390, 1280 |
| menu | bouton `.nav-toggle` cliqué (menu replié ouvert) | 390 |
| ouvert | chaque `<details>` ouvert (accordéon, disclosure) | 390, 1280 |
| sombre | `prefers-color-scheme: dark` | 390, 1280 |
| impression | média `print` | 794 (A4 à 96 dpi) |

« Avant » = `main` du kit (266a669), « après » = la branche. Un élément visible d'un seul côté est un écart (propriété « présence »). `<html>` et `<body>` sont relevés dans ces états.

Le test `scripts/banc-etats.test.mjs` prouve que l'outil voit : on lui donne une page et sa copie où une seule règle change par état, il doit sortir un écart dans chacun des six états, et rien quand les deux pages sont identiques.

## Régressions dues à l'aplatissement (corrigées)

Cause commune : avant, une couche plus tardive battait une plus précoce quelle que soit la spécificité. Une fois à plat, la spécificité redevient seule juge. Trois règles de l'état « actif » (survol, menu ouvert) l'emportaient à tort ou perdaient à tort.

| # | Où on le voit | Avant (`main`) | Après aplatissement, non corrigé | Correction |
| --- | --- | --- | --- | --- |
| 1 | menu replié ouvert, 390 px, **tous les sites** | entrées du menu : lien `display: flex`, ligne large comme son texte (65 à 120 px) | lien `display: block`, ligne large de 326 à 357 px | `components/navigation.css` : retrait de `align-items: stretch` et `display: block`, qui ne s'appliquaient jamais sur `main` (la couche `patterns` de `lowdit-shell.css` les battait) |
| 2 | survol d'un lien de titre de carte (`/composants/`, `/composants/carte/`) | soulignement 0,08 em, décalage 0,14 em | 0,12 em et 0,23 em (le survol de la prose gagne) | `overgo/prose.css` : le survol des liens de prose a le poids de la règle de base (`:where`) |
| 3 | carte au survol et au focus, lien de carte au survol, dans les modules et sites qui redéfinissent la carte (`minigo` thinktank, `work-maraichage`) | bordure, ombre, couleur et soulignement de la carte fixés par le module ou le site | les règles d'état du kit (plus spécifiques) écrasent ceux du module ou du site | `components/card.css` : les états sont tenus à la spécificité de `.lowdit-card` + une pseudo-classe (`:where`) ; à égalité, la feuille du module ou du site, posée après, l'emporte |

Même correction pour le lien de prose dans `.lowdit-intro` du site `work-maraichage` (couleur du lien au survol), traité par le point 2.

Relevé avant correction (`fil/couches-aplaties` seule) : 114 écarts distincts, 13 sites, 215 pages, états `tous`. Après correction : 0. Le 2026-12-22, Chrome 159.0.8154.113, Hugo 0.170.1, Node 26.15.1.

### Choix à valider

Le point 1 reproduit le rendu de `main`. La source disait autre chose (liens `display: block`, lignes pleine largeur, `align-items: stretch`) : c'était l'intention de l'auteur du composant, jamais appliquée. Si l'on préfère des lignes de menu pleine largeur (cibles tactiles plus grandes), c'est un changement visible à décider : remettre les deux déclarations et ajuster `lowdit-shell.css`.

Le point 3 conserve aussi le rendu de `main` : dans ces modules, la carte n'a pas d'anneau de focus ni de bordure au survol. Le lien du titre garde son propre contour de focus.

## Défauts qui existaient déjà sur `main` (hors aplatissement)

Mesurés sur `main` et sur la branche, identiques des deux côtés (0 « nouveau ») :

- **Reveal.js, bouton « suivant » des diapositives** (`button.navigate-right.enabled.highlight` dans `aside.controls`) : l'outil ne voit aucun changement à l'écran quand il reçoit le focus au clavier. Pages concernées : 6 décks de `sligo`, 1 de `pedago`, 4 formations de `accessibility-courses` (1280 px). Le code vient de Reveal.js, pas du kit. **À regarder à l'œil** : l'outil ne compare que contour, ombre, bordures, fond, couleur et soulignement ; un autre signe (opacité, transformation) lui échappe.
- **Carte sans anneau de focus** dans les modules qui redéfinissent `border` (point 3 ci-dessus) : le focus reste visible par le contour du lien, pas par la carte.

Aucun autre défaut de focus relevé : sur les 13 sites, chaque arrêt clavier hors diapositives change quelque chose à l'écran.

## Ce qui n'a pas changé

Thème sombre : aucun écart. Le kit ne livre pas de thème sombre (`color-scheme: light`) ; le relevé s'est donc fait sur un site d'essai du kit avec la marque `scripts/fixtures/marques/duo.yaml` (paires clair/sombre), dont le thème sombre est appliqué. Impression : aucun écart (le kit n'a pas de règle `@media print` dans ses feuilles).

## Ce qui n'est pas couvert

- Survol : 1 588 cibles atteintes sur 2 025 (les autres sont recouvertes par un autre élément au point de la souris, ou hors de la fenêtre : ni vues ni comptées comme écart). Les 4 684 arrêts clavier relevés couvrent le reste.
- Pages : 30 premières pages par site, ordre alphabétique des chemins (215 pages au total) ; l'état par défaut a été remesuré à 60 pages par site, ce qui donne aussi 0 écart.
- Focus : un seul parcours Tab par page ; l'intérieur des cadres (aperçus, `iframe`) n'est pas relevé. 80 arrêts au plus.
- Menu : à 390 px seulement ; sous-menus et pied de page non ouverts.
- Impression : émulation du média `print` dans Chrome à 794 px, pas le rendu papier (Paged.js non testé).
- Chrome seul ; ni Firefox ni Safari. Lecteurs d'écran non testés.
- Les modules (`minigo`, `repogo`…) sont ceux du disque au moment de la mesure, identiques des deux côtés.
- Dépôts gelés (`lowtus`, `work-maraichage`…) construits en lecture seule, jamais modifiés.

## Preuve

Commande (depuis la racine `/Users/bk/sites/hugo`, avec deux fichiers `go.work` qui pointent, l'un sur `main` du kit, l'autre sur la branche) :

```
node lowdit-kit/scripts/banc/banc.mjs --avant HUGO_MODULE_WORKSPACE=<main.work> --apres HUGO_MODULE_WORKSPACE=<branche.work> \
  --etats tous --pages 30 --exclure lowdit-univers/banc-exclusions.txt --dossier <sortie> $(node lowdit-univers/bin/univers.mjs sites --banc) <site-kit-marque-duo>
```

Résultat final (kit à jour, `fil/etats-couches`) :

```
états  --pages 30 : banc : 0 écart(s), 606 s   (13 sites, 215 pages)
défaut --pages 60 : banc : 0 écart(s), 251 s   (13 sites)
```

Avant correction, même commande : `banc : 114 écart(s), 585 s`.
