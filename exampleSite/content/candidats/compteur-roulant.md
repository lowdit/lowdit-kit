---
title: "Candidat — compteur roulant, chiffres en CSS pur"
description: "Un nombre dont les chiffres roulent en CSS, avec la valeur lue une seule fois par les lecteurs d'écran (essai candidat, veille du 2026-12-13)."
lowdit:
  feuilles: [candidats/compteur-roulant]
---

Essai **candidat** — niveau « Candidat » de l'univers : du code qui tourne sur un
site, pas encore une règle. Source : [diegohaz, « Rolling numbers in pure
CSS »](https://codepen.io/diegohaz/pen/ogWOQWw) (CodePen), lu dans le code le
2026-12-13 ; fiche de veille
`lowtech-dev-method/revues/veille/VEILLE-2026-12-13-x-likes-plateforme-css-a11y.md`.

## 1. Le motif {#motif}

Un nombre écrit par le serveur (`--lowdit-compteur-valeur`), des colonnes de
chiffres qui roulent quand il change. Le CSS ne reçoit rien d'autre : ni la
longueur du nombre, ni le séparateur de milliers.

<div class="candidat-compteur-demo">
  <button type="button" class="candidat-compteur-demo__pas" data-compteur-pas="-1" aria-label="Un abonné de moins">−</button>
  <span class="lowdit-compteur candidat-compteur-demo__nombre" data-compteur style="--lowdit-compteur-valeur: 1289">
    <span class="visually-hidden" data-compteur-lisible>1 289 abonnés</span>
    <span class="lowdit-compteur__chiffres" aria-hidden="true">
      <span class="lowdit-compteur__chiffre" style="--lowdit-compteur-place: 1000"></span>
      <span class="lowdit-compteur__separateur" style="--lowdit-compteur-place: 1000">&nbsp;</span>
      <span class="lowdit-compteur__chiffre" style="--lowdit-compteur-place: 100"></span>
      <span class="lowdit-compteur__chiffre" style="--lowdit-compteur-place: 10"></span>
      <span class="lowdit-compteur__chiffre" style="--lowdit-compteur-place: 1"></span>
    </span>
  </span>
  <span class="candidat-compteur-demo__legende">abonnés</span>
  <button type="button" class="candidat-compteur-demo__pas" data-compteur-pas="1" aria-label="Un abonné de plus">+</button>
</div>

Deux propriétés portent tout : `@property` enregistre la valeur comme un
`<number>`, sinon elle saute d'un nombre à l'autre au lieu de les traverser ;
`round(down, valeur / position)` donne la ligne de chaque colonne, une retenue
(`--lowdit-compteur-retenue`) fait rouler un chiffre quand ceux du dessous
passent de 9 à 0.

## 2. Les positions qui n'existent pas encore {#positions}

Chaque colonne porte sa position (`--lowdit-compteur-place`). Tant que la
valeur ne l'atteint pas, la colonne est refermée (`max-inline-size: 0`,
`opacity: 0`) : 42 s'affiche « 42 », et non « 0 042 ». La largeur d'un chiffre
est connue (`1ch`) parce que les chiffres sont tabulaires.

## 3. L'arbre d'accessibilité {#arbre}

C'est le point de la source, et celui qu'on rate le plus souvent. Ce qui est
lu par un lecteur d'écran n'est **pas** ce qui est vu :

- la rangée des chiffres est un décor : `aria-hidden="true"`, et chaque colonne
  porte en second rideau un texte alternatif vide (`content: … / ""`) ;
- la valeur est écrite **une fois**, en clair, dans un `.visually-hidden` :
  « 1 289 abonnés », lue d'un bloc, pas chiffre par chiffre ;
- le roulement est coupé sous `prefers-reduced-motion: reduce` : la valeur
  change d'un coup.

La conséquence est une contrainte d'écriture : l'appelant écrit le nombre
**deux fois** — une fois pour l'œil (`--lowdit-compteur-valeur`), une fois pour
l'arbre (le texte lisible). La source évite cette duplication avec
`counter()` + `clip-path` ; ce candidat ne le fait pas, `counter-reset` avec un
`calc()` sur variable n'étant pas acquis sur nos cibles, et un compteur muet
laisserait le nombre sans nom.

## 4. Ce qui reste à décider {#decider}

- Le nom et la place : un composant `lowdit-compteur`, ou une composition ?
- L'écriture de la valeur lisible par le gabarit, au lieu de la laisser à
  l'appelant.
- Les supports réels de `round()` et `mod()` sur les cibles de l'univers :
  sans eux, la colonne s'affiche figée sur « 0 ».
- Les nombres négatifs, les très grands nombres, la localisation du séparateur
  (espace ici, virgule dans la source) : hors périmètre pour l'instant.

<script>
  // Démonstration : le script ne fait que poser la valeur, comme le ferait
  // l'application. Le CSS fait le reste.
  for (const racine of document.querySelectorAll("[data-compteur]")) {
    const lisible = racine.querySelector("[data-compteur-lisible]");
    const poser = (n) => {
      const valeur = Math.min(9998, Math.max(0, n));
      racine.style.setProperty("--lowdit-compteur-valeur", valeur);
      lisible.textContent = valeur.toLocaleString("fr-FR") + " abonnés";
    };
    for (const bouton of racine.parentElement.querySelectorAll("[data-compteur-pas]")) {
      bouton.addEventListener("click", () => {
        const courant = Number(racine.style.getPropertyValue("--lowdit-compteur-valeur")) || 0;
        poser(courant + Number(bouton.dataset.compteurPas));
      });
    }
  }
</script>