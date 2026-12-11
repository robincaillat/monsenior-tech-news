import { describe, expect, it } from 'vitest'
import { fixtureModel } from './fixtures'
import { groupByPole, normalize } from './dashboard'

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

describe('pôles', () => {
  it('liste les pôles cités, triés', () => {
    expect(m.poles).toEqual(['OPS – AF', 'OPS – BNF'])
  })
  it('filtre un ticket à plusieurs pôles sur chacun', () => {
    const af = m.getDashboardRows({ type: 'ticket', pole: 'OPS – AF' }).map((r) => r.id)
    const bnf = m.getDashboardRows({ type: 'ticket', pole: 'OPS – BNF' }).map((r) => r.id)
    expect(af).toContain('PULSE-233')
    expect(bnf).toContain('PULSE-233')
    expect(bnf).not.toContain('PULSE-232')
  })
  it('donne à une PR les pôles de ses tickets liés', () => {
    const pr = m.getDashboardRows({ type: 'pr' }).find((r) => r.id === 'monsenior-mon-espace#38')!
    expect(pr.poles).toEqual(['OPS – AF', 'OPS – BNF'])
    expect(m.getDashboardRows({ type: 'pr', pole: 'OPS – BNF' }).map((r) => r.id)).toContain('monsenior-mon-espace#38')
  })
  it('isole les lignes sans pôle', () => {
    const ids = m.getDashboardRows({ pole: 'none' }).map((r) => r.id)
    expect(ids).toContain('PULSE-96')
    expect(ids).toContain('hub#83')
    expect(ids).not.toContain('PULSE-232')
  })
  it('regroupe par pôle, sans-pôle en dernier', () => {
    const groups = groupByPole(m.getDashboardRows({ type: 'ticket' }))
    expect(groups.map((g) => g.pole)).toEqual(['OPS – AF', 'OPS – BNF', null])
    expect(groups[1].rows.map((r) => r.id)).toEqual(['PULSE-233', 'PULSE-220'])
  })
})
