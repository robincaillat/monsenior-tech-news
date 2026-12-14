import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Main } from '../components/states'
import { login, logout, useAdminCode } from './admin'

const button =
  'chip inline-flex h-11 cursor-pointer items-center rounded-lg border-0 bg-navy px-[18px] text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50'

/** Page non listée dans la navigation : connexion admin par code. */
export function AdminPage() {
  const connected = useAdminCode() !== null
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [erreur, setErreur] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!code || sending) return
    setSending(true)
    setErreur('')
    const r = await login(code)
    setSending(false)
    if (r.ok) setCode('')
    else setErreur(r.message)
  }

  return (
    <Main narrow className="gap-6">
      <h1 className="m-0 text-4xl leading-tight font-extrabold">Admin</h1>
      {connected ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-card p-6 shadow-card">
          <p className="m-0 text-base font-semibold">Tu es connecté.</p>
          <p className="m-0 text-sm text-muted">Le bouton « Envoyer l’annonce » est dans la barre du haut, sur toutes les pages.</p>
          <div className="flex flex-wrap gap-4">
            <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold">
              ← Toutes les journées
            </Link>
            <button type="button" onClick={logout} className="inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent p-0 text-sm font-semibold text-muted hover:text-ink">
              Se déconnecter
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col items-start gap-4 rounded-xl bg-card p-6 shadow-card">
          <label htmlFor="admin-code" className="text-sm font-semibold">
            Code
          </label>
          <input
            id="admin-code"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setErreur('')
            }}
            className="h-11 w-full max-w-sm rounded-lg border border-line bg-page px-3 text-base"
          />
          <button type="submit" disabled={!code || sending} className={button}>
            {sending ? 'Vérification…' : 'Se connecter'}
          </button>
          <p role="status" aria-live="polite" className="m-0 min-h-5 text-sm font-semibold text-[hsl(0_65%_42%)]">
            {erreur}
          </p>
        </form>
      )}
    </Main>
  )
}
