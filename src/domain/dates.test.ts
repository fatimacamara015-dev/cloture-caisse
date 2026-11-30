import { describe, expect, it } from 'vitest'
import { dateDuJour, decalerJours } from './dates'

describe('dates', () => {
  it('formate la date locale', () => {
    expect(dateDuJour(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('décale en traversant mois et année', () => {
    expect(decalerJours('2026-03-01', -1)).toBe('2026-02-28')
    expect(decalerJours('2025-12-31', 1)).toBe('2026-01-01')
    expect(decalerJours('2026-11-26', -60)).toBe('2026-09-27')
  })
})
