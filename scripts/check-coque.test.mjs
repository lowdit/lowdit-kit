// node --test scripts/check-coque.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-coque.mjs')

const page = ({ lang = ' lang="fr"', title = '<title>Accueil | Site</title>', body = 'lowdit lowdit--page', lien = '<a href="#contenu">Aller au contenu</a>', main = '<main id="contenu"><h1>Bonjour</h1></main>' } = {}) =>
  `<!doctype html><html${lang}><head><meta charset="utf-8">${title}</head><body class="${body}">${lien}<nav><a href="/">Accueil</a></nav>${main}</body></html>`

function lancer(sites, extra = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-coque-'))
  const dirs = []
  for (const [nom, files] of Object.entries(sites)) {
    const d = path.join(root, nom)
    for (const [rel, html] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true })
      fs.writeFileSync(path.join(d, rel), html)
    }
    fs.mkdirSync(d, { recursive: true })
    dirs.push(d)
  }
  const r = spawnSync(process.execPath, [SCRIPT, ...extra, ...dirs], { encoding: 'utf8' })
  return { code: r.status, out: r.stdout, err: r.stderr, root }
}

const un = (html, nom = 's') => lancer({ [nom]: { 'index.html': html } })

test('page intacte : 0', () => {
  const r = un(page())
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /coque s {3}ok {5}1 pages avec coque · 0 sans coque/)
  assert.match(r.out, /Coque : 1 sites, 1 pages avec coque, 0 manque\(s\)\. Présence vérifiée, pertinence non vérifiée\.$/m)
})

const casse = (nom, html, msg, cle) => test(`manque : ${nom}`, () => {
  const r = un(html)
  assert.equal(r.code, 1, r.out)
  assert.ok(r.out.includes(`  index.html  ${cle} : ${msg}`), r.out)
  assert.match(r.out, /ÉCHEC {2}1 manque\(s\) sur 1 pages avec coque/)
})
casse('sans lang', page({ lang: '' }), 'attribut lang absent ou vide sur <html>', 'langue')
casse('lang vide', page({ lang: ' lang=" "' }), 'attribut lang absent ou vide sur <html>', 'langue')
casse('xml:lang seul', page({ lang: ' xml:lang="fr"' }), 'attribut lang absent ou vide sur <html>', 'langue')
casse('titre « | »', page({ title: '<title> | </title>' }), '<title> absent ou vide dans <head>', 'titre')
casse('aucun titre', page({ title: '' }), '<title> absent ou vide dans <head>', 'titre')
casse('ancre absente', page({ lien: '<a href="#absent">Aller</a>' }), "lien d'évitement vers #absent : aucun élément id=\"absent\"", 'evitement')
casse('premier lien pas une ancre', page({ lien: '<a href="/x">x</a>' }), 'premier lien de <body> : pas une ancre #id', 'evitement')
casse('ancre vide', page({ lien: '<a href="#">x</a>' }), 'premier lien de <body> : pas une ancre #id', 'evitement')
casse('aucun lien', page({ lien: '' }).replace(/<nav>.*<\/nav>/, ''), 'aucun lien dans <body>', 'evitement')
casse('deux main', page({ main: '<main id="contenu"></main><main></main>' }), '<main> : 2 élément(s), 1 attendu', 'main')
casse('aucun main', page({ main: '<div id="contenu"></div>' }), '<main> : 0 élément(s), 1 attendu', 'main')

