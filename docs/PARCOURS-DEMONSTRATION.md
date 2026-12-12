# Parcours de démonstration — contrat (R4.0)

> **Statut : validé par l'humain le 2026-12-10** (Inbox) ; la fiche d'exemple reste un brouillon jusqu'à R4.1.
> Vocabulaire : `PHILOSOPHIE.md`. Aucun mot nouveau : un
> **parcours de démonstration** prouve un **modèle** (décision du 2026-12-10, `lowdit-brand/DECISIONS.md`).
> « Gabarit » garde son sens de template Hugo.

## À quoi ça sert

Un modèle (`rapport`, `drill`…) n'est vrai que s'il tient sur de vraies pages. Le parcours de
démonstration est le jeu de **5 pages réelles** de l'`exampleSite` du module qui le sert. Il remplace
un catalogue de maquettes : un seul rendu par modèle, vérifié, avec des contenus réalistes
anonymisés.

## La fiche-type

Chaque module qui sert un modèle la déclare dans `data/lowdit/modules/<module>.yaml`, sous la clé
**`demonstration:`** (pas `parcours:`, déjà un nom de modèle sous `modeles:`).

| Champ | Contenu | Obligatoire |
| --- | --- | --- |
| `modele` | mot du code du modèle prouvé (`rapport`) | oui |
| `intention` | une phrase : ce que le lecteur doit comprendre ou faire | oui |
| `pages` | exactement 5 entrées (voir ci-dessous) | oui |
| `composants` | classes `lowdit-*` autorisées dans le parcours ; tout autre composant est un écart | oui |
| `marques` | marques testées (au moins 1 : `lowdit` ; décliner d'autres marques est un chemin annexe, décision du 2026-12-12) | oui |
| `etats` | états montrés : vide, long, erreur, impression… | non |
| `preuves` | contrôles passés, avec renvoi à la sortie brute | oui, rempli en fin de R4.x |

Une entrée de `pages` :

| Champ | Contenu |
| --- | --- |
| `role` | `accueil`, `liste`, `lecture`, `page-simple`, `etat-limite` |
| `chemin` | chemin de la page dans l'`exampleSite` |
| `largeur` | `lecture`, `standard` ou `large` (`data-width`) |
| `regions` | régions remplies, dans l'ordre : sous-ensemble de `en-tete, ouverture, corps, marge, liste, pied` |
| `titres` | plan attendu : `h1` puis niveaux, texte réel |

## Exemple (brouillon pour repogo, `rapport` : à confirmer en R4.1)

```yaml
demonstration:
  modele: rapport
  intention: Lire un rapport d'audit et retrouver une preuve en moins de trois clics.
  marques: [lowdit]
  composants: [lowdit-card, lowdit-btn, lowdit-accordion]
  etats: [long, impression]
  pages:
    - { role: accueil,     chemin: /,                      largeur: large,   regions: [en-tete, ouverture, liste, pied] }
    - { role: liste,       chemin: /rapports/,             largeur: large,   regions: [en-tete, ouverture, liste, pied] }
    - { role: lecture,     chemin: /rapports/audit-2026/,  largeur: lecture, regions: [en-tete, ouverture, corps, marge, pied] }
    - { role: page-simple, chemin: /methode/,              largeur: lecture, regions: [en-tete, ouverture, corps, pied] }
    - { role: etat-limite, chemin: /404.html,              largeur: lecture, regions: [en-tete, corps, pied] }
```

Les marques et les chemins ci-dessus sont des **propositions**, pas des faits : aucun module ne
déclare encore `demonstration:` (0 au 2026-12-10).

## Contrôles

| Contrôle | Où | État |
| --- | --- | --- |
| Un seul `h1`, aucun niveau sauté, titres non vides | `scripts/check-titres.mjs <dossier de build>` | **fait** (5 tests) |
| Exactement 5 pages, champs obligatoires, régions connues, largeurs connues | script à écrire en R4.1 sur le YAML | à faire |
| Classes `lowdit-*` hors `composants:` ni coque (liste fermée lue dans les gabarits de `contract/api.json`) | `scripts/check-demonstration.mjs` sur le build, nomme page, classe, élément | **fait** |
| Régions dans l'ordre | impossible dans l'état : une région vide ne laisse aucune enveloppe (`lowdit/region.html`) | **décision requise** |
| 390 / 768 / 1280 px, clavier, sans JS, `reduced-motion`, `forced-colors`, 1 marque (Lowdit) | palier T5 (`R5-architecture-css-composants`), appliqué à la page | à rejouer par parcours |
| Validation humaine | jalon, captures des 5 pages | à chaque parcours |

### Mesure du 2026-12-10 (premier passage de `check-titres`)

```
Brand            : 58 pages, 38 redirections ignorées, 4 pages en écart
  brand/laboratoire-palettes : h1 → h3 « Outils externes »
  composants/quiz-drill      : 2 h1
  patterns/blocs/bande-pleine: h1 → h3 « Mise en avant »
  styleguide                 : 2 h1
repogo exampleSite : 11 pages, 0 écart
fromago exampleSite: 16 pages, 0 écart
minigo exampleSite : 12 pages, 0 écart
```

Les 4 écarts de Brand sont des pages de démonstration de composants (titres d'exemple dans la page) :
à corriger ou à exempter explicitement, décision en R6.

## Points ouverts

1. **Ordre des régions.** Pour le contrôler, il faut que le HTML le dise (par exemple
   `data-region="corps"` sur l'enveloppe). Cela change le rendu de toutes les pages : à décider.
2. **Marques testées.** Une seule (Lowdit) : décision du 2026-12-12, décliner des marques est un chemin annexe. Le kit garde le mécanisme (marque en données, échelle fermée, contraste mesuré au build par `data/lowdit/contraste.yaml`), pas de marque de variante livrée ni testée.
3. **Pages d'état limite.** `404.html` ou liste vide : à trancher par modèle.
