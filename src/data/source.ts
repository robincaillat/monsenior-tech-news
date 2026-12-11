import { SOURCES } from './config'
import { buildModel, type Model } from './model'
import type { RawPR, RawTicket } from './types'

let cache: Promise<Model> | null = null

async function fetchJson<T>(url: string): Promise<T[]> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`)
  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error(`Réponse inattendue sur ${url}`)
  return data as T[]
}

/** Charge les deux JSON en parallèle, une fois par session. */
export function loadModel(): Promise<Model> {
  if (!cache) {
    cache = Promise.all([fetchJson<RawPR>(SOURCES.prs), fetchJson<RawTicket>(SOURCES.tickets)])
      .then(([prs, tickets]) => buildModel(prs, tickets))
      .catch((err) => {
        cache = null
        throw err
      })
  }
  return cache
}
