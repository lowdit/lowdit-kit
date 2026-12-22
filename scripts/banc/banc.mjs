#!/usr/bin/env node
// Banc des écarts de cascade — mesure versionnée.
//
//   node scripts/banc/banc.mjs [options] <dossier-site>...
//
// Pour chaque site : deux builds de production (« avant » et « après », qui ne
// diffèrent que par des variables d'environnement), instantané des styles
// calculés des N premières pages (ordre alphabétique des chemins) à 390 et
// 1280 px, puis comparaison. Un écart = un couple (signature d'élément,
// propriété, valeur avant → après) distinct ; les éléments au DOM différent
// sont comptés à part (« dom »), pas comme écarts.
//
// Par défaut, « après » = mode `couches` (HUGO_PARAMS_LOWDIT_CASCADE=couches) :
// le nombre d'écarts est ce qui sépare un site du passage au défaut `couches`.
// Comparer deux états du kit : --avant HUGO_MODULE_WORKSPACE=<ref.work>
// --apres HUGO_MODULE_WORKSPACE=<courant.work> (l'environnement du shell
// s'applique aux deux builds, ces options le complètent).
//
// Capture figée (R2, 2026-12-08) : `--figer D` enregistre dans D, par site, les styles calculés du
// rendu courant (D/<site>.json.gz) ; `--contre D` compare le rendu courant à cette capture et sort 1 au
// moindre écart. On change le rendu volontairement, on lit la liste des écarts, puis on refige. La capture
// dépend du navigateur et des polices de la machine : la refaire si l'un des deux change.
//
// États (lot « états », 2026-12-22) : `--etats survol,focus,menu,ouvert,sombre,impression` (ou `tous`) relève, au lieu de
// l'état par défaut, les styles calculés après une action : souris sur chaque élément interactif, touche Tab de proche en
// proche, menu replié ouvert, <details> ouverts, thème sombre, média « print » (794 px). Même comparaison avant/après,
// même sortie. Chaque côté écrit aussi `defauts-<côté>.txt` : les éléments dont le focus clavier ne change rien à
// l'écran, quel que soit le côté (ce qui existait déjà avant le changement comparé). Voir scripts/banc/etats-snapshot.mjs.
// Incompatible avec --figer et --contre (la capture figée est celle de l'état par défaut).
//
// `--exclure F` : fichier de pages écartées du relevé, une par ligne `site|/chemin/|raison` (`#` = commentaire).
// Une page n'y entre que pour une cause établie et écrite (ex. mise en page changeant avec une iframe chargée à la demande).
//
// Options :
//   --avant K=V        variable du build « avant » (répétable ; défaut : aucune)
//   --apres K=V        variable du build « après » (répétable ; défaut : cascade couches)
//   --pages N          pages par site (défaut 60)
//   --largeurs L       largeurs en px (défaut 390,1280)
//   --parallele P      sites traités en parallèle (défaut 3)
//   --dossier D        garde builds, instantanés et diffs lisibles dans D
//   --json F           écrit le résultat dans F (sinon sur la sortie standard)
//   --reference F      résultat de référence : sortie 1 si un site a plus
//                      d'écarts qu'elle (« aucun écart nouveau ») ; un site
//                      au-dessus est remesuré 2 fois au plus (pages instables)
//
// Sortie JSON : { outil, date, avant, apres, pages, largeurs, total,
//   sites: { <nom>: { ecarts, dom, pages, vues, dossier } | { erreur } } }.
// Nom d'un site : nom du dossier, ou du dossier parent pour un exampleSite.
// Codes : 0 ok ; 1 écart nouveau face à --reference ; 2 build ou usage en échec.
// Le banc ne connaît aucun site : la liste vient de l'appelant.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { launchBrowser } from './lib/cdp.mjs'
import { diffSnapshots, formatDiff, snapshot } from './style-snapshot.mjs'
import { lireEtats, snapshotEtats } from './etats-snapshot.mjs'

