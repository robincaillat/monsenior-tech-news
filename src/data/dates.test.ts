import { describe, expect, it } from 'vitest'
import { compactDateTime, fullDateTime, isValidDay, longDate, shortDate, weekdayName } from './dates'

describe('dates', () => {
  it('formate en français', () => {
    expect(longDate('2026-12-10')).toBe('Jeudi 10 décembre')
    expect(longDate('2026-12-01')).toBe('Mardi 1er décembre')
    expect(shortDate('2026-12-09')).toBe('9 déc.')
    expect(shortDate('2026-12-01')).toBe('1er déc.')
    expect(weekdayName('2026-12-09')).toBe('Mercredi')
    expect(compactDateTime('2026-12-10 23:24')).toBe('10/12 23:24')
    expect(fullDateTime('2026-12-10 23:24')).toBe('10/12/2026 23:24')
  })
  it('refuse les dates mal formées', () => {
    expect(isValidDay('2026-12-10')).toBe(true)
    expect(isValidDay('2026-02-30')).toBe(false)
    expect(isValidDay('10-12-2026')).toBe(false)
    expect(isValidDay('abc')).toBe(false)
  })
})
