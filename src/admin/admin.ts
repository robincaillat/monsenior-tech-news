import { useSyncExternalStore } from 'react'

/**
 * Session admin côté navigateur : le code validé par /api/annonce est gardé dans
 * localStorage et renvoyé à chaque annonce. Le serveur le revérifie à chaque fois.
 */

const KEY = 'monsenior-admin-code'
const EVENT = 'monsenior-admin-change'

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function write(code: string | null) {
  try {
    if (code) localStorage.setItem(KEY, code)
    else localStorage.removeItem(KEY)
  } catch {
    // Stockage indisponible (navigation privée stricte) : on reste déconnecté.
  }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function useAdminCode(): string | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

export type Result = { ok: true } | { ok: false; status: number; message: string }

async function call(code: string, action: 'login' | 'annonce'): Promise<Result> {
  try {
    const res = await fetch('/api/annonce', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, action }),
    })
    if (res.ok) return { ok: true }
    const body = (await res.json().catch(() => ({}))) as { erreur?: string }
    return { ok: false, status: res.status, message: body.erreur || `Erreur ${res.status}` }
  } catch {
    return { ok: false, status: 0, message: 'Le serveur ne répond pas' }
  }
}

export async function login(code: string): Promise<Result> {
  const r = await call(code, 'login')
  if (r.ok) write(code)
  return r
}

export function logout() {
  write(null)
}

export async function sendAnnonce(code: string): Promise<Result> {
  const r = await call(code, 'annonce')
  // Code changé côté serveur : la session n'est plus valable.
  if (!r.ok && r.status === 401) write(null)
  return r
}
