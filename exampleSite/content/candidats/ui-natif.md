---
title: "Candidat — UI natif, zéro script"
description: "Trois recettes du navigateur, sans JavaScript (essai candidat, veille Master UI du 2026-12-11)."
lowdit:
  feuilles: [candidats/ui-natif]
---

Essai **candidat** — niveau « Candidat » du univers : du code qui tourne sur un
site, pas encore une règle. Source d'inspiration : [Master UI](https://ui.master.co/)
(MIT), fiche de veille
`lowtech-dev-method/revues/veille/VEILLE-2026-12-11-master-ui.md`.
Chaque recette est un ajout progressif : sans le CSS récent, l'élément natif
marche quand même.

## 1. Accordéon exclusif animé {#accordeon}

Trois `<details>` partagent le même `name` : le navigateur n'en ouvre qu'un à
la fois. Le panneau s'anime en hauteur (`interpolate-size` +
`::details-content`). Sans support, chaque panneau s'ouvre instantanément —
rien ne casse.

<details class="candidat-accordeon" name="recette" open>
  <summary><h3>Un seul panneau ouvert à la fois</h3></summary>
  <div>Le partage d'un attribut <code>name</code> entre plusieurs
  <code>&lt;details&gt;</code> est lu par le navigateur : ouvrir un panneau
  ferme le précédent, sans script ni compteur. C'est le comportement
  « accordéon » que le composant <code>lowdit-accordion</code> du kit
  pourrait adopter.</div>
</details>

<details class="candidat-accordeon" name="recette">
  <summary><h3>Animation de hauteur</h3></summary>
  <div><code>::details-content</code> enveloppe le panneau ;
  <code>interpolate-size: allow-keywords</code> autorise
  <code>block-size: auto</code> à s'interpoler. Le kit anime déjà l'opacité
  du panneau dans <code>accordion.css</code> : cette recette ajoute la
  hauteur, dans le même esprit et sous la même garde de mouvement
  réduit.</div>
</details>

<details class="candidat-accordeon" name="recette">
  <summary><h3>Ce qui reste à décider</h3></summary>
  <div>La promotion en composant se décide au jalon : nom des classes, place
  de la recette (le composant existant ? une variante ?), et relevé des
  supports sur les cibles navigateurs de l'univers.</div>
</details>

## 2. Menu ancré sans script {#menu}

Le bouton porte `popovertarget`, le panneau l'attribut `popover` : ouverture,
`Escape` et fermeture au clic dehors sont au navigateur. Ancré près du bouton
où le navigateur sait faire (`position-area`), centré sinon — fonctionnel
partout.

<div class="candidat-menu">
  <button type="button" class="lowdit-btn" popovertarget="menu-recettes">Recettes de la page</button>
  <div id="menu-recettes" popover>
    <a href="#accordeon">Accordéon exclusif animé</a>
    <a href="#menu">Menu ancré sans script</a>
    <a href="#champ">Champ qui grandit</a>
  </div>
</div>

## 3. Champ qui grandit {#champ}

`field-sizing: content` : la zone suit sa saisie jusqu'à son plafond, puis
défile. Sans support, un `<textarea>` ordinaire — l'attribut `rows` reste.

<div class="candidat-champ">
  <label for="remarque">Remarque sur l'essai</label>
  <textarea id="remarque" rows="3"></textarea>
</div>

---

Replis observables : sur Firefox, le menu s'ouvre centré et le champ garde
ses barres de défilement ; les trois recettes restent utilisables au clavier
et au lecteur d'écran, ce sont des éléments natifs.