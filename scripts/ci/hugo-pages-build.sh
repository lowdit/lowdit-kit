#!/usr/bin/env bash
# Build Hugo d'un dépôt Lowdit pour GitHub Pages.
# Source unique : lowdit-kit/scripts/ci/ (appelé par .github/workflows/hugo-pages.yml).
# Aucune copie dans les dépôts : ils appellent le workflow réutilisable.
set -euo pipefail

ROOT="${HUGO_ROOT:-$(pwd)}"
cd "$ROOT"
# LOWDIT_MODULES_ONLY=1 : résout les modules puis s'arrête (hébergeurs qui
# lancent leur propre commande hugo, ex. Netlify pour le blog).
if [ "${LOWDIT_MODULES_ONLY:-}" = 1 ]; then BASE_URL=""; else
  BASE_URL="${1:?Usage: hugo-pages-build.sh <baseURL>}"; fi

resolve_site_dir() {
  if [ -n "${HUGO_SITE_DIR:-}" ]; then echo "$HUGO_SITE_DIR"; return; fi
  if [ -f .github/hugo-site-dir ]; then tr -d ' \n\r' < .github/hugo-site-dir; return; fi
  if [ -f hugo.toml ] || [ -f config.toml ] || [ -f config/_default/hugo.toml ]; then echo "."; return; fi
  if [ -f exampleSite/hugo.toml ] || [ -f exampleSite/config.toml ] || [ -d exampleSite/config ]; then echo "exampleSite"; return; fi
  echo "ERROR: aucune config Hugo à la racine ni dans exampleSite/" >&2
  exit 1
}

SITE_DIR="$(resolve_site_dir)"
# Modules publics : résolution par le proxy Go (pas de clone git, pas de
# « shallow file has changed » sur les clones superficiels).
export HUGO_MODULE_PROXY="${HUGO_MODULE_PROXY:-https://proxy.golang.org,direct}"
# Pas d'espace de travail local (bin/hugo.work) en CI.
export HUGO_MODULE_WORKSPACE=off
export HUGO_ENVIRONMENT=production
echo "→ Répertoire Hugo : $SITE_DIR"

# Retire les replace dont la cible n'existe pas en CI (voisins du disque local).
drop_missing_replaces() {
  local mod="$1/go.mod" out="" changed=0 line target
  [ -f "$mod" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ ^replace[[:space:]]+[^[:space:]]+[[:space:]]+=\>[[:space:]]*(.+)$ ]]; then
      target="$(echo "${BASH_REMATCH[1]%%#*}" | xargs)"
      if [ ! -f "$1/$target/go.mod" ]; then
        changed=1; echo "→ go.mod : replace ignoré (cible absente : $target)" >&2; continue
      fi
    fi
    out+="$line"$'\n'
  done < "$mod"
  [ "$changed" -eq 1 ] && printf '%s' "$out" > "$mod"
  return 0
}

if [ -f "$SITE_DIR/go.mod" ]; then
  drop_missing_replaces "$SITE_DIR"
  # Les sites suivent la branche par défaut des modules Lowdit (test de
  # compatibilité permanent). LOWDIT_MODULES=pinned garde les versions du go.mod
  # (politique : lowtech-dev-method/docs/TAGS-MODULES-HUGO.md).
  # On résout la branche par défaut en SHA : `go get mod@HEAD` échoue sur les
  # clones superficiels (« shallow file has changed since we read it »).
  # Jusqu'au point fixe : un module suivi peut en amener un autre (un site →
  # son module → le kit) ; sans cela le second garde la version du go.mod
  # du premier (souvent un vieux tag).
  if [ "${LOWDIT_MODULES:-follow}" = "follow" ]; then
    replaced="$(sed -n 's/^replace \([^ ]*\) =>.*/\1/p' "$SITE_DIR/go.mod")"
    self="$(sed -n "s/^module \(.*\)/\1/p" "$SITE_DIR/go.mod")"
    done_mods=" $self "
    for _round in 1 2 3 4 5 6; do
      todo=""
      for mod in $( (cd "$SITE_DIR" && hugo mod graph 2>/dev/null; cat go.mod) | grep -oE 'github\.com/lowdit/[a-z0-9.-]+' | sort -u); do
        case "$done_mods" in *" $mod "*) continue ;; esac
        printf '%s\n' "$replaced" | grep -qx "$mod" && { done_mods="$done_mods$mod "; continue; }
        todo="$todo $mod"
      done
      [ -n "$todo" ] || break
      for mod in $todo; do
        done_mods="$done_mods$mod "
        sha="$(git ls-remote "https://$mod.git" HEAD | cut -f1)"
        [ -n "$sha" ] || { echo "ERROR: branche par défaut introuvable pour $mod" >&2; exit 1; }
        echo "→ $mod@$sha"
        (cd "$SITE_DIR" && hugo mod get "$mod@$sha")
      done
    done
  fi
  (cd "$SITE_DIR" && hugo mod get ./...)
fi

if [ "${LOWDIT_MODULES_ONLY:-}" = 1 ]; then echo "OK: modules résolus"; exit 0; fi

# Recherche Pagefind : script fourni par le module lui-même (ex. minigo).
if [ "${HUGO_SKIP_PAGEFIND:-}" != "1" ] && [ -f scripts/build-with-pagefind.sh ] && \
   grep -qsE 'search\s*=\s*"pagefind"' "$SITE_DIR/hugo.toml" "$SITE_DIR/config.toml"; then
  HUGO_BASEURL="$BASE_URL" ./scripts/build-with-pagefind.sh "$SITE_DIR"
else
  hugo -s "$SITE_DIR" --minify --environment production --baseURL "$BASE_URL"
fi
echo "OK: $SITE_DIR/public"
