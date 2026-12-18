import { describe, expect, it } from 'vitest'
import { displayTitle, parseDescription, parseItem, parseResume, splitList } from './parse'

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

describe('parseResume', () => {
  it('lit le format JSON par produit, dans l’ordre de la config', () => {
    const json = '{"Pulse": ["Fiche AF enrichie", " "], "Mon Espace": ["Nouvelle page de connexion", "Profil modifiable"]}'
    expect(parseResume(json)).toEqual([
      { produit: 'Mon Espace', items: ['Nouvelle page de connexion', 'Profil modifiable'] },
      { produit: 'Pulse', items: ['Fiche AF enrichie'] },
    ])
  })
  it('accepte une chaîne seule à la place d’une liste et ignore les produits vides', () => {
    expect(parseResume('{"Pulse": "Notifications SMS", "Mon Espace": []}')).toEqual([{ produit: 'Pulse', items: ['Notifications SMS'] }])
  })
  it('lit encore l’ancien format texte', () => {
    expect(parseResume('Mon Espace : nouvelle page de connexion. Pulse : fiche AF enrichie.')).toEqual([
      { produit: 'Mon Espace', items: ['Nouvelle page de connexion.'] },
      { produit: 'Pulse', items: ['Fiche AF enrichie.'] },
    ])
    expect(parseResume('Pulse : les scores remontent dans Pulse : test.')).toEqual([
      { produit: 'Pulse', items: ['Les scores remontent dans Pulse : test.'] },
    ])
  })
  it('garde un texte sans produit ou un JSON cassé tel quel', () => {
    expect(parseResume('Rien de visible cette fois.')).toEqual([{ produit: null, items: ['Rien de visible cette fois.'] }])
    expect(parseResume('{"Pulse": [')).toEqual([{ produit: null, items: ['{"Pulse": ['] }])
    expect(parseResume('  ')).toEqual([])
  })
})
