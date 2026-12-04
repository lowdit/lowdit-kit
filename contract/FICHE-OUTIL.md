# Fiche outil — modèle

> **Version :** 1 · 2026-12-04 · proposition (à valider par l'humain).
> **Objet :** décrire **simplement** ce que fait un dépôt ou module, pour qu'un humain le comprenne sans lire son README technique. La fiche vit **dans le dépôt** et sert de **matière de langage** au cycle de construction (Lowtus, site client, appel d'offres, présentation).
> **Ce n'est pas** un argumentaire commercial : pas de prix, pas de promesse, pas de nombre d'utilisateurs, pas de palmarès.

## Règles

1. **Un dépôt, une fiche.** Le nom du fichier : `FICHE.md` à la racine du dépôt. La fiche dit ce que fait *ce* dépôt, pas ceux qu'il utilise (une ligne « repose sur » suffit).
2. **Cinq blocs, dans cet ordre.** On ne saute pas un bloc ; on l'écrit court.
3. **Deux registres superposés.**
   - **Texte lisible** : français courant, phrases courtes, pas de jargon en ouverture (le mot technique va entre parenthèses, après).
   - **Données structurées** : un bloc YAML en tête (voir plus bas) que le kit lit pour produire la page et l'index. Les deux disent la **même chose** ; le texte ne doit pas contredire le YAML.
4. **Limité, pas exhaustif.** Les fonctionnalités sont **celles qui permettent de comprendre l'outil**, pas le catalogue complet. Le catalogue complet reste dans le README / `docs/`. **Repère : 3 à 8 fonctionnalités.** Au-delà, trier ce qui sert à raconter l'outil.
5. **Dire aussi ce que l'outil ne fait pas.** C'est ce qui le définit le mieux.
6. **Le diagramme est obligatoire.** Un seul, *entrée → outil → sortie* (source SeeCode + export SVG versionnés dans le dépôt, voir § Diagramme). Le rendu de la fiche l'intègre.
7. **Pas de « solution ».** Pas d'adjectifs de vente. On décrit ce qui est fait, au présent, avec des verbes simples.

## Le gabarit (à copier dans le dépôt)

```markdown
---
fiche: 1
nom: Repogo
une_phrase: "Des pages web qui deviennent des rapports PDF paginés."
type: "Thème Hugo print"
etat: "exampleSite prêt"   # exampleSite prêt | outil de travail | labo | brique partagée
repose_sur: ["lowdit-kit"]
demo: "https://lowdit.github.io/repogo/"
fonctionnalites:
  - titre: "Imprimer un site en PDF A4"
    dit: "On écrit des pages web ; Repogo produit aussi une version paginée à archiver."
  - titre: "Choisir un modèle de document"
    dit: "Le même site peut produire un rapport, un magazine ou un courrier."
  # 3 à 8 entrées maximum
ne_fait_pas:
  - "Ne crée pas le contenu : il le met en page."
  - "N'est pas un serveur : le PDF est produit à la construction du site."
diagramme: "images/fiche-repogo.svg"
---

# Repogo

## À quoi ça sert

Un site Hugo se lit à l'écran ; Repogo en fait aussi un document papier. On l'utilise
quand un contenu doit être **archivé**, **imprimé** ou **remis** à quelqu'un — un
rapport, un compte rendu, une brochure — sans recréer une version Word à la main.

## Les fonctionnalités, en clair

- **Imprimer un site en PDF A4** — on écrit des pages web ; Repogo produit aussi
  une version paginée, avec marges et numéros de page.
- **Choisir un modèle de document** — rapport, magazine, courrier : le contenu
  reste le même, la mise en page change.

## Ce que ce n'est pas

- Repogo **ne crée pas** le contenu : il le met en page.
- Ce n'est **pas un serveur** : le PDF est produit quand le site est construit.

## Le diagramme

![Repogo : des pages Hugo vers l'écran et vers le PDF](images/fiche-repogo.svg)

*Le même contenu devient une page web à lire en ligne et un PDF à archiver.
Source : [`diagrams/fiche-repogo.json`](diagrams/fiche-repogo.json).*

## Ce qu'on peut en dire

*(3 à 5 phrases prêtes à copier dans un slide, un site ou un dossier.)*

- « Repogo part de pages web classiques et produit un PDF paginé prêt à archiver. »
- « Le contenu et la mise en page sont séparés : le même texte peut devenir
  un rapport ou un magazine. »
- « Il s'utilise avec le kit Lowdit, donc la charte et les contrastes sont déjà
  réglés. »
```

## Le diagramme

- **Source :** SeeCode, spec JSON versionnée dans le dépôt (`diagrams/fiche-<nom>.json`).
- **Export :** SVG (vectoriel, lisible, imprimable), versionné à côté (`images/fiche-<nom>.svg`).
- **Format :** type `architecture` ou `flowchart`, **≤ 6 nœuds** : *ce qui entre → l'outil (focal) → ce qui sort*. Le sous-titre des nœuds porte le vocabulaire technique, l'étiquette porte les mots simples.
- **Regénérer :** `node ~/.agents/skills/seecode/scripts/seecode.mjs render source/fiche-<nom>.json` puis `… export export/fiche-<nom>.html --formats svg`.

## Où la fiche apparaît

| Surface | Rôle |
| --- | --- |
| **Le dépôt** (`FICHE.md`) | **Source unique** ; ce que la fiche dit des fonctionnalités est la référence |
| **Le site du module** | Rendu par le kit (gabarit `fiche`), si le dépôt a un `exampleSite` |
| **`lowdit-site`** | Une page « fiches » liste **toutes** les fiches (nom, une phrase, état) et mène au détail : on vérifie la cohérence de l'univers d'un coup d'œil |
| **Cycle de construction** | On ouvre les fiches, on copie « Ce qu'on peut en dire » ; la fiche est la **preuve lisible** que l'agent peut citer sans lire le code |

## Pour les agents

La fiche est **la** description de référence d'un outil : quand un agent ou un humain doit présenter un dépôt, il part de la fiche, pas du README technique. Les champs YAML (`fonctionnalites`, `ne_fait_pas`) sont lisibles machine ; le texte (`## À quoi ça sert`, `## Ce qu'on peut en dire`) est cité tel quel.
