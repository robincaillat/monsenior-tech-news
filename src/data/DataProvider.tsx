import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Model } from './model'
import { isStale as defaultIsStale, loadModel } from './source'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; model: Model }

const Ctx = createContext<{ state: State; retry: () => void } | null>(null)

interface Props {
  children: ReactNode
  load?: (force?: boolean) => Promise<Model>
  isStale?: () => boolean
}

export function DataProvider({ children, load = loadModel, isStale = defaultIsStale }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const refreshing = useRef(false)

  // Premier chargement, et chaque « Réessayer ».
  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    load().then(
      (model) => alive && setState({ status: 'ready', model }),
      (err) => {
        console.error(err)
        if (alive) setState({ status: 'error' })
      },
    )
    return () => {
      alive = false
    }
  }, [attempt, load])

  // Retour sur l'onglet : recharge en arrière-plan si les données ont vieilli.
  // La page reste affichée pendant ce temps ; en cas d'échec, on garde l'ancienne version.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || refreshing.current || !isStale()) return
      refreshing.current = true
      load(true)
        .then(
          (model) => setState({ status: 'ready', model }),
          (err) => console.error(err),
        )
        .finally(() => {
          refreshing.current = false
        })
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [load, isStale])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return <Ctx.Provider value={{ state, retry }}>{children}</Ctx.Provider>
}

export function useData() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useData hors de DataProvider')
  return ctx
}
