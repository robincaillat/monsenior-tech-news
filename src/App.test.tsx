import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { DataProvider } from './data/DataProvider'
import { fixtureModel } from './data/fixtures'

describe('navigation dans le site', () => {
  it('affiche la page suivante au clic, même si scrollTo renvoie une promesse', async () => {
    // Comportement des navigateurs récents, à l'origine du bug « page vide ».
    window.scrollTo = vi.fn(() => Promise.resolve()) as unknown as typeof window.scrollTo
    const model = fixtureModel()
    render(
      <MemoryRouter initialEntries={['/']}>
        <DataProvider load={() => Promise.resolve(model)}>
          <App />
        </DataProvider>
      </MemoryRouter>,
    )
    await act(() => Promise.resolve())
    expect(screen.getByRole('heading', { level: 1, name: 'Les nouveautés tech' })).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByText('Dernière journée'))
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getAllByRole('link', { name: 'PULSE-232' })[0])
    })
    expect(screen.getByRole('heading', { level: 1, name: /Enrichir la page/ })).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(within(screen.getByRole('navigation', { name: 'Vues' })).getByRole('link', { name: 'Dashboard' }))
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })
})

describe('admin et annonce', () => {
  it('se connecte sur /admin puis envoie l’annonce depuis la barre du haut', async () => {
    localStorage.clear()
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ erreur: 'Code incorrect' }), { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <DataProvider load={() => Promise.resolve(fixtureModel())}>
          <App />
        </DataProvider>
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: 'Envoyer l’annonce' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'faux' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    })
    expect(fetchMock).toHaveBeenLastCalledWith('/api/annonce', expect.objectContaining({ body: JSON.stringify({ code: 'faux', action: 'login' }) }))
    expect(screen.getByRole('status')).toHaveTextContent('Code incorrect')
    expect(screen.queryByRole('button', { name: 'Envoyer l’annonce' })).not.toBeInTheDocument()

    fetchMock.mockImplementation(async () => new Response('{"ok":true}', { status: 200 }))
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: 'bon' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }))
    })
    expect(screen.getByText('Tu es connecté.')).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Envoyer l’annonce' }))
    })
    expect(fetchMock).toHaveBeenLastCalledWith('/api/annonce', expect.objectContaining({ body: JSON.stringify({ code: 'bon', action: 'annonce' }) }))
    expect(screen.getByRole('button', { name: 'Annonce envoyée' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    expect(screen.queryByRole('button', { name: /annonce/i })).not.toBeInTheDocument()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
})
