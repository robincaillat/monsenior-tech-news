import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../data/DataProvider'
import type { Model } from '../data/model'

export function Main({ children, narrow = false, className = '' }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return (
    <main className={`mx-auto flex flex-col ${narrow ? 'max-w-[820px] px-5 sm:px-6' : 'max-w-[1200px] px-5 sm:px-8'} pt-8 pb-24 ${className}`}>
      {children}
    </main>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Main narrow>
      <div role="alert" className="flex flex-col items-start gap-4 rounded-xl bg-card p-6 shadow-card">
        <p className="m-0 text-base font-semibold">Impossible de charger les données.</p>
        <button
          type="button"
          onClick={onRetry}
          className="chip inline-flex h-11 cursor-pointer items-center rounded-lg border-0 bg-navy px-[18px] text-sm font-semibold text-white"
        >
          Réessayer
        </button>
      </div>
    </Main>
  )
}

export function NotFound() {
  return (
    <Main narrow className="gap-4">
      <h1 className="m-0 text-4xl leading-tight font-extrabold">Page introuvable</h1>
      <p className="m-0 text-base text-muted">Cette page n’existe pas ou n’est plus dans les données.</p>
      <Link to="/" className="inline-flex min-h-11 items-center self-start text-sm font-semibold">
        ← Toutes les journées
      </Link>
    </Main>
  )
}

/** Affiche le squelette, l'erreur ou la page selon l'état du chargement. */
export function WithModel({ skeleton, children }: { skeleton: ReactNode; children: (model: Model) => ReactNode }) {
  const { state, retry } = useData()
  if (state.status === 'loading')
    return (
      <div aria-busy="true" aria-label="Chargement">
        {skeleton}
      </div>
    )
  if (state.status === 'error') return <LoadError onRetry={retry} />
  return <>{children(state.model)}</>
}
