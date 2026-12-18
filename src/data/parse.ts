import { PRODUCTS } from './config'
import type { Item, ResumePart } from './types'

const KEY = '[A-Z][A-Z0-9]+-\\d+'
const KEYS = `${KEY}(?:\\s*,\\s*${KEY})*`

/** Découpe une liste `A, B, C` ; ignore les entrées vides. */
export function splitList(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Retire les références Jira en tête (`PULSE-1 : `) et en fin (` (PULSE-1, PULSE-2)`) du titre. */
export function displayTitle(titre: string): string {
  return titre
    .trim()
    .replace(new RegExp(`^${KEYS}\\s*:\\s*`), '')
    .replace(new RegExp(`\\s*\\(${KEYS}\\)$`), '')
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Découpe un résumé de journée par produit. Un morceau commence par
 * « Produit : » en début de texte ou après une fin de phrase.
 * Le texte avant le premier produit reconnu forme un morceau sans produit.
 */
export function parseResume(resume: string): ResumePart[] {
  const text = resume.trim()
  if (!text) return []
  const names = PRODUCTS.map((p) => escapeRe(p.id)).join('|')
  const re = new RegExp(`(?:^|(?<=[.!?…])\\s+)(${names})\\s*:\\s+`, 'g')
  const marks = [...text.matchAll(re)]
  if (marks.length === 0) return [{ produit: null, text }]
  const parts: ResumePart[] = []
  const head = text.slice(0, marks[0].index).trim()
  if (head) parts.push({ produit: null, text: head })
  marks.forEach((m, i) => {
    const start = m.index! + m[0].length
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length
    const body = text.slice(start, end).trim()
    if (body) parts.push({ produit: m[1], text: body.charAt(0).toUpperCase() + body.slice(1) })
  })
  return parts
}

const hasInlineCode = (s: string | null) => !!s && /`[^`]+`/.test(s)

const RE_BOLD_KEY = new RegExp(`^\\*\\*(${KEY})\\s*·\\s*(.+?)\\*\\*\\s*:?\\s*(.*)$`)
const RE_BOLD = /^\*\*(.+?)\*\*\s*:?\s*(.*)$/
const RE_LINK_TOPIC = new RegExp(`^\\[(${KEY})\\s*:\\s*(.+?)\\]\\([^)]*\\)\\s*$`)
const RE_LINK_AFTER = new RegExp(`^\\[(${KEY})\\]\\([^)]*\\)\\s*:\\s*(.+)$`)

function capitalizeTopic(s: string): string {
  const t = s.trim().replace(/\.$/, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function item(key: string | null, topic: string, text: string | null, raw: string): Item {
  const t = text && text.trim() ? text.trim() : null
  return { key, topic: topic.trim(), text: t, raw, technical: hasInlineCode(t) }
}

/** Analyse une ligne `- …` (sans le tiret) selon les formes de la section 4.5. */
export function parseItem(line: string): Item {
  const raw = line.trim()
  let m: RegExpExecArray | null
  if ((m = RE_BOLD_KEY.exec(raw))) return item(m[1], m[2], m[3], raw)
  if ((m = RE_BOLD.exec(raw))) return item(null, m[1], m[2], raw)
  if ((m = RE_LINK_TOPIC.exec(raw))) return item(m[1], m[2], null, raw)
  if ((m = RE_LINK_AFTER.exec(raw))) return item(m[1], capitalizeTopic(m[2]), null, raw)
  // Puce libre : on garde la ligne telle quelle comme topic.
  return item(null, raw, null, raw)
}

/** Une ligne `- …` de la description devient un item ; le reste est ignoré. */
export function parseDescription(description: string): Item[] {
  return description
    .split(/\r?\n/)
    .map((l) => /^\s*[-*]\s+(.*)$/.exec(l))
    .filter((m): m is RegExpExecArray => m !== null && m[1].trim() !== '')
    .map((m) => parseItem(m[1]))
}
