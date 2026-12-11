import { describe, expect, it } from 'vitest'
import { pickTopics } from './Home'

describe('pickTopics', () => {
  const t = (produit: string, topic: string) => ({ produit, topic })
  it('garde tous les produits quand la liste est trop longue', () => {
    const topics = [t('A', '1'), t('A', '2'), t('A', '3'), t('A', '4'), t('B', '5')]
    expect(pickTopics(topics, 3)).toEqual([t('A', '1'), t('A', '2'), t('B', '5')])
  })
  it('ne touche pas une liste courte', () => {
    expect(pickTopics([t('A', '1')], 4)).toEqual([t('A', '1')])
  })
})
