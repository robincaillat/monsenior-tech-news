import { Megaphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { sendAnnonce, useAdminCode } from './admin'

type Etat = { kind: 'idle' } | { kind: 'sending' } | { kind: 'ok' } | { kind: 'error'; message: string }

/** Bouton de la barre du haut, visible seulement une fois connecté sur /admin. */
export function AnnonceButton({ className = '' }: { className?: string }) {
  const code = useAdminCode()
  const [etat, setEtat] = useState<Etat>({ kind: 'idle' })

  useEffect(() => {
    if (etat.kind !== 'ok' && etat.kind !== 'error') return
    const t = setTimeout(() => setEtat({ kind: 'idle' }), 4000)
    return () => clearTimeout(t)
  }, [etat])

  if (!code) return null

  async function onClick() {
    if (!code || etat.kind === 'sending') return
    if (!window.confirm('Envoyer l’annonce produit tech ?')) return
    setEtat({ kind: 'sending' })
    const r = await sendAnnonce(code)
    setEtat(r.ok ? { kind: 'ok' } : { kind: 'error', message: r.message })
  }

  const label =
    etat.kind === 'sending' ? 'Envoi…' : etat.kind === 'ok' ? 'Annonce envoyée' : etat.kind === 'error' ? etat.message : 'Envoyer l’annonce'
  const color = etat.kind === 'ok' ? 'bg-prod' : etat.kind === 'error' ? 'bg-[hsl(0_65%_42%)]' : 'bg-navy hover:bg-[hsl(225_47%_18%)]'

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={etat.kind === 'sending'}
      aria-label={label}
      title={label}
      className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-center rounded-lg border-0 px-3 text-sm font-semibold text-white transition-[background-color] duration-150 ease-out disabled:cursor-wait sm:px-4 ${color} ${className}`}
    >
      <Megaphone aria-hidden="true" className="size-4" />
      <span className="hidden sm:inline" aria-live="polite">
        {label}
      </span>
    </button>
  )
}
