// Instantané des styles calculés, état par état — extension du banc (style-snapshot.mjs).
//
// Le banc de base ne relève que l'état par défaut d'une page. Ce module relève aussi ce que l'on ne voit qu'en
// agissant, pour que `diffSnapshots` compare « avant » et « après » sur chacun :
//
//   survol       la souris au centre de chaque élément interactif (premier de chaque signature, par page)
//   focus        la touche Tab, de proche en proche : le vrai parcours clavier, donc :focus-visible
//   menu         le bouton du menu replié (.nav-toggle, visible sous 48 rem) cliqué
//   ouvert       chaque <details> ouvert (accordéon, disclosure)
//   sombre       prefers-color-scheme: dark
//   impression   média « print », à 794 px (A4 à 96 dpi) ; les autres états suivent les largeurs du banc
//
// Pour survol et focus, on relève la cible, ses ancêtres, ses descendants (90 éléments au plus) et les pseudo-éléments
// ::before/::after de la cible ; pour les autres états, tous les éléments visibles. Les propriétés sont celles du banc
// plus celles qui font un état (contour, ombre, bordure, fond image, filtre).
//
// Défauts propres au rendu, sans comparaison : un élément qui reçoit le focus clavier sans que rien ne change à
// l'écran (ni contour, ni ombre, ni bordure, ni fond, ni couleur, ni soulignement) est listé. Ils servent à séparer
// ce que l'aplatissement a cassé de ce qui l'était déjà.
//
// Utilisé par banc.mjs (option --etats). Rend { snap, defauts } : snap a la forme de snapshot() (clé « largeur|chemin|état »).
import { emulate, launchBrowser } from './lib/cdp.mjs'
import { PROPS, SETTLE, collecter } from './style-snapshot.mjs'

export const ETATS = ['survol', 'focus', 'menu', 'ouvert', 'sombre', 'impression']
export const LARGEUR_IMPRESSION = 794
const MAX_CIBLES = 40
const MAX_TAB = 80

/** Propriétés qui font un état : contour, ombre, bordures, fond image, filtre, soulignement. */
export const PROPS_ETATS = [...PROPS,
  'outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow', 'opacity', 'transform', 'filter', 'cursor',
  'background-image', 'text-decoration-color', 'text-shadow', 'visibility',
  'border-top-style', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color', 'border-right-width', 'border-right-color',
]
const PROPS_PSEUDO = ['content', 'display', 'color', 'background-color', 'width', 'height', 'transform', 'opacity', 'border-top-color', 'border-top-width']
// Ce que l'œil voit changer quand un élément reçoit le focus.
const PROPS_INDICATEUR = ['outline-style', 'outline-width', 'outline-color', 'box-shadow', 'border-top-style', 'border-top-width', 'border-top-color',
  'border-bottom-style', 'border-bottom-width', 'border-bottom-color', 'border-left-width', 'border-left-color', 'border-right-width', 'border-right-color',
  'background-color', 'background-image', 'color', 'text-decoration-line', 'text-decoration-color', 'text-decoration-thickness', 'filter']

const SEL_INTERACTIF = 'a[href], button:not([disabled]), summary, input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** « survol,focus » → liste ; « tous » → tous les états ; un nom inconnu lève une erreur. */
export function lireEtats(texte) {
  const noms = texte === 'tous' ? [...ETATS] : String(texte).split(',').map((s) => s.trim()).filter(Boolean)
  if (!noms.length) throw new Error('--etats attend une liste (' + ETATS.join(', ') + ') ou « tous »')
  for (const n of noms) if (!ETATS.includes(n)) throw new Error(`état « ${n} » inconnu (${ETATS.join(', ')})`)
  return [...new Set(noms)]
}

/** Largeurs où un état est relevé : l'impression a la sienne, le menu replié n'existe qu'à 768 px et moins. */
export function largeursDe(etat, widths) {
  if (etat === 'impression') return [LARGEUR_IMPRESSION]
  if (etat === 'menu') return widths.filter((w) => w <= 768)
  return widths
}

