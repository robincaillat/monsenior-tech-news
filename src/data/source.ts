import { SOURCES } from './config'
import { buildModel, type Model } from './model'
import type { RawJournee, RawPR, RawTicket } from './types'

/** Au-delà de cet âge, les données sont rechargées au retour sur l'onglet. */
export const MAX_AGE_MS = 5 * 60 * 1000

let cache: Promise<Model> | null = null
let loadedAt = 0

async function fetchJson<T>(url: string): Promise<T[]> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`)
  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error(`Réponse inattendue sur ${url}`)
  return data as T[]
}

/**
 * Charge les deux JSON en parallèle et garde le résultat en mémoire.
 * `force` ignore le cache (rechargement en arrière-plan).
 */
export function loadModel(force = false): Promise<Model> {
  if (!cache || force) {
    // Les résumés sont un plus : si l'onglet `journee` ne répond pas, le site s'affiche sans eux.
    const journees = fetchJson<RawJournee>(SOURCES.journee).catch(() => [] as RawJournee[])
    const p = Promise.all([fetchJson<RawPR>(SOURCES.prs), fetchJson<RawTicket>(SOURCES.tickets), journees]).then(([prs, tickets, resumes]) => {
      loadedAt = Date.now()
      return buildModel(prs, tickets, resumes)
    })
    const previous = cache
    cache = p.catch((err) => {
      // En cas d'échec, on garde les données précédentes pour la suite.
      cache = previous
      throw err
    })
  }
  return cache
}

/** Vrai si les données en mémoire ont plus de `MAX_AGE_MS`. */
export function isStale(now = Date.now()): boolean {
  return loadedAt > 0 && now - loadedAt > MAX_AGE_MS
}
