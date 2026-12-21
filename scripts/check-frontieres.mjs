#!/usr/bin/env node
// check-frontieres — frontières d'UN dépôt Lowdit (docs/FRONTIERES.md).
//
//   node scripts/check-frontieres.mjs <dépôt> [--connus nom,nom…] [--role kit|module|site]
//                                     [--json F] [--rapport]
//
// Lit seulement le dépôt donné et la cascade que Hugo calcule pour lui
// (`hugo config mounts`, HUGO_MODULE_WORKSPACE=off : le go.mod fait foi) :
// ses gabarits, feuilles, scripts, données (data/lowdit/modules/*.yaml), sa
// config, et les fichiers des modules dont il dépend. Règles :
//
//   F1  dépendances déclarées : tout partial et toute ressource appelés par
//       nom littéral existent dans le dépôt ou dans un module de sa cascade ;
//   F2  tout ce qui est lu est défini : chaque variable CSS lue (var(--x))
//       est déclarée dans le dépôt ou sa cascade (feuilles, gabarits,
//       scripts, variables générées depuis la marque) ;
//   F3  aucune référence vers le haut : le code d'un module (ou du kit) ne
//       nomme aucun dépôt connu hors de lui-même et de ses dépendances
//       (noms donnés par --connus : le contrôle ne connaît aucun dépôt) ;
//   F4  un fichier au même chemin qu'un module de la cascade (masque) est
//       déclaré dans `masque:` (data/lowdit/modules/<nom>.yaml) ; une copie
//       identique est une erreur, déclarée ou non ; `candidats/` n'est
//       jamais un masque ;
//   F5  les feuilles sont chargées par le kit seul : aucun
//       <link rel=stylesheet> ni <style> dans les gabarits d'un dépôt qui
//       n'est pas le kit (préparer une ressource n'est pas la charger : une
//       feuille générée se déclare au kit, regles.yaml, css.feuille-declaree) ;
//   F7  l'exampleSite d'un module se construit avec un seul `theme` ;
//   F8  aucune version figée d'un module github.com/lowdit/* : ni le go.mod
//       du dépôt ni celui de son exampleSite n'ont de `require` vers eux
//       (le dépôt suit la dernière version ; un `replace` sur soi-même
//       reste). Un site client, figé par choix, n'est pas appelé avec F8 :
//       c'est l'appelant qui choisit les dépôts à contrôler.
//
// (F6, budget et poids, est tenu par check-css-budget.mjs.)
//
// Sortie : JSON (--json F, sinon sortie standard) ; résumé sur stderr.
// Codes : 0 sans violation (ou --rapport) ; 1 violation(s) ; 2 erreur.
// Chaque violation a une clé stable (`cle`) : le cliquet de l'univers compare
// des clés, jamais des numéros de ligne.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { readYaml } from './lib/yaml-mini.mjs'

const USAGE = 'Usage : check-frontieres.mjs <dépôt> [--modules follow|pinned] [--connus a,b] [--role kit|module|site] [--json F] [--rapport]'
const argv = process.argv.slice(2)
const opt = { connus: null, role: null, json: null, rapport: false, modules: process.env.LOWDIT_MODULES || 'follow' }
const follow = []
let repoArg = null
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--rapport') opt.rapport = true
  else if (['--connus', '--role', '--json', '--modules'].includes(a)) opt[a.slice(2)] = argv[++i]
  else if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0) }
  else if (a.startsWith('--')) { console.error(`option inconnue : ${a}\n${USAGE}`); process.exit(2) }
  else repoArg = a
}
if (!repoArg) { console.error(USAGE); process.exit(2) }
const repo = resolve(repoArg)

const emit = (out, code) => {
  const json = JSON.stringify(out, null, 2) + '\n'
  if (opt.json) writeFileSync(opt.json, json)
  else writeSync(1, json) // synchrone : process.exit tronquerait un tube (macOS)
  process.exit(code)
}

// ---------------------------------------------------------------- lecture

const CONFIGS = ['hugo.toml', 'hugo.yaml', 'hugo.yml', 'hugo.json', 'config.toml', 'config.yaml', 'config.yml', 'config.json']
const hasConfig = (d) => CONFIGS.some((f) => existsSync(join(d, f))) || existsSync(join(d, 'config/_default'))
const read = (f) => readFileSync(f, 'utf8')
const walk = (d) => {
  if (!existsSync(d)) return []
  const st = statSync(d)
  if (!st.isDirectory()) return [d]
  return readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === '.git') return []
    const p = join(d, e.name)
    return e.isDirectory() ? walk(p) : [p]
  })
}
const shortName = (modPath) => modPath.replace(/\/v\d+$/, '').split('/').pop()

