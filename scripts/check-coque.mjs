#!/usr/bin/env node
// Présence de la coque Lowdit dans un site construit.
//
//   node scripts/check-coque.mjs [--json F] <dossier-construit>...
//
// Pour chaque dossier (nom du site = nom du dossier), lit tous les *.html
// (404.html compris, pages d'alias sautées) et vérifie sur les pages AVEC
// coque — <body class="lowdit lowdit--…">, signature de _default/baseof.html —
// quatre présences : lang sur <html>, <title> non vide dans <head>, premier
// lien de <body> = ancre vers un id existant, un seul <main>. Les pages sans
// coque (document autonome) ne sont pas contrôlées : comptées et nommées.
// Présence seulement : la pertinence des valeurs n'est pas jugée.
// Le script ne connaît aucun site. Node seul, aucune dépendance.
// Codes : 0 aucun manque ; 1 manque ou site sans page avec coque ;
// 2 usage incorrect ou dossier introuvable.
import fs from 'node:fs'
import path from 'node:path'

const USAGE = 'Usage : check-coque.mjs [--json F] <dossier-construit>...'

// Redirection d'alias de Hugo : même règle que scripts/banc/banc.mjs.
const isAlias = (f) => {
  const s = fs.statSync(f).size
  return s < 2048 && /http-equiv="?refresh/i.test(fs.readFileSync(f, 'utf8'))
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s) => s.replace(/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g, (m, d, h, n) => {
  if (n) return n in NAMED ? NAMED[n] : m
  const cp = d ? Number(d) : parseInt(h, 16)
  try { return String.fromCodePoint(cp) } catch { return m }
})

const RAW = new Set(['script', 'style', 'template', 'textarea'])

// Lit le HTML : liste de balises { nom, fermante, attrs, titre? } dans l'ordre.
// Contenu de script/style/template/textarea ignoré ; texte de <title> gardé.
export function lire(html) {
  const src = html.replace(/<!--[\s\S]*?-->/g, '')
  const tags = []
  let i = 0
  const n = src.length
  while (i < n) {
    const lt = src.indexOf('<', i)
    if (lt < 0) break
    let j = lt + 1
    const closing = src[j] === '/'
    if (closing) j++
    if (!/[a-zA-Z]/.test(src[j] || '')) { i = lt + 1; continue }
    const ns = j
    while (j < n && !/[\s>/]/.test(src[j])) j++
    const nom = src.slice(ns, j).toLowerCase()
    const attrs = new Map()
    while (j < n && src[j] !== '>') {
      if (/[\s/]/.test(src[j])) { j++; continue }
      const as = j
      while (j < n && !/[\s=>/]/.test(src[j])) j++
      if (j === as) { j++; continue }
      const an = src.slice(as, j).toLowerCase()
      while (j < n && /\s/.test(src[j])) j++
      let val = ''
      if (src[j] === '=') {
        j++
        while (j < n && /\s/.test(src[j])) j++
        const q = src[j]
        if (q === '"' || q === "'") {
          const e = src.indexOf(q, j + 1)
          const end = e < 0 ? n : e
          val = src.slice(j + 1, end)
          j = e < 0 ? n : e + 1
        } else {
          const vs = j
          while (j < n && !/[\s>]/.test(src[j])) j++
          val = src.slice(vs, j)
        }
      }
      if (!attrs.has(an)) attrs.set(an, decode(val).trim())
    }
    i = j + 1
    const tag = { nom, fermante: closing, attrs }
    tags.push(tag)
    if (closing) continue
    if (RAW.has(nom) || nom === 'title') {
      const re = new RegExp(`</${nom}(?=[\\s>/])`, 'i')
      const m = re.exec(src.slice(i))
      const end = m ? i + m.index : n
      if (nom === 'title') tag.texte = decode(src.slice(i, end))
      i = end
    }
  }
  return tags
}

export const TITRE_ABSENT = '<title> absent ou vide dans <head>'

