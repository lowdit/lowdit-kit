// Lecteur YAML minimal, sans dépendance, pour les données de l'univers
// (data/lowdit/*.yaml, univers.yaml) : tables et listes en bloc, tables et
// listes en ligne ({ a: b }, [a, b]), chaînes entre guillemets, blocs | et >,
// commentaires. Pas d'ancres, d'étiquettes ni de documents multiples : une
// donnée qui en a besoin n'est plus une donnée simple.
//
//   import { parseYaml, readYaml } from './lib/yaml-mini.mjs'

import { readFileSync } from 'node:fs'

const stripComment = (line) => {
  let q = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '\\' && q === '"') i++
      else if (c === q) q = null
    } else if (c === '"' || c === "'") q = c
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i)
  }
  return line
}

const splitFlow = (s) => {
  const out = []
  let depth = 0, q = null, cur = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { cur += c; if (c === '\\' && q === '"') cur += s[++i]; else if (c === q) q = null; continue }
    if (c === '"' || c === "'") { q = c; cur += c; continue }
    if (c === '[' || c === '{') depth++
    if (c === ']' || c === '}') depth--
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; continue }
    cur += c
  }
  if (cur.trim()) out.push(cur)
  return out.map((x) => x.trim())
}

// Position du « : » qui sépare clé et valeur (hors guillemets et crochets).
const keySep = (s) => {
  let q = null, depth = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '\\' && q === '"') i++; else if (c === q) q = null; continue }
    if (c === '"' || c === "'") { q = c; continue }
    if (c === '[' || c === '{') depth++
    if (c === ']' || c === '}') depth--
    if (c === ':' && depth === 0 && (i + 1 === s.length || s[i + 1] === ' ')) return i
  }
  return -1
}

export function scalar(raw) {
  const s = raw.trim()
  if (s === '') return null
  if (s.startsWith('"')) return JSON.parse(s.replace(/\\'/g, "'"))
  if (s.startsWith("'")) return s.slice(1, -1).replace(/''/g, "'")
  if (s.startsWith('[')) return splitFlow(s.slice(1, -1)).map(scalar)
  if (s.startsWith('{')) {
    const o = {}
    for (const part of splitFlow(s.slice(1, -1))) {
      const j = keySep(part)
      if (j < 0) o[scalar(part)] = null
      else o[scalar(part.slice(0, j))] = scalar(part.slice(j + 1))
    }
    return o
  }
  if (s === 'true' || s === 'false') return s === 'true'
  if (s === 'null' || s === '~') return null
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  return s
}

export function parseYaml(text) {
  const lines = []
  const rawLines = text.replace(/\r/g, '').split('\n')
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i]
    const body = stripComment(raw)
    if (!body.trim() || body.trim() === '---') continue
    lines.push({ indent: raw.length - raw.trimStart().length, text: body.trim(), n: i, raw })
  }
  let i = 0

  const blockScalar = (style, parentIndent) => {
    const parts = []
    let ind = null
    for (let k = lines[i - 1].n + 1; k < rawLines.length; k++) {
      const r = rawLines[k]
      const lead = r.length - r.trimStart().length
      if (r.trim() && lead <= parentIndent) break
      if (r.trim() && ind === null) ind = lead
      parts.push(r.slice(ind ?? lead))
    }
    while (i < lines.length && (lines[i].indent > parentIndent)) i++
    const joined = style.startsWith('|') ? parts.join('\n') : parts.join(' ')
    return joined.replace(/\s+$/, '') + (style.endsWith('-') ? '' : '\n')
  }

  const parseValue = (rest, indent) => {
    if (rest === '' ) {
      if (i < lines.length && lines[i].indent > indent) return parseBlock(lines[i].indent)
      if (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith('- ')) return parseBlock(indent)
      return null
    }
    if (/^[|>][-+]?$/.test(rest)) return blockScalar(rest, indent)
    return scalar(rest)
  }

  const parseBlock = (indent) => {
    if (lines[i].text.startsWith('- ') || lines[i].text === '-') {
      const arr = []
      while (i < lines.length && lines[i].indent === indent && (lines[i].text.startsWith('- ') || lines[i].text === '-')) {
        const item = lines[i].text.slice(1).trim()
        i++
        const j = keySep(item)
        if (item && j > 0 && !item.startsWith('{') && !item.startsWith('[') && !item.startsWith('"')) {
          // « - clé: valeur » : table dont les lignes suivantes sont plus indentées.
          const obj = {}
          const childIndent = indent + 2
          obj[scalar(item.slice(0, j))] = parseValue(item.slice(j + 1).trim(), childIndent)
          while (i < lines.length && lines[i].indent > indent && !lines[i].text.startsWith('- ')) {
            Object.assign(obj, parseMapLine(lines[i].indent))
          }
          arr.push(obj)
        } else arr.push(parseValue(item, indent))
      }
      return arr
    }
    const obj = {}
    while (i < lines.length && lines[i].indent === indent && !lines[i].text.startsWith('- ')) {
      Object.assign(obj, parseMapLine(indent))
    }
    return obj
  }

  const parseMapLine = (indent) => {
    const { text, n } = lines[i]
    const j = keySep(text)
    if (j < 0) throw new Error(`yaml-mini : ligne ${n + 1} : « clé: valeur » attendu (${text})`)
    i++
    return { [scalar(text.slice(0, j))]: parseValue(text.slice(j + 1).trim(), indent) }
  }

  if (!lines.length) return null
  const out = parseBlock(lines[0].indent)
  if (i < lines.length) throw new Error(`yaml-mini : ligne ${lines[i].n + 1} inattendue (${lines[i].text})`)
  return out
}

export const readYaml = (file) => parseYaml(readFileSync(file, 'utf8'))
