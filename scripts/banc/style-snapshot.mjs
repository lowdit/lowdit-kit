#!/usr/bin/env node
// Instantané des styles calculés — garde-fou de non-régression des lots CSS.
//
//   node scripts/banc/style-snapshot.mjs snap <url-racine> <fichier-pages> <sortie.json> [--widths 390,1280]
//   node scripts/banc/style-snapshot.mjs diff <avant.json> <après.json> [--rename ancien=nouveau]
//
// `snap` charge chaque chemin listé (un par ligne) et relève, pour chaque
// élément visible, 32 propriétés calculées. `diff` compare deux instantanés et
// regroupe les écarts par signature d'élément (balise.classes) et propriété :
// un lot CSS se relit comme une liste de changements voulus, ou non.
// Bibliothèque du banc (scripts/banc/banc.mjs) : snapshot(), diffSnapshots().
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { emulate, launchBrowser } from './lib/cdp.mjs'

export const PROPS = [
  'display', 'position', 'box-sizing', 'width', 'max-width', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'gap', 'grid-template-columns', 'flex-direction',
  'font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'text-decoration-line',
  'text-decoration-thickness', 'text-underline-offset', 'list-style-type', 'border-top-width', 'border-top-color',
  'border-left-width', 'border-radius', 'min-height', 'text-align',
]

/** Expression qui relève, pour chaque élément visible de <body>, les propriétés `props` (défaut : PROPS).
 *  `racines` : relève aussi <html> et <body> (clés « html », « body ») ; le banc de base les laisse de côté. */
export const collecter = (props = PROPS, racines = false) => `(() => {
  const props = ${JSON.stringify(props)}
  const key = (el) => {
    const parts = []
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const i = n.parentElement ? [...n.parentElement.children].indexOf(n) : 0
      parts.unshift(n.tagName.toLowerCase() + ':' + i)
    }
    return parts.join('>')
  }
  const out = {}
  const els = [...document.body.querySelectorAll('*')]
  if (${racines}) els.unshift(document.documentElement, document.body)
  for (const el of els) {
    if (['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(el.tagName)) continue
    if (!el.checkVisibility()) continue // non rendu : dialog fermé, display:none hérité
    const cs = getComputedStyle(el)
    const sig = el.tagName.toLowerCase() + [...el.classList].map((c) => '.' + c).join('')
    const v = {}
    for (const p of props) v[p] = cs.getPropertyValue(p)
    out[el === document.body ? 'body' : el === document.documentElement ? 'html' : key(el)] = { sig, v }
  }
  return out
})()`
const COLLECT = collecter()

// Attend que la page se stabilise : un script différé (pedago.js, reveal.js…) peut encore
// poser des classes ou déplacer `main` après l'événement load. Signature relevée toutes les
// 60 ms ; trois relevés identiques de suite, au plus 2 s (sinon on relève quand même).
export const SETTLE = `(async () => {
  const sig = () => {
    const m = document.querySelector('main')?.getBoundingClientRect()
    return [document.documentElement.className, document.body.className, document.documentElement.scrollHeight,
      m ? m.left + ':' + m.width : '', document.body.querySelectorAll('*').length].join('|')
  }
  let last = sig(), same = 0
  for (let i = 0; i < 33 && same < 3; i++) {
    await new Promise((r) => setTimeout(r, 60))
    const s = sig()
    same = s === last ? same + 1 : 0
    last = s
  }
  return same >= 3
})()`

/** Relève les styles de `pages` (chemins) sous `base`, à chaque largeur. */
export async function snapshot(base, pages, { widths = [390, 1280], browser, warn = console.warn } = {}) {
  const own = !browser
  browser = browser ?? (await launchBrowser())
  const snap = {}
  try {
    for (const width of widths) {
      const page = await browser.newPage()
      await emulate(page, { width, height: 900, scheme: 'light', reducedMotion: true })
      for (const p of pages) {
        try {
          await page.goto(new URL(p, base).href, 400)
          await page.evaluate('document.fonts.ready.then(() => true)')
          await page.evaluate(SETTLE)
          snap[`${width}|${p}`] = await page.evaluate(COLLECT)
        } catch (error) {
          warn(`ignoré ${width}px ${p} : ${error.message}`)
        }
      }
      await page.close()
    }
  } finally {
    if (own) await browser.close()
  }
  return snap
}

/** Écarts groupés par signature et propriété : { rows: [[groupe, {n, view}]], structural }.
 *  `presence` (relevés d'états) : un élément visible d'un seul côté est un écart (propriété « présence »), pas une différence de DOM :
 *  le DOM est le même, c'est le CSS qui montre ou cache. */
export function diffSnapshots(a, b, { rename, presence = false } = {}) {
  const [from, to] = rename ? rename.split('=') : [null, null]
  const sigOf = (s) => (from ? [...new Set(s.split(from).join(to).split('.'))].join('.') : s)
  const groups = new Map()
  let structural = 0
  for (const view of new Set([...Object.keys(a), ...(presence ? Object.keys(b) : [])])) {
    const A = a[view] ?? {}
    const B = b[view] ?? {}
    const ajoute = (g) => { const e = groups.get(g) ?? { n: 0, view }; e.n++; groups.set(g, e) }
    if (presence) for (const k of Object.keys(B)) if (!A[k]) ajoute(`${B[k].sig} · présence : absent → visible`)
    for (const k of Object.keys(A)) {
      if (presence && !B[k]) { ajoute(`${A[k].sig} · présence : visible → absent`); continue }
      if (!B[k] || sigOf(B[k].sig) !== sigOf(A[k].sig)) { structural++; continue }
      for (const p of Object.keys(A[k].v)) {
        if (A[k].v[p] === B[k].v[p]) continue
        const g = `${A[k].sig} · ${p} : ${A[k].v[p]} → ${B[k].v[p]}`
        const e = groups.get(g) ?? { n: 0, view }
        e.n++
        groups.set(g, e)
      }
    }
  }
  return { rows: [...groups].sort((x, y) => y[1].n - x[1].n), structural }
}

export function formatDiff({ rows, structural }) {
  const lines = rows.map(([g, e]) => `${String(e.n).padStart(5)}  ${g}   (ex. ${e.view})`)
  lines.push('', `${rows.length} écart(s) distinct(s) · ${structural} élément(s) au DOM différent (ignorés)`)
  return lines.join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2)
  if (mode === 'snap') {
    const [base, pagesFile, outFile] = rest
    const wIdx = rest.indexOf('--widths')
    const widths = (wIdx >= 0 ? rest[wIdx + 1] : '390,1280').split(',').map(Number)
    const pages = fs.readFileSync(pagesFile, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)
    const snap = await snapshot(base, pages, { widths })
    fs.writeFileSync(outFile, JSON.stringify(snap))
    console.log(`${Object.keys(snap).length} vues relevées → ${outFile}`)
  } else if (mode === 'diff') {
    const [a, b] = rest.slice(0, 2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
    const rIdx = rest.indexOf('--rename')
    console.log(formatDiff(diffSnapshots(a, b, { rename: rIdx >= 0 ? rest[rIdx + 1] : undefined })))
  } else {
    console.error('Usage : style-snapshot.mjs snap <url> <pages> <out.json> [--widths 390,1280] | diff <avant.json> <après.json>')
    process.exit(2)
  }
}
