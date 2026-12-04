---
title: Un document autonome
description: Une page rendue dans la coque et en document à imprimer.
accent: "#7a3b8f"
org: atelier
---

La version web de cette page est dans la coque du kit. Sa [version à
imprimer](print.html) est un document autonome : une page HTML complète, sans
la coque, qui reçoit la base de marque du site et les feuilles déclarées
pour le document `demo/rapport`.

## Ce que le document reçoit

- la base de marque : polices, couleurs, rythme, jetons, sans `@layer` ;
- une feuille de document, pour l'écran et l'impression ;
- une feuille d'impression, seulement dans la sortie `print` ;
- une feuille d'écran que Paged.js ignore (`data-pagedjs-ignore`) ;
- une feuille générée depuis le front matter (`accent`) ;
- la feuille de l'organisation (`org`), si elle existe.
