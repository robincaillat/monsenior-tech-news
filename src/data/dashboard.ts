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
}

export interface DashboardRow {
  kind: 'pr' | 'ticket'
  id: string
  ref: string
  href: string
  titre: string
  produit: string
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

export function prRow(p: PR): DashboardRow {
  return {
    kind: 'pr',
    id: p.id,
    ref: `${p.produit || p.repo} #${p.numero}`,
    href: `/prs/${encodeURIComponent(p.repo)}/${encodeURIComponent(p.numero)}`,
    titre: p.titre,
    produit: p.produit,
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

  const matchProduct = (value: string) =>
    produit === 'all' || (produit === 'none' ? value === '' : value === produit)

  const rows: { row: DashboardRow; search: string }[] = []
  if (type !== 'ticket' && !epic) {
    for (const p of prs) {
      if (!matchProduct(p.produit)) continue
      rows.push({ row: prRow(p), search: normalize(`${p.repo}#${p.numero} #${p.numero} ${p.produit} ${p.titre}`) })
    }
  }
  if (type !== 'pr') {
    for (const t of tickets) {
      if (!matchProduct(t.produit)) continue
      if (epic && t.epicCle !== epic) continue
      rows.push({ row: ticketRow(t), search: normalize(`${t.cle} ${t.titre}`) })
    }
  }
  return rows
    .filter((r) => !q || r.search.includes(q))
    .map((r) => r.row)
    .sort((a, b) => (a.sortDate < b.sortDate ? 1 : a.sortDate > b.sortDate ? -1 : 0))
}
