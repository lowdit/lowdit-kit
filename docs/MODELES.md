# Modèles — ADN commun et choix

> **Statut : canon** (2026-11-26). Partie commune de l'ex-`lowdit-brand/brand/VUES-PREMIUM.md` ;
> chaque modèle est décrit dans le module qui le sert (`<module>/docs/MODELES.md`).
> Le mot « vue » est en cours de remplacement par « modèle » (GRAMMAIRE §2).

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

## Choisir une vue sur un site combiné

| Accueil raconte surtout… | Vue |
|--------------------------|-----|
| Publications / PDF | `publisher` ou `thinktank` |
| Decks et formation | `deck-studio` |
| Profils CV | `cv-vitrine` |
| Enquêtes | `inquiry` |
| Drill / QCM révision | `drill` |
| Portail neutre multi-sections | `catalog` ou `thinktank` |

Le moteur (Repogo, Sligo…) ne change pas la vue : **`view` est un choix éditorial** du site.

## Pour le rédacteur — faire varier les styles sans fragiliser Hugo

> Ex-`lowdit-brand/brand/GUIDE-VARIATIONS-STYLES-REDACTEUR.md`.

### Règle courte

**Vocabulaire CSS** : préférer `lowdit-*` (coque `lowdit-shell.css`, boutons
`lowdit-btn`) ; les alias `minigo-*` restent valides sur les sites non resyncés.

Le rédacteur ne choisit pas une feuille CSS. Il choisit :

1. le profil fonctionnel du site ;
2. la posture visuelle globale ;
3. une composition éditoriale existante ;
4. éventuellement un accent fermé.

La variation doit rester rare, nommée et durable.

### Les quatre niveaux

| Niveau | Question | Exemple | Où le déclarer |
| --- | --- | --- | --- |
| Profil | Que fait le site ? | `publisher`, `hub`, `atelier` | `config/_default/hugo.toml` |
| Vue | Quelle posture visuelle ? | `publisher`, `catalog`, `none` | `params.lowdit.view` |
| Composition | Quelle structure de page ? | `kiosk`, `reading`, `document` | contenu ou layout documenté |
| Accent | Quel détail éditorial ? | `turquoise` | métadonnée fermée |

### Exemple de site

```toml
[params.lowdit]
  siteProfile = "hub"
  view = "publisher"
```

Lecture : le site est fonctionnellement un hub, mais sa posture visuelle est
éditoriale. Cette différence doit être expliquée dans la fiche univers.

### Exemple d’univers autonome

```toml
[params.lowdit]
  siteProfile = "atelier"
  view = "none"
```

`none` signifie : aucune vue Lowdit chargée. L’univers doit alors posséder sa
propre composition et sa propre feuille documentée.

### Choisir une composition

Utiliser en priorité l’une de ces valeurs :

- `standard` : page courante ;
- `landing` : entrée forte ;
- `kiosk` : sélection de numéros ou contenus ;
- `reading` : lecture longue ;
- `dashboard` : indicateurs ou états ;
- `document` : contenu lié à une sortie print/PDF ;
- `atelier` : outil ou parcours métier autonome.

Ne pas créer une nouvelle valeur pour une simple différence de couleur, de
taille de titre ou de marge.

### Ce qu’il ne faut pas écrire

```yaml
view: lowtus-editorial
view: maraichage
view: campagne-noel
```

Ces valeurs transforment chaque univers ou campagne en pseudo-thème et rendent
la configuration difficile à maintenir.

### Fiche univers minimale

```yaml
universe:
  id: mon-univers
  siteProfile: publisher
  view: publisher
  reason: "Pourquoi cette posture est choisie"
  compositions: [standard, reading]
  outputs: [HTML]
```

La fiche explique la décision. La configuration Hugo reste la source effective
de résolution.

### Contrôle avant publication

- Le profil décrit-il bien le parcours dominant ?
- La vue est-elle réellement différente de la valeur par défaut ?
- La composition existe-t-elle déjà ?
- La différence est-elle structurelle, et non simplement colorée ?
- Le contenu réel confirme-t-il la posture choisie ?
- L’accessibilité, la performance et le SEO ont-ils été vérifiés ?
- La variation fonctionne-t-elle en HTML, mobile et print si nécessaire ?
- La nouvelle valeur est-elle réutilisable par plusieurs pages ?

Si la réponse est non, garder la page dans la composition existante.
