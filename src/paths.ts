import type { PR } from './data/types'

export const dayPath = (date: string) => `/jours/${date}`
export const prPath = (pr: Pick<PR, 'repo' | 'numero'>) => `/prs/${encodeURIComponent(pr.repo)}/${encodeURIComponent(pr.numero)}`
export const ticketPath = (cle: string) => `/tickets/${encodeURIComponent(cle)}`
export const prIdPath = (id: string) => {
  const i = id.lastIndexOf('#')
  return prPath({ repo: id.slice(0, i), numero: id.slice(i + 1) })
}