const USAGE = 'Usage : banc.mjs [--avant K=V] [--apres K=V] [--figer D | --contre D] [--etats survol,focus,…|tous] [--exclure F] [--pages N] [--largeurs 390,1280] [--parallele P] [--dossier D] [--json F] [--reference F] <dossier-site>...'

const args = process.argv.slice(2)
const opt = { avant: [], apres: [], pages: 60, largeurs: '390,1280', parallele: 3 }
const sites = []
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  const val = () => {
    if (i + 1 >= args.length) { console.error(`${a} : valeur manquante\n${USAGE}`); process.exit(2) }
    return args[++i]
  }
  if (a === '--avant' || a === '--apres') opt[a.slice(2)].push(val())
  else if (['--pages', '--largeurs', '--parallele', '--dossier', '--json', '--reference', '--figer', '--contre', '--exclure', '--etats'].includes(a)) opt[a.slice(2)] = val()
  else if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0) }
  else if (a.startsWith('--')) { console.error(`option inconnue : ${a}\n${USAGE}`); process.exit(2) }
  else sites.push(path.resolve(a))
}
if (!sites.length) { console.error(USAGE); process.exit(2) }
if (opt.figer && opt.contre) { console.error(`--figer et --contre s'excluent\n${USAGE}`); process.exit(2) }
const capture = Boolean(opt.figer || opt.contre)
if (opt.etats && capture) { console.error(`--etats s'exclut avec --figer et --contre\n${USAGE}`); process.exit(2) }
let ETATS_BANC = null
if (opt.etats) { try { ETATS_BANC = lireEtats(opt.etats) } catch (e) { console.error(`${e.message}\n${USAGE}`); process.exit(2) } }
if (!opt.apres.length && !capture) opt.apres.push('HUGO_PARAMS_LOWDIT_CASCADE=couches')
const envOf = (list) => Object.fromEntries(list.map((kv) => {
  const j = kv.indexOf('=')
  if (j < 1) { console.error(`variable attendue K=V : ${kv}`); process.exit(2) }
  return [kv.slice(0, j), kv.slice(j + 1)]
}))
const ENV = { avant: envOf(opt.avant), apres: envOf(opt.apres) }
const widths = String(opt.largeurs).split(',').map(Number)
const maxPages = Number(opt.pages)

const EXCLUS = new Set()
if (opt.exclure) {
  for (const l of fs.readFileSync(opt.exclure, 'utf8').split('\n')) {
    const t = l.trim()
    if (!t || t.startsWith('#')) continue
    const [site, page, raison] = t.split('|').map((x) => x?.trim())
    if (!site || !page || !raison) { console.error(`--exclure : ligne invalide (site|/chemin/|raison attendu) : ${t}`); process.exit(2) }
    EXCLUS.add(`${site}|${page}`)
  }
}

const keep = Boolean(opt.dossier)
const work = keep ? path.resolve(opt.dossier) : fs.mkdtempSync(path.join(os.tmpdir(), 'lowdit-banc-'))
fs.mkdirSync(work, { recursive: true })

const nameOf = (dir) => (path.basename(dir) === 'exampleSite' ? path.basename(path.dirname(dir)) : path.basename(dir))
const names = new Map()
for (const s of sites) {
  const n = nameOf(s)
  if (names.has(n)) { console.error(`deux sites portent le nom ${n} : ${names.get(n)}, ${s}`); process.exit(2) }
  names.set(n, s)
}

