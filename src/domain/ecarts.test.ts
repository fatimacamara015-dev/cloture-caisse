import { describe, expect, it } from 'vitest'
import { aEcart, ecartJournee, ecartNet, ecartsParLigne, moyensEnEcart, natureEcart, typeEcart } from './ecarts'
import type { Montants } from './types'

const attendu: Montants = { especes: 52_000, wave: 30_000, orange_money: 15_000, carte: 0 }

describe('écarts', () => {
  it('critère 2 : 50 000 encaissés pour 52 000 attendus → espèces −2 000 (manque)', () => {
    const e = ecartsParLigne(attendu, { ...attendu, especes: 50_000 })
    expect(e.especes).toBe(-2_000)
    expect(natureEcart(e.especes)).toBe('manque')
    expect(typeEcart(e)).toBe('manque')
  })

  it('critère 3 : espèces −2 000 et Wave +2 000 → total 0, avec écart, écart de journée 4 000', () => {
    const e = ecartsParLigne(attendu, { ...attendu, especes: 50_000, wave: 32_000 })
    expect(ecartNet(e)).toBe(0)
    expect(aEcart(e)).toBe(true)
    expect(ecartJournee(e)).toBe(4_000)
    expect(typeEcart(e)).toBe('mixte')
    expect(moyensEnEcart(e)).toEqual(['especes', 'wave'])
  })

  it('critère 4 : montants égaux aux ventes → aucun écart', () => {
    const e = ecartsParLigne(attendu, { ...attendu })
    expect(aEcart(e)).toBe(false)
    expect(ecartJournee(e)).toBe(0)
    expect(typeEcart(e)).toBe('aucun')
    expect(moyensEnEcart(e)).toEqual([])
  })

  it('critère 12 : un écart de 25 FCFA sur une seule ligne est signalé (aucune tolérance)', () => {
    const e = ecartsParLigne(attendu, { ...attendu, especes: attendu.especes - 25 })
    expect(aEcart(e)).toBe(true)
    expect(typeEcart(e)).toBe('manque')
    expect(ecartJournee(e)).toBe(25)
  })

  it('excédent seul', () => {
    const e = ecartsParLigne(attendu, { ...attendu, carte: 500 })
    expect(natureEcart(e.carte)).toBe('excedent')
    expect(typeEcart(e)).toBe('excedent')
  })

  it('filtre les moyens par nature', () => {
    const e = ecartsParLigne(attendu, { especes: 51_000, wave: 30_500, orange_money: 14_000, carte: 0 })
    expect(moyensEnEcart(e, 'manque')).toEqual(['especes', 'orange_money'])
    expect(moyensEnEcart(e, 'excedent')).toEqual(['wave'])
    expect(ecartJournee(e)).toBe(2_500)
    expect(ecartNet(e)).toBe(-1_500)
  })
})
