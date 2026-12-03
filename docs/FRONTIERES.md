# Frontières d'un dépôt — `scripts/check-frontieres.mjs`

> **Statut : canon** (2026-12-02). Règles de séparation des couches
> (REGLES-UNIVERS-LOWDIT §0 ; contrat C1–C7 de LOWDIT-CASCADE-ET-UNIVERS),
> vérifiées sur **un** dépôt à la fois. Le contrôle ne connaît aucun dépôt
> de l'univers : ce qu'il sait vient du dépôt lu et de la cascade que Hugo
> calcule pour lui. Le contrôle de tout l'univers (hiérarchie, cliquet) vit
> hors du kit et appelle celui-ci sur chaque dépôt.

## Usage

```sh
node scripts/check-frontieres.mjs <dépôt>              # sortie 1 si violation
node scripts/check-frontieres.mjs <dépôt> --rapport    # toujours 0 (CI)
  --json F                # résultat dans F (sinon sortie standard)
  --modules follow|pinned # défaut follow (comme la CI hugo-pages)
  --connus a,b,c          # noms à chercher pour F3 (donnés par l'appelant)
  --role kit|module|site  # sinon déduit du dépôt
```

**Cascade.** `hugo config mounts` avec `HUGO_MODULE_WORKSPACE=off` : jamais
l'espace de travail local, toujours ce que Hugo résout pour ce dépôt.
`pinned` lit le go.mod tel quel. `follow` (défaut) résout chaque module
`github.com/lowdit/*` sur sa branche par défaut, jusqu'au point fixe, dans
une copie temporaire de la config et du go.mod — comme la CI ; un `replace`
vers un dossier hors du dépôt est retiré (absent en CI), un `replace` vers
le dépôt lui-même est gardé. Le dépôt n'est jamais modifié.

**Rôle.** `kit` : le dépôt qui contient l'assemblage des feuilles
(`lowdit/css-sheets`) ; `module` : un `exampleSite/` ou un `theme.toml` ;
`site` : un `content/`.

## Règles

| Règle | Ce qui est vérifié | Clé d'une violation |
| --- | --- | --- |
| **F1** dépendances déclarées | tout `partial "x"` et tout `resources.Get "x"` (nom littéral, hors `with` et `templates.Exists`) existe dans le dépôt ou un module de sa cascade | `F1\|partial x.html` |
| **F2** tout ce qui est lu est défini | chaque `var(--x)` lu par une feuille ou un gabarit du dépôt (et `getPropertyValue('--x')` d'un script) est déclaré dans le dépôt ou sa cascade : feuilles, gabarits (`--x:`), scripts (`setProperty('--x', …)`), variables générées depuis la marque (`palette`, `roles`, `accents`, `polices`, `rythme` de `data/lowdit/marque.yaml` et `data/marque.yaml`), réglages publics d'un contrat (`contract/api.json`, `variables`) | `F2\|--x` |
| **F3** aucune référence vers le haut | le code d'un module ou du kit (gabarits, feuilles, scripts, données, i18n, config ; commentaires exclus) ne nomme aucun des `--connus` qui ne soit ni lui-même ni une dépendance. Sans `--connus` : partiel (rien à chercher). Un site est en haut : sans objet | `F3\|<fichier>\|<nom>` |
| **F4** remplacement déclaré | un fichier de `layouts/` ou `assets/` au même chemin qu'un module du dessous (cascade du dépôt, et pour un module celle de son exampleSite) est déclaré dans `masque:` (`data/lowdit/modules/<nom>.yaml`) ; une **copie identique** est une erreur, déclarée ou non ; un chemin sous `candidats/` n'est jamais un masque | `F4\|masque\|<chemin>`, `F4\|copie\|<chemin>` |
| **F5** feuilles chargées par le kit seul | aucun `<link rel=stylesheet>` ni `<style>` dans les gabarits d'un dépôt qui n'est pas le kit (une feuille se déclare : `docs/CSS.md`, « Feuilles de page ») | `F5\|<fichier>\|link#n` |
| **F7** un module marche seul | l'exampleSite d'un module se construit avec **un seul** `theme` (le module importe ses dépendances) | `F7\|exampleSite` |
| **F8** aucune version figée | ni le `go.mod` du dépôt ni celui de son `exampleSite/` n'ont de `require github.com/lowdit/*` : nos dépôts suivent la dernière version (en local `bin/hugo.work`, en CI la branche par défaut) ; le `replace` d'un module sur lui-même (`=> ../`) reste ; `go.sum` n'est pas suivi | `F8\|<go.mod>\|<module>` |

F6 (léger : budget par page) est tenu par `scripts/check-css-budget.mjs`.

F8 vaut pour les dépôts de l'univers (modules, exampleSites, sites à nous).
Un site **client** fige ses versions par choix (`go.mod` + `go.sum`,
`lowtech-dev-method/docs/TAGS-MODULES-HUGO.md`) : l'appelant ne lui applique
pas le contrôle, ou lit F8 comme une information.

Déclarer un masque :

```yaml
# data/lowdit/modules/<nom>.yaml
masque:
  layouts/_default/single.html: modèle de rapport propre (régions non posées)
```

## Sortie

```json
{ "depot": "…", "role": "module", "modules": "follow",
  "cascade": ["github.com/…@v…"], "f3": "complet",
  "total": 3, "regles": { "F1": 0, "F2": 1, "F3": 0, "F4": 1, "F5": 1, "F7": 0, "F8": 0 },
  "violations": [ { "regle": "F4", "cle": "F4|masque|layouts/_default/single.html",
                    "detail": "…", "fichier": "layouts/_default/single.html" } ] }
```

Les clés ne contiennent pas de numéro de ligne : un cliquet compare des clés
(une clé absente de sa base = violation nouvelle).

## Où il tourne

- **CI** : le workflow réutilisable `hugo-pages` l'appelle après le build
  (`--rapport`, résumé dans la page du job) : il informe, il ne bloque pas.
- **Univers** : le contrôle de l'univers l'appelle sur chaque dépôt avec la
  liste des noms (`--connus`) et tient le cliquet des violations connues ;
  c'est ce compteur qui fait foi pour les fils de travail.