test('pièges qui passent', () => {
  const svg = '<svg><title>Icône</title></svg>'
  const r1 = un(page({ title: '<title>Vrai titre</title>', lien: `${svg}<a href="#contenu">x</a>` }))
  assert.equal(r1.code, 0, r1.out)
  // <title> de SVG dans le corps jamais pris pour le titre du document
  const r2 = un(page({ title: '', lien: `${svg}<a href="#contenu">x</a>` }))
  assert.equal(r2.code, 1)
  assert.match(r2.out, /titre : <title> absent/)
  // <main> dans script, template, commentaire
  const r3 = un(page({ main: '<main id="contenu"></main><script>var s="<main>"</script><template><main></main></template><!-- <main> -->' }))
  assert.equal(r3.code, 0, r3.out)
  // attributs sans guillemets, HTML minifié
  const mini = '<!doctype html><html lang=fr><title>Accueil</title><body class="lowdit lowdit--page"><a href=#c>x</a><main id=c>t</main>'
  assert.equal(un(mini).code, 0)
  // <main-nav> ne compte pas
  const r4 = un(page({ main: '<main-nav></main-nav><main id="contenu"></main>' }))
  assert.equal(r4.code, 0, r4.out)
  // > dans une valeur entre guillemets, id avec %xx, majuscules de balises
  const r5 = un(page({ lien: '<A HREF="#a%20b" data-x="a>b">x</A>', main: '<MAIN id="a b"></MAIN>' }))
  assert.equal(r5.code, 0, r5.out)
})

test('document autonome : classé sans coque', () => {
  const r = lancer({ s: {
    'index.html': page(),
    'rapport/index.html': '<!doctype html><html><head></head><body class="rapport"><p>x</p></body></html>',
    'autre.html': page({ body: 'lowdit' }),
    'alias/index.html': '<html><head><meta http-equiv="refresh" content="0; url=/"></head></html>',
  } })
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /1 pages avec coque · 2 sans coque/)
  assert.match(r.out, /sans coque \(non contrôlées\) : autre\.html, rapport\/index\.html$/m)
})

test('plus de cinq sans coque : (+N)', () => {
  const files = { 'index.html': page() }
  for (let i = 0; i < 8; i++) files[`d${i}.html`] = '<html><body></body></html>'
  const r = lancer({ s: files })
  assert.match(r.out, /d0\.html, d1\.html, d2\.html, d3\.html, d4\.html \(\+3\)/)
})

test('site sans page avec coque : 1', () => {
  const r = lancer({ vide: { 'index.html': '<html><body></body></html>' }, bon: { 'index.html': page() } })
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /coque vide {3}ÉCHEC {2}1 manque\(s\) sur 0 pages avec coque · 1 sans coque/)
  assert.match(r.out, /aucune page avec coque/)
  assert.match(r.out, /coque bon {3}ok/)
  assert.match(r.out, /Coque : 2 sites, 1 pages avec coque, 1 manque\(s\)\./)
})

test('usage et dossier introuvable : 2', () => {
  const run = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: 'utf8' }).status
  assert.equal(run(), 2)
  assert.equal(run('--nope', 'x'), 2)
  assert.equal(run(path.join(os.tmpdir(), 'check-coque-absent-xyz')), 2)
})

test('--json', () => {
  const r = lancer({ s: { 'index.html': page({ lang: '' }), '404.html': page(), 'x.html': '<p>x</p>' } })
  const f = path.join(r.root, 'out.json')
  const r2 = spawnSync(process.execPath, [SCRIPT, '--json', f, path.join(r.root, 's')], { encoding: 'utf8' })
  assert.equal(r2.status, 1)
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  assert.equal(j.outil, 'check-coque')
  assert.ok(j.date)
  assert.deepEqual(j.sites.s.sansCoque, ['x.html'])
  assert.equal(j.sites.s.pages, 2)
  assert.deepEqual(j.sites.s.manques, [{ page: 'index.html', regle: 'langue', detail: 'attribut lang absent ou vide sur <html>' }])
})

test('sortie sans numéro de critère ni référentiel', () => {
  const r = un(page({ lang: '', title: '', lien: '<a href="#z">x</a>', main: '' }))
  assert.equal(r.code, 1)
  assert.doesNotMatch(r.out, /RGAA|WCAG|301 549|\b\d+\.\d+(\.\d+)?\b/)
})
