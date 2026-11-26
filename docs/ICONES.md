> Déplacé depuis `lowdit-brand/docs/CSS-ICONES.md` le 2026-11-26 : le système d'icônes est dans le kit (`assets/css/components/buttons.css`).

# Icônes CSS — Lowdit Brand (tokens + masques)

Procédure d'intégration d'un système d'icônes réutilisable pour le site
lowdit-brand, sans toucher au thème Minigo (consommé par symlink) ni forkier
son `baseof`.

**Source de la technique** : « The best way to use icons in Web UIs », Lea
Verou, octobre 2026 — <https://lea.verou.me/blog/2026/icons/>. La procédure
ci-dessous reprend sa mécanique (tokens CSS + masques + style queries) et
l'adapte à l'architecture ITCSS de Minigo.

## 1. Principe (résumé de l'article)

- **Les icônes sont des design tokens** : déclarées sur `:root` sous forme de
  variables `--icon-<nom>` contenant des images (`data:image/svg+xml`).
- **Insertion par pseudo-éléments** : `::before` (début) / `::after` (fin)
  peints `background-color: currentColor`, découpés par `mask` selon l'icône.
  → l'icône hérite de la couleur du texte, sans SVG dans le markup.
- **Deux niveaux d'activation** :
  - bas niveau : `--icon-start` / `--icon-end` (choisit la position) ;
  - haut niveau : `--icon` (simple intention), redirigé par le composant vers
    la position pertinente.
- **Insertion conditionnelle** : style queries `@container style(--icon-*)`
  combinées à `@property` (propriété non héritée) → seuls les éléments qui
  déclarent une icône en affichent une. Baseline 2026 (~93 % des navigateurs).
- **Repli** : classes explicites `.icon` / `.icon-start` / `.icon-end` pour les
  navigateurs sans style queries. Sans `mask`, aucune boîte ne s'affiche :
  l'icône est une amélioration progressive, le libellé textuel reste la source.
- **Deux contournements Safari** (WebKit 301609 et 325900) : animation à durée
  nulle sur les pseudo-éléments, et ré-enregistrement des propriétés en
  « inherited » avec remise à zéro sur les descendants.
- **Accessibilité** : un pseudo-élément est muet pour les lecteurs d'écran →
  icônes décoratives gratuites. Pour un contrôle à icône seule : `aria-label`
  sur le contrôle (ou texte alternatif du `content` via `--icon-style-alt`).

## 2. Constat Minigo (vérifié le 2026-10-16)

- **Aucun système d'icônes existant** dans `minigo/assets/css` ni dans les
  partials : pas de `mask`, pas de sprite, pas de classes d'icônes. Il n'y a
  donc rien à centraliser côté thème — la couche se crée côté site.
- **Boutons et liens** ciblables (dans `minigo.css`, couche components) :
  `.minigo-btn` (+ `--primary`, `--ghost`), `.minigo-exports a`,
  `.minigo-home-section__more a`, `.minigo-nav a`.
- **Point d'extension sanctionné** : le `baseof` de Minigo charge en dernière
  position `assets/css/site-overrides.css` du site (hook documenté dans
  `minigo/docs/CSS-ARCHITECTURE.md`, couche 8 ITCSS).
- **Source de vérité des tokens** : `assets/tokens/` (invariant `AGENTS.md`),
  propagé aux thèmes par `scripts/sync-brand.sh`.

## 3. Fichiers touchés (et pourquoi)