function hugo(site, out, extraEnv) {
  return new Promise((resolve) => {
    const env = { ...process.env, ...extraEnv, HUGO_RESOURCEDIR: path.join(work, '.resources') }
    const p = spawn('hugo', ['--quiet', '--noBuildLock', '--environment', 'production', '--baseURL', '/', '-d', out],
      { cwd: site, env, stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => { err += d })
    p.on('close', (code) => resolve({ code, err }))
    p.on('error', (e) => resolve({ code: 127, err: e.message }))
  })
}

// Redirection d'alias de Hugo (`/page/1/`, `aliases:`) : pas une page, elle
// navigue ailleurs.
const isAlias = (f) => {
  const s = fs.statSync(f).size
  return s < 2048 && /http-equiv="?refresh/i.test(fs.readFileSync(f, 'utf8'))
}

function pagesOf(dir) {
  const out = []
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name), `${rel}${e.name}/`)
      else if (e.name === 'index.html' && !isAlias(path.join(d, e.name))) out.push(rel)
    }
  }
  walk(dir, '/')
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).slice(0, maxPages)
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.mjs': 'text/javascript', '.wasm': 'application/wasm' }

/** Serveur statique minimal (port libre) ; rend { url, close }. */
function serve(root) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      let f = path.join(root, p)
      if (!f.startsWith(root)) { res.writeHead(403).end(); return }
      try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html') } catch { /* absent */ }
      fs.readFile(f, (err, data) => {
        if (err) { res.writeHead(404).end('absent'); return }
        res.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] ?? 'application/octet-stream' }).end(data)
      })
    })
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }))
  })
}

async function measure(name, site) {
  const dir = path.join(work, name)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const rel = path.relative(process.cwd(), site) || '.'
  const sides = capture ? ['apres'] : ['avant', 'apres']
  for (const side of sides) {
    const r = await hugo(site, path.join(dir, side), ENV[side])
    if (r.code !== 0) {
      fs.writeFileSync(path.join(dir, `${side}.err`), r.err)
      return { dossier: rel, erreur: `build ${side} : hugo code ${r.code} — ${r.err.split('\n').find((l) => /ERROR|error/.test(l)) ?? r.err.slice(0, 200)}` }
    }
  }
  const pages = pagesOf(path.join(dir, sides[0])).filter((p) => !EXCLUS.has(`${name}|${p}`))
  fs.writeFileSync(path.join(dir, 'pages.txt'), pages.join('\n') + '\n')
  const browser = await launchBrowser()
  const warnings = []
  const snaps = {}, defauts = {}, couv = {}
  try {
    for (const side of sides) {
      const srv = await serve(path.join(dir, side))
      try {
        const warn = (m) => warnings.push(`${side} ${m}`)
        if (ETATS_BANC) ({ snap: snaps[side], defauts: defauts[side], couverture: couv[side] } = await snapshotEtats(srv.url, pages, { widths, browser, etats: ETATS_BANC, warn }))
        else snaps[side] = await snapshot(srv.url, pages, { widths, browser, warn })
      } finally { srv.close() }
    }
  } finally { await browser.close() }
  if (opt.figer) {
    fs.mkdirSync(path.resolve(opt.figer), { recursive: true })
    fs.writeFileSync(path.join(path.resolve(opt.figer), `${name}.json.gz`), zlib.gzipSync(JSON.stringify(snaps.apres)))
    fs.rmSync(path.join(dir, 'apres'), { recursive: true, force: true })
    return { ecarts: 0, dom: 0, pages: pages.length, vues: Object.keys(snaps.apres).length, dossier: rel, fige: true }
  }
  if (opt.contre) {
    const f = path.join(path.resolve(opt.contre), `${name}.json.gz`)
    if (!fs.existsSync(f)) return { dossier: rel, erreur: `pas de capture pour ${name} dans ${opt.contre} (banc.mjs --figer)` }
    snaps.avant = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'))
    for (const k of Object.keys(snaps.avant)) if (EXCLUS.has(`${name}|${k.slice(k.indexOf('|') + 1)}`)) delete snaps.avant[k]
  }
  const d = diffSnapshots(snaps.avant, snaps.apres, { presence: Boolean(ETATS_BANC) })
  fs.writeFileSync(path.join(dir, 'diff.txt'), formatDiff(d) + '\n')
  if (warnings.length) fs.writeFileSync(path.join(dir, 'ignores.txt'), warnings.join('\n') + '\n')
  let defautsSortie = {}
  if (ETATS_BANC) {
    for (const side of sides) fs.writeFileSync(path.join(dir, `defauts-${side}.txt`), defauts[side].join('\n') + (defauts[side].length ? '\n' : ''))
    const avant = new Set(defauts.avant)
    defautsSortie = { defauts: { avant: defauts.avant.length, apres: defauts.apres.length, nouveaux: defauts.apres.filter((d) => !avant.has(d)).length }, couverture: couv.apres }
  }
  if (keep) for (const side of ['avant', 'apres']) fs.writeFileSync(path.join(dir, `${side}.json`), JSON.stringify(snaps[side]))
  else for (const side of sides) fs.rmSync(path.join(dir, side), { recursive: true, force: true })
  return { ecarts: d.rows.length, dom: d.structural, pages: pages.length, vues: Object.keys(snaps.avant).length, dossier: rel,
    ...(warnings.length ? { ignores: warnings.length } : {}), ...defautsSortie }
}

