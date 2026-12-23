# Changelog — lowdit-kit

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions
SemVer. Chaque entrée dit **quoi · où · migrer**. « Non publié » = ce que
reçoivent les sites qui suivent `main`. Politique :
`lowtech-dev-method/docs/TAGS-MODULES-HUGO.md`.

## Non publié

- **Ajouté — micro-interactions : liens de menu, menu sur téléphone, boutons, volet · `assets/css/components/navigation.css`, `buttons.css`, `disclosure.css`, `layouts/_default/baseof.html`, `data/lowdit/contraste.yaml`, `scripts/micro-interactions.test.mjs` · migrer : un site qui redéfinit le `background` d'un bouton au repos perd le remplissage progressif (préférer `--lowdit-button-bg`) ; un gabarit qui recopie le bouton de menu prend l'icône à trois tracés pour avoir la croix.** Le soulignement du menu monte vers le mot ; les trois barres deviennent une croix et le menu descend ; l'encre remplit le bouton au survol, qui ne grossit plus et n'inverse plus ses couleurs ; le volet (disclosure) se déroule et reçoit un trait d'accent. Tout déplacement est coupé sous `prefers-reduced-motion`. Nouvelle paire de contraste contrôlée : `action-foreground` sur `text`.
- **Changé — lien survolé ou atteint au clavier : turquoise foncé (`turquoise-900`) au lieu du bleu `repogo-700` · `data/lowdit/marque.yaml` · migrer : rien (un site qui déclare son `link-hover` garde le sien).** Le bleu ressemblait à un lien web ordinaire ; le turquoise est la teinte de la marque.
- **Corrigé — menus : le gras de la page courante ne déplace plus les liens voisins · `layouts/_partials/lowdit/main-nav.html`, `footer-nav.html`, `assets/css/components/navigation.css`, `lowdit-shell.css` · migrer : rien (un site qui remplace ces gabarits ajoute `data-libelle="{{ .Name }}"` à ses liens).** Chaque lien réserve la largeur de son libellé en gras.
- **Changé — menus : zone cliquable de 44 × 44 px au moins, à toutes les largeurs · `assets/css/lowdit-shell.css`, `components/navigation.css`, `doc.css` · migrer : rien (un site au menu long vérifie qu'il tient sur une ligne).** Marge intérieure ajoutée aux liens du haut, de gauche et du pied ; menu ouvert sur téléphone : toute la ligne se touche. L'appui se distingue du survol ; la page courante du pied prend la pilule pleine.
- **Corrigé — repli des 36 techniques absentes des navigateurs de 5 ans (Chrome 96, Firefox 95, Safari 15.2) · `assets/css/tokens/elevation.css`, `lowdit-shell.css`, `doc.css`, `gestes.css`, `overgo/prose.css`, `overgo/elements.css`, `components/` (navigation, boutons, carte, aperçu, accordéon, disclosure), `candidats/compteur-roulant.css` · migrer : rien.** Fonds, traits et ombres en `color-mix()` prennent une couleur simple, le mélange passe sous `@supports` ; `:is(:hover, :focus-visible)` rend le survol des menus à Safari 15.2. Rendu inchangé dans un navigateur récent.
- **Ajouté — règle de cœur `css.repli-cinq-niveaux` et son contrôle en cliquet · `data/lowdit/regles.yaml`, `data/lowdit/cible-navigateurs.yaml`, `scripts/check-repli.mjs`, `scripts/repli-base.json` · migrer : rien.** Remplace `css.repli-d-abord`. Une valeur simple suivie, dans le même bloc, d'une ligne avec `var()` ne protège pas : il faut `@supports`.
- **Changé — accueil du catalogue : marges et écarts des spécimens proportionnels à la carte · `assets/css/catalogue/accueil.css`, `scripts/choix-composants.test.mjs` · migrer : rien.** La correction des cartes (lot précédent) réduisait la marge du plateau pour tout le monde. Elle est maintenant bornée en pourcentage (`min(space-5, 12 %)`, écarts `min(space-4, 12 %)` et `min(space-1, 16 %)`) : une carte étroite garde sa place, une carte large garde son rendu d'avant. Le test E3 mesure aussi le menu replié ouvert à 390 px, en clair et en sombre.
- **Changé — carte : le texte n'est plus coupé à 3 lignes dans une grille étroite · `assets/css/components/card.css`, `scripts/check-ecarts-fiches.mjs`, `scripts/choix-composants.test.mjs` · migrer : rien (un site qui voulait la coupe pose `line-clamp` sur `.lowdit-card__body`).** Sous 24 rem de place, la suite du texte n'était lisible nulle part ailleurs que sur la page cible (WCAG 1.4.10 à confirmer). Décision de l'humain, 2026-12-22 (« Retirer la coupe »). Le `<li>` reste un conteneur ; le contrôle `carte E2` de `check-ecarts-fiches` attend maintenant un texte entier sous 24 rem. La fiche carte (lowtech-dev-method) est alignée.
- **Changé — rubrique courante : `aria-current="page"` pour l'adresse exacte, `"true"` pour la rubrique ancêtre, dans les trois navigations · `layouts/_partials/lowdit/aria-current.html` (nouveau, interne), `main-nav.html`, `footer-nav.html`, `doc-nav.html`, `assets/css/components/navigation.css`, `assets/css/doc.css`, `scripts/choix-composants.test.mjs` · migrer : un site qui style `[aria-current="page"]` du menu pour marquer la rubrique doit styler `[aria-current="true"]` aussi (le kit le fait).** Avant, le menu principal et le menu de pied posaient `page` sur toute adresse préfixe (deux « pages courantes » sur `/composants/accordeon/`), la nav de doc posait `true`, que rien ne stylait. Une seule règle (partial `lowdit/aria-current`), et `true` se voit sans la couleur : graisse et soulignement, sans la pilule pleine de la page exacte. Décision de l'humain, 2026-12-22 (« Séparer les deux »). Gabarits de sortie : fusion à l'humain.
- **Corrigé — lien désactivé du bouton : `role="link"` en plus de `aria-disabled` · `layouts/_partials/components/button.html`, `data/lowdit/composants.yaml`, `scripts/choix-composants.test.mjs` · migrer : rien.** Sans `href`, un `<a>` perd son rôle et `aria-disabled` n'est pas annoncé : le lecteur d'écran lisait du texte brut. Avec `role="link"`, Chrome expose « lien, indisponible » (arbre d'accessibilité mesuré) ; le lien reste hors du focus. La page Bouton disait à tort qu'il restait cliquable à la souris : corrigée. Décision de l'humain, 2026-12-22.
- **Corrigé — pages du catalogue : niveaux de titre de la démo accordéon et carte, action de la démo « pile », trois nettoyages · `layouts/catalogue/composant.html`, `data/lowdit/compositions.yaml`, `assets/css/components/accordion.css`, `assets/css/components/card.css`, `scripts/composants-a11y.test.mjs` · migrer : rien.** E4 : les titres de la démo étaient des `h3` sous le `h3` « En situation » (la donnée dit `h4`) ; E6 : l'« action » de la démo « pile » était un `<a href="#">`, c'est un `<button>` ; E7 : `h6` accepté dans l'accordéon comme le partial, transition de `::details-content` sans effet retirée (hauteur instantanée mesurée dans Chrome 159), le lien de la méta de carte passe au-dessus de l'étirement du titre. Rouge avant (3 tests), vert après.
- **Corrigé — menu replié : il se referme quand le focus sort de l'en-tête (Tab, Maj+Tab) · `assets/js/nav-toggle.js`, `scripts/check-mobile.mjs`, `docs/MOBILE.md` · migrer : rien.** Menu ouvert, Tab après le dernier lien menait le focus derrière le menu flottant : cinq arrêts invisibles sur `/composants/accordeon/` à 390 px (WCAG 2.2, 2.4.11). Un `focusout` sur l'en-tête ferme le menu quand `relatedTarget` est un élément hors de l'en-tête ; nul (focus qui part hors de la page, toucher sans focus), on ne ferme pas. Trois contrôles de plus dans `check-mobile` : rouges avant (4 sur 4), verts après.
- **Corrigé — accueil du catalogue : les spécimens des cartes « Éléments », « Composants » et « Compositions » ne s'écrasent plus · `assets/css/catalogue/accueil.css`, `scripts/accueil-cartes.test.mjs` · migrer : rien.** À 1280 px (et 320, 390, 1440), le texte et les boutons du spécimen passaient une lettre par ligne et « Compositions » restait vide : le spécimen est un `<p>` qui héritait de `overflow-wrap: anywhere` (largeur minimale d'une lettre) dans un plateau réduit à 75 px par deux marges de 58 px. Mots entiers, plateau moins marginé dans les cartes de l'accueil, spécimens qui occupent la place offerte. Présent avec et sans l'aplatissement des couches.
- **Ajouté — un cas cassé pour chacun des 14 contrôles `check-*` sans test d'échec · `scripts/cas-casses.test.mjs`, `scripts/lib/kit-copie.mjs`, `docs/CAS-CASSES.md` · migrer : rien.** Chaque cas casse une copie du kit (ou un petit dossier jetable) et exige que le contrôle sorte rouge avec son message ; aucun contrôle aveugle trouvé, aucun contrôle réécrit. `check-ecarts-fiches` est déjà rouge sur `main` (2 lignes) : signalé dans la doc.
- **Ajouté — `scripts/check-mobile.mjs` : le kit à 320 et 390 px, dans Chrome · `scripts/check-mobile.mjs`, `scripts/lib/mobile.mjs`, `docs/MOBILE.md` · migrer : rien.** Débordement horizontal, reflow à 400 %, cibles tactiles de 24 px (WCAG 2.2, 2.5.8, avec ses exceptions), parcours clavier, toucher et clavier sur accordéon, bouton, disclosure, carte, aperçu et menu. Rien d'émulateur : Chrome seul. Le test `scripts/check-mobile.test.mjs` construit le site de démonstration (0 rouge) et prouve que le contrôle voit une page cassée.
- **Changé — trois états rétablis après l'aplatissement des couches : menu replié ouvert, survol des liens de prose et de carte, états de la carte · `assets/css/components/navigation.css`, `assets/css/components/card.css`, `assets/css/overgo/prose.css`, `scripts/banc/` · migrer : rien.** Le banc d'états (`banc.mjs --etats`) a trouvé 114 écarts de rendu hors de l'état par défaut (menu ouvert à 390 px, survol, focus) ; ils viennent d'inversions de spécificité que les couches masquaient. Les règles d'état tiennent le poids qu'elles avaient (`:where`), la feuille d'un module ou d'un site l'emporte de nouveau à égalité. Après : 0 écart sur 13 sites. Détail et défauts déjà présents sur `main` : `docs/ETATS-APLATISSEMENT.md`.
- **Changé — couches CSS aplaties à la sortie : plus d'`@layer` dans les feuilles servies · `layouts/_partials/lowdit/css-sheets.html`, `layouts/_partials/lowdit/css-bundle.html`, `scripts/check-css-budget.mjs`, `assets/css/components/navigation.css`, `assets/css/lowdit-shell.css`, `assets/css/catalogue/composants.css`, `contract/api.json` (`layers.$comment`) · migrer : une feuille de site ou de module qui comptait sur la couche pour battre une règle du kit plus spécifique doit désormais peser autant (voir ci-dessous).** Décision D2 (2026-12-21, option B : code Hugo, pas de Node). Les feuilles restent rangées par couche à la source et l'ordre des couches reste celui de `contract/api.json` (`layers.order`) ; l'assemblage les pose par rang de couche, ordre stable, sans enveloppe `@layer` ni ligne d'ordre. Une couche plus haute ne gagne donc plus « quelle que soit la spécificité » : à spécificité égale l'ordre décide, comme avant ; un sélecteur plus lourd d'une couche basse l'emporte maintenant sur un sélecteur plus léger d'une couche haute. Preuve : banc de rendu (`scripts/banc/banc.mjs`), kit avant (`main`) contre kit après, 12 sites, 253 pages à 390 et 1280 px, navigateur Chrome réel : 0 écart sur les 32 propriétés relevées. La première comparaison, sans correction, en donnait 188 : quatre inversions, corrigées à la source. (1) `lowdit-shell.css` : `body:is([class^="model-"], …) .lowdit-main` pesait plus qu'un `.model-catalog .lowdit-main` de site, donc `max-width` du site perdait ; le corps passe en `:where()`. (2) `navigation.css` : `.lowdit-header.has-nav-toggle { position: relative }` (≤ 48 rem) était une règle morte, battue par `.lowdit-header { position: sticky }` de la couche `patterns` ; retirée, le rendu (sticky) ne change pas. (3) `navigation.css` : la graisse 700 de la page courante pesait plus que la graisse d'un site sur `.lowdit-nav a` ; elle sort dans `.lowdit-nav a:where([aria-current="page"])`. (4) `catalogue/composants.css` : `.lowdit-composants__texte > *` perdait contre la prose (`:is(.lowdit-body…) pre`) ; classe doublée. Contrôle durable : `check-css-budget` échoue si une feuille liée contient `@layer`. Limites de la preuve : états hover, focus, menu ouvert, thème sombre, impression, autres largeurs et pages au-delà de 60 par site ne sont pas relevés par le banc ; la règle `css.couches-ordre` de `regles.yaml` (cœur) dit encore « une couche plus haute gagne quelle que soit la spécificité » : à réécrire par l'humain au jalon.
- **Changé — états des menus et du contrôle d'aperçu, trait « pilule » · `assets/css/components/navigation.css`, `assets/css/components/apercu.css`, `assets/css/doc.css`, `data/lowdit/contraste.yaml` · migrer : rien.** Décision du 2026-12-18 (maquette menu-etats, choix de l'humain). Menu principal et navigation secondaire : au survol et au focus clavier, couleur `link-hover` + soulignement + fond léger (la couleur seule ne suffit pas, `a11y.etats-menu`) ; la page courante est une pilule pleine (fond `text`, texte `background`), graisse et soulignement 2 px — trois signes hors couleur. La navigation secondaire gagne les mêmes états, hors page courante, et sa page courante passe à deux signes (sonde étendue). Le contrôle segmenté de l'aperçu gagne un état au survol et pose la largeur choisie en pilule. La navigation de la documentation (`lowdit-doc__nav`) prend les mêmes états. La paire `[background, text]` est inscrite dans `contraste.yaml` (mesurée 1:1 inversée, symétrique). Changement visible, à valider par l'humain.
- **Ajouté — les polices du texte de la coque sont préchargées · `layouts/_partials/lowdit/head.html` · migrer : rien.** Atkinson Regular et Bold, OpticianSans Regular, `<link rel="preload">` posés par le kit (elles vivent dans `static/assets/fonts`, copiées chez chaque site). Sans elles, le texte s'affiche en police de secours puis saute (`font-display: swap`) ; une sonde mesure le décalage de mise en page au chargement (cache désactivé, `perf.polices`).
- **Changé — `lowdit/doc-nav` ne pose pas la navigation sans section propre · `layouts/_partials/lowdit/doc-nav.html`, `assets/css/doc.css` · migrer : rien si l'appelant passe `pages` ou a une section.** Pour une page du premier niveau, Hugo retombe sur la racine : le menu aurait rendu toutes les pages du site, un doublon du menu principal. Le partial ne pose rien, sauf si l'appelant passe l'argument public `pages` (7 gabarits du catalogue) ; `doc.css` replace alors les colonnes (`:not(:has(.lowdit-doc__nav))`). Limite connue : ce chemin n'est pas couvert par une page du banc — une page doc de premier niveau dans l'exampleSite ajouterait un enfant de `main` hors boîte au cliquet des compositions (base 19, ne peut que baisser) ; vérifié manuellement au rendu, à couvrir au prochain jalon si l'humain relève le cliquet.
- **Ajouté — un `<summary>` prend le pointeur du bouton · `assets/css/overgo/elements.css` · migrer : rien.** Choix : règle des éléments, spécificité nulle ; accordion et aperçu posaient déjà le leur.
- **Changé — l'expression vit dans la marque : `expression: { signes, energie }` · `data/lowdit/marque.yaml`, `data/lowdit/expression.yaml` (famille `signes`), `layouts/_partials/lowdit/{signe,energie}.html`, `scripts/expression.test.mjs`, `scripts/lib/hugo-fixture.mjs` · migrer : rien (Lowdit déclare `vagues` et `affiche`).** Décision du 2026-12-18. `lowdit/signe` ne lit plus la liste du kit : un nom absent de `expression.signes` de la marque active arrête la construction, en disant la marque ; le dessin reste `assets/signes/<nom>.svg` (un site fournit le sien au même chemin). `lowdit/energie` arrête la construction si l'énergie d'une page dépasse le plafond de la marque (calme < vive < affiche ; défaut `affiche`). Une marque d'exemple fusionnée sur Lowdit hérite de ces clés tant qu'elle n'écrit pas les siennes.
- **Ajouté — page Patterns du modèle catalogue · `data/lowdit/patterns.yaml`, `layouts/catalogue/patterns.html`, `catalogue/content/_content.gotmpl`, `data/lowdit/modules/lowdit-kit.yaml` (feuille `components/apercu` aussi sur la section `patterns`), `contract/api.json` (layouts) · migrer : rien.** Deux patterns, ceux que le kit sert : la coque de page et la page de documentation. Chacun est montré en situation dans une vraie page du site (cadre Aperçu à trois largeurs), avec le besoin de l'usager ; ce qu'il contient, ses règles liées et sa feuille sont repliés. `navigation` n'est pas dans `composants.yaml` : elle est décrite en texte. Un `content/patterns/_index.md` avec `layout: patterns` l'introduit.
- **Ajouté — page Compositions du modèle catalogue · `data/lowdit/compositions.yaml`, `layouts/catalogue/{compositions,apercu-composition}.html`, `catalogue/content/_content.gotmpl`, `data/lowdit/modules/lowdit-kit.yaml` (feuille `components/apercu` aussi sur la section `compositions`), `contract/api.json` (layouts) · migrer : rien.** Pile, colonnes, barre latérale, bande et enveloppe, chacune en blocs réels dans le cadre Aperçu (Bureau, Tablette, Téléphone) ; classe et réglages repliés. Un `content/compositions/_index.md` avec `layout: compositions` l'introduit.
- **Retiré — échelle `--lowdit-composition-gap-calm|balanced|dense|immersive` · `assets/css/tokens/layout.css`, `scripts/densite-unique.test.mjs` · migrer : rien (aucun lecteur).** Décision du 2026-12-15 : une seule densité. `--lowdit-composition-gap` reste, réglage public, et dérive de `--lowdit-space-4`, donc de `space-unit`, que l'axe `densite` des intentions règle (`data/lowdit/intentions.yaml`, `scripts/intention-vers-jetons.mjs`). Recensement des quatre variantes le 2026-12-15 : seules les déclarations du kit ; aucune lecture dans lowdit-kit, `lowdit-brand`, `repogo` ni les autres dépôts (hors copies construites `public/`, qui se régénèrent). Aucun alias déprécié nécessaire. Équivalence si un site en avait posé : `calm` = `space-5`, `balanced` = `space-4`, `dense` = `space-3`, `immersive` = `space-7` ; sinon régler l'axe `densite`.
- **Ajouté — thème sombre préparé : un rôle de marque en paire `{ clair, sombre }` · `layouts/_partials/lowdit/{marque-css,marque-sombre,marque-hex,marque-contraste,marque-mesures}.html`, `scripts/fixtures/marques/duo.yaml`, `docs/MARQUE.md` · migrer : rien.** Décision du 2026-12-15. Une paire sort en `light-dark(<clair>, <sombre>)` et `color-scheme: light dark` n'est écrit que si un rôle est en paire ; sans paire, `css/marque.css` est identique octet pour octet (build de l'exampleSite comparé avant/après). Le contraste est mesuré dans les deux schémas ; `lowdit/marque-mesures` ajoute `scheme` aux paires et `hexSombre` aux rôles. Pas de bouton de bascule, pas de Lowdit sombre. Tests : `scripts/marque-sombre.test.mjs`, `scripts/check-contraste.test.mjs`.
- **Changé — rôle `highlight` fondu dans `accent`, rôles `data-1` à `data-6` · `data/lowdit/marque.yaml`, `data/lowdit/marques/{terre,ardoise}.yaml`, `data/lowdit/contraste.yaml`, `assets/css/components/card.css`, `assets/css/lowdit-system.css`, `layouts/_partials/lowdit/marque-css.html`, `docs/MARQUE.md` · migrer : lire `--lowdit-color-accent` au lieu de `--lowdit-color-highlight`.** Décision du 2026-12-15. Les quatre lectures du kit (sélection, carte survolée, carte `data-spotlight`) lisent l'accent. `--lowdit-color-highlight` subsiste, **déprécié**, alias de l'accent généré par `lowdit/marque-css` (une marque qui écrit encore `highlight:` l'emporte). Lecteurs hors kit à migrer, hors périmètre ici : `fromago/assets/css/views/inquiry.css` (4), `repogo/assets/css/gazette.css` (2), `pedago/assets/css/pedago.css` (1), `lowdit-site/assets/css/views/vitrine.css` (4) et `vitrine-header-motion.css` (3). Les rôles `data-1` à `data-6` (violet, turquoise-700, coral-600, repogo, sage-700, neutral-600) tiennent 3:1 sur `surface` (`contraste.yaml`). Test : `scripts/charte-roles.test.mjs`.
- **Changé — graisses 400 ou 700, plus de capitales forcées ni espacées · `assets/css/**`, `data/lowdit/marque.yaml`, `scripts/check-graisses.mjs`, `scripts/check-capitales.mjs`, règles `css.graisses` et `css.capitales`, `contract/api.json` (repli du bouton 600 → 700) · migrer : les jetons `--lowdit-tracking-eyebrow` et `--lowdit-tracking-label` n'existent plus (clés `tracking-eyebrow` et `tracking-label` de la marque à retirer) ; `.lowdit-eyebrow`, `.lowdit-hero__eyebrow`, `.lowdit-card__kicker` et `h6` ne sont plus en capitales ; les titres de résumé, de légende et de bouton passent de 600 à 700.**
- **Ajouté — page Éléments du modèle catalogue · `data/lowdit/elements.yaml`, `layouts/catalogue/elements.html`, `catalogue/content/_content.gotmpl`, `contract/api.json` (layouts) · migrer : rien.** Chaque élément (titres, texte et liens, listes, citation, code, tableau) est rendu en vraies balises depuis un exemple Markdown de `elements.yaml` (champ `html` pour dl, small, abbr, mark, kbd : le Markdown de Hugo les supprime) ; balises et feuille sont repliées. Un site qui active le catalogue reçoit la section ; un `content/elements/_index.md` avec `layout: elements` l'introduit.
- **Corrigé — les pages du modèle catalogue prennent la mise en page de documentation · `data/lowdit/modules/lowdit-kit.yaml` (feuille `doc`, `quand: { types: [catalogue] }`) · migrer : rien.** La feuille `doc.css` (navigation à gauche, contenu, sommaire) ne se chargeait que sur `layout: doc` : les pages Composants, Règles, Marque, Contrôles et Modèle de Brand empilaient leur menu au-dessus du titre, avant comme après leur descente dans le kit. Changement visible, à valider par l'humain.
- **Ajouté — modèle « catalogue » : accueil, Marque (5 pages), Règles, Contrôles, Modèle · `catalogue/content/_content.gotmpl`, `layouts/catalogue/{accueil,marque,marque-page,regles,controles,modele}.html`, `layouts/_partials/lowdit/catalogue/{chemin,marque-roles,marque-contraste,marque-polices,marque-echelle}.html`, `contract/api.json` · migrer : rien.** Les gabarits qui vivaient dans Brand descendent dans le kit (SPEC I16). Un site qui active `[params.lowdit.catalogue]` reçoit ces sections avec un texte par défaut ; un fichier du site au même chemin l'emporte (introduction, `plafonds`, `non_couvert`), avec `type: catalogue` et `layout: regles` (etc.) ; l'accueil est le `content/_index.md` du site (`layout: accueil`). Nouveau paramètre `catalogue.exemples` (chemin des sites d'exemple, ex. `/exemples/`) : la page Modèle y montre les vraies pages, une par marque de `catalogue.marques`. Corrigé : sous `chemin = "/ds/"`, les liens internes et `lowdit/demonstration` (page `/composants/…`) suivaient un chemin fixe ; ils suivent maintenant le chemin du catalogue (site client de 23 pages, 0 lien mort). Brand passe dessus : HTML identique au blanc près (`diff -r`, 31 pages, et avec exemples sous Terre).
- **Ajouté — modèle « catalogue » (site du DS) · `catalogue/content/_content.gotmpl` (monté sur `content`), `layouts/catalogue/{composants,composant,apercu}.html`, `layouts/_partials/lowdit/catalogue/*`, `contract/api.json` (`params.catalogue`, layouts) · migrer : rien.** Un site qui déclare `[params.lowdit.catalogue]` (`chemin = ""` à la racine, `"/ds/"` sinon ; `titre`, `marques` en option) reçoit les pages Composants générées de `data/lowdit/composants.yaml` ; sans cette table, aucune page n'est ajoutée (exampleSite du kit : 26 pages, inchangé). Un fichier du site au même chemin l'emporte (introduction de section). Brand passe dessus : HTML identique à une ligne vide près (`diff -r`, 31 pages). Spec : `SPEC-ds-lowdit-2026-12-15.md` I16.
- **Changé — couche CSS `elements` renommée `composants` · `layouts/_partials/lowdit/css-sheets.html`, `contract/api.json` (`layers`), `data/lowdit/modules/lowdit-kit.yaml` · migrer : dans `data/lowdit/modules/*.yaml`, `couche: elements` → `couche: composants`.** La couche rangeait des composants (bouton, carte), pas des balises nues : le nom suit le métier (ITCSS, `SPEC-ds-lowdit-2026-12-15.md` I1). Navigation, accordéon et disclosure passent de `patterns` à `composants` ; `patterns` garde la coque (`lowdit-shell`). Ordre : reset, marque, base, compositions, composants, patterns, modeles, site.
- **Déprécié — couche `elements` · warning `lowdit-layer-elements` ; retrait en v0.4.0.** Une feuille de module déclarée `couche: elements` est rangée dans `composants`.
- **Ajouté — composition `.columns` : colonnes selon le nombre d'éléments · `assets/css/compositions.css`, `contract/api.json` (`--lowdit-columns-min`, `--lowdit-composition-gap`), `scripts/check-colonnes.mjs` · migrer : rien.** Le nombre de colonnes suit le nombre d'enfants (1→1, 2→2, 3→3, 4→2, 5 et 6→3, 7 et 8→4, 9 et plus→3) et la boîte répond à sa propre largeur, sans point de rupture ni classe de marge. Remplace à terme `data-columns` de `.lowdit-cards`, limité à 2 ou 3. Décision humaine du 2026-12-14. Contrôle : `check-colonnes.mjs` (Chrome, 14 cas), vu rouge sans la règle (10 écarts).
- **Ajouté — navigation secondaire en bas de page · `layouts/_partials/lowdit/footer-nav.html`, `layouts/_default/baseof.html`, `assets/css/components/navigation.css` (`.lowdit-nav-secondaire`), `contract/api.json` · migrer : rien.** Un site qui déclare `[[menus.footer]]` reçoit un `<nav aria-label="Navigation secondaire">` après `<main>` ; sans ce menu, le HTML est inchangé (seule l'empreinte de la feuille de page change). Un `<nav>` seul, sans `<footer>` : un module qui pose son propre pied (région `pied`) ne double pas le repère contentinfo. Décision humaine du 2026-12-14 (Brand : menu principal visuel, menu secondaire technique).
- **Ajouté — composant Aperçu · `layouts/_partials/components/apercu.html`, `assets/css/components/apercu.css` (feuille de page, sections `composants`), `data/lowdit/composants.yaml`, `i18n/*.yml`, `contract/api.json` (partials) · migrer : rien.** Un cadre (`<iframe>`) à trois largeurs au choix (Bureau, Tablette, Téléphone), puis le code HTML en `<details>`. Sans JavaScript : les largeurs sont des boutons radio natifs. Contrôle : sonde « aperçu sans script » de `check-sondes.mjs --brand` (règle `html.sans-js`).
- **Ajouté — 4e largeur `doc` et page de documentation à trois colonnes · `assets/css/tokens/layout.css` (`--lowdit-width-doc`, `--lowdit-doc-nav`, `--lowdit-doc-toc`), `assets/css/compositions.css` (`.wrapper[data-width="doc"]`, `.lowdit-doc`), `assets/css/lowdit-shell.css`, règle `css.largeurs` (4 largeurs, décision humaine 2026-12-13) · migrer : rien.** `main` d'une page `layout: doc` prend la largeur `doc` (90rem au plus) ; navigation 14rem, sommaire 13rem. Contrôle de gabarits : lit aussi `tokens/layout.css`.
- **Ajouté — contrôle `check-bordure-arrondie.mjs` et règle `css.bordure-arrondie` · migrer : rien.** Une boîte à coins arrondis n'a pas de bordure d'un seul côté ni de couleur de rôle. Écart connu : `.lowdit-accordion[open]`.
- **Changé — règles `produit.candidats` et `produit.promotion` fusionnées en `produit.candidat-promotion` (plafond d'extension 45/45) · migrer : un renvoi à l'ancien id → le nouvel id.**
- **Ajouté — gabarit de documentation · `layouts/_default/doc.html` (`layout: doc`), `assets/css/compositions.css` (`.lowdit-doc`), `assets/css/lowdit-shell.css`, `i18n/*.yml` (`doc-nav`, `doc-toc`), `contract/api.json` (layouts), règle `css.doc-large` · migrer : rien.** Navigation de la section à gauche, contenu au centre, sommaire à droite dès 80rem, largeur `large` ; une colonne en dessous. Sans script. Contrôle : `check-sondes.mjs --doc` (3 sondes sur `exampleSite/content/guide/`).
- **Ajouté — marques d'exemple Terre et Ardoise · `data/lowdit/marques/{terre,ardoise}.yaml`, `layouts/_partials/lowdit/marque.html`, `contract/api.json` (`params.marque`) · migrer : rien.** Un site choisit une marque d'exemple avec `[params.lowdit] marque = "terre"` (ou `HUGO_PARAMS_LOWDIT_MARQUE=terre`) ; elle se fusionne par-dessus Lowdit, puis sous `data/marque.yaml` du site. Un nom inconnu arrête la construction. Preuve : `node --test scripts/marques.test.mjs` (4 tests) ; repogo `exampleSite-rapport` construit sous les 3 marques, 0 `style=`.
- **Changé — tableau large sans perte de rôle · `assets/css/overgo/elements.css` (couche base), `layouts/_markup/render-table.html`, `i18n/*.yml` (`table-label`), `overgo/prose.css` · migrer : un gabarit qui écrit un `<table>` large l'enveloppe dans `<div data-defile tabindex="0" role="region" aria-labelledby|aria-label>`.** Le `<table>` garde `display: table` (son rôle pour les lecteurs d'écran) ; c'est l'enveloppe `[data-defile]` qui défile (`max-inline-size: 100%`, `overflow-x: auto`), focusable au clavier avec un contour `:focus-visible` en `--lowdit-color-focus`. Un tableau Markdown est enveloppé par le render hook du kit ; nom accessible : `{caption="…"}` après le tableau (rendu aussi en `<caption>` ; le site active `[markup.goldmark.parser.attribute] block = true`), sinon « Tableau ». Hugo minimum : 0.128.0 → 0.134.0 (render hook des tableaux). Alignement de colonne : `data-align`, jamais de style en ligne. Un `<code>` dans une cellule `td` revient à la ligne (`overflow-wrap: anywhere`) ; une cellule `th` reste entière. Remplace le `display: block` sur `table` (non publié). Preuves : `check-sondes.mjs --brand <build>` : « tableau large » (page Règles, 390, 768, 1280 px) et « tableau » (Règles, Marque, Modèle, Contrôles : enveloppe focusable, nommée, `display: table`).
- **Cassé — carte sans visuel · `layouts/_partials/catalog/card.html` · migrer : retirer `index`, `visualLabel` et `forme` de l'appel (ignorés) ; une méta passe par `meta`.** Le partial n'appelait plus que des partials retirés (`catalog/visual-art`, `catalog/card-visual`) : l'appeler cassait la construction. Il rend toujours `<article class="lowdit-card">` : titre lien en `h2` (défaut), `h3` ou `h4`, la description (à défaut le résumé si `showSummary`), `meta` hors du lien. La forme `catalog-card` est retirée. Aucun consommateur dans le périmètre v1. Preuve : sonde « démonstrations » de `check-sondes.mjs --brand` (une démo par composant public sur la page Composants de Brand v1).
- **Ajouté — option `--brand` de `scripts/check-sondes.mjs` et montage `scripts` → `assets/lowdit-kit/scripts` (`config.toml`) · migrer : rien.** La sonde « tableau large » ouvre `/regles/` d'un build de Brand v1 (3 sondes), puis « tableau » (4 pages) et « démonstrations » (page Composants) : 8 sondes de plus ; sans l'option, les 35 sondes du parcours rapport sont inchangées. Le montage laisse un site lire l'en-tête des contrôles (`resources.Match "lowdit-kit/scripts/check-*.mjs"`) : Brand v1 en génère sa page Contrôles. Rien n'est publié tant qu'un gabarit ne publie pas la ressource.
- **Ajouté — `lowdit/marque-mesures` (partial public) · `layouts/_partials/lowdit/marque-mesures.html`, `contract/api.json` · migrer : rien.** Renvoie la marque du site en mesures (rôles et leur hexadécimal, tables `polices` et `rythme`, chaque paire de `contraste.yaml` avec son ratio mesuré et son seuil) : un site la montre sans appeler `lowdit/marque`, `lowdit/marque-hex` ni `lowdit/contraste-ratio` (internes). Premier usage : Brand v1, page Marque. Test : `scripts/check-contraste.test.mjs`.
- **Retiré : Terre de démonstration · `exampleSite-rapport/marques` (repogo), seconde marque des contrôles `check-demonstration` et `check-sondes` · migrer : aucun consommateur ; reprendre via PORTEFEUILLE.** Le parcours de démonstration passe de « 5 pages × 2 marques » à « 5 pages × 1 marque » (Lowdit) : `check-demonstration` exige au moins 1 marque et accepte autant de builds que de marques déclarées, `check-sondes` prend un seul build (35 sondes au lieu de 70), règle `test.parcours-demonstration` « sous au moins une marque ». Gardés : la marque en données, l'échelle fermée et le contraste mesuré à la construction (`data/lowdit/contraste.yaml`) ; nouveau test `scripts/check-contraste.test.mjs` (fixture jetable : une marque sous le seuil fait échouer la construction). Décision du 2026-12-12 : décliner des marques est un chemin annexe.
- **Cassé — échelle de la marque fermée (R3t2).** Le `rythme` est un ensemble fermé de pas nommés ; toute valeur lue par une feuille du kit en sort. Texte : 12 → 8 pas (`xs` à `3xl`). Espaces : 4 clés de rythme → 2 (`space-unit`, `page-gutter`) et 9 pas dérivés → 7. Rayons : 5 → 3 (`sm`, `md`, `lg`). Durées : 6 → 2 (`micro`, `ui`) ; courbes : 2 → 1 (`ease-out`). Retirés : `--lowdit-type-sm-1`, `--lowdit-type-sm-2`, `--lowdit-type-sm-3` (→ `type-sm`), `--lowdit-type-4xl`, `--lowdit-grid-gap` (→ `space-4`), `--lowdit-grid-gap-lg` (→ `space-5`), `--lowdit-radius-xl`, `--lowdit-radius-pill`, `--lowdit-tracking-display`, `--lowdit-ease-control` (→ `ease-out`), `--lowdit-duration-fast` (→ `duration-micro`), `--lowdit-duration-error`, `--lowdit-duration-medium`, `--lowdit-duration-slow`, `--lowdit-space-8`, `--lowdit-space-9`, `--lowdit-shell-gutter` (→ `page-gutter`), et les alias `--lowdit-font-size-sm` (→ `type-sm`), `--lowdit-font-size-lead` (→ `type-md`), `--lowdit-font-size-display` (→ `type-3xl`), `--lowdit-font-size-hero` (→ `type-2xl`). Six littéraux repliés : titres de prose h2/h3/h4 (→ `type-xl`, `type-lg`, `type-md`), petites tailles 0,75 et 0,8125 rem (→ `type-xs`), rayon du code 0,3 rem (→ `radius-sm`). Une marque de site qui écrit un pas inconnu sous `rythme` fait échouer la construction. `text-subtle` passe de `neutral-600` à `neutral-700` (Terre : 4,05 → 4,96:1 sur `background`) et entre dans `contraste.yaml`. **Où :** `data/lowdit/marque.yaml`, `data/lowdit/contraste.yaml`, `lowdit/marque-css`, `tokens/layout.css`, `tokens/motion.css`, `tokens/templates.css`, `overgo/prose.css`, `compositions.css`, `lowdit-shell.css`, `lowdit-system.css`, `components/card.css`, `scripts/check-fluid-scale.mjs`, `contract/api.json`, `docs/MARQUE.md`. **Migrer :** remplacer chaque jeton retiré par le pas indiqué ; un pas sans remplaçant (`type-4xl`, `radius-xl`, `radius-pill`, durées longues) prend le plus proche de l'échelle ; une marque de site retire de `rythme` les clés retirées.
- **Cassé — feuilles élaguées au parcours rapport.** Retirées les règles qu'aucune des 5 pages du parcours (Lowdit, Terre) n'utilise : `.lowdit-search`, `.lowdit-main > h2`, `.lowdit-timeline`, `.lowdit-summary`, `.lowdit-exports`, le hero (`.lowdit-hero`, `--bare`, `--signature`, `--slides|publisher|cv`, `__lead`, `__intro`, `__actions` ; `__eyebrow` reste), `.lowdit-home-section*`, `.lowdit-featured-book*` ; `.doc-nav`, `.lowdit-breadcrumb*`, `.lowdit-prev-next*`, `.pagination` ; `.cluster`, `.grid`, `.region`, `.split-feature`, `.editorial` et les variantes `data-density` ; `.lowdit-btn--icon-only`. Gardés hors mesure : la navigation `lowdit/main-nav` (partial public), `.lowdit-logo__mark`, `.stack` (`_default/list`), `.wrapper` (exemple de `css.largeurs`), `.feature-grid`, `.metric-strip`, `.image-with-caption`, `.comparison-board` (réglages publics `--lowdit-composition-*`), `.lowdit-btn--ghost` (contrat composant), accordéon, disclosure, carte, et tous les états. CSS servi du rapport : 47,6 → 38,8 ko. **Où :** `lowdit-shell.css`, `components/navigation.css`, `compositions.css`, `components/buttons.css`, `scripts/css-budget.json`. **Migrer :** un modèle qui utilisait une de ces classes les pose dans sa feuille (`views/<modèle>.css`) ; repogo `_default/single.html` (`.doc-nav`) et `home/publisher.html` (`.split-feature`, gelé) les perdent.
- **Changé — en-tête à largeur fixe, hero sans retrait propre.** `.lowdit-header__inner` prend toujours `--lowdit-width-large` (il ne suit plus `--lowdit-main-max`) : le logo ne bouge pas d'une page à l'autre. Le panneau `.lowdit-hero` déborde dans la gouttière (`--lowdit-shell-gutter`) : son titre s'aligne sur le bord du contenu. **Où :** `lowdit-shell.css`, `contract/api.json`. **Migrer :** rien ; un modèle qui réglait l'en-tête par `--lowdit-main-max` le règle dans sa feuille.
- **Cassé — un seul accent, un seul préfixe de modèle.** Retirés : la table `accents:` de `marque.yaml` (jetons `--lowdit-accent-<module>`) et la classe `lowdit--model-<feuille>` du `body` (seule `model-<feuille>` reste). **Où :** `data/lowdit/marque.yaml`, `lowdit/marque-css`, `lowdit/view-body-class`, `lowdit-shell.css`. **Migrer :** `var(--lowdit-color-accent)` ; `.model-<feuille>`.
- **Cassé — trois largeurs nommées (`css.largeurs`).** `--lowdit-content-narrow|default|wide|full` deviennent `--lowdit-width-lecture|standard|large` (mêmes valeurs ; `full` est retiré) ; `data-width="reading|wide|full"` devient `lecture|large` (sans attribut : `standard`). **Où :** `tokens/layout.css`, `lowdit-shell.css`, `compositions.css`, `contract/api.json`. **Migrer :** `reading`→`lecture`, `wide`→`large`, `full`→`large`, `--lowdit-content-*`→`--lowdit-width-*`.
### Cassé — kit v1 par extraction (branche `v1`, 2026-12-10)

Décision humaine du 2026-12-10 (`lowtech-dev-method/plans/drafts/KIT-V1-EMPORT-2026-12-10.md`) : le kit v1
n'emporte que ce dont le modèle `rapport` de repogo a besoin, plus les composants prouvés (bouton,
accordéon, disclosure, carte). Tout le reste reste sous l'étiquette `avant-refonte`.
- **Retiré :** feuilles `components/forms`, `components/card-visual`, `components/quiz-drill`, `product-doc`,
  `doc-body`, `zones`, `views/status-observatory`, `checka11y`, `debug`, `debug-test-assist`, `mermaid`,
  `charte-premium` ; gabarits `_default/single.product`, `section/`, `shortcodes/` ; partials `catalog/*`
  (sauf `catalog/card`), `components/field`, `error-summary`, `previous-next`, `debug/*`, `exports/*`,
  `product/*`, `home/catalog-grid` ; clés `showPrintLink`, `showPresentationLink`, `debug` ; ancienne
  classe `HUGO_ENV=dev`. Noms exacts : `exports/links`, `product/layout`, `debug/debug`, `debug/test-assist`,
  `catalog/card-visual`, `catalog/section-gallery`, `catalog/styles`, `catalog/visual-art`, `components/field`,
  `components/error-summary`, `components/previous-next`, `home/catalog-grid`, `_default/single.product`,
  `section/installation`.
- **Où :** tout site qui les appelait. **Migrer :** rester sur `avant-refonte`, ou attendre leur retour
  quand un modèle les redemandera.

### Retiré — anciens textes de règles (2026-12-11, plan P-recentrage-01 étape 3c)

- **Retiré :** `docs/CSS.md`, `docs/MODELES.md`, `contract/FICHE-OUTIL.md`, `PROJECT_STATE.md`. Leur contenu est dans `data/lowdit/regles.yaml` (une règle = un `id`), `PHILOSOPHIE.md` et `AGENTS.md` racine ; l'historique reste dans git, étiquette `avant-recentrage`. Renvois des gabarits, feuilles, données et scripts du kit vers `docs/CSS.md` et `REGLES-UNIVERS-LOWDIT` remplacés par l'`id` de la règle dans `regles.yaml` ; `contract/api.json` (commentaires K5, K6, K7) et `docs/MARQUE.md`, `docs/FRONTIERES.md`, `docs/PARCOURS-DEMONSTRATION.md` suivent.
- **Où :** tout dépôt qui cite ces fichiers (modules, sites, Brand). **Migrer :** citer `lowdit-kit/data/lowdit/regles.yaml` et l'`id` de la règle ; pas d'API Hugo touchée.

### Ajouté

- **R5a H1 : `.wrapper` dans `.lowdit-main` n'ajoute plus de gouttière.** `compositions.css` : propriété locale `--lowdit-wrapper-gutter` (défaut `--lowdit-page-gutter`, `0px` sous `.lowdit-main`). Avant : la gouttière était posée deux fois (coque et wrapper), le titre était décalé de 17 px à 390 et de 33 px à 1280 par rapport au logo sur les accueils de sligo, resugo, repogo et sur des pages fromago. Migrer : rien ; un module qui compensait ce retrait par une marge négative ou un `padding` doit le retirer.
- **R5a K1 : règles mortes de `catalog-card` retirées** (`.lowdit-featured-book__cover .catalog-card__visual` dans `lowdit-shell.css`, plus aucun gabarit ne l'émet). Migrer : rien.
- **Créneau `.lowdit-search` vide : il ne réserve plus de place.** `lowdit-shell.css` : `.lowdit-search:empty { display: none }`. Sans JS ni index Pagefind, la navigation reste alignée à droite (avant : 16 rem vides). Un module qui met un contenu serveur dans le créneau le garde visible. Migrer : rien.
- **R5a K1e : contrat à cinq emplacements pour la carte avec visuel.** `catalog/card` (forme `lowdit`) rend un seul texte par carte (la description, à défaut le résumé) au lieu de deux paragraphes proches ; le texte de tuile est en `type-sm`, 4 lignes au plus. Hauteur d'une carte minigo : 379 px (567 avant). **Migrer** : rien.
- **R5a K1d : motifs de visuel valables hors carte, grille de tuiles, galerie par module.** `components/card-visual.css` : les motifs `[data-visual]` ne dépendent plus de `.lowdit-card` (couverture de rapport) ; une grille de cartes avec visuel prend colonnes de 16 rem et écart `grid-gap` (3 colonnes comme les anciennes tuiles) ; titre de tuile en `type-md`, retrait `space-4`. `catalog/section-gallery` lit `modeles.<modèle>.galerie: lowdit` dans `data/lowdit/modules/<nom>.yaml` quand aucune forme n'est passée. **Migrer** : rien (opt-in par module).
- **R5a K1c : `.lowdit-cards` lit `--lowdit-cards-min`** (défaut `20.5rem`, inchangé) : largeur minimale des colonnes, surchargeable sur la grille par un module ou un site (`--lowdit-cards-min: 16rem`). **Migrer** : rien.
- **R5a K1b : paramètre `forme` optionnel sur `catalog/card`, `catalog/card-visual` et `catalog/section-gallery`.** `forme: lowdit` produit la carte `lowdit-card` avec visuel (`[data-visual]`, sans classe `catalog-card__*`) ; `section-gallery` accepte la page ou un dict `page` + `forme`. Sans `forme`, rien ne change (autres modules inchangés : banc 0 écart). **Migrer** : le module passe `forme: lowdit` et déclare `components/card-visual` (exemple : minigo).
- **R5a K1 : la carte « avec visuel » est une forme de `lowdit-card`** (`assets/css/components/card-visual.css`, feuille de page, couche `elements`, **non chargée par défaut**). Aucune classe de variante : le premier enfant de `.lowdit-card` porte `data-visual` (motif 0 à 11), `data-overlay` ; l'accent passe par `--lowdit-card-accent`. Remplacera `catalog-card` (`catalog/styles.html`, inchangé tant que les modules ne migrent pas). **Migrer** : déclarer la feuille dans `data/lowdit/modules/<nom>.yaml` (`{ feuille: components/card-visual, couche: elements, quand: {…} }`), un module par session ; survol de la carte éditoriale (−1 px) à la place de −3 px. Écart connu : libellé en `--lowdit-type-2xl` (1,875 à 2,75 rem) au lieu de `clamp(1.75rem, 5vw, 2.5rem)`.

### Déprécié

- **M1 : la classe de modèle de page devient `model-<feuille>`** (décision du 2026-12-10, `lowdit-brand/DECISIONS.md`). `lowdit/view-body-class` pose `model-<feuille> lowdit--model-<feuille>` : l'ancienne classe est **dépréciée**, posée en double, puis retirée. Où : `<body>` de toute page ; CSS d'un site ou d'un module qui cible `.lowdit--model-*` ; `lowdit-shell.css` accepte les deux. Migrer : remplacer `.lowdit--model-x` par `.model-x` ; un module dont le CSS ne cible plus que `.model-x` exige ce kit.

### Modifié

- **R5a : un seul retrait horizontal pour l'en-tête et le contenu** (`--lowdit-shell-gutter`, `tokens/layout.css`) : `.lowdit-header__inner` porte le retrait (au lieu de `.lowdit-header`) et `.lowdit-main` le même ; logo, navigation et contenu partagent les mêmes bords (avant : 32 px de décalage à gauche comme à droite à partir de 64 rem). **Visible** : le logo et la navigation se décalent de 32 px vers l'intérieur à ≥ 64 rem, sur tous les sites (Brand et lowtus gardent leur propre en-tête). **Migrer** : un site qui règle `padding` sur `.lowdit-header` doit viser `.lowdit-header__inner`.
- **R5a K4 : titre de carte** `.lowdit-card :is(h2, h3, h4)` : un seul jeu de règles (lien étendu, focus, soulignement au survol et au focus) ; K2 : règles de la carte de la coque rangées dans `card.css`. **Migrer** : rien.
- **R3 : le contrôle de contraste de la marque couvre l'accent** (`data/lowdit/contraste.yaml`) : `accent` sur `background` et sur `surface`, et `surface` sur fond d'`accent`, au seuil du texte (4,5). Les modules lisent l'accent en texte (liens, sur-titres) et en fond de bouton ; une marque à l'accent pâle passait la construction avec du texte à 3,58. Lowdit (5,66), Terre (5,16), Ardoise (5,96) passent ; l'essai « Maraîchage » avec une rouille à 3,58 est refusé (3 erreurs). Migrer : une marque dont l'accent est trop clair doit le foncer.
- **R3 : `check-palette-use --exemptions`** (D22). Les 217 lectures de palette hors rôles sont toutes exemptées par fichier, avec maximum, nature et raison (`lowdit-univers/palette-exemptions.json`) : 167 permanentes (reveal.js importé, impression resugo), 50 « temps 2 » (thèmes de présentation de sligo, illustration resugo : ces pages ne chargent pas la marque, les ranger sur des rôles change le rendu). Toute nouvelle couleur en dur, ou tout dépassement d'un maximum, fait échouer. Migrer : rien.
- **Banc : gouttière de défilement neutralisée, pages écartées.** `scrollbar-gutter: stable` (`overgo/reset.css`) réserve 15 px quand macOS affiche des barres classiques et 0 sinon : toutes les mesures bougeaient de 15 px selon un réglage de la machine (1280 → 1265 px). Le banc neutralise la gouttière (`lib/cdp.mjs`). Nouvelle option `--exclure F` (`site|/chemin/|raison`) pour écarter une page à cause établie. Migrer : rien.
- **R3 (temps 1) : jetons `type-sm-1`, `type-sm-2`, `type-sm-3` et `radius-pill`**, et cliquet `scripts/check-litteraux.mjs` (tailles de texte et rayons littéraux ne peuvent que baisser). Les littéraux identiques du kit passent aux jetons : rendu inchangé (banc : 0 écart sur 12 sites). Migrer : rien.
- **Banc : capture figée** (`scripts/banc/banc.mjs --figer D` / `--contre D`). La bascule D18 rendait la comparaison « couches contre défaut » vide (0 par construction). Le banc enregistre les styles calculés de chaque site, puis compare le rendu courant à cette capture (sortie 1 au moindre écart). Les options `--avant`, `--apres` et `--reference` restent. Migrer : rien.
- **R2 : `check-css-layers` interdit `!important`** hors la règle de mouvement réduit de `overgo/reset.css` (4 au plus ; couche la plus basse, où un `!important` l'emporte sur toutes les couches) et les outils de debug. Rien à retirer dans le kit : les quatre restants sont voulus (accessibilité). Migrer : rien.
- **D18 : le mode `couches` devient le défaut.** `[params.lowdit] cascade` absent
  équivaut à `"couches"` : chaque feuille est rangée dans sa couche (table
  `$layers`). L'ancien mode reste disponible par `cascade = "marque"` (seule
  la couche `marque`), **déprécié**, retiré à une version mineure suivante
  (`docs/TAGS-MODULES-HUGO.md`). Mesure : banc kit avant/après sur 12 sites,
  0 écart. Migrer : rien, sauf un site qui veut garder l'ancien rendu :
  `cascade = "marque"` dans `[params.lowdit]`.
- **R2 : `catalog/styles` rangé en couche `modeles` en mode `couches`.** Le `<style>` en ligne n'est dans
  aucune couche et battait les feuilles de modèle et de site (cartes de sligo, de lowdit-site). En mode
  `couches` il est enveloppé dans `@layer modeles` ; en rendu par défaut il reste identique (aucun
  changement pour les sites sans `cascade = "couches"`). Partial et API inchangés ; la sortie en feuille
  déclarée reste à faire (dépréciation prévue). Même correctif pour `.doc-body :is(h2, h3)` : exclu du
  premier enfant, que la prose du kit met à 0. Banc `couches` : sligo 39 → 0.
- **Banc : le relevé attend que la page se stabilise** (`scripts/banc/style-snapshot.mjs`) : un script différé (pedago.js) déplaçait `main` après le chargement et faisait varier pedago de 0 à 3 écarts d'une mesure à l'autre. Trois relevés identiques de suite (60 ms), 2 s au plus. Mesure : même état comparé à lui-même, 3 fois : 0 écart (2 avant). Coût : banc 185 s → 263 s. Migrer : rien.
- **`doc-body` passe en couche `compositions`** (était `modeles`) : sa règle
  `min-width: 0` battait `.with-sidebar > :last-child { min-inline-size: 100% }`
  en mode `couches` (colonne écrasée à 390 px, cause 1 de docs/CSS.md). Rendu par
  défaut inchangé. Banc `couches` : 976 → 452 écarts (Brand 553 → 141, fromago
  22 → 0, repogo 10 → 0, minigo 63 → 42, sligo 141 → 131). Migrer : rien.
- **R2 (D21) : `product-doc` et `zones` quittent le groupe « shell ».** La base
  générique `.doc-body` (largeur, tableaux, rythme des titres) passe dans la
  feuille `doc-body.css` (même couche `modeles`, même place). `product-doc`
  est une feuille de page du kit (`layouts: [product]`) ; Brand, repogo et
  lowdit-site la déclarent chacun ; `zones` est déclarée par Brand seul.
  Les feuilles déclarées sans `quand` passent désormais **avant** `utils`
  (dernière du groupe), et une feuille déjà déclarée sur toute page n'est pas
  reposée par un `quand`. Mesure : fromago production 71 → 65 Ko mesurés (plafond 71 maintenu, D21), banc
  kit avant/après sur 12 sites : 0 écart. Migrer : un module qui pose
  `.doc-nav` ou `.lowdit-product` déclare `product-doc` dans son
  `data/lowdit/modules/<nom>.yaml`.

### Retiré

- **Règle `.repogo-toc` retirée** de `lowdit-shell.css` (dépréciée le
  2026-12-02) : repogo l'a reprise à l'identique dans sa feuille déclarée
  `repogo/lecture` (fil 4a, repogo `4c1a349`). Aucun rendu concerné.
  Migrer : rien (repogo à jour).
- **Contrat** : `lowdit/view-styles` et `lowdit/resolve-view` ne citent plus
  sligo parmi leurs utilisateurs (sligo ne s'en sert plus depuis `46c820c`) ;
  ponts gardés pour lowtus seul.
- **Règle `.site-logo` retirée** de `lowdit-shell.css` (dépréciée le
  2026-12-02) : plus aucun gabarit ne la pose (les en-têtes propres de
  sligo, fromago et resugo ont disparu ; vérifié sur tout l'univers).
  Migrer : en-tête du kit (`.lowdit-logo`).

### Changé

- **Documents autonomes : feuilles assemblées** (`lowdit/document-feuilles`,
  nouveau partial interne `lowdit/document-assemble`). Quoi : les feuilles
  consécutives d'un document sans `media`, `pagedjs: false` ni `apres-build`
  sont servies en une feuille `css/lowdit-document-<empreinte>.css` au lieu
  d'un lien chacune (deck sligo : 5 liens → 1 ; rapport repogo : 2).
  Où : un site qui ciblait l'adresse d'une feuille de document, ou une
  feuille de document dont une `url()` est relative (elle se résout
  maintenant depuis `css/`). Migrer : chemins absolus dans les `url()`.

### Ajouté

- **`scripts/check-coque.mjs`** : vérifie sur un ou plusieurs sites construits
  que la coque est présente (`lang` sur `<html>`, `<title>` non vide, premier
  lien de `<body>` vers un `id` existant, un seul `<main>`), sur les pages
  dont `<body>` porte `lowdit lowdit--*` ; les autres sont comptées, nommées,
  non contrôlées. Présence seulement. Sortie 0/1/2, `--json F`. Test :
  `scripts/check-coque.test.mjs`. Migrer : rien.

- **Feuilles hors de la coque** (fil 2d), dans le même mécanisme
  (`data/lowdit/modules/<nom>.yaml`, `feuilles[]`) :
  - **documents autonomes** : partial public `lowdit/document-feuilles`
    (`dict "page" . "document" <nom|liste> "marque" true`), appelé dans le
    `<head>` d'une page HTML complète hors `baseof` ; sert les entrées qui
    portent `document:`, un lien par feuille, jamais en `@layer`, dans
    l'ordre des couches puis de déclaration ; `"marque" true` pose d'abord
    la base de marque (polices, marque, rythme, jetons) ;
  - **feuilles d'un format de sortie** : condition `quand.formats`, clés
    `media` et `pagedjs: false` (`data-pagedjs-ignore`), liens à part ;
  - **feuille écrite après le build** : `apres-build: <chemin>` (lien, ni
    empreinte ni couche ; cas Pagefind) ;
  - conditions `quand.params` et `quand.site` (chemin pointé), clé
    `optionnelle` (ressource absente = feuille omise).
  Partial interne `lowdit/feuilles-liens`. Contrat :
  `modules.keys`, `modules.feuilles` ; `check-public-api` vérifie que les
  conditions du contrat sont celles du code. Démonstration :
  `exampleSite/` du kit. Où : `docs/CSS.md`, « Feuilles de page » et
  « Documents autonomes ». Migrer : un `<link>` ou `<style>` d'un document
  (resugo `resume/main.html`, sligo `presentation/main.html`, repogo
  `print/main.html`) ou le `<link>` Pagefind de minigo se déclare ici ;
  aucun changement pour qui ne déclare rien.
- **Feuilles de page déclarées en données** (`data/lowdit/modules/<nom>.yaml`,
  `feuilles[]`) : une entrée avec `quand` (`sections`, `accueil`, `layouts`,
  `types`, `contenu`, `demande`) n'est chargée que sur les pages qui
  remplissent toutes ses conditions ; une entrée avec `partial` est une
  feuille **générée** (le partial reçoit la page et rend une ressource ou du
  CSS). Rangées dans leur `couche` comme les autres, assemblées en une
  feuille `css/lowdit-feuilles-<empreinte>.css` posée après la feuille
  « page » (`_default/baseof`), absente des pages sans feuille de page.
  Contrôles au build : condition inconnue, feuille introuvable. Partial
  interne `lowdit/feuille-quand`. Où : `docs/CSS.md`, « Feuilles de page ».
  Migrer : une feuille chargée par un `<link>` ou un `<style>` dans un
  gabarit se déclare ici (Brand : `syntax`, zones, `laboratoire`,
  `affiche-variables` ; modules : leurs feuilles propres).
- **Banc des écarts de cascade versionné** (`scripts/banc/banc.mjs`,
  `style-snapshot.mjs`, `lib/cdp.mjs`, sans dépendance) : deux builds de
  production par site (défaut / `couches`, ou deux états du kit par
  `--avant`/`--apres`), styles calculés à 390 et 1280 px, écarts distincts
  en JSON ; `--reference` échoue sur un écart nouveau. Le banc ne connaît
  aucun site : la liste vient de l'appelant. Où : `docs/CSS.md`, « Banc ».
- **Contrôle des frontières d'un dépôt** (`scripts/check-frontieres.mjs`,
  règles F1–F5, F7) sur la cascade calculée par Hugo
  (`HUGO_MODULE_WORKSPACE=off`, modules `follow` comme la CI ou `pinned`),
  sortie JSON à clés stables ; appelé par le workflow `hugo-pages`
  (rapport, non bloquant). Déclaration `masque:` dans
  `data/lowdit/modules/<nom>.yaml` pour un gabarit remplacé. Où :
  `docs/FRONTIERES.md`.
- **Règle F8 des frontières** (`scripts/check-frontieres.mjs`) : un
  `require github.com/lowdit/*` dans le `go.mod` d'un dépôt ou de son
  exampleSite est une violation (version figée ; nos dépôts suivent la
  dernière). Clé `F8|<go.mod>|<module>`. Migrer : retirer le `require`,
  garder le `replace` sur soi-même, ignorer `go.sum`. Sortie JSON écrite de
  façon synchrone (elle était tronquée dans un tube sous macOS).
- **Réglages CSS publics** dans le contrat (`contract/api.json`,
  `variables`) : `--lowdit-main-max`, `--lowdit-composition-columns`,
  `-border`, `-media-ratio`, `-radius` (lus avec repli, posés par un module
  ou un site) ; `check-public-api` vérifie qu'ils sont encore lus.
- `scripts/lib/yaml-mini.mjs` : lecteur YAML sans dépendance pour les
  données de l'univers.

- **Régions exposées** (K6, D4) : `en-tete`, `ouverture`, `corps`, `marge`,
  `liste`, `pied`. Chaque région est un registre
  (`[params.lowdit.hooks.<région>]`, rendu par `lowdit/region`, liste unique
  `lowdit/regions`) posé par `baseof` (`en-tete` = accroche `header`,
  `pied` = accroche `footer`, inchangées) et par `_default/single` et
  `_default/list` (`ouverture`, `corps`, `marge`, `liste`). Vide, une région
  ne rend rien : HTML et styles calculés de 12 sites identiques avant/après.
  La méta de page s'inscrit dans `ouverture`. Migrer : remplir une région par
  sa config plutôt que recopier `single.html`.
- **Inscription des modules par données** (K7) :
  `data/lowdit/modules/<nom>.yaml` dans chaque module (`nom`, `regions`,
  `modeles.<m>.feuille|couche|accueil`, `feuilles[]`), lu et contrôlé par
  `lowdit/modules` (nom = fichier, régions et couches connues) ; `lowdit/model`
  donne la définition du modèle actif (donnée du module, puis
  `[params.lowdit.models.<m>]` du site, qui l'emporte). La couche de la
  feuille d'un modèle se déclare (`couche`, défaut `modeles`).
- **Cibles d'ancre** : `scroll-margin-block-start` sur `:where([id])` (couche
  `base`), jeton `--lowdit-anchor-offset` (5rem, en-tête collant).
- **Couches CSS déclarées** (`@layer reset, marque, base, compositions,
  elements, patterns, modeles, site;`, en tête de la feuille « base ») ; le
  kit range chaque feuille dans sa couche à l'assemblage
  (`lowdit/css-sheets`), dans la feuille assemblée seulement (les liens
  séparés de `view-tokens`, `overgo`, `view-styles`, encore appelés par
  lowtus, gardent leurs adresses et restent hors couche). Par défaut seule
  `marque` est appliquée (aucun changement de rendu : CSS et HTML de 12 sites
  × 2 environnements comparés avant/après, seules différences l'enveloppe
  `@layer marque` et les 3 `!important` de `tokens/motion.css`) ;
  `[params.lowdit] cascade = "couches"` applique toute la table. Où : `docs/CSS.md`, « Couches CSS ». Migrer : rien.
- **Contrat d'API : couches et régions** (`contract/api.json`, `layers`,
  `regions`, `bridges` ; `docs/CSS.md` §6). Couches : ordre, couche de chaque
  feuille, feuilles à sortir. Régions : `en-tete`, `ouverture`, `corps`,
  `marge`, `liste`, `pied` (GRAMMAIRE de Brand), **à venir v1** : la coque
  n'expose aujourd'hui que l'accroche `header`, les blocs `main` et `footer`.
  `scripts/check-public-api.mjs` vérifie l'ordre des couches contre
  l'assemblage, la table, et la présence des ponts au CHANGELOG. Migrer : rien.
- **Table des couches complétée** (`lowdit/css-sheets`) : `mermaid` →
  `elements`, `components/quiz-drill` → `patterns`,
  `views/status-observatory` → `modeles` ; une feuille déclarée par un module
  sans `couche` prend celle de la table. `docs/CSS.md` : couche de chaque
  feuille, mesure du défaut `couches` (écarts sur 10 sites sur 12, causes par
  propriétaire), feuilles « à sortir » avec leur cible. Le défaut reste
  `marque`. Migrer : rien.
- **Inscription d'un module par donnée** : `data/lowdit/modules/<nom>.yaml`
  (`modeles.<nom>.feuille`, `feuilles[]` avec `couche`). `[params.lowdit.
  models] sheet` reste lu en premier. Migrer : rien (R2b).

- **Une feuille par couche** : la coque charge deux feuilles assemblées
  (`lowdit/css-bundle`, `resources.Concat` + minification + empreinte) au lieu
  de 22 à 26 liens : « base » (polices → jetons → overgo → compositions) et
  « page » (system → modèle → coque et composants → feuilles du site). Ordre
  de la cascade inchangé (vérifié règle par règle sur 12 sites), 30 % de
  poids en moins. Liste unique : `lowdit/css-sheets`. Budget par page :
  `scripts/check-css-budget.mjs` + `scripts/css-budget.json` (cible 60 Ko,
  plafonds par site qui ne font que baisser).
- **Logo et favicons Lowdit** dans le kit (`assets/logos/lowdit.png`,
  `assets/favicons/lowdit/`) : identité de la marque par défaut. Fabriqués par
  Brand, vérifiés par `lowdit-brand/scripts/check-logos.mjs`. Un site les
  active par `[params.lowdit] logo = "logos/lowdit.png"`, `faviconDir =
  "favicons/lowdit"` ; un site qui fournit le même chemin les remplace.
- **Rendu Markdown commun** (`_default/_markup/render-link.html`,
  `render-image.html`) : un lien interne vers une page est résolu vers son
  adresse HTML dans la langue de la page ; une image devient une image
  adaptative (`lowdit/image`) avec légende si le Markdown a un titre. Pas
  d'`aria-label` sur les liens, pas d'ouverture forcée dans un nouvel onglet.
  Remplace les copies de sligo et fromago.
- Partials `lowdit/image`, `lowdit/image-background`, `lowdit/typo-fr`
  (typographie française) et `components/previous-next` (repris de Brand :
  le kit portait déjà sa feuille `lowdit-prev-next`).
- **Points d'accroche = registres.** `lowdit/hooks/{head,header,footer,body-end}`
  appellent les partials inscrits dans `[params.lowdit.hooks.<point>]`
  (`head`, `header`, `footer`, `bodyEnd`) : `nom = "partial.html"`. Hugo
  fusionne ces tables : plusieurs modules et le site occupent la même
  accroche sans recopier de fichier. Nouveau point `footer` (contenu par
  défaut du bloc `footer`).
- **`[params.lowdit] styles`** : feuilles du site chargées après celles du kit
  (défaut `["site-overrides"]`).
- **Menu replié sur petit écran** (≤ 48rem) : bouton `nav-toggle` dans
  l'en-tête, `js/nav-toggle.js`, styles dans `components/navigation.css`.
  Amélioration progressive : sans JS, la navigation reste visible. Libellé
  `nav-menu`.
- Contrôle `scripts/check-cascade-baseof.mjs` (venu de Brand).
- **Décliner une marque par un seul fichier : `assets/css/marque.css`** du
  site (absent du kit), chargé juste après les jetons. Rôles nouveaux :
  `--lowdit-color-text-subtle`, `-accent`, `-highlight`, `-brand`, `-line`,
  `-line-strong` (valeurs Lowdit inchangées). Voir README « Décliner une
  marque ».
- **Un modèle, un mot : `[params.lowdit] model`.** Le module qui sert un
  modèle le déclare dans sa config : `[params.lowdit.models.<nom>]` avec
  `home` (accueil, facultatif) et `sheet` (feuille `css/views/`, facultatif).
  Hugo fusionne ces tables : plusieurs modules complètent le même modèle.
  Partial `lowdit/resolve-model` (nom du modèle) ; `lowdit/resolve-view`
  renvoie la feuille du modèle.
- **Gabarit de base** `_default/baseof.html` : la coque commune (tête,
  en-tête, navigation, contenu, débogage). Blocs `title`, `head`, `main`,
  `footer`, `script`.
- **Points d'accroche** vides `lowdit/hooks/{head,header,body-end}` : un module
  les redéfinit au lieu de réécrire le gabarit.
- **Replis** `_default/single`, `_default/list`, `_default/single.product`,
  `section/installation` : un module seul reste navigable ; une rubrique
  `layout: gallery` affiche la galerie de catalogue.
- `lowdit/main-nav` (venu de minigo) : rubrique courante marquée
  `aria-current` sur ses sous-pages ; `id="main-nav"`.
- `lowdit/display-flags` : surcharge par page ou rubrique (front matter
  `lowdit:`), contexte page ou dict.
- `lowdit/deprecated` : annonce d'une dépréciation au build (`warnidf`).
- `i18n/` : libellés de la coque (lien d'évitement, liens d'export).
- `assets/js/` (Mermaid, css-doodle, outils de débogage) et shortcodes
  `mermaid`, `css-doodle`, venus de minigo : `lowdit/diagrams` et
  `debug/*` les appelaient déjà ; sans minigo, aucun schéma ne se dessinait.
- Contrat `contract/api.json` et contrôle `scripts/check-public-api.mjs`.
- **Page introuvable** `404.html` commune (libellés `404-*`) : les modules
  n'en fournissent plus chacun une.

### Cassé

- **La marque devient une donnée** : `data/lowdit/marque.yaml` (schéma
  `lowdit-marque/1`, `docs/MARQUE.md`) remplace `assets/css/marque.css` et
  `assets/css/rythme.css`, retirés. Le kit génère la feuille à la construction
  (`lowdit/marque-css`) et mesure les contrastes des rôles
  (`data/lowdit/contraste.yaml`, échec de construction sous le seuil) ;
  `scripts/check-contrast.mjs` et `contrast-pairs.mjs` sont retirés. Les 41
  entrées de palette qu'aucun rôle ne lisait (gammes `color-mix`, alias) sont
  retirées. Où : un site qui fournissait `assets/css/marque.css` ou
  `rythme.css`, ou qui lisait une gamme (`--lowdit-night-200`…). Migrer :
  écrire `data/marque.yaml` avec seulement ce qui change ; lire des rôles.
  Rôles et rythme effectifs inchangés sur nos 12 sites.
- **Le rythme rejoint la marque** : `assets/css/rythme.css` porte les valeurs
  brutes (échelle typographique, mesure, unité d'espacement, gouttières,
  rayons, interlignage, approche, courbes et durées). `tokens/*` ne garde que
  les jetons dérivés. `tokens/typography.css` est retiré (contenu passé dans
  `rythme.css`). Où : un site qui remplaçait `tokens/typography.css` ou
  redéclarait ces valeurs dans `tokens/layout.css` / `motion.css`. Migrer :
  fournir `assets/css/rythme.css` au même chemin. Valeurs inchangées.
- **Vocabulaire retiré** (`lowdit-brand/docs/GRAMMAIRE.md`) :
  - classe de modèle `lowdit--view-<feuille>` → `lowdit--model-<feuille>` sur `<body>` ;
  - régions `.zone-slots` / `.zone-slot` → `.lowdit-regions` / `.lowdit-region`
    (`zones.css`), région `--spotlight` → `--band` ;
  - jeton `--lowdit-font-premium` retiré : `--lowdit-font-expressive` porte la valeur.
  Où : CSS d'un site qui cible ces classes ou ce jeton. Pas d'erreur au build :
  le style ne s'applique plus. Migrer : renommer à l'identique.
  Le pont `siteProfile` / `view` de `resolve-model` et `resolve-view` reste pour
  lowtus seul (gelé) ; nos autres sites écrivent `model`
  (`bin/lint-hugo-variations.py`). `charte-premium.css` garde son nom tant que
  lowtus le charge par son nom.
- **La marque Lowdit tient dans un seul fichier, `assets/css/marque.css`**
  (ex-`tokens/colors.css`, plus les familles de polices venues de
  `tokens/typography.css`). Une autre marque **remplace** ce fichier au même
  chemin et déclare tous les rôles. `tokens/elevation.css` lit des rôles, plus
  la palette. Où : tout site qui fournissait `tokens/colors.css` (aucun
  aujourd'hui) ou un `marque.css` partiel. Migrer : copier `marque.css` du kit
  et changer les valeurs.
- **Préréglages retirés** : clés `theme` et `surface`, `data/lowdit-theme-presets.yaml`,
  partials `lowdit/theme-vars` et `lowdit/body-data-attrs` (attributs
  `data-surface`, `data-theme-preset` du `<body>`, lus par aucune feuille).
  Ils redéclaraient des rôles hors de la marque et lisaient des variables
  jamais déclarées (`--lowdit-color-white|cream|night`). Où : seul Brand les
  réglait. Migrer : supprimer les lignes ; une variante de marque = un
  `marque.css`.
- **Clé `homeLayout` retirée** (et l'attribut `data-home-layout` du `<body>`) :
  seul Brand la réglait, sur sa valeur par défaut, et aucune feuille ne la
  lisait. Où : config des sites. Migrer : supprimer la ligne.
- **Alias retirés** : `static/assets/css/lowdit-colors.css`, `assets/css/minigo.css`,
  `static/assets/css/minigo.css`, et le partial `lowdit/design-system` (appelé
  par aucun site). Où : tout gabarit qui chargeait ces noms. Migrer :
  `lowdit-colors.css` → `tokens/colors.css` ; `minigo.css` → `lowdit-shell.css` ;
  `design-system` → la tête du kit (`lowdit/head.html`).
- **Une seule couche de couleur** (`tokens/colors.css`) : palette + rôles
  `--lowdit-color-*`, chacun déclaré une fois. Retirés : `--lowdit-role-*`,
  `--lowdit-charte-*`, `--lowdit-surface-*`, `--lowdit-border-subtle|strong`,
  `--lowdit-muted`, `--lowdit-color-border`, `--lowdit-color-border-component`,
  le thème sombre (`data-theme`, jamais activé). Les vues ne redéclarent plus
  de rôle (`--view-accent`, `--view-surface-page`, `--catalog-accent` de vue).
  Où : tout site ou module qui lisait ces noms. Migrer : `border-subtle` →
  `--lowdit-color-line` ; `border-strong` → `line-strong` ;
  `color-border-component` → `line-control` ; `muted` → `text-subtle` ;
  `surface-page` → `color-background` ; `surface-raised` → `color-surface` ;
  `charte-accent` → `color-brand` ; `charte-gradient` → `color-signature` ;
  `charte-shadow` → `--lowdit-shadow-signature` ; `role-status-<s>-text|border`
  → `--lowdit-color-<s>` / `-line` ; `role-accent-repogo-text` →
  `color-link-hover`. Contrôle : `bin/check-color-roles.mjs`.

- **Ordre des feuilles** : `product-doc` → `charte-premium` → `zones` →
  `utils` (les utilitaires en dernier, ITCSS), puis les feuilles du site.
  Où : un site qui comptait sur l'ancien ordre. Migrer : rien en général ;
  sinon, augmenter la spécificité dans la feuille du site.
- **`.lowdit-main` a une marge haute par défaut** (`--lowdit-space-5`) : le
  contenu ne touche plus l'en-tête. Un modèle la règle (ex. publisher).
- **Galerie de rubrique** (`catalog/section-gallery`) : titres de cartes en
  `h2` (plus de saut de niveau), `aria-label` sur la grille ; tri et résumé
  réglables par le modèle (`gallerySort = "date"`, `gallerySummary = false`).
- **Les feuilles du kit lisent des rôles, plus la palette** (`--lowdit-night`,
  `--lowdit-violet`… ne sont plus lus hors `tokens/`). Même rendu pour
  Lowdit. Les familles de polices (`--lowdit-font-*`) passent
  d'`overgo/prose.css` à `tokens/typography.css`, et la signature
  `--lowdit-charte-*` de `charte-premium.css` à `tokens/colors.css`.
  Où : un site qui redéfinissait `--lowdit-font-*` en comptant sur l'ordre
  d'`overgo/prose.css`. Migrer : les redéfinir dans `assets/css/marque.css`.
- **Les jetons sont servis par `resources.Get`** (`/css/tokens/*.css`) et non
  plus par leur copie publiée `assets/css/lowdit-colors.css` et
  `assets/css/tokens/*` : un site peut remplacer un fichier de jetons par le
  même chemin. Les anciens chemins publiés restent (alias), plus liés par le
  kit.
- **`components/quiz-drill.css` n'est plus chargé sur toutes les pages** : il
  l'est par quizago (et les fiches Brand qui le montrent).
  Où : un site qui affiche `.lowdit-quiz-*` sans quizago.
  Migrer : `<link>` vers `css/components/quiz-drill.css` dans le bloc `head`.
- **Les feuilles de vue quittent le kit** et rejoignent le module qui sert le
  modèle, au même chemin (`assets/css/views/<nom>.css`) : `publisher` →
  repogo, `cv-vitrine` → resugo, `deck-studio` → sligo, `drill` → quizago,
  `inquiry` → fromago, `thinktank` et `catalog` → minigo, `lowdit-home` →
  Brand. Leurs règles de `charte-premium.css` et `components/forms.css` les
  ont suivies. Rien à faire pour un site qui importe le module du modèle.
  Où : un site qui règle `view` (ou `siteProfile`) sur un modèle **sans**
  importer son module : la feuille n'est plus liée (plus de repli sur
  `catalog`, plus de lien cassé).
  Migrer : importer le module (ex. repogo pour `publisher`) ou `view = "none"`.
  Effet de bord : un site ne publie plus les neuf feuilles de vue, seulement
  celle de son modèle.
- **`lowdit/render-home` et `lowdit/home-hub-shell` retirés du kit.** Routeur
  d'accueil propre au site Brand, il y a été déplacé.
  Où : un site qui appelle `partial "lowdit/render-home.html"`.
  Migrer : copier les deux partials dans le site (`layouts/_partials/lowdit/`).
- **`lowdit/hub-shell` retiré du kit.** Seul le site Brand l'utilisait (et il
  appelait `product/breadcrumb`, propre à Brand) : déplacé dans Brand.
  Où : un site qui appelle `partial "lowdit/hub-shell.html"`.
  Migrer : copier le partial depuis `lowdit-brand/layouts/_partials/lowdit/`.
- **Logo et favicons sans valeur par défaut.** Le kit ne suppose plus
  `logos/minigo.png` ni `favicons/minigo`.
  Où : un site qui importe le kit **sans** minigo et sans régler ces clés
  (avec minigo : aucun changement, minigo fournit ses valeurs par défaut).
  Migrer : `[params.lowdit] logo = "logos/<nom>.png"` et
  `faviconDir = "favicons/<nom>"`.

### Déprécié

- **Feuilles de module dans le kit** (`contract/api.json`,
  `layers.deprecatedSheets`, en-tête « DÉPRÉCIÉ » dans chaque fichier) :
  `components/quiz-drill` → le module du modèle `drill` ; `product-doc` →
  Brand (vue « doc ») et gabarit de base pour les pages Installation ;
  `zones` → régions de la coque, `.hub-shell`/`.content-hero` à Brand ;
  `views/status-observatory` → l'observatoire. Toujours servies ; retirées
  par le fil qui les reprend, au plus tard en v1.0.0. Migrer : déclarer sa
  feuille (`feuilles:`) dans son propre dépôt.
- **Règles de module dans `lowdit-shell.css`** (`layers.deprecatedRules`) :
  `.repogo-toc` (sommaire d'un module) et `.site-logo` (lien de marque des
  en-têtes propres de trois modules). Migrer : feuille du module, ou en-tête
  du kit (`.lowdit-logo`).
- **`charte-premium.css`** : fichier vide gardé comme pont (lowtus le charge
  par son nom) ; retiré avec la reprise de lowtus.

- **Ponts `view-*` et `resolve-view`** (pont lowtus) : partials
  `lowdit/view-tokens`, `lowdit/overgo`, `lowdit/view-styles` (liens
  séparés) → la feuille assemblée `lowdit/css-bundle`, posée par
  `_default/baseof` ; `lowdit/view-body-class` → la classe
  `lowdit--model-<feuille>` posée par `_default/baseof` ;
  `lowdit/resolve-view` → `lowdit/resolve-model`, feuille déclarée dans
  `data/lowdit/modules/<nom>.yaml`. Sans warning pour l'instant (lowtus,
  gelé, les appelle : un warning ferait échouer son build dans
  `test-all.sh`) ; warning à la reprise de lowtus, retrait en v1.0.0. Liste :
  `contract/api.json`, `bridges`. Où : lowtus (`baseof`), sligo
  (`home/slides-showcase`), lowdit-site (copie de `view-body-class`).
  Migrer : utiliser `_default/baseof` du kit (blocs et accroches) au lieu de
  ces partials.

- **`HUGO_ENV=dev` pour activer les outils de test** (panneau debug,
  checka11y, aide au test) → `HUGO_LOWDIT_DEBUG=1` ou `[params.lowdit] debug
  = true`. Marche encore, avec le warning `lowdit-hugo-env-dev` ; retrait en
  v0.4.0 (ce sera alors « Cassé » : `HUGO_ENV=dev` n'affichera plus rien).
  Où : `_default/baseof.html` ; toute commande ou doc qui lance
  `HUGO_ENV=dev hugo server`. Migrer : remplacer `HUGO_ENV=dev` par
  `HUGO_LOWDIT_DEBUG=1`.

- **`[params.lowdit] siteProfile` et `view`** → `model`. Ils marchent comme
  avant (même rendu) ; le warning sera activé quand tous les sites Lowdit
  auront migré. Correspondance : `hub`/`library` → `hub`, `ds-showroom` →
  `showroom`, `presentations` → `decks`, `cv`, `publisher`, `inquiry`,
  `catalog` inchangés. Une combinaison libre (ex. accueil `hub` + feuille
  `publisher`) se déclare comme un modèle du site :
  `[params.lowdit.models.<nom>] home = "…" sheet = "…"`.
- **`[params.lowdit] skin`** → `view`. Warning `lowdit-params-skin` ;
  retrait en v0.4.0.

### Corrigé

- **Charte de la coque fondue dans ses composants** : en-tête collant et
  flouté, logo encadré, hero « signature » (panneau et barre au dégradé de
  marque) dans `lowdit-shell.css` ; intensité des orbes du fond (0,3) dans
  `lowdit-system.css` ; la règle « carte sans mouvement réduit » était un
  doublon de `components/card.css`. `charte-premium` n'est plus assemblée.
  `product-doc.css` : `.lowdit-product .content-hero` ne vise plus un hero
  « signature » (`:where()`, spécificité inchangée) — en mode défaut ses
  marges y étaient déjà écrasées par la charte, désormais placée avant lui.
  Banc, kit avant/après, 12 sites : mode défaut identique ; mode `couches`,
  le hero des pages Installation (5 modules) rejoint le rendu par défaut
  (écarts en moins, aucun en plus).
  Les choix variables (en-tête collant, barre du hero…) sont listés pour la
  marque : `docs/CSS.md`, « Charte de la coque ».
- `mermaid.css` passe aux rôles : `--lowdit-color-text`,
  `--lowdit-color-surface`, `--lowdit-radius-sm` au lieu de `black`,
  `#ffffff`, `4px` ; `var(--baseline, 1.5em)` (jamais définie) devient
  `1.5em`. Longueurs inchangées.
- CI `hugo-pages` (`scripts/ci/hugo-pages-build.sh`), mode `follow` : la
  résolution des modules va jusqu'au point fixe ; un module amené par un
  autre (un site → son module → le kit) suit aussi sa branche par défaut au
  lieu de garder le vieux tag du go.mod intermédiaire (le kit restait en
  v0.1.0 pour un site qui n'importe que minigo).

- `mermaid.css` : `!important` retiré (`.mermaid.meetings text:not(#lowdit)`,
  même effet ; classe utilisée par aucun site). Plus aucun `!important` dans
  le kit hors `overgo/reset` (mouvement réduit) et `checka11y` (debug).
- `tokens/motion.css` : trois `!important` retirés (doublon de
  `overgo/reset`, mouvement réduit inchangé).
- **`docs/ICONES.md` rendu à Brand** : le système d'icônes n'a jamais été dans
  le kit (la doc l'affirmait) ; il vit dans la zone Composants de Brand, seul
  usage. Il rejoindra le kit quand un second site s'en servira.
- **Échelle typographique déclarée deux fois** : `overgo/elements.css`
  redéclarait `--lowdit-type-*` et `--lowdit-measure` après `rythme.css`, et
  l'emportait : une marque qui changeait son échelle était écrasée. Retiré ;
  `rythme.css` porte la mesure effective (`68ch`, le `clamp()` n'a jamais
  été appliqué). Rendu inchangé.

- Schémas Mermaid rendus sur un site sans minigo (le script manquait).
- `<body>` n'affiche plus `ZgotmplZ` quand aucun attribut `data-*` n'est
  réglé (`safeHTMLAttr`).

## v0.1.0 — 2026-11-25

Première version : jetons, couche Overgo (reset, éléments, prose),
compositions, composants, vues, coque CSS, polices ; partials de tête, de
coque, de composants, de catalogue et de débogage. Extrait de `lowdit-brand`
(`1f11366`) et de `minigo` (`1fcd9ad`).
