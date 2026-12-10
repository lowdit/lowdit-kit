# Modèles — ADN commun et choix

> **Statut : canon** (2026-11-26). Partie commune de l'ex-`lowdit-brand/brand/VUES-PREMIUM.md` ;
> chaque modèle est décrit dans le module qui le sert (`<module>/docs/MODELES.md`).
> Vocabulaire : `lowdit-brand/docs/GRAMMAIRE.md` (modèle, largeur, région).

## ADN commun Lowdit

| Dimension | Attente |
|-----------|---------|
| **Ton** | Vif, éditorial, précis — jamais « dashboard SaaS générique ». |
| **Couleur** | Crème ou blanc dominants ; bleu nuit pour l’autorité ; **un accent produit** par écran (turquoise marque, violet Sligo, bleu Repogo, corail Frago si audit). |
| **Forme** | Aplats nets, bordures franches, blanc généreux ; signes géométriques discrets, pas de décor gratuit. |
| **Typo** | Display pour l’accroche (Optic Sans / rôle display) ; Atkinson pour le corps ; hiérarchie lisible, interlignage confortable. |
| **Objets** | Montrer de **vrais contenus** (titre de rapport, titre de deck, profil CV) — le visuel catalog sert de fallback, pas de substitute à un titre vide. |
| **Mouvement** | Rare, court, désactivable ; jamais de spectacle permanent. |

## Ce qu’on écarte (aligné vitrine Lowdit + revue type [UX/UI Agent Skills](https://github.com/plugin87/ux-ui-agent-skills))

- Texte blanc sur dégradé sans fond mesurable (contraste).
- Quatre cartes identiques sans **point focal** (parution, deck phare, rapport récent).
- Dégradés violet–indigo, orbes floues ou effets « award » qui remplacent le contenu.
- Trucs obligatoires imités d’exemples du web (3D, grain, dark mode par défaut) : ce sont des **références de métier**, pas des exigences du design system.

Les skills XIAS servent à **vérifier** tokens, contrastes et hiérarchie ; ils ne remplacent pas cette charte.

---

## Choisir un modèle

Un site choisit son modèle par un mot (`lowtech-dev-method/docs/REGLES-UNIVERS-LOWDIT.md` §5) :

```toml
[params.lowdit]
  model = "publisher"
```

| L'accueil raconte surtout… | `model` | Servi par | Feuille |
| --- | --- | --- | --- |
| Portail neutre multi-sections | `catalog` | minigo | `catalog` |
| Hub éditorial, observatoire | `hub` | minigo | `thinktank` |
| Démo du design system | `showroom` | minigo | `thinktank` |
| Publications, PDF | `publisher` | repogo | `publisher` |
| Decks et formation | `decks` | minigo + sligo | `deck-studio` |
| Profils CV | `cv` | resugo | `cv-vitrine` |
| Enquêtes | `inquiry` | fromago | `inquiry` |
| Drill, QCM de révision | `drill` | quizago | `drill` |
| Parcours e-learning | `parcours` | pedago | aucune |

Le module déclare le modèle dans sa config (`[params.lowdit.models.<nom>]`,
clés `home` et `sheet`) ; le kit pose `model-<feuille>` sur `<body>` (et, jusqu'à son retrait, la classe dépréciée `lowdit--model-<feuille>`).
Un site peut ajuster un modèle sans le recopier :

```toml
[params.lowdit.models.hub]
  sheet = "catalog"     # le hub de minigo, avec la feuille catalog
```

`sheet = "none"` : aucune feuille de modèle (un site à l'identité propre,
comme work-maraichage, porte ses styles dans son `data/marque.yaml` et sa feuille de
site). Contrôle : `bin/lint-hugo-variations.py` (dans `test-all.sh`) refuse les
anciennes clés `siteProfile`, `view`, `skin`, `theme`, `surface`, `homeLayout`.

## Pour le rédacteur — varier sans fragiliser Hugo

Le rédacteur ne choisit pas une feuille CSS. Il choisit :

1. le **modèle** du site (ci-dessus) ;
2. la **largeur** d'une page, quand le modèle la propose (`lecture` · `page` · `large`) ;
3. des **blocs** existants (régions vides ou pleines, `zones.css`).

Ne pas créer de modèle pour une différence de couleur, de taille de titre ou
de marge : une autre identité, c'est un autre `data/marque.yaml`.

À ne pas écrire : `model = "lowtus-editorial"`, `model = "campagne-noel"`.
Ces valeurs font de chaque campagne un pseudo-thème.

### Contrôle avant publication

- Le modèle décrit-il bien le parcours dominant de l'accueil ?
- La différence est-elle structurelle, et non simplement colorée ?
- Le contenu réel confirme-t-il le modèle choisi ?
- Accessibilité, performance et SEO vérifiés ; HTML, mobile et impression si nécessaire.
