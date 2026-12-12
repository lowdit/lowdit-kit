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

Un besoin sans surcharge prévue est un manque du dessous : on le signale, on ne le contourne pas.

## Quatre niveaux de règle

Cœur (bloque ; l'humain), extension (« à préciser » ; l'IA), candidat (code sur un site ; l'IA),
inspiration (jamais une règle). Détail : `AGENTS.md` racine. Les règles vivent dans
`data/lowdit/regles.yaml` ; une règle qui n'est pas là n'existe pas.

## Cinq principes de lecture

1. **Le contenu est le sujet** : la mise en page sert la lecture, sans hero qui le pousse hors écran.
2. **Le contexte ne se perd pas** : section, page courante et pages sœurs restent visibles.
3. **La forme suit la fonction** : une planche n'est pas de la prose ; pas de « dashboard SaaS » par défaut.
4. **La sobriété est une règle d'accessibilité** : peu de couleurs, peu d'animations, jamais la couleur seule.
5. **Le système est programmable** : données, `data-*`, jetons ; pas de CSS adopté parce que récent.

## Ce qu'est lowtech

Construire pour **durer des dizaines d'années** et pour être **repris en quelques minutes** par quelqu'un
sans gros bagage technique : peu de pièces (Hugo, HTML, CSS, données), une page lisible sans JavaScript,
un contenu qui survit au thème. Le bancal est permis ; la simplicité permet de corriger (un seul endroit
où chercher, un contrôle qui dit si c'est réparé).

## Humain et IA

- On élargit dans le Cerveau (veille, idées), puis on concentre à un jalon : une règle entre si elle
  devient un contrôle ou en remplace une autre.
- L'humain décide du cap, du périmètre et de ce qui est irréversible ; l'IA décide du détail (noms,
  valeurs) et le note.
- Ce qui décide est hors de la session et se vérifie : contrôle, exemplaire, preuve rejouée.
- Tout ce qui se fait avec l'IA se fait aussi sans elle : mêmes fichiers, mêmes contrôles.