| Fichier | Action | Rôle |
| --- | --- | --- |
| `assets/icons/*.svg` | créer | Sources SVG mono-couleur (vérité éditoriale, non publiées : `assets/` n'est pas copié tel quel). |
| `assets/css/site-overrides.css` | modifier | Contient tokens `--icon-*` + mécanique + `.minigo-btn--icon-only`. Seul hook publié et sans fork du `baseof` (voir Étape 4). |
| `content/composants/icones.md` | créer | Page de démonstration du styleguide (même format que `boutons.md`). |

**Ne pas toucher** : `themes/minigo` (symlink vers le dépôt Minigo), les
mounts déclarés dans `config.toml`, et aucun layout existant.

> **Pourquoi tout dans `site-overrides.css` ?** Seules les feuilles chargées
> par les templates du thème (`resources.Get`, dont `site-overrides.css`) sont
> publiées ; un fichier posé dans `assets/` ou `static/` et importé via
> `@import` donnerait un 404. La couche settings (tokens) est donc inline dans
> la couche site — sans conséquence de cascade : ce sont des custom properties.
> Futur : à l'occasion de la promotion au kit partagé, extraire les tokens
> vers `assets/tokens/icons.css` (sync via `sync-brand.sh`) et charger la
> feuille depuis le `lowdit/view-tokens.html` de Minigo (PR dédiée).

## 4. Procédure

### Étape 1 — Déposer les sources SVG

Dans `assets/icons/`, un fichier par icône (`kebab-case`, sans accents) :

- **mono-couleur** : le masque ne conserve que la forme (opacité variable OK,
  couleurs non) ;
- un `viewBox` propre, pas de `width`/`height` fixes, pas de CSS interne ;
- le `fill` n'a pas d'importance (`currentColor` est appliqué par la mécanique).

### Étape 2 — Générer les tokens

Encoder chaque SVG en data URI et coller le résultat dans
`site-overrides.css` (couche settings — cf. remarque §3) :

```bash
python3 -c 'import urllib.parse,sys; print(urllib.parse.quote(open(sys.argv[1]).read().strip(), safe="/=:\"._- "))' assets/icons/fleche-droite.svg
```

```css
/* Tokens d'icônes — dans assets/css/site-overrides.css (couche settings).
   Convention : `--icon-<nom>` (kebab-case, sans accents). Une data URI par
   icône évite toute requête HTTP et tout piège d'URL. La variante « fichier
   distant » (SVG dans static/, URL root-relative url("/icons/x.svg")) ne se
   justifie que pour un catalogue qui change souvent. */
:root {
  --icon-fleche-droite: url("data:image/svg+xml,%3Csvg…%3E");
  --icon-telecharger: url("data:image/svg+xml,%3Csvg…%3E");
  /* … */
}
```

Une data URI par icône évite toute requête HTTP et tout piège d'URL. La
variante « fichier distant » (SVG dans `static/icons/`, URL root-relative
`url("/icons/x.svg")`) ne se justifie que pour un catalogue qui change souvent.

### Étape 3 — Intégrer la mécanique : dans `site-overrides.css`

Reprise du code final de l'article (démonstration de synthèse incluant les
deux contournements WebKit), sans valeurs de marque. Coller tokens (Étape 2) +
mécanique + composant `.minigo-btn--icon-only` sous l'en-tête du fichier :

