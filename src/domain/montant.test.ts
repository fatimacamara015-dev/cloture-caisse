import { describe, expect, it } from 'vitest'
import { parseMontant } from './montant'

describe('parseMontant', () => {
  it.each([
    ['50000', 50_000],
    ['50 000', 50_000],
    ['  50 000  ', 50_000],
    ['50 000', 50_000],
    ['1 250 000', 1_250_000],
    ['0', 0],
    ['007', 7],
  ])('accepte « %s » → %d', (saisie, attendu) => {
    expect(parseMontant(saisie)).toEqual({ ok: true, valeur: attendu })
  })

  it.each([
    ['', 'vide'],
    ['   ', 'vide'],
    ['-500', 'negatif'],
    ['- 2 000', 'negatif'],
    ['12,5', 'decimal'],
    ['12.5', 'decimal'],
    ['50.000', 'decimal'],
    [',5', 'decimal'],
    ['abc', 'non_numerique'],
    ['12a', 'non_numerique'],
    ['1e5', 'non_numerique'],
    ['+500', 'non_numerique'],
    ['50 000 FCFA', 'non_numerique'],
    ['99999999999999999', 'non_numerique'],
  ])('refuse « %s » (%s)', (saisie, erreur) => {
    expect(parseMontant(saisie)).toEqual({ ok: false, erreur })
  })
})
