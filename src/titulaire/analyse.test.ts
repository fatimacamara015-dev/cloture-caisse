import { describe, expect, it } from 'vitest'
import type { Montants } from '../domain/types'
import { nouvelleCloture } from '../storage/closuresStore'
import { calculerKpis, constats, echelleAxe, tendance, ecartsParMoyen, graduations, montantCourt, periodePrecedente, pointsParJour, repartitionMoyens } from './analyse'
import { construireJournees } from './historique'

const BASE: Montants = { especes: 400_000, wave: 200_000, orange_money: 80_000, carte: 20_000 }
const jour = (date: string, ecarts: Partial<Montants>) => {
  const e = { ...BASE }
  for (const [m, v] of Object.entries(ecarts) as [keyof Montants, number][]) e[m] += v
  return nouvelleCloture(date, e, `${date}T20:00:00.000Z`)
}
const clotures = [
  jour('2026-11-26', { especes: -500 }),
  jour('2026-11-24', {}),
  jour('2026-11-25', { especes: -2_000, wave: 2_000 }),
  jour('2026-11-27', { wave: -10_000 }),
]
const ventes = Object.fromEntries(clotures.map((c) => [c.date, BASE]))
const correction = { id: 'c1', date: '2026-11-27', moyen: 'wave' as const, montant: 10_000, motif: 'Client revenu payer', le: '2026-11-28T09:00:00.000Z' }
const journees = construireJournees(clotures, ventes, [correction])

