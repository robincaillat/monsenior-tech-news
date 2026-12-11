import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Model } from './model'
import { loadModel } from './source'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; model: Model }

const Ctx = createContext<{ state: State; retry: () => void } | null>(null)

export function DataProvider({ children, load = loadModel }: { children: ReactNode; load?: () => Promise<Model> }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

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

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return <Ctx.Provider value={{ state, retry }}>{children}</Ctx.Provider>
}

export function useData() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useData hors de DataProvider')
  return ctx
}