const REF = opt.reference ? JSON.parse(fs.readFileSync(opt.reference, 'utf8')).sites ?? {} : {}
if (opt.contre) for (const n of names.keys()) REF[n] = { ecarts: 0 }
const results = {}
const queue = [...names]
const t0 = Date.now()
process.setMaxListeners(0) // un navigateur par site en parallèle : écouteurs de sortie de cdp.mjs
await Promise.all(Array.from({ length: Math.max(1, Number(opt.parallele)) }, async () => {
  while (queue.length) {
    const [name, site] = queue.shift()
    try { results[name] = await measure(name, site) } catch (e) { results[name] = { dossier: site, erreur: e.message } }
    // Une page dont la mise en page dépend d'un script ou d'un chargement
    // (diaporama, police) peut varier d'un instantané à l'autre : un site
    // au-dessus de sa référence est remesuré (2 fois au plus), le minimum compte.
    const limit = REF[name]?.ecarts
    for (let k = 0; k < 2 && limit !== undefined && !results[name].erreur && results[name].ecarts > limit; k++) {
      const again = await measure(name, site).catch((e) => ({ erreur: e.message }))
      if (!again.erreur && again.ecarts < results[name].ecarts) results[name] = again
      results[name].remesures = k + 1
    }
    const r = results[name]
    console.error(`banc ${name.padEnd(24)} ${r.erreur ? `ERREUR ${r.erreur}` : `${String(r.ecarts).padStart(4)} écart(s) · ${r.pages} pages`}`)
  }
}))

const ordered = Object.fromEntries([...names.keys()].map((n) => [n, results[n]]))
const out = {
  outil: 'lowdit-kit scripts/banc/banc.mjs',
  date: new Date().toISOString(),
  avant: ENV.avant, apres: ENV.apres,
  pages: maxPages, largeurs: widths, ...(ETATS_BANC ? { etats: ETATS_BANC } : {}),
  total: Object.values(ordered).reduce((s, r) => s + (r.ecarts ?? 0), 0),
  sites: ordered,
}
const json = JSON.stringify(out, null, 2) + '\n'
if (opt.json) fs.writeFileSync(opt.json, json)
else process.stdout.write(json)
console.error(`banc : ${out.total} écart(s), ${((Date.now() - t0) / 1000).toFixed(0)} s${keep ? ` — détail dans ${work}` : ''}`)
if (!keep) fs.rmSync(work, { recursive: true, force: true })

let code = Object.values(ordered).some((r) => r.erreur) ? 2 : 0
if ((opt.reference || opt.contre) && code === 0) {
  for (const [n, r] of Object.entries(ordered)) {
    const before = REF[n]?.ecarts
    if (before !== undefined && r.ecarts > before) { console.error(`✗ ${n} : ${r.ecarts} écart(s) > ${before} (${opt.contre ? 'capture figée' : 'référence'})`); code = 1 }
  }
}
process.exit(code)
