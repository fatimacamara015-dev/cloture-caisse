import { beforeEach, describe, expect, it } from 'vitest'
import { estDimanche } from '../domain/dates'
import { aEcart, ecartJournee, ecartNet, ecartsParLigne, typeEcart } from '../domain/ecarts'
import { MOYENS } from '../domain/types'
import { listerClotures, soumettreCloture } from '../storage/closuresStore'
import { definirStockage } from '../storage/localStore'
import { creerStockageMemoire } from '../test/stockageMemoire'
import { genererJeuDeDonnees, initialiserDonneesDemo, joursOuvresAvant, JOURNEES_RECENTES, NB_JOURNEES, ventesSimulees } from './seed'
import { lireVentes } from './ventesStore'

const AUJOURDHUI = '2026-11-30' // un lundi

describe('genererJeuDeDonnees', () => {
  const { clotures, ventes } = genererJeuDeDonnees(AUJOURDHUI)
  const ecarts = clotures.map((c) => ecartsParLigne(ventes[c.date], c.encaisse))

  it('produit 60 journées ouvrées avant aujourd’hui, sans dimanche', () => {
    expect(clotures).toHaveLength(NB_JOURNEES)
    expect(clotures.map((c) => c.date)).toEqual(joursOuvresAvant(AUJOURDHUI, NB_JOURNEES))
    expect(clotures.some((c) => estDimanche(c.date))).toBe(false)
    expect(clotures.some((c) => c.date === AUJOURDHUI)).toBe(false)
    expect(clotures.at(-1)?.date).toBe('2026-11-28') // le samedi, dimanche 29 sauté
    expect(Object.keys(ventes).sort()).toEqual(clotures.map((c) => c.date))
  })

  it('est déterministe', () => {
    expect(genererJeuDeDonnees(AUJOURDHUI)).toEqual(genererJeuDeDonnees(AUJOURDHUI))
  })

  it('n’a que des montants entiers et positifs', () => {
    for (const c of clotures) {
      for (const m of MOYENS) {
        expect(Number.isInteger(c.encaisse[m]) && c.encaisse[m] >= 0).toBe(true)
        expect(Number.isInteger(ventes[c.date][m]) && ventes[c.date][m] >= 0).toBe(true)
      }
    }
  })

  it('couvre tous les types d’écart, y compris des écarts qui se compensent', () => {
    const types = new Set(ecarts.map(typeEcart))
    expect(types).toEqual(new Set(['aucun', 'manque', 'excedent', 'mixte']))
    expect(ecarts.filter((e) => aEcart(e) && ecartNet(e) === 0).length).toBeGreaterThanOrEqual(3)
    const sansEcart = ecarts.filter((e) => !aEcart(e)).length
    expect(sansEcart).toBeGreaterThan(15)
    expect(sansEcart).toBeLessThan(40)
    for (const m of MOYENS) expect(ecarts.some((e) => e[m] !== 0)).toBe(true)
  })

  it('reprend les 10 journées écrites à la main, de la plus récente à la plus ancienne', () => {
    JOURNEES_RECENTES.forEach((ecrite, k) => {
      const i = NB_JOURNEES - 1 - k
      expect(ventes[clotures[i].date]).toEqual(ecrite.attendu)
      for (const m of MOYENS) expect(ecarts[i][m]).toBe(ecrite.ecarts[m] ?? 0)
      expect(clotures[i].valideeLe === null).toBe(ecrite.aValider)
    })
  })

  it('contient les exemples de la spec', () => {
    const compensation = ecarts[NB_JOURNEES - 2]
    expect(compensation).toEqual({ especes: -2_000, wave: 2_000, orange_money: 0, carte: 0 })
    expect(ecartNet(compensation)).toBe(0)
    expect(ecartJournee(compensation)).toBe(4_000)
    expect(ecarts[NB_JOURNEES - 4].especes).toBe(-2_000)
    expect(aEcart(ecarts[NB_JOURNEES - 1])).toBe(false)
  })

  it('a des montants réalistes, multiples de 5 FCFA', () => {
    for (const c of clotures) {
      const v = ventes[c.date]
      for (const m of MOYENS) expect(v[m] % 5).toBe(0)
      expect(v.especes).toBeGreaterThan(v.orange_money)
      expect(v.especes).toBeGreaterThan(v.carte)
    }
  })

  it('mélange clôtures à valider et validées, validées après soumission et jamais un dimanche', () => {
    expect(clotures.filter((c) => c.valideeLe === null)).toHaveLength(5)
    for (const c of clotures) {
      if (!c.valideeLe) continue
      expect(c.valideeLe > c.soumiseLe).toBe(true)
      expect(new Date(c.valideeLe).getDay()).not.toBe(0)
    }
  })
})