```css
/* ============================================================================
   ICONS (mécanique) — Lowdit Brand
   Icônes insérées en CSS pur : tokens `--icon-*` (section juste au-dessus),
   pseudo-éléments masqués, activation par style queries. Sans style queries,
   repli par classes .icon / .icon-start / .icon-end.
   Source : https://lea.verou.me/blog/2026/icons/ (mécanique de Lea Verou).
   ============================================================================ */

/* Non héritées : sinon tout descendant d'un porteur d'icône en hériterait. */
@property --icon-start {
  syntax: '*';
  inherits: false;
}

@property --icon-end {
  syntax: '*';
  inherits: false;
}

/* Rendu ::before quand --icon-start est déclaré sur l'élément. */
@container style(--icon-start) {
  ::before {
    --icon-start: inherit;
    content: "" / var(--icon-style-alt, "");
    display: inline-block;
    overflow: hidden; /* la ligne de base devient le bas de la boîte */
    vertical-align: calc(
      0.5cap - var(--icon-style-size, 1em) / 2 + var(--icon-style-voffset, -0.02em)
    );
    width: var(--icon-style-size, 1em);
    height: var(--icon-style-size, 1em);
    margin-inline-end: var(--icon-style-spacing, 0.3em);
    background-color: var(--icon-style-color, currentColor);
    mask: var(--icon-start) no-repeat center / contain;
    pointer-events: none;
    flex: none;
    forced-color-adjust: none;
  }
}

/* Rendu ::after quand --icon-end est déclaré sur l'élément. */
@container style(--icon-end) {
  ::after {
    --icon-end: inherit;
    content: "" / var(--icon-style-alt, "");
    display: inline-block;
    overflow: hidden;
    vertical-align: calc(
      0.5cap - var(--icon-style-size, 1em) / 2 + var(--icon-style-voffset, -0.02em)
    );
    width: var(--icon-style-size, 1em);
    height: var(--icon-style-size, 1em);
    margin-inline-start: var(--icon-style-spacing, 0.3em);
    background-color: var(--icon-style-color, currentColor);
    mask: var(--icon-end) no-repeat center / contain;
    pointer-events: none;
    flex: none;
    forced-color-adjust: none;
  }
}

/* Repli sans style queries : classes explicites.
   - @supports (mask-*) : sans masque, une boîte pleine apparaîtrait → on
     n'affiche rien (amélioration progressive, le libellé reste la source).
   - content en image-set : si le token d'icône est absent, la déclaration
     devient invalide (IACVT) → la boîte fantôme disparaît. */
@supports (mask-image: linear-gradient(#000 0 0)) {
  .icon {
    --icon-start: var(--icon);
  }

  .icon::before,
  .icon-start::before {
    --icon-start: inherit;
    content: image-set(linear-gradient(transparent 0 100%), var(--icon-start));
    display: inline-block;
    overflow: hidden;
    vertical-align: calc(
      0.5cap - var(--icon-style-size, 1em) / 2 + var(--icon-style-voffset, -0.02em)
    );
    width: var(--icon-style-size, 1em);
    height: var(--icon-style-size, 1em);
    margin-inline-end: var(--icon-style-spacing, 0.3em);
    background-color: var(--icon-style-color, currentColor);
    mask: var(--icon-start) no-repeat center / contain;
    pointer-events: none;
    flex: none;
    forced-color-adjust: none;
  }

  .icon-end::after {
    --icon-end: inherit;
    content: image-set(linear-gradient(transparent 0 100%), var(--icon-end));
    display: inline-block;
    overflow: hidden;
    vertical-align: calc(
      0.5cap - var(--icon-style-size, 1em) / 2 + var(--icon-style-voffset, -0.02em)
    );
    width: var(--icon-style-size, 1em);
    height: var(--icon-style-size, 1em);
    margin-inline-start: var(--icon-style-spacing, 0.3em);
    background-color: var(--icon-style-color, currentColor);
    mask: var(--icon-end) no-repeat center / contain;
    pointer-events: none;
    flex: none;
    forced-color-adjust: none;
  }
}

/* Contournement WebKit 301609/320220 : une animation de durée nulle force
   WebKit à re-résoudre le style des pseudo-éléments (hors @container, fausse
   au premier passage). En @layer pour rester surpassable. */
@keyframes webkit-301609 {}

/* Détection WebKit (propriétés -webkit- + content-visibility) : @supports ne
   détecte pas les bugs, on cible le moteur. */
@supports ((-webkit-nbsp-mode: normal) or (-webkit-touch-callout: none) or (font: -apple-system-body)) and (content-visibility: auto) {
  @layer webkit-301609-fix {
    ::before,
    ::after {
      animation: webkit-301609 0s;
    }
  }

  /* Contournement WebKit 325900 : `inherit` sur une propriété enregistrée non
     héritée n'est pas fiable → on enregistre héritée et on réinitialise les
     descendants. Dernière déclaration gagne : placée après l'originale. */
  @property --icon-start {
    syntax: '*';
    inherits: true;
  }

  @property --icon-end {
    syntax: '*';
    inherits: true;
  }

  @layer webkit-325900-fix {
    @container style(--icon-start) {
      * {
        --icon-start: initial;
      }
    }

    @container style(--icon-end) {
      * {
        --icon-end: initial;
      }
    }
  }
}
```

### Étape 4 — Le composant « bouton à icône seule » (dans le même fichier)

Pas de branchement supplémentaire : le fichier est déjà publié et chargé en
dernier position (couche 8). Porter les tokens (Étape 2) et la mécanique
(Étape 3) sous l'en-tête de `site-overrides.css`, puis ajouter le composant :

- la mécanique est scopée (`@container style(--icon-*)`, classes `.icon*`) —
  elle n'écrase aucun `::before`/`::after` existant, et les fixes WebKit sont
  en `@layer`, donc surpassables par toute règle non layerisée ;
- variante écartée : recopier le partial `lowdit/view-tokens.html` côté site
  (`layouts/_partials/lowdit/`) pour y charger une feuille séparée — Hugo
  résoudrait la copie du site, mais il faudrait la maintenir en
  synchronisation du partial du thème ; la section inline est sans entretien.

```css
/* Bouton à icône seule : le nom vient d'aria-label, pas du contenu. */
.minigo-btn--icon-only {
  padding: 0.5rem;
  line-height: 1;
}

.minigo-btn--icon-only::before,
.minigo-btn--icon-only::after {
  margin-inline: 0; /* pas d'espacement de texte : le bouton est carré */
}
```

### Étape 5 — Exemples d'usage (documenter, pas d'icônes automatiques)

Conformément à l'invariant « ne pas gonfler le kit » : aucune icône attribuée
automatiquement aux composants existants en phase 1. Trois cas d'usage, à
documenter dans la page styleguide :

