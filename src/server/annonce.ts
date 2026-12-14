/**
 * Déclenchement de l'annonce produit tech, côté serveur (fonction Vercel `api/annonce`).
 *
 * Le code et l'adresse du webhook restent sur le serveur : le navigateur n'envoie
 * que le code saisi, et seule la fonction parle au webhook.
 */

export const DEFAULT_WEBHOOK_URL = 'https://www.monsenior.fr/webhook/annonce-produit-tech'

export interface AnnonceConfig {
  /** Code attendu (variable d'environnement ANNONCE_CODE). Absent : la fonction refuse tout. */
  code: string | undefined
  webhookUrl: string
  fetch?: typeof fetch
  now?: () => Date
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
}

/** Comparaison en temps constant : on compare les empreintes, toujours sur 32 octets. */
export async function sameCode(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(given), sha256(expected)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export async function handleAnnonce(request: Request, config: AnnonceConfig): Promise<Response> {
  if (request.method !== 'POST') return json(405, { erreur: 'Méthode non autorisée' })
  if (!config.code) return json(503, { erreur: 'ANNONCE_CODE n’est pas configuré sur le serveur' })

  let code = ''
  try {
    const body = (await request.json()) as { code?: unknown }
    if (typeof body.code === 'string') code = body.code
  } catch {
    return json(400, { erreur: 'Requête invalide' })
  }
  if (!code || !(await sameCode(code, config.code))) return json(401, { erreur: 'Code incorrect' })

  const doFetch = config.fetch ?? fetch
  const now = (config.now ?? (() => new Date()))()
  try {
    const res = await doFetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source: 'les-nouveautes-tech', declenche_le: now.toISOString() }),
    })
    if (!res.ok) return json(502, { erreur: `Le webhook a répondu ${res.status}` })
  } catch {
    return json(502, { erreur: 'Le webhook ne répond pas' })
  }
  return json(200, { ok: true })
}
