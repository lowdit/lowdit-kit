# Philosophie de Lowdit

## Le produit

Une donnée entre dans un gabarit et devient une page. La marque l'habille, le modèle la compose, le
module apporte ses modèles, le site choisit. Ce qui ne sert pas cette phrase est de l'inspiration, ou
se supprime.

## Six couches

| Couche | Contient | Exemple |
| --- | --- | --- |
| 1 · Données | des faits bruts, sans mise en forme | les constats d'un audit |
| 2 · Contenu | du texte en Markdown, lisible sans le site | une page de rapport |
| 3 · Marque | l'identité et le rythme, en données | couleurs, polices, échelle |
| 4 · Kit | la coque HTML, les couches CSS, les composants | l'accordéon |
| 5 · Module | un moteur et ses modèles | le modèle `rapport` |
| 6 · Site | le contenu, la marque et le modèle choisis | un site client |

Une couche ne dépend que des couches du dessous. Elle reçoit un défaut et le surcharge ; elle ne le
recopie jamais.

## Une cascade à tous les niveaux

Partout, la même mécanique : **un défaut, une surcharge déclarée**.

- **CSS** : des couches dans un ordre fixe ; la plus haute gagne, sans astuce de sélecteur.
- **Modules Hugo** : le site l'emporte sur le module, le module sur le kit. On remplace un fichier en
  le déclarant, ou on étend par une accroche, un bloc, un réglage.
- **HTML** : une coque commune et des régions nommées ; un modèle les remplit, une région vide
  disparaît.
- **Projets** : la marque par défaut, puis le fichier du site qui n'écrit que ce qui change.

Quand un besoin ne passe par aucune surcharge prévue, c'est un manque du dessous : on le signale, on
ne le contourne pas.

## Quatre niveaux de règle

| Niveau | Forme | Qui la change |
| --- | --- | --- |
| Cœur | une ligne et un contrôle ou un exemplaire ; elle bloque | l'humain, au jalon |
| Extension | une ligne « à préciser » | l'IA, en écrivant son choix |
| Candidat | du code qui tourne sur un site | l'IA |
| Inspiration | un lien, une note, un essai ; jamais directement une règle | libre |

Les règles vivent en données, dans `data/lowdit/regles.yaml`. Une règle qui n'est pas là n'existe pas.

## Ce qu'est lowtech

Lowtech, c'est construire pour **durer des dizaines d'années**, et pour être **repris en quelques
minutes** par quelqu'un sans gros bagage technique.

- Peu de pièces : Hugo, du HTML, du CSS, des fichiers de données. Pas de chaîne de construction à
  entretenir.
- Une page se lit sans JavaScript ; le script n'ajoute que du confort.
- Le contenu survit au thème : on peut changer de site sans réécrire un texte.

Le bancal est permis. Une règle d'extension peut être floue, un candidat imparfait. C'est la
simplicité qui permet de corriger : il n'y a qu'un endroit où chercher, et un contrôle qui dit si
c'est réparé.
