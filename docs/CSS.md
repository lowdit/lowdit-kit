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
| Coque, composants, base documentaire, utilitaires | `lowdit-shell.css`, `components/*.css`, `doc-body.css`, `utils.css` (puis les feuilles déclarées sans `quand`, avant `utils`) | `_default/baseof.html` |
| Site | `[params.lowdit] styles` (défaut `site-overrides`) | `_default/baseof.html` |
| Feuilles de page | déclarées par un module ou un site, avec conditions (§1, « Feuilles de page ») | `_default/baseof.html`, après la feuille « page » |

La liste et l'ordre vivent dans `layouts/_partials/lowdit/css-sheets.html`.
La coque ne lie pas ces fichiers un à un : `lowdit/css-bundle` les assemble
(`resources.Concat`, minifiées, empreinte) en **deux feuilles** — « base »
(polices → marque → rythme → jetons → overgo → compositions) dans
`lowdit/head.html`, puis « page » (system → modèle → coque, composants,
documentation, zones, utilitaires → feuilles du site) après les accroches
`head`, et, sur les pages qui en ont, une troisième : les **feuilles de
page** (ci-dessous). Entre les deux : les accroches (Pagefind, coloration du code…) ;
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

| Couche | Feuilles du kit (table `$layers`, d'après LOWDIT-CASCADE §5.1) |
| --- | --- |
| `reset` | `overgo/reset` |
| `marque` | `fonts`, marque et rythme générés, `tokens/*` |
| `base` | `overgo/elements`, `overgo/prose` |
| `compositions` | `compositions` |
| `elements` | `lowdit-system` (surfaces et sur-titre : ne porte plus de jeton), `components/forms`, `buttons`, `card` ; `mermaid` (chargé à la demande) |
| `patterns` | `lowdit-shell` (dont la charte de la coque), `components/navigation`, `accordion`, `disclosure` ; `components/quiz-drill` (déprécié, ci-dessous) |
| `modeles` | `views/<modèle>` (feuille du modèle) ; `product-doc`, `zones`, `views/status-observatory` (dépréciés) ; feuilles déclarées par un module (défaut) |
| `site` | `utils`, feuilles du site (`[params.lowdit] styles`) |
| hors cascade | `checka11y`, `debug`, `debug-test-assist` : outils de test, jamais dans le chargement normal ; `charte-premium` (pont vide, chargé par son nom par lowtus) |

Une feuille déclarée par un module (`feuilles[]`) sans `couche` prend celle
de la table, sinon `modeles`. Seule la feuille assemblée est enveloppée : les
liens séparés (`view-tokens`, `overgo`, `view-styles`, pont lowtus) restent
hors couche et gardent leurs adresses.

**Cibles d'ancre** : `:where([id]) { scroll-margin-block-start:
var(--lowdit-anchor-offset) }` (couche `base`, `overgo/elements`) ; le
jeton (`tokens/layout`) est **responsive** — 5rem, 7rem sous 48rem
(l'en-tête wrappe). C2 — 2026-12-04.

**État (2026-12-08, D18)** : par défaut toute la table est appliquée, chaque
feuille dans sa couche. `[params.lowdit] cascade = "marque"` garde l'ancien
mode (seule la couche `marque`, le reste hors couche) ; il est déprécié et
sera retiré selon `docs/TAGS-MODULES-HUGO.md`.

Mesure du passage au défaut `couches` (styles calculés, outil
`lowdit-brand/scripts/ui-check/style-snapshot.mjs`, 353 pages des 12 sites de
`test-all.sh` en production, 390 et 1280 px, 32 propriétés par élément
visible) : identique sur lowtus et quizago ; écarts sur les 10 autres
(écarts distincts : Brand 557, sligo 156, lowdit-site 68, minigo 65,
accessibility-courses 52, fromago 35, resugo 29, repogo 26, pedago 1,
work-maraichage 1). Mesure reprise le 2026-12-01 après régions et
inscription des modules (266 pages, 60 au plus par site) : mêmes écarts,
aucun résorbé (Brand 478 sur cet échantillon, sligo 156, lowdit-site 68,
minigo 65, accessibility-courses 52, fromago 35, resugo 29, repogo 26,
pedago 1, work-maraichage 1 ; lowtus et quizago 0). Mesure versionnée du
2026-12-02 (banc du kit, ci-dessous, redirections d'alias exclues de
l'échantillon) : mêmes chiffres, sauf Brand **557** sur ses 58 pages
réelles (les 478 du 01/12 comptaient 38 redirections d'alias, qui
mesuraient la page cible). Mesure historique (2026-12-02) ; le défaut est
`couches` depuis le 2026-12-08 (D18) et le banc compare maintenant à une capture figée
(`lowdit-univers/banc-capture/`). Causes, par
propriétaire :

1. **Pages Installation et fiches produit (kit)** : `product-doc` (couche
   `modeles`) bat `compositions` : `.doc-body { min-width: 0 }` l'emporte
   sur `.with-sidebar > :last-child { min-inline-size: 100% }`, colonne
   écrasée à 390 px (minigo, fromago, repogo, resugo, Brand). Se règle à la
   sortie de `product-doc`.
2. **Feuille de modèle au-dessus de la coque (modules)** : des règles des
   `views/*` jusque-là battues par la coque se réveillent : lowdit-site et
   sligo (`max-width` de `.lowdit-main` et `.lowdit-header__inner`), resugo
   (couleur de `.lowdit-hero__eyebrow`), repogo (`margin-top` des `h2` de
   rapport), sligo (rayon de `.sligo-deck-card`), pedago (`margin-top` de
   `.pedago-bilan`). Chaque module, en R2b.
3. **Feuilles hors assemblage (Brand, sligo)** : Brand lie `views/marque` et
   ses feuilles de zone à part, sligo pose un `<style>` en ligne : elles
   passent après toutes les couches (Brand : couleur des `code`, listes de
   `/brand/langue/`). À inscrire par donnée.
4. **Règles du site qui se réveillent (couche `site`)** :
   accessibility-courses (largeur de la prose, 749 → 614 px),
   work-maraichage (graisse des liens de `/boites/`), lowdit-site
   (`.model-catalog .lowdit-main { max-width: none }`).

**Dépréciés : à sortir du kit** (`contract/api.json`,
`layers.deprecatedSheets` et `deprecatedRules` ; en-tête « DÉPRÉCIÉ » dans
le fichier, entrée au CHANGELOG ; `check-public-api` les tient). Toujours
servis : le retrait est un commit isolé du fil qui reprend la feuille, au
plus tard en v1.0.0.

| Feuille ou règle | Consommateurs relevés | Propriétaire cible |
| --- | --- | --- |
| `product-doc.css` | `section/installation` et `single.product` du kit (feuille de page, `quand: { layouts: [product] }`, `data/lowdit/modules/lowdit-kit.yaml`) ; `.doc-nav` dans Brand, repogo et lowdit-site (déclarée par chacun) ; `.doc-body` est dans `doc-body.css` (R2, D21) | Brand : vue « doc » (couche `modeles`) ; les pages Installation des modules prennent le gabarit de base du kit (région `corps`) |
| `zones.css` | `.lowdit-regions`/`.lowdit-region` (Brand), `.hub-shell`, `.content-hero` (Brand) ; plus dans le kit : Brand la déclare (`data/lowdit/modules/lowdit-brand.yaml`) | régions → coque du kit (exposées) ; `hub-shell` et `content-hero` → Brand |
| `components/quiz-drill.css` | quizago (`index.html`), fiches Brand (`component-styles`) | quizago `views/drill.css` (feuille déclarée) |
| `views/status-observatory.css` | aucun gabarit du kit | lowdit-observer |
| `charte-premium.css` | lowtus (par son nom) | **fondue** dans la coque (ci-dessous) ; fichier vide, retiré avec la reprise de lowtus |

### Charte de la coque (ex-`charte-premium`)

Décision du 2026-12-02 : la charte habille la coque du kit, elle **reste au
kit**, fondue dans ses composants. Plus rien n'est assemblé sous le nom
`charte-premium` ; le fichier, vide, reste parce que lowtus (gelé) le charge
par son nom.

| Composant | Où | Règles |
| --- | --- | --- |
| En-tête | `lowdit-shell.css`, `.lowdit-header` | collant (`sticky`, `z-index` 40), fond translucide (fond 88 % + surface), filet 8 %, ombre, flou 10 px si `backdrop-filter` |
| Logo | `lowdit-shell.css`, `.lowdit-logo__mark`, `__name` | pastille 2,75 rem encadrée (surface, filet, ombre teintée `brand`), titre 1,05 rem |
| Hero | `lowdit-shell.css`, après les règles de base du hero | panneau « signature » par défaut (surface, filet, rayon `lg`, ombre `signature`) et barre de 4 px au dégradé `--lowdit-color-signature` ; `.lowdit-hero--bare` sans panneau |
| Fond de page | `lowdit-system.css`, `.lowdit-page-bg::before/::after` | orbes à 0,3 d'opacité |

L'ordre effectif de la cascade ne change pas : les règles du hero restent
après les règles de base du hero ; celles de l'en-tête et du logo sont
fusionnées dans leur règle de base, qu'aucune feuille intermédiaire ne
touche, sauf `product-doc` (déprécié), dont la règle
`.lowdit-product .content-hero` ne vise plus un hero signature (`:where()`,
même spécificité) ; la règle « carte sans mouvement réduit » était un
doublon de `components/card.css`. Mesure : banc, kit avant/après, 12 sites, défaut et
`couches` (CHANGELOG).

**Choix de marque à passer en données** (fil 3, R3 : clés de `marque.yaml`,
qu'aucun code du kit ne lit encore) :

| Choix | Valeur Lowdit | Clé proposée |
| --- | --- | --- |
| En-tête collant | oui | `coque.entete.collant: true` |
| En-tête translucide et flouté | 88 % du fond, flou 10 px | `coque.entete.flou: 10px` (0 = opaque) |
| Hero en panneau | oui (`--bare` pour s'en passer) | `coque.hero.panneau: true` |
| Barre du hero | 4 px, rôle `signature` | `coque.hero.barre: signature` (ou `aucune`) |
| Logo encadré | pastille, filet, ombre teintée `brand` | `coque.logo.cadre: true` |
| Intensité du fond | orbes à 0,3 | `coque.fond.orbes: 0.3` (0 = aplat) |
| Sur-titre du hero | rôle `brand` | déjà en données (`roles.brand`) |

### Feuilles de page

Une feuille qui ne sert que sur certaines pages se **déclare** : jamais de
`<link>` ni de `<style>` dans un gabarit (contrôle F5,
`scripts/check-frontieres.mjs`). Même fichier d'inscription que les autres
feuilles (`data/lowdit/modules/<nom>.yaml`, dans le dépôt du module ou du
site), même `couche` :

```yaml
feuilles:
  - { feuille: components/x, couche: elements }  # toute page (groupe « shell »)
  - feuille: syntax                              # assets/css/syntax.css
    couche: elements
    quand: { contenu: 'class="highlight"' }      # seulement si la page a du code coloré
  - feuille: views/marque
    quand: { sections: [brand] }                 # une zone du site
  - feuille: views/declinaisons
    quand: { accueil: true }
  - feuille: views/laboratoire
    quand: { demande: true }                     # pages dont le front matter la demande :
                                                 #   lowdit: { feuilles: [views/laboratoire] }
  - feuille: affiche-variables                   # feuille GÉNÉRÉE
    partial: brand/affiche-variables.html        # reçoit la page, rend une ressource ou du CSS
    couche: modeles
    quand: { layouts: [affiche] }
```

Conditions de `quand` (toutes vraies ; une liste = l'une des valeurs) :
`sections`, `accueil`, `layouts` (front matter `layout`), `types`,
`formats` (format de sortie en cours de rendu : `html`, `print`,
`abstract`…), `contenu` (le HTML du contenu contient le texte), `demande`
(front matter `lowdit.feuilles`), `params` et `site` (une table
`{ chemin.pointé: valeur }` lue dans le front matter ou dans `[params]` du
site ; `true` = présent et non vide, `false` = absent ou vide, sinon une
valeur ou une liste de valeurs). Une clé inconnue, une feuille introuvable
ou un partial qui ne rend rien arrêtent le build, sauf `optionnelle: true`
(la feuille est alors omise : feuille d'une organisation qui n'existe pas
toujours). Sans `quand`, une entrée `partial` vaut pour toute page.

```yaml
  - feuille: pagefind-ui                         # feuille écrite APRÈS le build Hugo
    apres-build: pagefind/pagefind-ui.css        # lien vers ce chemin (relURL)
    quand: { site: { lowdit.search: pagefind } }
  - feuille: views/impression-coque
    media: print                                 # attribut media, lien à part
    quand: { sections: [notes] }
```

**Liens à part.** Une feuille de page avec `media`, `pagedjs: false` ou
`apres-build` n'entre pas dans la feuille assemblée : elle a son propre
lien, posé juste après (ordre de déclaration), avec `media="…"` ou
`data-pagedjs-ignore`. Une feuille `apres-build` n'est pas une ressource
Hugo (le fichier n'existe qu'après le build, ex. `npx pagefind --site
public`) : ni empreinte, ni intégrité, ni couche — elle passe donc après
toutes les couches, comme un lien posé à la main ; `apres-build` et
`partial` s'excluent.

Les feuilles de page d'une page sont assemblées en **une** feuille
`css/lowdit-feuilles-<empreinte>.css`, posée par `baseof` juste après la
feuille « page » (avant le bloc `head`) ; une page sans feuille de page n'a
pas ce lien. En mode `couches`, chacune est dans sa couche : sa place dans
la cascade ne dépend pas de l'ordre des liens. En mode par défaut (seule
`marque` en couche), elles passent après la feuille « page », comme les
liens qu'elles remplacent. Le partial d'une feuille générée **rend** la
ressource (`return resources.FromString "css/x.css" $css`, ou une chaîne),
il ne pose pas de lien. Code : `lowdit/css-sheets` (argument `"feuilles"`),
`lowdit/feuille-quand`, `lowdit/css-bundle`.

### Documents autonomes

Un **document autonome** est une page HTML complète rendue hors de la coque
(son gabarit n'appelle pas `_default/baseof`) : CV imprimable, deck
reveal.js, document paginé par Paged.js (sortie `print`). Il ne charge pas
la cascade de la coque, mais ses feuilles se déclarent de la même façon :
son gabarit n'écrit jamais `<link rel=stylesheet>` ni `<style>` (F5), il
appelle **un** partial dans son `<head>` :

```go-html-template
{{ partial "lowdit/document-feuilles.html" (dict
     "page" .
     "document" "repogo/rapport"   {{/* nom, ou liste de noms */}}
     "marque" true) }}             {{/* base de marque, facultatif */}}
