import { describe, expect, it } from 'vitest'
import { fixtureModel } from './fixtures'
import { normalize } from './dashboard'

const m = fixtureModel()

describe('getDashboardRows', () => {
  it('mélange PR et tickets, trié par date décroissante', () => {
    const rows = m.getDashboardRows({})
    expect(rows).toHaveLength(m.prs.length + m.tickets.length)
    const dates = rows.map((r) => r.sortDate)
    expect([...dates].sort().reverse()).toEqual(dates)
  })
  it('Type = Tickets et Produit = Non renseigné ne garde que les tickets sans produit', () => {
    const rows = m.getDashboardRows({ type: 'ticket', produit: 'none' })
    expect(rows.map((r) => r.id).sort()).toEqual(['PULSE-150', 'PULSE-96'])
  })
  it('filtre les PR par produit', () => {
    const rows = m.getDashboardRows({ type: 'pr', produit: 'Hub' })
    expect(rows.map((r) => r.id)).toEqual(['hub#83', 'hub#108', 'hub#105'])
  })
  it('cherche sans tenir compte de la casse ni des accents', () => {
    expect(m.getDashboardRows({ q: 'APERCU' }).map((r) => r.id)).toEqual(['monsenior-pulse#38'])
    // Le titre de la PR #38 cite aussi PULSE-232.
    expect(m.getDashboardRows({ q: 'pulse-232' }).map((r) => r.id)).toEqual(['PULSE-232', 'monsenior-mon-espace#38'])
  })
  it('cherche par numéro de PR', () => {
    const ids = m.getDashboardRows({ q: '#38' }).map((r) => r.id)
    expect(ids).toEqual(['monsenior-mon-espace#38', 'monsenior-pulse#38'])
  })
  it('remplit la colonne Liens', () => {
    const rows = m.getDashboardRows({})
    const get = (id: string) => rows.find((r) => r.id === id)!
    expect(get('PULSE-232').liens).toBe('#38')
    expect(get('monsenior-mon-espace#38').liens).toBe('3 tickets')
    expect(get('monsenior-mon-espace#35').liens).toBe('1 ticket')
    expect(get('monsenior-pulse#38').liens).toBe('—')
    expect(get('monsenior-mon-espace#38').ref).toBe('Mon Espace #38')
  })
  it('filtre par epic', () => {
    const rows = m.getDashboardRows({ epic: 'PULSE-205' })
    expect(rows.every((r) => r.kind === 'ticket')).toBe(true)
    expect(rows).toHaveLength(8)
  })
  it('normalise', () => {
    expect(normalize('Évènement Été')).toBe('evenement ete')
  })
})
