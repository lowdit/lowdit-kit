---
title: "Candidat — graphique en barres accessible"
description: "Une donnée entre dans un gabarit et devient une figure : titre, phrase à retenir, barres horizontales avec la valeur écrite, tableau de données. Sans JavaScript (essai candidat, demande de l'humain du 2026-12-22)."
layout: graphique
lowdit:
  feuilles: [candidats/graphique-barres]
---

Essai **candidat** — niveau « Candidat » de l'univers : du code qui tourne sur un
site, pas encore une règle. Toutes les données de cette page sont **fictives** :
inventées pour la démonstration, sans rapport avec une mesure réelle. Source de la
question : la fiche de veille « Un graphique accessible par défaut dispense-t-il
de tester vos données ? » (accessibility-courses, 2026-11-12).

## 1. Le motif {#motif}

La figure se lit d'abord comme du texte : un titre, une phrase qui dit **quoi
retenir**, puis une ligne par catégorie (« Nord, 48 pages »). La barre est un
décor ajouté au texte, jamais l'information. Le tableau de données, replié, porte
le même contenu.

{{< graphique-barres jeu="usage" >}}

## 2. Les cas limites {#cas}

**Zéro est une mesure.** Nord vaut 0 : la valeur est écrite, il n'y a pas de barre.

{{< graphique-barres jeu="zero" >}}

**Absent n'est pas zéro.** La valeur de Sud n'a pas été mesurée : la ligne dit
« Donnée absente », la piste est en pointillés, et le tableau ne laisse pas de
cellule vide.

{{< graphique-barres jeu="absente" >}}

**Un libellé long** revient à la ligne : il n'est ni coupé ni tronqué.

{{< graphique-barres jeu="libelle-long" >}}

**Une seule donnée.** Sans total visé, une barre seule serait toujours pleine, donc
sans sens : le jeu de données donne le total (60), la barre en montre la part.

{{< graphique-barres jeu="unique" >}}

## 3. Sur la surface « nuit » {#nuit}

Les rôles de couleur suivent la surface : texte, fond et barre gardent leur contraste.

<div class="candidat-graphique-demo-nuit" data-surface="nuit">

{{< graphique-barres jeu="sur-nuit" >}}

</div>

## 4. Ce qui est refusé {#refus}

La construction s'arrête, avec un message en français, plutôt que de dessiner un
graphique faux : valeur **négative** (« Sud est négative (-3) … »), valeur qui
**n'est pas un nombre**, **titre** ou **phrase à retenir** manquants, jeu de
données inconnu, total (`max`) plus petit qu'une valeur, donnée réelle sans
`source`. Les valeurs négatives ne sont pas gérées : un axe qui part de zéro les
fausserait.

## 5. Ce qui reste à décider {#decider}

- Le nom et la place : un composant `lowdit-graphique` du kit, ou un gabarit de
  site ? Le gabarit est ici un *shortcode* de l'exemple, pas un fichier du kit.
- Les textes (« Donnée absente », « À retenir », « Tableau de données ») : à passer
  par l'i18n du kit à la promotion.
- Plusieurs séries, barres verticales, valeurs négatives : hors périmètre.
- À essayer avec de vraies personnes : lecteurs d'écran (VoiceOver, NVDA, JAWS),
  appareils réels. Les mesures de cette page sont celles d'un navigateur sans
  interface (`scripts/graphique-barres.test.mjs`).
