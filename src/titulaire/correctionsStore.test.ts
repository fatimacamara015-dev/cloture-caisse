import { beforeEach, describe, expect, it } from 'vitest'
import { definirStockage } from '../storage/localStore'
import { creerStockageMemoire } from '../test/stockageMemoire'
import { ajouterCorrection, CorrectionInvalideError, lireCorrections, totalCorrections } from './correctionsStore'

beforeEach(() => definirStockage(creerStockageMemoire()))

describe('correctionsStore', () => {
  it('ajoute une ligne datée avec motif, sans toucher aux clôtures', () => {
    const c = ajouterCorrection('2026-11-27', 'wave', 5_000, '  Wave saisi en carte  ', new Date('2026-11-28T09:00:00Z'))
    expect(c).toMatchObject({ date: '2026-11-27', moyen: 'wave', montant: 5_000, motif: 'Wave saisi en carte', le: '2026-11-28T09:00:00.000Z' })
    expect(lireCorrections()).toEqual([c])
  })

  it('motif obligatoire, montant entier non nul', () => {
    expect(() => ajouterCorrection('2026-11-27', 'wave', 5_000, ' ')).toThrow(CorrectionInvalideError)
    expect(() => ajouterCorrection('2026-11-27', 'wave', 0, 'Motif')).toThrow('différent de 0')
    expect(() => ajouterCorrection('2026-11-27', 'wave', 2.5, 'Motif')).toThrow(CorrectionInvalideError)
    expect(lireCorrections()).toEqual([])
  })

  it('les lignes s’accumulent (on corrige une correction par une ligne inverse)', () => {
    ajouterCorrection('2026-11-27', 'especes', 500, 'Billet retrouvé')
    ajouterCorrection('2026-11-27', 'especes', -500, 'Annule la ligne précédente')
    ajouterCorrection('2026-11-27', 'carte', -1_000, 'Paiement carte annulé')
    expect(lireCorrections()).toHaveLength(3)
    expect(totalCorrections(lireCorrections())).toEqual({ especes: 0, wave: 0, orange_money: 0, carte: -1_000 })
    expect(new Set(lireCorrections().map((c) => c.id)).size).toBe(3)
  })
})