```html
<!-- 1. Icône décorative dans un lien (ponctuelle, sans CSS dédiée) -->
<a class="icon-end" href="/docs/" style="--icon-end: var(--icon-fleche-droite)">
  Documentation
</a>

<!-- 2. Icône portée par une règle CSS : réactive, sans toucher au markup -->
<!-- Dans site-overrides.css :
     .minigo-exports a[href$=".pdf"] { --icon-end: var(--icon-file-pdf); } -->
<a class="minigo-btn minigo-btn--ghost" href="/kit.pdf">Télécharger le kit</a>

<!-- 3. Contrôle à icône seule : nom accessible obligatoire -->
<button class="minigo-btn minigo-btn--icon-only icon"
        style="--icon: var(--icon-fermer); --icon-style-spacing: 0"
        aria-label="Fermer"></button>
```

Règles d'accessibilité associées :

- **icône décorative** (à côté d'un libellé) : rien à faire — le
  pseudo-élément n'existe pas pour les lecteurs d'écran. Ne pas ajouter de
  `aria-hidden` redondant ;
- **icône seule** : `aria-label` sur le `<button>`/`<a>` (recommandé, robuste).
  Alternative : `--icon-style-alt: "Fermer"` alimente le texte alternatif du
  `content` généré — à réserver aux cas sans contrôle textuel possible ;
- **cible tactile** : un bouton à icône seule doit garder une zone cliquable
  ≥ 24 px (WCAG 2.2) — d'où le `padding` conservé sur `.minigo-btn--icon-only` ;
- **forced-colors** : `forced-color-adjust: none` est déjà posé par la
  mécanique, `currentColor` suit la couleur forcée du texte.

### Étape 6 — Page de démonstration

Créer `content/composants/icones.md` sur le modèle de `composants/boutons.md`
(front matter + exemples dans des blocs `.ds-demo` déjà stylés par
`site-overrides.css`), puis recetter sur `/composants/icones/`.

### Étape 7 — Recette

- [ ] `hugo server` : les trois exemples s'affichent sur `/composants/icones/`.
- [ ] **Chrome** : icônes visibles, couleur = couleur du texte (tester
      `.minigo-btn--primary` → icône blanche).
- [ ] **Safari** : icônes visibles sans interaction (fix 301609) et changement
      d'icône au `:hover` (fix 325900).
- [ ] **Firefox** : style queries OK depuis mai 2026, vérifier le rendu de base.
- [ ] **Sans style queries** (simulateur/ancien navigateur) : les icônes
      déclarées par classes (`.icon`, `.icon-start`, `.icon-end`) restent
      visibles ; celles posées par style inline disparaissent sans casser la
      mise en page (dégradation acceptée, cf. article § « can I really depend
      on style queries? »).
- [ ] **Lecteur d'écran** (VoiceOver/NVDA) : les icônes décoratives sont
      muettes ; le bouton à icône seule annonce « Fermer, bouton ».
- [ ] **Zoom 200 % + impression** : pas de débordement ; `flex: none` empêche
      l'écrasement de l'icône dans les boutons flexibles.

## 5. Limites connues (posées par l'article)

- **Mono-couleur uniquement** (technique du masque) ; opacités variables OK.
  Multi-couleur → élément réel stylé ou SVG inline résiduel.
- **Pas de fond ni de bordure** sur le pseudo-élément (il est entièrement
  masqué) → idem, passer par un élément réel pour ces cas.
- **Animation arbitraire** (morphing, dessin) → SVG inline.
- **URLs relatives interdites** dans les tokens (résolues par rapport à la
  feuille utilisatrice) → data URI ou chemin racine.
- **`@property` est global** au document (pas de shadow roots) — sans objet
  ici, aucun web component dans le kit.

## 6. Évolutions (hors périmètre immédiat)

- **Propagation aux thèmes** : `sync-brand.sh` copie déjà
  `assets/tokens/*.css` vers les thèmes consommateurs ; il restera à ajouter
  la ligne de chargement dans le `lowdit/view-tokens.html` de Minigo (dépôt
  séparé → PR dédiée, même mécanique que la couche settings actuelle).
- **Simplifications futures** suivies chez Lea Verou : `ident()` (icônes par
  attribut `data-icon`), `@mixin` (fin de la duplication des blocs
  pseudo-éléments), CSS Linked Parameters (icônes paramétrables), package
  `@nudeui/icons` (mécanique prête à l'emploi, sans icônes).

## Historique

- 2026-10-16 : création de la procédure puis **implémentation** (source :
  article Lea Verou, « The best way to use icons in Web UIs ») — sources
  `assets/icons/` (fleche-droite, telecharger, fermer), tokens + mécanique +
  `.minigo-btn--icon-only` dans `assets/css/site-overrides.css`, page démo
  `content/composants/icones.md`. Ajustement Étapes 2-4 : tokens inline dans
  `site-overrides.css` (les fichiers `assets/` non chargés par les templates
  ne sont pas publiés ; un `@import` donnerait un 404).