```

Les noms de document appartiennent au module (préfixe = nom du module) ; le
gabarit choisit les siens selon la page (`repogo/courrier`,
`repogo/rapport`…), ce qui évite une logique de choix dans les données. Les
feuilles du document sont les entrées `feuilles[]` qui portent `document:`
(nom ou liste) :

```yaml
feuilles:
  - feuille: print/rapport                 # assets/css/print/rapport.css
    document: repogo/rapport
  - feuille: print/abrege
    document: repogo/rapport
    quand: { formats: [abstract] }         # sortie abstract seulement
  - feuille: print/rapport-ecran
    document: repogo/rapport
    pagedjs: false                         # data-pagedjs-ignore
  - feuille: print/org                     # feuille d'organisation, si elle existe
    document: [repogo/rapport, repogo/courrier]
    partial: print/feuille-org.html        # rend resources.Get "css/print/<org>.css"
    optionnelle: true
    couche: site
  - feuille: resume/atelier
    document: resugo/cv
    quand: { params: { resume.design: atelier } }
```

Règles :

- **Jamais de couche.** Un document a sa propre cascade et Paged.js lit mal
  `@layer` : aucune feuille de document n'est enveloppée, quel que soit le
  mode `cascade`. L'ordre des liens fait la cascade : ordre des couches
  (`couche`, défaut `modeles` ; utilisée ici comme rang), puis ordre de
  déclaration. Ce rang ne change pas la couche de la feuille dans la coque
  (le document d'un module peut lier `fonts` sans la déplacer). Une feuille
  d'un site qui complète le document d'un module se déclare `couche: site` :
  elle passe après celles du module.
- **Feuilles assemblées.** Les feuilles consécutives sans `media`, sans
  `pagedjs: false` et sans `apres-build` sont assemblées en **une** feuille
  `css/lowdit-document-<empreinte>.css`, minifiée et empreinte ; les autres
  gardent leur lien, à leur place dans l'ordre : la cascade ne change pas.
  Paged.js lit la feuille assemblée ; `data-pagedjs-ignore` en écarte une
  feuille d'écran. Une `url()` relative se résout depuis `css/` : chemins
  absolus dans les feuilles de document. `partial` (feuille générée depuis
  la page : couleurs d'un deck, accent d'un CV), `optionnelle` : comme pour
  les feuilles de page.
- **Base de marque** (`"marque" true`) : polices, marque, rythme et jetons
  du site, en une feuille sans `@layer`, posée avant les feuilles du
  document. Le document lit alors les rôles `--lowdit-color-*`, les
  polices et le rythme au lieu de couleurs en dur.
- Une feuille `document:` n'est **jamais** chargée par la coque ; une même
  feuille peut être déclarée deux fois (une entrée pour la coque, une pour
  le document).

Démonstration : `exampleSite/` du kit (page `/notes/document/`, sortie
`print.html` : base de marque, feuille de document, feuille `print` avec
`media`, feuille d'écran ignorée par Paged.js, feuille générée, feuille
d'organisation optionnelle ; dans la coque, une feuille `media: print` et
une feuille `apres-build`). Code : `lowdit/document-feuilles`,
`lowdit/css-sheets` (argument `"document"`), `lowdit/feuilles-liens`.

**`!important`** : seuls restent les quatre de `overgo/reset` (mouvement
réduit, couche la plus basse : un `!important` y l'emporte sur toutes les
couches) et ceux de `checka11y` (outil de debug). Contrôlé par `scripts/check-css-layers.mjs` (règle 4) : aucun `!important` ailleurs dans `assets/css`. Retirés : les trois de
`tokens/motion.css` (doublon de `reset`) et celui de `mermaid.css`
(`.mermaid.meetings text:not(#lowdit)` : spécificité d'identifiant).

**Inscription d'un module** (K7) : `data/lowdit/modules/<nom>.yaml`, **dans
le dépôt du module** (Hugo fusionne les `data/` des modules importés ; rien
n'est recopié dans le kit). Lu par `lowdit/modules`, qui contrôle `nom` (=
nom du fichier) et `regions` ; `lowdit/css-sheets` contrôle les couches.

```yaml
nom: minigo
regions: [en-tete, ouverture, corps, liste]   # régions que le module remplit
masque:                            # gabarits d'un module du dessous remplacés, avec la raison
  layouts/_default/single.html: modèle propre   # lu par check-frontieres (F4), pas par Hugo
modeles:
  hub:
    accueil: home/thinktank.html   # lu par minigo (lowdit/model)
    feuille: views/thinktank       # ou none ; défaut views/<modèle>
    couche: modeles                # défaut modeles
feuilles:                          # assemblées sur toute page (groupe shell)
  - { feuille: components/x, couche: elements }   # défaut : table, sinon modeles
  - { feuille: views/y, quand: { sections: [docs] } }   # feuille de page (ci-dessus)
```

Un même modèle peut être complété par plusieurs modules (`decks` : accueil
de minigo, feuille de sligo). Le site garde la main : `[params.lowdit.models.<nom>]`
(`sheet`, `home`, et les réglages comme `gallerySort`) l'emporte sur la
donnée (`lowdit/model`). Inscrits (2026-12-01) : minigo, repogo, sligo,
resugo, fromago, pedago, quizago ; leurs `home`/`sheet` ont quitté leur
config. Aucun ne déclare encore `feuilles` : pedago (`pedago.css`), sligo et
fromago (`utils/css`) lient leurs feuilles à part, les déclarer change la
cascade (R2b, mesuré avec le passage aux couches).

**Couleurs en dur : exception des outils.** La règle C4 (0 hex : rôles et
jetons seulement, `scripts/check-palette-use.mjs`) vaut pour tout le kit
**sauf** `debug.css`, `debug-test-assist.css` et `checka11y.css` : outils de
test, jamais dans le chargement normal, ils doivent rester lisibles quelle
que soit la marque (rouge d'erreur, contours de diagnostic). `mermaid.css`
n'est pas un outil : il lit les rôles (`--lowdit-color-text`,
`--lowdit-color-surface`) et le rayon `--lowdit-radius-sm`.

**Outils de test** (`debug/*`, `checka11y.css`, `debug-test-assist.css`) :
jamais dans le chargement normal ; seulement avec `[params.lowdit] debug =
true` ou `HUGO_LOWDIT_DEBUG=1`. `HUGO_ENV=dev` marche encore, déprécié
(warning `lowdit-hugo-env-dev`, retrait en v0.4.0).

### Banc des écarts de cascade

Outil versionné : `scripts/banc/banc.mjs` (sans dépendance : Node 18+ et un
Chrome, Chromium ou Edge). Pour chaque site donné : deux builds de
production, instantané des styles calculés (32 propriétés par élément
visible) des 60 premières pages (ordre des chemins, redirections d'alias
exclues) à 390 et 1280 px, puis les **écarts distincts** (signature
d'élément × propriété × valeur avant → après), en JSON.

```sh
# Capture figée (R2, 2026-12-08) : enregistrer le rendu courant, puis le comparer.
node scripts/banc/banc.mjs --figer capture/ <site> <module>/exampleSite …
node scripts/banc/banc.mjs --contre capture/ <sites…>      # sortie 1 au moindre écart
# Un changement du kit ne change aucun rendu (deux états du kit) :
node scripts/banc/banc.mjs --avant HUGO_MODULE_WORKSPACE=ref.work \
  --apres HUGO_MODULE_WORKSPACE=courant.work <sites…>
# Aucun écart nouveau face à une référence (sortie 1 sinon) :
node scripts/banc/banc.mjs --reference ref.json <sites…>
```

La capture de l'univers est `lowdit-univers/banc-capture/` (une capture gzip par site, 1 Mo
en tout), comparée par `test-all.sh`. Un changement de rendu voulu (marque, R3) : lire la liste
des écarts, la valider, puis `test-all.sh --maj-banc`. La capture dépend du navigateur et des
polices de la machine : la refaire si l'un des deux change. Le relevé attend que la page se
stabilise (un script différé peut déplacer `main` après le chargement).

`--dossier D` garde les builds, les instantanés et un `diff.txt` lisible par
site. `style-snapshot.mjs snap|diff` reste utilisable seul. Le banc ne
connaît aucun site : la liste vient de l'appelant (l'univers la tire de son
`univers.yaml`).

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
| Modèle | `.model-<feuille>` sur `body` (`.lowdit--model-<feuille>` : dépréciée) | `.model-thinktank` |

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

