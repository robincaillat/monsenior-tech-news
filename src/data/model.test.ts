import { describe, expect, it } from 'vitest'
import { fixtureModel } from './fixtures'
import { buildModel, repoFromUrl } from './model'

const m = fixtureModel()

describe('rapprochement PR ↔ tickets (4.4)', () => {
  it('distingue deux PR de même numéro dans deux repos', () => {
    expect(m.getPR('monsenior-pulse', '38')?.produit).toBe('Pulse')
    expect(m.getPR('monsenior-mon-espace', '38')?.produit).toBe('Mon Espace')
  })
  it('prend l’union des deux sens', () => {
    // PULSE-235 ne cite pas la PR, mais la PR cite PULSE-235.
    expect(m.getTicket('PULSE-235')?.prIds).toEqual(['monsenior-mon-espace#38'])
    // PULSE-228 cite la PR #36, qui ne le cite pas.
    expect(m.getPR('monsenior-mon-espace', '36')?.ticketKeys).toEqual(['PULSE-230', 'PULSE-225', 'PULSE-228'])
  })
  it('ignore les références inconnues', () => {
    expect(m.getPR('monsenior-mon-espace', '35')?.ticketKeys).toEqual(['PULSE-223'])
    expect(m.getTicket('PULSE-96')?.prIds).toEqual([])
  })
  it('dédoublonne', () => {
    expect(m.getPR('monsenior-mon-espace', '38')?.ticketKeys).toEqual(['PULSE-232', 'PULSE-233', 'PULSE-235'])
    expect(m.getTicket('PULSE-232')?.prIds).toEqual(['monsenior-mon-espace#38'])
  })
})

describe('journées (4.7, 4.8)', () => {
  it('donne le bon statut à chaque journée', () => {
    const status = Object.fromEntries(m.getDays().map((d) => [d.date, d.status]))
    expect(status).toEqual({
      '2026-12-11': 'empty',
      '2026-12-10': 'full',
      '2026-12-09': 'full',
      '2026-12-08': 'tech',
      '2026-12-04': 'empty',
      '2026-12-01': 'full',
    })
  })
  it('rattache la PR à sa date de merge et le ticket à sa date de production', () => {
    expect(m.getDay('2026-12-10')!.prs.map((p) => p.id)).toContain('monsenior-mon-espace#38')
    expect(m.getDay('2026-12-11')!.tickets.map((t) => t.cle)).toContain('PULSE-232')
    expect(m.getDay('2026-12-10')!.tickets.map((t) => t.cle)).not.toContain('PULSE-232')
  })
  it('masque les items techniques des topics', () => {
    const topics = m.getDay('2026-12-10')!.topics.map((t) => t.topic)
    expect(topics).not.toContain('Représentant légal')
    expect(topics).not.toContain('Attribution des leads AF/BNF')
    expect(topics.slice(0, 3)).toEqual(['Dossier AF', 'Accueil AF', 'Mode focus'])
  })
  it('prend le titre d’affichage quand une PR n’a aucun item visible', () => {
    const topics = m.getDay('2026-12-10')!.topics
    expect(topics).toContainEqual({ produit: 'Mon Espace', topic: 'Nouvelle page de connexion' })
    expect(topics).toContainEqual({ produit: 'Pulse', topic: 'Mise en production de Pulse : champs API de la fiche et de la file d’appel AF, webhook DocuSign' })
  })
  it('range les topics par produit (Mon Espace puis Pulse)', () => {
    const produits = m.getDay('2026-12-10')!.topics.map((t) => t.produit)
    expect(produits.indexOf('Pulse')).toBeGreaterThan(produits.lastIndexOf('Mon Espace'))
  })
  it('renvoie null pour une date mal formée ou hors période', () => {
    expect(m.getDay('2026-13-01')).toBeNull()
    expect(m.getDay('hier')).toBeNull()
    expect(m.getDay('2025-01-01')).toBeNull()
  })
  it('renvoie une journée vide pour une date de la période sans rien', () => {
    const d = m.getDay('2026-12-05')!
    expect(d.status).toBe('empty')
    expect(d.prs).toEqual([])
    expect(d.tickets).toEqual([])
  })
  it('garde la page PR complète, item technique compris', () => {
    const items = m.getPR('monsenior-pulse', '38')!.items
    expect(items.map((i) => i.topic)).toEqual(['Aperçu des contrats', 'Représentant légal'])
    expect(items[1].technical).toBe(true)
  })
  it('accepte des données vides', () => {
    const empty = buildModel([], [])
    expect(empty.getDays()).toEqual([])
    expect(empty.getDay('2026-12-10')).toBeNull()
  })
})

describe('résumés de l’onglet journee', () => {
  const resume = (date: string, text: string) => ({ date, resume: text })
  it('rattache le résumé à sa journée, même sans PR', () => {
    const m = buildModel([], [], [resume('2026-12-11', 'Mon Espace : le dossier présente le programme.')])
    const day = m.getDay('2026-12-11')!
    expect(day.status).toBe('empty')
    expect(day.resume).toBe('Mon Espace : le dossier présente le programme.')
    expect(day.resumeParts).toEqual([{ produit: 'Mon Espace', items: ['Le dossier présente le programme.'] }])
    expect(m.getDays().map((d) => d.date)).toEqual(['2026-12-11'])
  })
  it('ignore les dates invalides et les résumés vides, garde la première ligne', () => {
    const m = buildModel([], [], [resume('11/12', 'x'), resume('2026-12-10', ''), resume('2026-12-09', 'A'), resume('2026-12-09', 'B')])
    expect(m.getDays().map((d) => [d.date, d.resume])).toEqual([['2026-12-09', 'A']])
  })
})

describe('colonne repo absente', () => {
  it('lit le repo dans l’URL de la PR', () => {
    expect(repoFromUrl('https://github.com/groupe-monsenior/monsenior-pulse/pull/39')).toBe('monsenior-pulse')
    expect(repoFromUrl('')).toBe('')
    const raw = { produit: 'Pulse', numero: '39', titre: 'T', url: 'https://github.com/groupe-monsenior/monsenior-pulse/pull/39', date_merge: '2026-12-16 09:52', description: '', tickets: '', nb_commits: '1' }
    const m = buildModel([raw as never], [])
    expect(m.getDay('2026-12-16')!.prs.map((p) => p.id)).toEqual(['monsenior-pulse#39'])
  })
})