if (!hasConfig(repo)) {
  emit({ outil: 'lowdit-kit check-frontieres', depot: basename(repo), dossier: repo, hugo: false, total: 0, regles: {}, violations: [] }, 0)
}

// Cascade calculée par Hugo, sans espace de travail local.
//  - pinned : le go.mod tel quel ;
//  - follow (défaut, comme la CI hugo-pages) : chaque module github.com/lowdit/*
//    de la cascade est résolu sur sa branche par défaut, dans une copie
//    temporaire de la config et du go.mod. Comme en CI (où seul le dépôt est
//    extrait), un `replace` vers un dossier hors du dépôt est retiré, un
//    `replace` vers le dépôt lui-même est gardé. Le dépôt n'est jamais modifié.
const env = { ...process.env, HUGO_MODULE_WORKSPACE: 'off', HUGO_MODULE_PROXY: process.env.HUGO_MODULE_PROXY ?? 'https://proxy.golang.org,direct' }
const tmps = []
process.on('exit', () => { for (const t of tmps) rmSync(t, { recursive: true, force: true }) })

const parseObjects = (s) => {
  const objects = []
  let depth = 0, start = -1, q = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '\\') i++; else if (c === '"') q = false; continue }
    if (c === '"') q = true
    else if (c === '{') { if (depth++ === 0) start = i }
    else if (c === '}' && --depth === 0) objects.push(JSON.parse(s.slice(start, i + 1)))
  }
  return objects
}

const KINDS = ['layouts', 'assets', 'data', 'i18n', 'static']
const indexFiles = (m) => {
  m.files = new Map() // chemin virtuel (cible de montage) → fichier réel
  for (const mt of m.mounts) {
    const top = mt.target.split('/')[0]
    if (!KINDS.includes(top)) continue
    const src = join(m.dir, mt.source)
    if (!existsSync(src)) continue
    if (!statSync(src).isDirectory()) { m.files.set(mt.target, src); continue }
    for (const f of walk(src)) {
      const v = `${mt.target}/${relative(src, f)}`.replaceAll('\\', '/')
      if (!m.files.has(v)) m.files.set(v, f)
    }
  }
  return m
}

/** Cascade de modules d'un dossier Hugo : [{ path, name, version, dir, mounts, files }], le projet en tête. */
function cascade(siteDir) {
  let cwd = siteDir
  const log = []
  if (opt.modules === 'follow' && existsSync(join(siteDir, 'go.mod'))) {
    const tmp = mkdtempSync(join(tmpdir(), 'lowdit-frontieres-'))
    tmps.push(tmp)
    for (const f of [...CONFIGS, 'go.mod', 'go.sum']) if (existsSync(join(siteDir, f))) cpSync(join(siteDir, f), join(tmp, f))
    if (existsSync(join(siteDir, 'config'))) cpSync(join(siteDir, 'config'), join(tmp, 'config'), { recursive: true })
    const mod = read(join(tmp, 'go.mod')).split('\n').flatMap((l) => {
      const m = l.match(/^(replace\s+\S+(?:\s+\S+)?\s+=>\s+)(\.{1,2}\/?\S*)\s*$/)
      if (!m) return [l]
      const target = resolve(siteDir, m[2])
      return target === repo || target.startsWith(repo + '/') ? [`${m[1]}${target}`] : []
    }).join('\n')
    writeFileSync(join(tmp, 'go.mod'), mod)
    cwd = tmp
    const sh = (cmd, args) => spawnSync(cmd, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 << 20 })
    const replaced = new Set([...mod.matchAll(/^replace\s+(\S+)/gm)].map((m) => m[1]))
    // Jusqu'au point fixe : un module suivi peut en amener un autre (un site
    // → son module → le kit), qu'on suit à son tour.
    const done = new Set([mod.match(/^module\s+(\S+)/m)?.[1], ...replaced])
    for (let round = 0; round < 6; round++) {
      const seen = [...(sh('hugo', ['mod', 'graph']).stdout + read(join(tmp, 'go.mod'))).matchAll(/github\.com\/lowdit\/[a-z0-9.-]+/g)].map((m) => m[0])
      const todo = [...new Set(seen)].filter((m) => !done.has(m))
      if (!todo.length) break
      for (const m of todo) {
        done.add(m)
        const sha = sh('git', ['ls-remote', `https://${m}.git`, 'HEAD']).stdout.split('\t')[0]
        if (!sha) { log.push(`${m} : branche par défaut introuvable`); continue }
        const get = sh('hugo', ['mod', 'get', `${m}@${sha}`])
        log.push(get.status === 0 ? `${m}@${sha.slice(0, 12)}` : `${m} : hugo mod get en échec`)
      }
    }
  }
  const r = spawnSync('hugo', ['config', 'mounts'], { cwd, env, encoding: 'utf8', maxBuffer: 64 << 20 })
  if (r.status !== 0) return { erreur: `hugo config mounts (${relative(repo, siteDir) || '.'}) : code ${r.status} — ${(r.stderr || '').trim().split('\n').slice(-3).join(' / ')}` }
  const mods = parseObjects(r.stdout).map((o, idx) => indexFiles({
    path: o.path, name: shortName(o.path), version: o.version || '', dir: idx === 0 ? siteDir : o.dir.replace(/\/$/, ''), mounts: o.mounts ?? [],
  }))
  return { mods, log }
}

