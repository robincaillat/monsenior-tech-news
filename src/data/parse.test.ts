import { describe, expect, it } from 'vitest'
import { displayTitle, parseDescription, parseItem, splitList } from './parse'

describe('parseItem (4.5)', () => {
  it('lit une puce « **CLÉ · topic** : texte »', () => {
    expect(parseItem('**PULSE-232 · Dossier AF** : texte')).toMatchObject({ key: 'PULSE-232', topic: 'Dossier AF', text: 'texte', technical: false })
  })
  it('lit une puce « **topic** : texte »', () => {
    expect(parseItem('**Aperçu des contrats** : texte')).toMatchObject({ key: null, topic: 'Aperçu des contrats', text: 'texte' })
  })
  it('lit un lien « [CLÉ : topic](url) »', () => {
    expect(parseItem('[PULSE-230 : Prochaines étapes…](https://x/PULSE-230)')).toMatchObject({ key: 'PULSE-230', topic: 'Prochaines étapes…', text: null })
  })
  it('lit « [CLÉ](url) : topic. » avec majuscule et sans point final', () => {
    expect(parseItem('[PULSE-220](https://x) : édition du profil.')).toMatchObject({ key: 'PULSE-220', topic: 'Édition du profil', text: null })
  })
  it('marque comme technique un texte avec du code inline', () => {
    expect(parseItem('**Représentant légal** : le champ `representant_legal` change').technical).toBe(true)
  })
})

describe('parseDescription', () => {
  it('ne garde que les lignes à puce', () => {
    const items = parseDescription('Intro\n- **A** : un\n\n- **B** : deux\nFin')
    expect(items.map((i) => i.topic)).toEqual(['A', 'B'])
  })
  it('renvoie une liste vide pour un paragraphe libre', () => {
    expect(parseDescription('Un paragraphe sans puce.')).toEqual([])
    expect(parseDescription('')).toEqual([])
  })
})

describe('displayTitle (4.6)', () => {
  it('retire le préfixe de clés', () => {
    expect(displayTitle('PULSE-223 : Nouvelle page de connexion')).toBe('Nouvelle page de connexion')
    expect(displayTitle('PULSE-1, PULSE-2 : Titre')).toBe('Titre')
  })
  it('retire le suffixe de clés entre parenthèses', () => {
    expect(displayTitle('Mise en production (PULSE-232, PULSE-233, PULSE-235)')).toBe('Mise en production')
  })
  it('laisse un titre sans clé intact', () => {
    expect(displayTitle('fix(auth): token')).toBe('fix(auth): token')
  })
})

describe('splitList', () => {
  it('découpe sur les virgules et ignore le vide', () => {
    expect(splitList('PULSE-1, PULSE-2')).toEqual(['PULSE-1', 'PULSE-2'])
    expect(splitList('')).toEqual([])
  })
})
