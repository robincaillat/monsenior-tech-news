import { productConfig, productRank } from './config'
import { isValidDay, splitDateTime } from './dates'
import { displayTitle, parseDescription, parseResume, splitList } from './parse'
import type { Day, DayStatus, DayTopic, PR, RawJournee, RawPR, RawTicket, Ticket } from './types'
import { allPoles, dashboardRows, type DashboardFilters, type DashboardRow } from './dashboard'

export interface Model {
  prs: PR[]
  tickets: Ticket[]
  /** Pôles cités par les tickets, triés. */
  poles: string[]
  /** Toutes les journées qui ont au moins une PR, un ticket ou un résumé, de la plus récente à la plus ancienne. */
  getDays(): Day[]
  /**
   * Journée demandée. `null` si la date est mal formée ou hors de la période
   * couverte par les données (page 404). Une date de la période sans rien
   * renvoie une journée vide.
   */
  getDay(date: string): Day | null
  getPR(repo: string, numero: string): PR | null
  getTicket(cle: string): Ticket | null
  getDashboardRows(filters: DashboardFilters): DashboardRow[]
}

const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim()
const desc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)
const uniq = <T,>(list: T[]) => [...new Set(list)]

/** Nom du repo lu dans l'URL GitHub de la PR (`…/org/repo/pull/38`), si la colonne `repo` manque. */
export function repoFromUrl(url: string): string {
  return url.match(/github\.com\/[^/]+\/([^/]+)\/pull\//)?.[1] ?? ''
}

export function buildModel(rawPrs: RawPR[], rawTickets: RawTicket[], rawJournees: RawJournee[] = []): Model {
  // 1. Normalisation
  const prs: PR[] = []
  const prById = new Map<string, PR>()
  for (const r of rawPrs) {
    const repo = s(r.repo) || repoFromUrl(s(r.url))
    const numero = s(r.numero)
    if (!repo || !numero) continue
    const id = `${repo}#${numero}`
    if (prById.has(id)) continue
    const dateMerge = s(r.date_merge)
    const { day, time } = splitDateTime(dateMerge)
    const produit = s(r.produit)
    const description = s(r.description)
    const pr: PR = {
      id,
      repo,
      numero,
      produit,
      titre: s(r.titre),
      displayTitle: displayTitle(s(r.titre)),
      url: s(r.url),
      dateMerge,
      day,
      time,
      description,
      items: parseDescription(description),
      nbCommits: s(r.nb_commits),
      technical: productConfig(produit).technical,
      videoUrl: s(r.video_url),
      ticketKeys: splitList(s(r.tickets)),
    }
    prs.push(pr)
    prById.set(id, pr)
  }

  const tickets: Ticket[] = []
  const ticketByKey = new Map<string, Ticket>()
  for (const r of rawTickets) {
    const cle = s(r.cle)
    if (!cle || ticketByKey.has(cle)) continue
    const dateProduction = s(r.date_production)
    const { day, time } = splitDateTime(dateProduction)
    const t: Ticket = {
      cle,
      type: s(r.type),
      titre: s(r.titre),
      statut: s(r.statut),
      dateProduction,
      day,
      time,
      pole: s(r.pole),
      poles: splitList(s(r.pole)),
      epicCle: s(r.epic_cle),
      epicTitre: s(r.epic_titre),
      produit: s(r.produit),
      url: s(r.url),
      prIds: splitList(s(r.prs)),
    }
    tickets.push(t)
    ticketByKey.set(cle, t)
  }

  // 2. Rapprochement PR ↔ tickets (4.4) : union des deux sens, références inconnues ignorées.
  const prLinks = new Map<string, string[]>(prs.map((p) => [p.id, p.ticketKeys.filter((k) => ticketByKey.has(k))]))
  const ticketLinks = new Map<string, string[]>(tickets.map((t) => [t.cle, t.prIds.filter((id) => prById.has(id))]))
  for (const p of prs) for (const k of prLinks.get(p.id)!) ticketLinks.get(k)!.push(p.id)
  for (const t of tickets) for (const id of t.prIds) if (prById.has(id)) prLinks.get(id)!.push(t.cle)
  for (const p of prs) p.ticketKeys = uniq(prLinks.get(p.id)!)
  for (const t of tickets) t.prIds = uniq(ticketLinks.get(t.cle)!)

  // 3. Tri global : plus récent d'abord (tri stable, l'ordre source départage).
  prs.sort((a, b) => desc(a.dateMerge, b.dateMerge))
  tickets.sort((a, b) => desc(a.dateProduction, b.dateProduction))

  // 4. Résumés rédigés (onglet `journee`) : une ligne par date, la première l'emporte.
  const resumes = new Map<string, string>()
  for (const r of rawJournees) {
    const date = s(r.date)
    const resume = s(r.resume)
    if (isValidDay(date) && resume && !resumes.has(date)) resumes.set(date, resume)
  }

  // 5. Journées (4.7, 4.8)
  const dayKeys = uniq([...prs.map((p) => p.day), ...tickets.map((t) => t.day), ...resumes.keys()].filter(isValidDay)).sort(desc)
  const minDay = dayKeys[dayKeys.length - 1]
  const maxDay = dayKeys[0]

  const dayCache = new Map<string, Day>()
  function makeDay(date: string): Day {
    const cached = dayCache.get(date)
    if (cached) return cached
    const dayPrs = prs
      .filter((p) => p.day === date)
      .sort((a, b) => productRank(a.produit) - productRank(b.produit) || desc(a.dateMerge, b.dateMerge))
    const productPrs = dayPrs.filter((p) => !p.technical)
    const status: DayStatus = dayPrs.length === 0 ? 'empty' : productPrs.length > 0 ? 'full' : 'tech'
    const topics: DayTopic[] = []
    const seen = new Set<string>()
    for (const p of productPrs) {
      const visible = p.items.filter((i) => !i.technical)
      const names = visible.length ? visible.map((i) => i.topic) : [p.displayTitle]
      for (const topic of names) {
        const k = `${p.produit}\u0000${topic}`
        if (!topic || seen.has(k)) continue
        seen.add(k)
        topics.push({ produit: p.produit, topic })
      }
    }
    const day: Day = {
      date,
      status,
      prs: dayPrs.sort((a, b) => desc(a.dateMerge, b.dateMerge)),
      tickets: tickets.filter((t) => t.day === date),
      produits: uniq(productPrs.map((p) => p.produit)).sort((a, b) => productRank(a) - productRank(b)),
      topics,
      resume: resumes.get(date) ?? '',
      resumeParts: parseResume(resumes.get(date) ?? ''),
    }
    dayCache.set(date, day)
    return day
  }

  return {
    prs,
    tickets,
    poles: allPoles(tickets),
    getDays: () => dayKeys.map(makeDay),
    getDay(date) {
      if (!isValidDay(date) || !minDay || date < minDay || date > maxDay) return null
      return makeDay(date)
    },
    getPR: (repo, numero) => prById.get(`${repo}#${numero}`) ?? null,
    getTicket: (cle) => ticketByKey.get(cle) ?? null,
    getDashboardRows: (filters) => dashboardRows(prs, tickets, filters),
  }
}