const root = cascade(repo)
if (root.erreur) emit({ outil: 'lowdit-kit check-frontieres', depot: basename(repo), dossier: repo, erreur: root.erreur }, 2)
follow.push(...root.log)
const goMod = existsSync(join(repo, 'go.mod')) ? read(join(repo, 'go.mod')) : ''
const selfPath = goMod.match(/^module\s+(\S+)/m)?.[1] ?? basename(repo)
const self = shortName(selfPath)
const modules = root.mods
Object.assign(modules[0], { path: selfPath, name: self, project: true })
const project = modules[0]
const deps = modules.slice(1)
const depNames = new Set(deps.map((m) => m.name))

const ownersOf = (v) => modules.filter((m) => m.files.has(v))
const filesOf = (m, prefix, exts) => [...m.files].filter(([v]) => v.startsWith(prefix) && (!exts || exts.some((e) => v.endsWith(e))))

const isKit = (m) => m.files.has('layouts/_partials/lowdit/css-sheets.html')
const role = opt.role ?? (isKit(project) ? 'kit'
  : existsSync(join(repo, 'exampleSite')) || existsSync(join(repo, 'theme.toml')) ? 'module'
  : existsSync(join(repo, 'content')) ? 'site' : 'module')

const stripTpl = (s) => s.replace(/\{\{-?\s*\/\*[\s\S]*?\*\/\s*-?\}\}/g, '').replace(/<!--[\s\S]*?-->/g, '')
const stripCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '')
const stripJs = (s) => stripCss(s).replace(/(^|\s)\/\/.*$/gm, '$1')
const stripHash = (s) => s.split('\n').map((l) => l.replace(/(^|\s)#.*$/, '$1')).join('\n')
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length

const violations = []
const add = (regle, cle, detail, fichier) => violations.push({ regle, cle: `${regle}|${cle}`, detail, ...(fichier ? { fichier } : {}) })
const rel = (f) => relative(repo, f)

// ---------------------------------------------------------------- F1

{
  const tpl = filesOf(project, 'layouts/', ['.html', '.xml', '.json', '.txt', '.rss'])
  const seen = new Map()
  for (const [, f] of tpl) {
    const src = stripTpl(read(f))
    const optional = new Set([...src.matchAll(/templates\.Exists\s+"([^"]+)"/g)].map((m) => m[1].replace(/^(_?partials)\//, '')))
    const calls = [
      ...[...src.matchAll(/(?<![."\w])partial(?:Cached)?\s+"([^"{}%]+?)"/g)].map((m) => ['partial', m[1]]),
      ...[...src.matchAll(/(with\s+|if\s+)?resources\.Get\s+"\/?([^"{}%]+?)"/g)].filter((m) => !m[1]).map((m) => ['ressource', m[2]]),
    ]
    for (const [kind, name] of calls) {
      if (kind === 'partial') {
        const n = /\.\w+$/.test(name) ? name : `${name}.html`
        if (optional.has(name) || optional.has(n)) continue
        if (ownersOf(`layouts/_partials/${n}`).length || ownersOf(`layouts/partials/${n}`).length) continue
        if (!seen.has(`partial ${n}`)) seen.set(`partial ${n}`, f)
      } else {
        if (ownersOf(`assets/${name}`).length) continue
        if (!seen.has(`ressource ${name}`)) seen.set(`ressource ${name}`, f)
      }
    }
  }
  for (const [k, f] of seen) add('F1', k, `${k} : introuvable dans le dépôt et sa cascade (${deps.map((d) => d.name).join(', ') || 'aucune dépendance'})`, rel(f))
}

// ---------------------------------------------------------------- F2

{
  const defs = new Set()
  const prefixes = new Set()
  const addPrefix = (p) => { if ((p.match(/-/g) ?? []).length >= 4) prefixes.add(p) } // « --a-b- » au moins
  for (const m of modules) {
    for (const [, f] of filesOf(m, '', ['.css'])) {
      const s = stripCss(read(f))
      for (const x of s.matchAll(/(?:^|[{;\s(])(--[A-Za-z0-9_-]+)\s*:/g)) defs.add(x[1])
      for (const x of s.matchAll(/@property\s+(--[A-Za-z0-9_-]+)/g)) defs.add(x[1])
    }
    for (const [, f] of filesOf(m, 'layouts/', ['.html'])) {
      const s = stripTpl(read(f))
      for (const x of s.matchAll(/(?:^|[{;\s"'`(])(--[A-Za-z0-9_-]+)\s*:/g)) defs.add(x[1])
      for (const x of s.matchAll(/(--[A-Za-z0-9_-]*-)%[sdv]/g)) addPrefix(x[1])
      for (const x of s.matchAll(/(--[A-Za-z0-9_-]*-)\{\{/g)) addPrefix(x[1])
    }
    for (const [, f] of filesOf(m, 'assets/', ['.js', '.mjs'])) {
      const s = stripJs(read(f))
      // setProperty('--x', …), createVariable("--x", …) : un littéral passé en argument.
      for (const x of s.matchAll(/[(,]\s*['"`](--[A-Za-z0-9_-]+)['"`]\s*[,)]/g)) defs.add(x[1])
      for (const x of s.matchAll(/['"`](--[A-Za-z0-9_-]*-)\$\{/g)) addPrefix(x[1])
    }
    // Réglages publics d'un module (contract/api.json, « variables ») : lus
    // avec repli par lui, posés par ceux qui le consomment.
    const contract = join(m.dir, 'contract/api.json')
    if (existsSync(contract)) {
      try {
        const v = JSON.parse(read(contract)).variables ?? {}
        for (const k of Array.isArray(v) ? v : Object.keys(v)) if (k.startsWith('--')) defs.add(k)
      } catch { /* contrat illisible : check-public-api le signale */ }
    }
    // Variables générées par le kit depuis la marque (lowdit/marque-css) :
    // palette → --lowdit-<k>, roles → --lowdit-color-<k>,
    // polices → --lowdit-font-<k>, rythme → --lowdit-<k>.
    for (const v of ['data/lowdit/marque.yaml', 'data/marque.yaml']) {
      const f = m.files.get(v)
      if (!f) continue
      let y
      try { y = readYaml(f) } catch { continue }
      for (const [group, pre] of [['palette', ''], ['roles', 'color-'], ['polices', 'font-'], ['rythme', '']]) {
        for (const k of Object.keys(y?.[group] ?? {})) defs.add(`--lowdit-${pre}${k}`)
      }
    }
  }
  const reads = new Map()
  const note = (name, f) => { if (!reads.has(name)) reads.set(name, f) }
  for (const [, f] of filesOf(project, '', ['.css'])) {
    for (const x of stripCss(read(f)).matchAll(/var\(\s*(--[A-Za-z0-9_-]+)\s*[,)]/g)) note(x[1], f)
  }
  for (const [, f] of filesOf(project, 'layouts/', ['.html'])) {
    for (const x of stripTpl(read(f)).matchAll(/var\(\s*(--[A-Za-z0-9_-]+)\s*[,)]/g)) note(x[1], f)
  }
  for (const [v, f] of filesOf(project, 'assets/', ['.js', '.mjs'])) {
    if (/\.min\.m?js$/.test(v)) continue // bibliothèque tierce minifiée
    // Lecture par le script seulement (getPropertyValue) : le CSS embarqué
    // dans une bibliothèque (chaînes « var(--…) ») n'est pas une lecture du dépôt.
    for (const x of stripJs(read(f)).matchAll(/getPropertyValue\(\s*['"`](--[A-Za-z0-9_-]+)/g)) note(x[1], f)
  }
  for (const [name, f] of reads) {
    if (defs.has(name) || [...prefixes].some((p) => name.startsWith(p))) continue
    add('F2', name, `${name} lue, définie nulle part dans le dépôt et sa cascade`, rel(f))
  }
}

// ---------------------------------------------------------------- F3

const connus = opt.connus === null ? null : new Set(opt.connus.split(',').map((s) => s.trim()).filter(Boolean))
if (role !== 'site' && connus) {
  const interdits = [...connus].filter((n) => n !== self && !depNames.has(n))
  if (interdits.length) {
    const re = new RegExp(`(?<![A-Za-z0-9_])(${interdits.map((n) => n.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('|')})(?![A-Za-z0-9_])`, 'g')
    const code = [
      ...filesOf(project, 'layouts/', ['.html', '.xml', '.json', '.txt']).map(([, f]) => [f, stripTpl]),
      ...filesOf(project, 'assets/', ['.css', '.scss']).map(([, f]) => [f, stripCss]),
      ...filesOf(project, 'assets/', ['.js', '.mjs']).map(([, f]) => [f, stripJs]),
      ...filesOf(project, 'data/', ['.yaml', '.yml', '.toml']).map(([, f]) => [f, stripHash]),
      ...filesOf(project, 'data/', ['.json']).map(([, f]) => [f, (s) => s]),
      ...filesOf(project, 'i18n/', ['.yaml', '.yml', '.toml']).map(([, f]) => [f, stripHash]),
      ...[...CONFIGS.map((c) => join(repo, c)), ...walk(join(repo, 'config'))].filter((f) => existsSync(f) && /\.(toml|ya?ml)$/.test(f)).map((f) => [f, stripHash]),
    ]
    for (const [f, strip] of code) {
      // regles.yaml documente les règles et cite leurs exemplaires (repogo, Brand…) : de la documentation, pas un appel (choix : exempté de F3).
      // Même choix pour le carnet des repentirs : son champ `depot:` nomme des dépôts pour retrouver les SHA, il n'en appelle aucun (décision humaine 2026-12-21).
      if (rel(f) === 'data/lowdit/regles.yaml' || rel(f) === 'data/repentir/repentirs.yaml') continue
      const src = strip(read(f))
      const found = new Map()
      for (const x of src.matchAll(re)) {
        const e = found.get(x[1]) ?? { n: 0, ligne: lineOf(src, x.index) }
        e.n++
        found.set(x[1], e)
      }
      for (const [name, e] of found) add('F3', `${rel(f)}|${name}`, `nomme « ${name} » (${e.n} fois, l. ${e.ligne}), qui n'est ni lui-même ni une dépendance`, rel(f))
    }
  }
}

// ---------------------------------------------------------------- F4

{
  const declared = new Set()
  for (const [v, f] of project.files) {
    if (!/^data\/lowdit\/modules\/[^/]+\.ya?ml$/.test(v)) continue
    let y
    try { y = readYaml(f) } catch (e) { add('F4', `yaml ${v}`, `YAML illisible : ${e.message}`, rel(f)); continue }
    const mq = y?.masque
    if (Array.isArray(mq)) for (const it of mq) declared.add(typeof it === 'string' ? it : it?.chemin)
    else if (mq && typeof mq === 'object') for (const k of Object.keys(mq)) declared.add(k)
  }
  // Modules sous le dépôt : sa cascade, et celle de son exampleSite (un
  // module qui n'importe pas encore ses dépendances les reçoit du site).
  const under = [...deps]
  if (role === 'module' && existsSync(join(repo, 'exampleSite')) && hasConfig(join(repo, 'exampleSite'))) {
    const ex = cascade(join(repo, 'exampleSite'))
    if (ex.erreur) add('F4', 'exampleSite|cascade', ex.erreur, 'exampleSite')
    else {
      follow.push(...ex.log.map((l) => `exampleSite : ${l}`))
      const at = ex.mods.findIndex((m) => m.dir === repo)
      for (const m of at >= 0 ? ex.mods.slice(at + 1) : []) if (!under.some((u) => u.path === m.path)) under.push(m)
    }
  }
  for (const [v, f] of project.files) {
    if (!/^(layouts|assets)\//.test(v) || v.includes('/candidats/')) continue
    const below = under.find((m) => m.files.has(v))
    if (!below) continue
    const same = read(f) === read(below.files.get(v))
    if (same) add('F4', `copie|${v}`, `copie identique de ${below.name}@${below.version || 'local'} : à supprimer`, rel(f))
    else if (!declared.has(v)) add('F4', `masque|${v}`, `masque ${below.name} sans déclaration (masque: dans data/lowdit/modules/<nom>.yaml)`, rel(f))
  }
}

// ---------------------------------------------------------------- F5

if (role !== 'kit') {
  for (const [, f] of filesOf(project, 'layouts/', ['.html'])) {
    const src = stripTpl(read(f))
    const hits = [
      ['link', /<link\b[^>]*\brel\s*=\s*["']?stylesheet/gi],
      ['style', /<style[\s>]/gi],
    ]
    for (const [kind, re] of hits) {
      let k = 0
      for (const x of src.matchAll(re)) {
        k++
        add('F5', `${rel(f)}|${kind}#${k}`, `feuille chargée hors du kit (${kind}, l. ${lineOf(src, x.index)})`, rel(f))
      }
    }
  }
}

// ---------------------------------------------------------------- F7

if (existsSync(join(repo, 'exampleSite'))) {
  const ex = join(repo, 'exampleSite')
  const cfgs = [...CONFIGS.map((c) => join(ex, c)), ...walk(join(ex, 'config'))].filter((f) => existsSync(f) && statSync(f).isFile())
  let themes = null
  for (const f of cfgs) {
    const s = stripHash(read(f))
    const t = s.match(/^\s*theme\s*=\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/m) ?? s.match(/^\s*theme\s*:\s*(\[[^\]]*\]|.+)$/m)
    if (t) { themes = t[1].trim().startsWith('[') ? t[1].replace(/[[\]\s'"]/g, '').split(',').filter(Boolean) : [t[1].replace(/['"]/g, '').trim()]; break }
    if (/^\s*theme\s*:\s*$/m.test(s)) { themes = [...s.split(/^\s*theme\s*:\s*$/m)[1].matchAll(/^\s*-\s*['"]?([^'"\n]+)/gm)].map((m) => m[1]); break }
  }
  if (themes && themes.length > 1) add('F7', 'exampleSite', `exampleSite à ${themes.length} thèmes (${themes.map(shortName).join(', ')}) : le module doit importer ses dépendances`, 'exampleSite')
}

// ---------------------------------------------------------------- F8

for (const gm of ['go.mod', 'exampleSite/go.mod']) {
  const f = join(repo, gm)
  if (!existsSync(f)) continue
  const src = read(f).replace(/\/\/.*$/gm, '')
  const reqs = []
  for (const b of src.matchAll(/^\s*require\s*\(([\s\S]*?)\)/gm)) reqs.push(...b[1].split('\n'))
  for (const l of src.matchAll(/^\s*require\s+([^(\s].*)$/gm)) reqs.push(l[1])
  for (const l of reqs) {
    const m = l.trim().match(/^(github\.com\/lowdit\/\S+)\s+(v\S+)/)
    if (m) add('F8', `${gm}|${m[1]}`, `${gm} fige ${m[1]} ${m[2]} : nos dépôts suivent la dernière version (retirer le require, garder le replace sur soi-même)`, gm)
  }
}

// ---------------------------------------------------------------- sortie

const regles = Object.fromEntries(['F1', 'F2', 'F3', 'F4', 'F5', 'F7', 'F8'].map((r) => [r, violations.filter((v) => v.regle === r).length]))
const out = {
  outil: 'lowdit-kit check-frontieres',
  depot: self,
  dossier: repo,
  role,
  module: selfPath,
  modules: opt.modules,
  ...(follow.length ? { follow } : {}),
  cascade: deps.map((d) => `${d.path}${d.version ? `@${d.version}` : ' (local)'}`),
  f3: role === 'site' ? 'sans objet (site)' : connus ? 'complet' : 'partiel : --connus absent, aucun nom à chercher',
  total: violations.length,
  regles,
  violations,
}
console.error(`frontières ${self} (${role}) : ${violations.length} violation(s) — ${Object.entries(regles).map(([r, n]) => `${r} ${n}`).join(' · ')}`)
emit(out, violations.length && !opt.rapport ? 1 : 0)
