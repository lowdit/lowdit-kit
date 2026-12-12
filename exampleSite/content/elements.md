---
title: Éléments
description: Les balises HTML natives habillées par la marque, sans aucune classe, dans une page de lecture réelle.
---

Cette page n'utilise que du Markdown. Chaque balise reçoit la marque du site par la couche `base`
du kit : titres, paragraphes, listes, citation, code, tableau. Changez de marque et tout suit.

## Un paragraphe et ses liens

Un texte se lit à une mesure confortable, autour de 68 caractères par ligne. Un [lien vers les
composants](/composants/) se distingue par sa couleur et son soulignement, jamais par la couleur
seule. Le **gras** marque un mot clé, l'*italique* une nuance, `le code` un nom technique.

## Des listes

Une liste à puces pour des éléments sans ordre :

- la marque, en données ;
- la coque, dans le kit ;
- les modèles, dans les modules.

Une liste numérotée quand l'ordre compte :

1. choisir un modèle ;
2. écrire le contenu ;
3. construire le site.

## Une citation

> Une donnée entre dans un gabarit et devient une page. La marque l'habille, le modèle la compose.

## Du code

```toml
[params.lowdit]
  model = "rapport"
  marque = "terre"
```

## Un tableau

| Couche | Contient | Exemple |
| --- | --- | --- |
| Marque | l'identité en données | couleurs, polices, échelle |
| Kit | la coque et les composants | l'accordéon |
| Module | un moteur et ses modèles | le modèle `rapport` |
{caption="Trois couches de Lowdit"}

### Un titre de troisième niveau

Les niveaux de titre se suivent sans saut : un `h3` vient toujours sous un `h2`.
