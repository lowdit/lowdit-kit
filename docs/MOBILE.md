# Contrôle sur petit écran (320 et 390 px) — mesure du 2026-12-22

`node scripts/check-mobile.mjs <dossier-construit> [--pages /a/,/b/] [--largeurs 320,390] [--json sortie]` joue, dans Chrome, des contrôles sur les cinq composants du kit (accordéon, bouton, disclosure, carte, aperçu) et sur la navigation. Aucun émulateur Android ou iOS : Chrome émule un téléphone (`mobile`, viewport de la page respecté, événements tactiles). Sortie 0 vert, 1 rouge, 77 Chrome absent (jamais vert à vide).
Le test `scripts/check-mobile.test.mjs` construit le site de démonstration du kit et exige 0 rouge ; il prouve aussi que le contrôle voit : une page saine est verte, une page cassée est rouge à chaque contrôle.

## Ce qui est contrôlé

| Contrôle | Règle | Comment |
| --- | --- | --- |
| `debordement` | WCAG 1.4.10 | la page ne défile pas à l'horizontale ; aucune boîte ne sort de la fenêtre sans qu'un ancêtre ne la coupe ou ne la fasse défiler |
| `reflow-400` | WCAG 1.4.10 | fenêtre de 1280 px zoomée à 400 % (= 320 px CSS, facteur d'échelle 4) : mêmes mesures, plus le texte rogné |
| `cibles` | WCAG 2.2, 2.5.8 (AA) | toute cible tactile fait au moins 24 × 24 px CSS, sinon une exception : **espacement** (un cercle de 24 px centré sur la cible ne coupe aucune autre cible), **en ligne** (lien dans une phrase), **natif** (contrôle du navigateur non redessiné), **équivalent** (une autre cible assez grande mène à la même adresse). Un bouton radio masqué à l'œil a pour cible son étiquette ; le lien étendu à la carte (`::after`) est mesuré par sondage de la zone qui réagit. |
| `clavier` | WCAG 2.4.3, 2.4.7, 2.4.11 | parcours Tab (60 arrêts au plus) : le focus ne se perd pas, il se voit (contour ou ombre, sur l'élément ou son étiquette ou sa carte), n'est pas recouvert, l'ordre ne revient pas en arrière de plus de 8 px |
| `navigation-tactile`, `navigation-clavier` | — | toucher ouvre puis referme le menu ; Entrée ouvre, Échap referme et rend le focus au bouton ; cibles du menu ouvert |
| `navigation-sortie-tab`, `navigation-sortie-maj-tab`, `navigation-tactile-ouverture` | WCAG 2.4.11 | menu ouvert : Tab ou Maj+Tab qui sort de l'en-tête referme le menu, le premier élément atteint n'est pas recouvert ; l'ouverture au toucher (focus d'ouverture absent, `relatedTarget` nul) ne referme pas le menu |
| `accordeon`, `disclosure` | — | toucher, Entrée et Espace ouvrent et ferment un bloc ; bloc ouvert sans débordement |
| `bouton` | — | toucher, Entrée et Espace déclenchent le bouton ; un bouton désactivé ne réagit pas |
| `carte` | — | toucher dans le coin de la carte suit son lien |
| `apercu` | — | toucher choisit la largeur, la flèche droite change de choix, le cadre reste dans la fenêtre |

## Résultat

Site de démonstration du kit (`exampleSite`, 6 pages : accueil et 5 composants), 320 et 390 px, Chrome 159.0.8154.113, Hugo 0.170.1, Node 26.15.1, kit `fil/tests-mobile` :

```
check-mobile : 56 contrôles, 0 rouge(s)
```

Même contrôle sur le site de contrôle Brand (6 pages, dont 3 composants) : 52 contrôles, 0 rouge. Sortie complète : `node scripts/check-mobile.mjs <build> --json <fichier>`.

Passent **par une exception** (à savoir, pas des défauts) :
- Les liens du pied de page de l'accueil du kit font 18 px de haut : ils passent par l'exception d'espacement (écart suffisant entre eux). À 320 px, cet écart est ce qui tient le critère ; si le pied de page se resserre, ils tomberont.
- Les liens dans une phrase passent par l'exception « en ligne ».

## Ce qui n'est pas couvert

- Un vrai doigt : taille de la pointe, précision, geste manqué. Les touchers sont émulés (`Input.dispatchTouchEvent`).
- Safari iOS, Chrome Android réel, Firefox ; lecteurs d'écran (TalkBack, VoiceOver) ; orientation paysage.
- Le parcours clavier s'arrête au cadre d'aperçu (`iframe`) : ce que contient le cadre n'est pas parcouru.
- Le menu replié n'est joué que sur la page d'accueil ; sous-menus et pied de page non ouverts.
- La mise en forme (taille des cibles, débordement) est mesurée page chargée, sans texte agrandi par l'utilisateur ni espacement du texte modifié (WCAG 1.4.12).
- Le « reflow à 400 % » est celui de la fenêtre zoomée : il ne teste pas l'agrandissement de la police seule.
- Les 24 px sont un minimum. La recommandation du kit pour le menu est 44 px (`lowdit-shell.css`) : elle n'est pas contrôlée ici.
