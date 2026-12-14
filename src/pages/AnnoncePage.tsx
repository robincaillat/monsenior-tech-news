import { useState, type FormEvent } from 'react'
import { Main } from '../components/states'

type Etat = { kind: 'idle' } | { kind: 'sending' } | { kind: 'ok' } | { kind: 'error'; message: string }

/** Page non listée dans la navigation : déclenche l'annonce produit tech, avec un code. */
export function AnnoncePage() {
  const [code, setCode] = useState('')
  const [etat, setEtat] = useState<Etat>({ kind: 'idle' })

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code || etat.kind === 'sending') return
    setEtat({ kind: 'sending' })
    try {
      const res = await fetch('/api/annonce', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      if (res.ok) {
        setEtat({ kind: 'ok' })
        setCode('')
        return
      }
      const body = (await res.json().catch(() => ({}))) as { erreur?: string }
      setEtat({ kind: 'error', message: body.erreur || `Erreur ${res.status}` })
    } catch {
      setEtat({ kind: 'error', message: 'Le serveur ne répond pas' })
    }
  }

  return (
    <Main narrow className="gap-6">
      <h1 className="m-0 text-4xl leading-tight font-extrabold">Annonce produit tech</h1>
      <form onSubmit={submit} className="flex flex-col items-start gap-4 rounded-xl bg-card p-6 shadow-card">
        <label htmlFor="annonce-code" className="text-sm font-semibold">
          Code
        </label>
        <input
          id="annonce-code"
          type="password"
          autoComplete="current-password"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            if (etat.kind !== 'sending') setEtat({ kind: 'idle' })
          }}
          className="h-11 w-full max-w-sm rounded-lg border border-line bg-page px-3 text-base"
        />
        <button
          type="submit"
          disabled={!code || etat.kind === 'sending'}
          className="chip inline-flex h-11 cursor-pointer items-center rounded-lg border-0 bg-navy px-[18px] text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {etat.kind === 'sending' ? 'Envoi…' : 'Envoyer l’annonce'}
        </button>
        <p role="status" aria-live="polite" className="m-0 min-h-5 text-sm">
          {etat.kind === 'ok' && <span className="font-semibold text-prod">Annonce envoyée.</span>}
          {etat.kind === 'error' && <span className="font-semibold text-[hsl(0_65%_42%)]">{etat.message}</span>}
        </p>
      </form>
    </Main>
  )
}
