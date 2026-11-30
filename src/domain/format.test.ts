import { describe, expect, it } from 'vitest'
import { formaterEcart, formaterFCFA, formaterNombre } from './format'

// fr-FR sépare les milliers par une espace fine insécable (U+202F).
const n = (s: string) => s.replace(/ | /g, ' ')

describe('format fr-FR', () => {
  it('montants', () => {
    expect(n(formaterNombre(538600))).toBe('538 600')
    expect(n(formaterFCFA(4000))).toBe('4 000 FCFA')
  })
  it('écarts signés', () => {
    expect(n(formaterEcart(-2000))).toBe('−2 000 FCFA')
    expect(n(formaterEcart(1500))).toBe('+1 500 FCFA')
    expect(n(formaterEcart(-25, false))).toBe('−25')
    expect(formaterEcart(0)).toBe('0 FCFA')
  })
})