// Retourne null (sans coque) ou la liste des manques { regle, detail }.
export function controler(html) {
  const tags = lire(html)
  const ouvrantes = tags.filter((t) => !t.fermante)
  const iBody = ouvrantes.findIndex((t) => t.nom === 'body')
  const body = iBody < 0 ? null : ouvrantes[iBody]
  const jetons = body ? (body.attrs.get('class') || '').split(/\s+/).filter(Boolean) : []
  if (!(jetons.includes('lowdit') && jetons.some((j) => j.startsWith('lowdit--')))) return null
  const manques = []

  const htmlTag = ouvrantes.find((t) => t.nom === 'html')
  if (!htmlTag || !htmlTag.attrs.get('lang')) {
    manques.push({ regle: 'langue', detail: 'attribut lang absent ou vide sur <html>' })
  }

  const titre = ouvrantes.slice(0, iBody).find((t) => t.nom === 'title')
  if (!titre || !/[\p{L}\p{N}]/u.test(titre.texte || '')) {
    manques.push({ regle: 'titre', detail: TITRE_ABSENT })
  }

  const ids = new Set(ouvrantes.filter((t) => t.attrs.has('id')).map((t) => t.attrs.get('id')))
  const lien = ouvrantes.slice(iBody + 1).find((t) => t.nom === 'a' && t.attrs.has('href'))
  if (!lien) {
    manques.push({ regle: 'evitement', detail: 'aucun lien dans <body>' })
  } else {
    const href = lien.attrs.get('href')
    if (!/^#.+/.test(href)) {
      manques.push({ regle: 'evitement', detail: 'premier lien de <body> : pas une ancre #id' })
    } else {
      let x = href.slice(1)
      try { x = decodeURIComponent(x) } catch { /* garde la valeur brute */ }
      if (!ids.has(x)) {
        manques.push({ regle: 'evitement', detail: `lien d'évitement vers #${x} : aucun élément id="${x}"` })
      }
    }
  }

  const mains = ouvrantes.filter((t) => t.nom === 'main').length
  if (mains !== 1) manques.push({ regle: 'main', detail: `<main> : ${mains} élément(s), 1 attendu` })
  return manques
}

function htmlFiles(dir) {
  const out = []
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name), `${rel}${e.name}/`)
      else if (e.isFile() && e.name.endsWith('.html')) out.push(`${rel}${e.name}`)
    }
  }
  walk(dir, '')
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

export function controlerSite(dir) {
  const site = { pages: 0, sansCoque: [], manques: [] }
  for (const rel of htmlFiles(dir)) {
    const f = path.join(dir, rel)
    if (isAlias(f)) continue
    const res = controler(fs.readFileSync(f, 'utf8'))
    if (res === null) { site.sansCoque.push(rel); continue }
    site.pages++
    for (const m of res) site.manques.push({ page: rel, regle: m.regle, detail: m.detail })
  }
  if (site.pages === 0) site.manques.push({ page: '', regle: 'coque', detail: 'aucune page avec coque' })
  return site
}

function main(argv) {
  let json = null
  const dirs = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') {
      if (i + 1 >= argv.length) { console.error(`--json : valeur manquante\n${USAGE}`); return 2 }
      json = argv[++i]
    } else if (a === '-h' || a === '--help') { console.log(USAGE); return 0 }
    else if (a.startsWith('--')) { console.error(`option inconnue : ${a}\n${USAGE}`); return 2 }
    else dirs.push(path.resolve(a))
  }
  if (!dirs.length) { console.error(USAGE); return 2 }
  const names = new Map()
  for (const d of dirs) {
    if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) { console.error(`dossier introuvable : ${d}`); return 2 }
    const nom = path.basename(d)
    if (names.has(nom)) { console.error(`deux sites portent le nom ${nom} : ${names.get(nom)}, ${d}`); return 2 }
    names.set(nom, d)
  }

  const sites = {}
  let pages = 0
  let manques = 0
  for (const [nom, d] of names) {
    const s = controlerSite(d)
    sites[nom] = s
    pages += s.pages
    manques += s.manques.length
    const M = s.sansCoque.length
    console.log(s.manques.length
      ? `coque ${nom}   ÉCHEC  ${s.manques.length} manque(s) sur ${s.pages} pages avec coque · ${M} sans coque`
      : `coque ${nom}   ok     ${s.pages} pages avec coque · ${M} sans coque`)
    for (const m of s.manques) console.log(m.page ? `  ${m.page}  ${m.regle} : ${m.detail}` : `  ${m.regle} : ${m.detail}`)
    if (M) {
      const tete = s.sansCoque.slice(0, 5).join(', ')
      console.log(`  sans coque (non contrôlées) : ${tete}${M > 5 ? ` (+${M - 5})` : ''}`)
    }
  }
  console.log(`Coque : ${names.size} sites, ${pages} pages avec coque, ${manques} manque(s). Présence vérifiée, pertinence non vérifiée.`)

  if (json) {
    const total = { sites: names.size, pages, manques }
    fs.writeFileSync(path.resolve(json), JSON.stringify({ outil: 'check-coque', date: new Date().toISOString(), total, sites }, null, 2) + '\n')
  }
  return manques ? 1 : 0
}

import { fileURLToPath } from 'node:url'
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)))
}
