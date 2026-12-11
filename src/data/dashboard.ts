import { compactDateTime } from './dates'
import type { PR, Ticket } from './types'

export type TypeFilter = 'all' | 'pr' | 'ticket'
/** `all`, `none` (produit non renseigné) ou un identifiant de produit. */
export type ProductFilter = string

export interface DashboardFilters {
  type?: TypeFilter
  produit?: ProductFilter
  q?: string
  epic?: string
  /** `all`, `none` (pôle non renseigné) ou un nom de pôle. */
  pole?: string
}

export interface DashboardRow {
  kind: 'pr' | 'ticket'
  id: string
  ref: string
  href: string
  titre: string
  produit: string
  /** Pôles du ticket ; pour une PR, ceux de ses tickets liés. */
  poles: string[]
  statut: string
  liens: string
  /** Date brute, sert au tri. */
  sortDate: string
  date: string
}

/** Minuscules et sans accents. */
export function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

export function prRow(p: PR, poles: string[] = []): DashboardRow {
  return {
    kind: 'pr',
    id: p.id,
    ref: `${p.produit || p.repo} #${p.numero}`,
    href: `/prs/${encodeURIComponent(p.repo)}/${encodeURIComponent(p.numero)}`,
    titre: p.titre,
    produit: p.produit,
    poles,
    statut: 'Mergée',
    liens: p.ticketKeys.length ? plural(p.ticketKeys.length, 'ticket', 'tickets') : '—',
    sortDate: p.dateMerge,
    date: compactDateTime(p.dateMerge),
  }
}

export function ticketRow(t: Ticket): DashboardRow {
  return {
    kind: 'ticket',
    id: t.cle,
    ref: t.cle,
    href: `/tickets/${encodeURIComponent(t.cle)}`,
    titre: t.titre,
    produit: t.produit,
    poles: t.poles,
    statut: t.statut,
    liens: t.prIds.length ? t.prIds.map((id) => `#${id.split('#').pop()}`).join(', ') : '—',
    sortDate: t.dateProduction,
    date: compactDateTime(t.dateProduction),
  }
}

export function dashboardRows(prs: PR[], tickets: Ticket[], f: DashboardFilters): DashboardRow[] {
  const type = f.type ?? 'all'
  const produit = f.produit ?? 'all'
  const q = normalize((f.q ?? '').trim())
  const epic = (f.epic ?? '').trim()
  const pole = f.pole ?? 'all'
  const ticketPoles = new Map(tickets.map((t) => [t.cle, t.poles]))
  const matchPole = (poles: string[]) =>
    pole === 'all' || (pole === 'none' ? poles.length === 0 : poles.includes(pole))

  const matchProduct = (value: string) =>
    produit === 'all' || (produit === 'none' ? value === '' : value === produit)

  const rows: { row: DashboardRow; search: string }[] = []
  if (type !== 'ticket' && !epic) {
    for (const p of prs) {
      if (!matchProduct(p.produit)) continue
      const poles = [...new Set(p.ticketKeys.flatMap((k) => ticketPoles.get(k) ?? []))].sort((a, b) => a.localeCompare(b, 'fr'))
      if (!matchPole(poles)) continue
      rows.push({ row: prRow(p, poles), search: normalize(`${p.repo}#${p.numero} #${p.numero} ${p.produit} ${p.titre}`) })
    }
  }
  if (type !== 'pr') {
    for (const t of tickets) {
      if (!matchProduct(t.produit)) continue
      if (epic && t.epicCle !== epic) continue
      if (!matchPole(t.poles)) continue
      rows.push({ row: ticketRow(t), search: normalize(`${t.cle} ${t.titre}`) })
    }
  }
  return rows
    .filter((r) => !q || r.search.includes(q))
    .map((r) => r.row)
    .sort((a, b) => (a.sortDate < b.sortDate ? 1 : a.sortDate > b.sortDate ? -1 : 0))
}

/** Tous les pôles cités par les tickets, triés. */
export function allPoles(tickets: Ticket[]): string[] {
  return [...new Set(tickets.flatMap((t) => t.poles))].sort((a, b) => a.localeCompare(b, 'fr'))
}

export interface PoleGroup {
  /** Nom du pôle, ou `null` pour « Pôle non renseigné ». */
  pole: string | null
  rows: DashboardRow[]
}

/**
 * Regroupe les lignes par pôle. Une ligne à plusieurs pôles apparaît dans
 * chacun ; les lignes sans pôle finissent dans un dernier groupe.
 */
export function groupByPole(rows: DashboardRow[]): PoleGroup[] {
  const groups = new Map<string, DashboardRow[]>()
  const none: DashboardRow[] = []
  for (const r of rows) {
    if (r.poles.length === 0) none.push(r)
    for (const p of r.poles) groups.set(p, [...(groups.get(p) ?? []), r])
  }
  const out: PoleGroup[] = [...groups.keys()]
    .sort((a, b) => a.localeCompare(b, 'fr'))
    .map((pole) => ({ pole, rows: groups.get(pole)! }))
  if (none.length) out.push({ pole: null, rows: none })
  return out
}