/** Outils installés dans la page (une fois par chargement). */
const OUTILS = `(() => {
  const props = ${JSON.stringify(PROPS_ETATS)}, pseudo = ${JSON.stringify(PROPS_PSEUDO)}, indic = ${JSON.stringify(PROPS_INDICATEUR)}
  const key = (el) => {
    const parts = []
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const i = n.parentElement ? [...n.parentElement.children].indexOf(n) : 0
      parts.unshift(n.tagName.toLowerCase() + ':' + i)
    }
    return parts.join('>')
  }
  const sigEl = (e) => e.tagName.toLowerCase() + [...e.classList].map((c) => '.' + c).join('')
  const signature = (e) => {
    const p = e.parentElement, t = e.getAttribute('type')
    return sigEl(e) + (t ? '[' + t + ']' : '') + (p && p !== document.body ? ' < ' + sigEl(p) : '')
  }
  const visible = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0
  const valeurs = (e, liste, q) => { const cs = getComputedStyle(e, q); const v = {}; for (const p of liste) v[p] = cs.getPropertyValue(p); return v }
  const voisinage = (cible) => {
    const els = []
    for (let n = cible; n && n !== document.body; n = n.parentElement) els.push(n)
    for (const d of cible.querySelectorAll('*')) { if (els.length >= 90) break; els.push(d) }
    const out = {}
    for (const e of els) {
      if (!visible(e)) continue
      out[key(e)] = { sig: sigEl(e), v: valeurs(e, props) }
      if (e === cible) for (const q of ['::before', '::after']) {
        const v = valeurs(e, pseudo, q)
        if (v.content !== 'none' && v.content !== 'normal') out[key(e) + q] = { sig: sigEl(e) + q, v }
      }
    }
    return out
  }
  const interactifs = () => {
    const vus = new Set(), out = []
    for (const e of document.querySelectorAll(${JSON.stringify(SEL_INTERACTIF)})) {
      if (!visible(e)) continue
      const s = signature(e)
      if (vus.has(s)) continue
      vus.add(s); out.push(e)
      if (out.length >= ${MAX_CIBLES}) break
    }
    window.__cibles = out
    return out.length
  }
  const vusFocus = new Set()
  // Après une tabulation : relève l'élément qui a le focus (rien s'il a déjà été relevé ou s'il n'y en a plus).
  const focus = () => {
    const e = document.activeElement
    if (!e || e === document.body || e === document.documentElement) return { fin: true }
    // Le focus est entré dans un cadre (aperçu) : ce qu'il contient n'est pas relevé, la tabulation continue.
    if (e.tagName === 'IFRAME') return { fin: false, cadre: true }
    const k = key(e)
    if (vusFocus.has(k)) return { fin: true }
    vusFocus.add(k)
    const s = signature(e)
    const avec = valeurs(e, indic)
    const data = voisinage(e)
    const visibleFv = e.matches(':focus-visible')
    e.blur()
    const sans = valeurs(e, indic)
    e.focus({ preventScroll: true })
    const change = indic.filter((p) => avec[p] !== sans[p])
    return { fin: false, k, sig: s, data, focusVisible: visibleFv, change }
  }
  window.__etats = { key, signature, voisinage, interactifs, focus }
  const st = document.createElement('style')
  st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}'
  document.head.appendChild(st)
  return true
})()`

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const MEDIA = (scheme) => [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }]

async function charger(page, url) {
  await page.goto(url, 400)
  await page.evaluate('document.fonts.ready.then(() => true)')
  await page.evaluate(SETTLE)
  await page.evaluate(OUTILS)
}