## 6. Contrat : couches et régions

Canon machine : `contract/api.json` (`layers`, `regions`, `bridges`),
vérifié par `scripts/check-public-api.mjs` (dans `test-all.sh`).

**Couches (K5)** : `reset, marque, base, compositions, elements, patterns,
modeles, site`, dans cet ordre ; la couche de chaque feuille est au §1.
Un module ou un site n'écrit jamais `@layer` : il déclare sa feuille
(`data/lowdit/modules/<nom>.yaml`, `[params.lowdit] styles`), le kit la range.

**Régions (K6)** — liste de `lowdit-brand/docs/GRAMMAIRE.md` (D4), source
unique dans le code : `lowdit/regions` (égalité avec `contract/api.json`
contrôlée). **Exposées** : chaque région est un registre, comme les
accroches ; un module ou un site y inscrit ses partials par sa config, sans
recopier `single.html` ou `list.html` :

```toml
[params.lowdit.hooks.ouverture]
  meta = "lowdit/page-date.html"   # rendu par lowdit/region, ordre par nom
```

Région vide : rien n'est rendu (ni enveloppe, ni changement de rendu ; 12
sites comparés avant/après, HTML et styles calculés identiques). Un nom
inconnu arrête le build (`Lowdit : région inconnue`).

| Région | Rôle | Clé du registre | Posée par la coque |
| --- | --- | --- | --- |
| `en-tete` | logo, navigation, outils de l'en-tête | `header` (accroche d'avant) | `baseof` : fin de `.lowdit-header__inner` |
| `ouverture` | titre, chapeau, méta (date, auteur, temps de lecture) | `ouverture` | `single`, `list` : fin de `.lowdit-page-header`, après titre et chapeau |
| `corps` | contenu de la page | `corps` | `single` : fin de `.lowdit-body` ; `list` : après l'introduction |
| `marge` | sommaire, navigation de section, encadrés | `marge` | `single` : après l'article ; `list` : fin de page |
| `liste` | éléments d'une rubrique | `liste` | `list` : après les éléments |
| `pied` | pied de page | `footer` (accroche d'avant) | `baseof` : bloc `footer` par défaut |

Les quatre régions de `LOWDIT-CASCADE-ET-UNIVERS` §5.5 s'y rangent :
`page-head` → `ouverture` ; `page-meta` → une inscription dans `ouverture`
(pas une septième région : posée en fin de `.lowdit-page-header`, elle ne
change aucun rendu tant que rien n'y est inscrit) ; `aside` → `marge` ;
`list-items` → `liste`. Les gabarits propres des modules (repogo, sligo,
fromago, minigo, pedago) ne posent pas encore les régions : chacun, en R4,
appelle `lowdit/region` ou revient aux gabarits du kit.

**Ponts dépréciés (lowtus)** : `lowdit/view-tokens`, `lowdit/overgo`,
`lowdit/view-styles`, `lowdit/view-body-class`, `lowdit/resolve-view`,
clés `view` et `siteProfile`. Ils restent tant que lowtus, gelé, les
appelle ; warning à sa reprise, retrait en v1.0.0 (CHANGELOG « Déprécié »).
