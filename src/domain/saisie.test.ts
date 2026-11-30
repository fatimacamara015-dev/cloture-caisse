import { describe, expect, it } from 'vitest'
import { nettoyerFrappe, SAISIE_VIDE, validerSaisie } from './saisie'

describe('validerSaisie', () => {
  it('accepte 4 montants valides, 0 et espaces compris', () => {
    expect(validerSaisie({ especes: '50 000', wave: '0', orange_money: '12500', carte: ' 7 250 ' })).toEqual({
      ok: true,
      montants: { especes: 50_000, wave: 0, orange_money: 12_500, carte: 7_250 },
    })
  })

  it('signale chaque champ en erreur (critère 5)', () => {
    expect(validerSaisie({ especes: '', wave: '-500', orange_money: '12,5', carte: 'abc' })).toEqual({
      ok: false,
      erreurs: { especes: 'vide', wave: 'negatif', orange_money: 'decimal', carte: 'non_numerique' },
    })
  })

  it('bloque un formulaire vide', () => {
    const r = validerSaisie(SAISIE_VIDE)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.erreurs)).toHaveLength(4)
  })

  it('bloque dès qu’un seul champ est invalide', () => {
    const r = validerSaisie({ especes: '450 000', wave: '210 000', orange_money: '60 000', carte: '50.000' })
    expect(r).toEqual({ ok: false, erreurs: { carte: 'decimal' } })
  })
})

describe('nettoyerFrappe', () => {
  it('empêche de saisir des lettres et symboles', () => {
    expect(nettoyerFrappe('abc')).toBe('')
    expect(nettoyerFrappe('12a5')).toBe('125')
    expect(nettoyerFrappe('50 000 FCFA')).toBe('50 000 ')
    expect(nettoyerFrappe('+500')).toBe('500')
  })
  it('garde chiffres, espaces, signe moins, virgule et point (pour un message explicite)', () => {
    expect(nettoyerFrappe('50\u202F000')).toBe('50\u202F000')
    expect(nettoyerFrappe('-500')).toBe('-500')
    expect(nettoyerFrappe('−500')).toBe('-500')
    expect(nettoyerFrappe('12,5')).toBe('12,5')
    expect(nettoyerFrappe('50.000')).toBe('50.000')
  })
})