describe('initialiserDonneesDemo', () => {
  beforeEach(() => definirStockage(creerStockageMemoire()))

  it('charge les données une seule fois', () => {
    initialiserDonneesDemo(AUJOURDHUI)
    initialiserDonneesDemo(AUJOURDHUI)
    expect(listerClotures()).toHaveLength(NB_JOURNEES)
  })

  it('conserve la clôture du jour déjà soumise et lui associe des ventes', () => {
    const montants = { especes: 1, wave: 2, orange_money: 3, carte: 4 }
    soumettreCloture(AUJOURDHUI, montants)
    initialiserDonneesDemo(AUJOURDHUI)
    const clotures = listerClotures()
    expect(clotures).toHaveLength(NB_JOURNEES + 1)
    expect(clotures.find((c) => c.date === AUJOURDHUI)?.encaisse).toEqual(montants)
    expect(lireVentes()[AUJOURDHUI]).toEqual(ventesSimulees(AUJOURDHUI))
  })

  it('génère les ventes d’une clôture soumise après l’initialisation', () => {
    initialiserDonneesDemo(AUJOURDHUI)
    soumettreCloture(AUJOURDHUI, { especes: 0, wave: 0, orange_money: 0, carte: 0 })
    expect(lireVentes()[AUJOURDHUI]).toBeUndefined()
    initialiserDonneesDemo(AUJOURDHUI)
    expect(lireVentes()[AUJOURDHUI]).toEqual(ventesSimulees(AUJOURDHUI))
  })
})

describe('histoires de modifications dans la démo', () => {
  const { clotures } = genererJeuDeDonnees(AUJOURDHUI)
  const parType = (t: string) => clotures.filter((c) => c.historique.some((e) => e.type === t))

  it('une clôture modifiée par le titulaire (erreur signalée par le caissier), puis validée', () => {
    const modifiees = parType('modification')
    expect(modifiees).toHaveLength(1)
    expect(modifiees[0].historique.map((e) => e.type)).toEqual(['soumission', 'modification', 'validation'])
    expect(parType('renvoi')).toEqual([])
  })

  it('chaque historique est chronologique et commence par la soumission', () => {
    for (const c of clotures) {
      expect(c.historique[0]).toMatchObject({ type: 'soumission', le: c.soumiseLe })
      const dates = c.historique.map((e) => e.le)
      expect([...dates].sort()).toEqual(dates)
      expect(c.historique.some((e) => e.type === 'validation')).toBe(c.valideeLe !== null)
    }
  })
})

describe('correction exceptionnelle dans la démo', () => {
  const { clotures, ventes, corrections } = genererJeuDeDonnees(AUJOURDHUI)

  it('deux lignes inverses sur une journée validée dont les écarts se compensent', () => {
    expect(corrections).toHaveLength(2)
    const [a, b] = corrections
    expect(a.date).toBe(b.date)
    expect(a.montant + b.montant).toBe(0)
    const c = clotures.find((x) => x.date === a.date)!
    expect(c.valideeLe).not.toBeNull()
    expect(c.encaisse[a.moyen] - ventes[c.date][a.moyen]).toBe(-a.montant)
    expect(c.encaisse[b.moyen] - ventes[c.date][b.moyen]).toBe(-b.montant)
    expect(a.le > c.valideeLe!).toBe(true)
    expect(a.motif).toMatch(/signalé par le caissier/)
  })
})