describe('analyse', () => {
  it('points par jour, du plus ancien au plus récent, avec encaissé corrigé', () => {
    const p = pointsParJour(journees)
    expect(p.map((x) => x.date)).toEqual(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'])
    expect(p[1]).toMatchObject({ manques: -2_000, excedents: 2_000, totalEncaisse: 700_000, totalAttendu: 700_000 })
    expect(p[3]).toMatchObject({ manques: 0, excedents: 0, corrigee: true, totalEncaisse: 700_000 })
    expect(p[3].encaisse.wave).toBe(200_000)
  })

  it('indicateurs clés', () => {
    expect(calculerKpis(journees)).toEqual({
      nbJournees: 4,
      encaisse: 2_799_500,
      attendu: 2_800_000,
      ecartNet: -500,
      tauxSansEcart: 0.5,
      ecartMoyen: Math.round((4_000 + 500) / 4),
    })
    expect(calculerKpis([])).toMatchObject({ nbJournees: 0, tauxSansEcart: null, ecartMoyen: null })
  })

  it('période précédente de même durée', () => {
    expect(periodePrecedente({ type: '7j' }, '2026-11-30')).toEqual({ type: 'personnalisee', du: '2026-11-17', au: '2026-11-23' })
    expect(periodePrecedente({ type: '30j' }, '2026-11-30')).toEqual({ type: 'personnalisee', du: '2026-10-02', au: '2026-10-31' })
    expect(periodePrecedente({ type: 'annee', annee: 2026 }, '2026-11-30')).toEqual({ type: 'annee', annee: 2025 })
    expect(periodePrecedente({ type: 'personnalisee', du: '2026-11-10', au: '2026-11-12' }, '2026-11-30')).toEqual({ type: 'personnalisee', du: '2026-11-07', au: '2026-11-09' })
    expect(periodePrecedente({ type: 'personnalisee', du: '2026-11-12', au: '2026-11-10' }, '2026-11-30')).toBeNull()
  })

  it('répartition des encaissements par moyen (parts qui somment à 1)', () => {
    const r = repartitionMoyens(journees)
    expect(r.map((x) => x.moyen)).toEqual(['especes', 'wave', 'orange_money', 'carte'])
    expect(r[0].montant).toBe(4 * 400_000 - 2_500)
    expect(r.reduce((s, x) => s + x.part, 0)).toBeCloseTo(1)
    expect(repartitionMoyens([]).every((x) => x.part === 0)).toBe(true)
  })

  it('écarts par moyen, du plus touché au moins touché ; la correction est prise en compte', () => {
    expect(ecartsParMoyen(journees)).toEqual([
      { moyen: 'especes', manques: -2_500, excedents: 0, nbJournees: 2 },
      { moyen: 'wave', manques: 0, excedents: 2_000, nbJournees: 1 },
      { moyen: 'orange_money', manques: 0, excedents: 0, nbJournees: 0 },
      { moyen: 'carte', manques: 0, excedents: 0, nbJournees: 0 },
    ])
  })

  it('graduations rondes et montants courts', () => {
    expect(graduations(0, 830_000)).toEqual([0, 250_000, 500_000, 750_000, 1_000_000])
    expect(graduations(-10_000, 3_000)).toEqual([-10_000, -5_000, 0, 5_000])
    expect(graduations(0, 0)).toEqual([0, 1])
    expect(montantCourt(750_000).replace(/\s/g, ' ')).toBe('750 k')
    expect(montantCourt(1_250_000).replace(/\s/g, ' ')).toBe('1,3 M')
    expect(montantCourt(-5_000).replace(/\s/g, ' ')).toBe('−5 000')
    // Un seul format par axe : 5 000 s'écrit « 5 k » sur un axe qui atteint 10 000.
    const ticks = graduations(-10_000, 10_000)
    expect(echelleAxe(ticks)).toBe('k')
    expect(ticks.map((t) => montantCourt(t, echelleAxe(ticks)).replace(/\s/g, ' '))).toEqual(['−10 k', '−5 k', '0', '5 k', '10 k'])
    expect(echelleAxe([0, 500, 1_000])).toBe('unite')
  })
})

describe('constats et tendances', () => {
  const libelle = (m: string) => ({ especes: 'espèces', wave: 'Wave', orange_money: 'Orange Money', carte: 'carte' })[m]!
  const montant = (v: number) => `${v} FCFA`

  it('plus gros manque, moyen qui concentre les écarts', () => {
    const c = constats(journees, libelle, montant)
    expect(c[0]).toEqual({ texte: 'Plus gros manque : -2000 FCFA le 25/11, surtout en espèces.', date: '2026-11-25', ton: 'alerte' })
    expect(c[1]).toEqual({ texte: 'Espèces concentre 56 % des écarts de la période.', moyen: 'especes', ton: 'info' })
  })

  it('aucun écart : constat positif ; aucune journée : aucun constat', () => {
    const sans = construireJournees([jour('2026-11-24', {})], { '2026-11-24': BASE })
    expect(constats(sans, libelle, montant)).toEqual([
      { texte: 'Aucun écart sur la période : tous les encaissements correspondent aux ventes.', ton: 'positif' },
    ])
    expect(constats([], libelle, montant)).toEqual([])
  })

  it('jour de la semaine le plus calme (au moins 2 journées par jour comparé)', () => {
    // 3 semaines, lundi à mercredi ; le mercredi encaisse 30 % de moins.
    const dates = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-09', '2026-11-10', '2026-11-11']
    const cl = dates.map((d) => nouvelleCloture(d, d.endsWith('04') || d.endsWith('11') ? { ...BASE, especes: 190_000 } : BASE, `${d}T20:00:00.000Z`))
    const v = Object.fromEntries(dates.map((d) => [d, d.endsWith('04') || d.endsWith('11') ? { ...BASE, especes: 190_000 } : BASE]))
    const c = constats(construireJournees(cl, v), libelle, montant)
    expect(c.at(-1)!.texte).toMatch(/^Le mercredi est le jour le plus calme \(−\d+ % d’encaissé/)
  })

  it('tendances journalières, du plus ancien au plus récent', () => {
    expect(tendance(journees, 'ecartNet')).toEqual([0, 0, -500, 0])
    expect(tendance(journees, 'ecartTotal')).toEqual([0, 4_000, 500, 0])
    expect(tendance(journees, 'sansEcart')).toEqual([1, 0, 0, 1])
    expect(tendance(journees, 'encaisse')).toHaveLength(4)
  })
})
