import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DataProvider, useData } from './DataProvider'
import { buildModel } from './model'
import { rawPrs, rawTickets } from './fixtures'

function Probe() {
  const { state } = useData()
  return <p>{state.status === 'ready' ? `prs:${state.model.prs.length}` : state.status}</p>
}

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)))

function setVisible() {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('DataProvider', () => {
  it('recharge au retour sur l’onglet quand les données ont vieilli', async () => {
    const first = buildModel(rawPrs, rawTickets)
    const second = buildModel(rawPrs.slice(0, 2), rawTickets)
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    let stale = false
    render(
      <DataProvider load={load} isStale={() => stale}>
        <Probe />
      </DataProvider>,
    )
    await flush()
    expect(screen.getByText(`prs:${first.prs.length}`)).toBeInTheDocument()

    setVisible()
    await flush()
    expect(load).toHaveBeenCalledTimes(1) // données fraîches : rien ne part

    stale = true
    setVisible()
    await flush()
    expect(load).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenLastCalledWith(true)
    expect(screen.getByText('prs:2')).toBeInTheDocument()
  })

  it('garde les données affichées si le rechargement échoue', async () => {
    const first = buildModel(rawPrs, rawTickets)
    const load = vi.fn().mockResolvedValueOnce(first).mockRejectedValueOnce(new Error('réseau'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <DataProvider load={load} isStale={() => true}>
        <Probe />
      </DataProvider>,
    )
    await flush()
    setVisible()
    await flush()
    expect(screen.getByText(`prs:${first.prs.length}`)).toBeInTheDocument()
  })
})