async function touche(page, key, code, vk) {
  for (const type of ['rawKeyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk })
}

/**
 * Relève `etats` sur `pages` (chemins) sous `base`, aux largeurs de `widths`.
 * Rend { snap: { 'largeur|chemin|état': { clé: { sig, v } } }, defauts: ['largeur|chemin|état : description'], couverture: { survol: { cibles, atteintes }, focus: { arrets } } }.
 */
export async function snapshotEtats(base, pages, { widths = [390, 1280], browser, etats = ETATS, warn = console.warn } = {}) {
  const own = !browser
  browser = browser ?? (await launchBrowser())
  const snap = {}, defauts = []
  const couverture = { survol: { cibles: 0, atteintes: 0 }, focus: { arrets: 0 } }
  const COLLECT = collecter(PROPS_ETATS, true)
  const choisi = (n) => etats.includes(n)
  const largeurs = [...new Set(etats.flatMap((e) => largeursDe(e, widths)))].sort((a, b) => a - b)
  try {
    for (const width of largeurs) {
      const page = await browser.newPage()
      await emulate(page, { width, height: 900, scheme: 'light', reducedMotion: true })
      const doit = (e) => choisi(e) && largeursDe(e, widths).includes(width)
      for (const p of pages) {
        const vue = (e) => `${width}|${p}|${e}`
        try {
          await charger(page, new URL(p, base).href)
          if (width === LARGEUR_IMPRESSION && doit('impression')) {
            await page.send('Emulation.setEmulatedMedia', { media: 'print', features: MEDIA('light') })
            await pause(150)
            snap[vue('impression')] = await page.evaluate(COLLECT)
            await page.send('Emulation.setEmulatedMedia', { media: '', features: MEDIA('light') })
          }
          if (doit('sombre')) {
            await page.send('Emulation.setEmulatedMedia', { features: MEDIA('dark') })
            await pause(100)
            snap[vue('sombre')] = await page.evaluate(COLLECT)
            await page.send('Emulation.setEmulatedMedia', { features: MEDIA('light') })
          }
          if (doit('survol')) {
            const n = await page.evaluate('window.__etats.interactifs()')
            couverture.survol.cibles += n
            const out = {}
            for (let i = 0; i < n; i++) {
              const pos = await page.evaluate(`(() => { const e = window.__cibles[${i}]; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect()
                const x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y)
                return { x, y, atteint: !!h && (h === e || e.contains(h)) } })()`)
              if (!pos.atteint) { warn(`survol non atteint ${width}px ${p} (cible ${i})`); continue }
              couverture.survol.atteintes++
              await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y })
              await pause(40)
              const d = await page.evaluate(`(() => { const e = window.__cibles[${i}]; return { k: window.__etats.key(e), data: window.__etats.voisinage(e) } })()`)
              for (const [k, v] of Object.entries(d.data)) out[`${d.k} => ${k}`] = v
            }
            await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 })
            snap[vue('survol')] = out
          }
          if (doit('focus')) {
            await page.evaluate('window.scrollTo(0, 0)')
            const out = {}
            for (let i = 0; i < MAX_TAB; i++) {
              await touche(page, 'Tab', 'Tab', 9)
              await pause(30)
              const r = await page.evaluate('window.__etats.focus()')
              if (r.fin) break
              if (r.cadre) continue
              couverture.focus.arrets++
              for (const [k, v] of Object.entries(r.data)) out[`${r.k} => ${k}`] = v
              if (!r.focusVisible) defauts.push(`${vue('focus')} : ${r.sig} : :focus-visible non obtenu au clavier`)
              else if (!r.change.length) defauts.push(`${vue('focus')} : ${r.sig} : le focus clavier ne change rien à l'écran`)
            }
            snap[vue('focus')] = out
            await page.evaluate('document.activeElement && document.activeElement.blur && document.activeElement.blur()')
          }
          if (doit('menu')) {
            const ouvert = await page.evaluate(`(() => { const b = document.querySelector('.nav-toggle'); if (!b || !b.checkVisibility()) return false; b.click(); return b.getAttribute('aria-expanded') === 'true' })()`)
            if (ouvert) {
              await pause(150)
              snap[vue('menu')] = await page.evaluate(COLLECT)
              await page.evaluate(`document.querySelector('.nav-toggle').click()`)
            }
          }
          if (doit('ouvert')) {
            const n = await page.evaluate(`(() => { const d = [...document.querySelectorAll('details')].filter((x) => x.checkVisibility()); d.forEach((x) => x.setAttribute('open', '')); return d.length })()`)
            if (n) { await pause(100); snap[vue('ouvert')] = await page.evaluate(COLLECT) }
          }
        } catch (error) {
          warn(`ignoré ${width}px ${p} : ${error.message}`)
        }
      }
      await page.close()
    }
  } finally {
    if (own) await browser.close()
  }
  // L'adresse du serveur local change d'un côté à l'autre (port libre) : elle n'est pas un écart de style.
  const stable = JSON.parse(JSON.stringify(snap).replace(/http:\/\/127\.0\.0\.1:\d+\//g, 'http://hote/'))
  return { snap: stable, defauts, couverture }
}
