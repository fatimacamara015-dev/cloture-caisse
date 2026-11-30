import { beforeEach, describe, expect, it } from 'vitest'
import { creerStockageMemoire } from '../test/stockageMemoire'
import { estModifiee, statutCloture } from '../domain/types'
import {
  ActionImpossibleError,
  ClotureDejaSoumiseError,
  clotureSoumise,
  listerClotures,
  modifierCloture,
  soumettreCloture,
  trouverCloture,
  validerCloture,
} from './closuresStore'
import { definirStockage, ecrire, effacerTout, lire, PREFIXE, type Stockage } from './localStore'

const montants = { especes: 50_000, wave: 0, orange_money: 1_000, carte: 0 }
let stockage: Stockage

beforeEach(() => {
  stockage = creerStockageMemoire()
  definirStockage(stockage)
})

describe('closuresStore', () => {
  it('soumet une clôture, qui est à valider', () => {
    const c = soumettreCloture('2026-11-26', montants, new Date('2026-11-26T20:00:00Z'))
    expect(c.valideeLe).toBeNull()
    expect(clotureSoumise('2026-11-26')).toBe(true)
    expect(clotureSoumise('2026-11-25')).toBe(false)
  })

  it('refuse une seconde clôture le même jour (critère 6)', () => {
    soumettreCloture('2026-11-26', montants)
    expect(() => soumettreCloture('2026-11-26', montants)).toThrow(ClotureDejaSoumiseError)
    expect(listerClotures()).toHaveLength(1)
  })

  it('valide une clôture avec horodatage, sans pouvoir la revalider (critère 7)', () => {
    soumettreCloture('2026-11-26', montants)
    const v = validerCloture('2026-11-26', new Date('2026-11-27T08:30:00Z'))
    expect(v.valideeLe).toBe('2026-11-27T08:30:00.000Z')
    const encore = validerCloture('2026-11-26', new Date('2026-12-01T00:00:00Z'))
    expect(encore.valideeLe).toBe('2026-11-27T08:30:00.000Z')
  })

  it('ne stocke que les montants encaissés, aucune vente du système', () => {
    soumettreCloture('2026-11-26', montants)
    expect(Object.keys(listerClotures()[0]).sort()).toEqual(['date', 'encaisse', 'historique', 'soumiseLe', 'valideeLe'])
    expect(listerClotures()[0].historique).toEqual([
      { type: 'soumission', le: expect.any(String), par: 'caissier', montants },
    ])
  })

  it('ignore des données corrompues', () => {
    stockage.setItem(PREFIXE + 'clotures', '{pas du json')
    expect(listerClotures()).toEqual([])
    stockage.setItem(PREFIXE + 'clotures', JSON.stringify([{ date: 'x' }]))
    expect(listerClotures()).toEqual([])
  })

  it('fonctionne sans stockage disponible', () => {
    definirStockage(null)
    expect(listerClotures()).toEqual([])
    expect(lire('role', 'caissier', (v): v is string => typeof v === 'string')).toBe('caissier')
  })

  it('effacerTout ne touche que les clés de l’app', () => {
    ecrire('role', 'titulaire')
    stockage.setItem('autre-app', '1')
    effacerTout()
    expect(stockage.length).toBe(1)
    expect(stockage.getItem('autre-app')).toBe('1')
  })
})

describe('modification par le titulaire', () => {
  const JOUR = '2026-11-26'
  const t = (h: string) => new Date(`2026-11-27T${h}:00Z`)
  const corrige = { ...montants, especes: 52_000 }
  const types = () => trouverCloture(JOUR)!.historique.map((e) => e.type)

  beforeEach(() => soumettreCloture(JOUR, montants, new Date('2026-11-26T20:00:00Z')))

  it('avec un motif : nouveaux montants, avant/après tracés, toujours à valider', () => {
    const c = modifierCloture(JOUR, corrige, '  Wave saisi en espèces  ', t('08:00'))
    expect(c.encaisse).toEqual(corrige)
    expect(statutCloture(c)).toBe('a_valider')
    expect(estModifiee(c)).toBe(true)
    expect(c.historique.at(-1)).toEqual({
      type: 'modification', le: '2026-11-27T08:00:00.000Z', par: 'titulaire',
      avant: montants, apres: corrige, motif: 'Wave saisi en espèces', reouverture: false,
    })
    expect(c.soumiseLe).toBe('2026-11-26T20:00:00.000Z')
  })

  it('motif obligatoire et montants différents exigés', () => {
    expect(() => modifierCloture(JOUR, corrige, '  ')).toThrow('Le motif est obligatoire.')
    expect(() => modifierCloture(JOUR, montants, 'Rien')).toThrow('Aucun montant n’a changé.')
    expect(() => modifierCloture('2026-01-01', corrige, 'Absente')).toThrow(ActionImpossibleError)
    expect(types()).toEqual(['soumission'])
  })

  it('modifier une clôture validée la rouvre (« à valider ») et le trace', () => {
    validerCloture(JOUR, t('08:00'))
    const c = modifierCloture(JOUR, corrige, 'Erreur signalée après validation', t('09:00'))
    expect(c.valideeLe).toBeNull()
    expect(statutCloture(c)).toBe('a_valider')
    expect(c.historique.at(-1)).toMatchObject({ type: 'modification', reouverture: true })
    validerCloture(JOUR, t('10:00'))
    expect(types()).toEqual(['soumission', 'validation', 'modification', 'validation'])
  })

  it('plusieurs modifications successives sont toutes conservées', () => {
    modifierCloture(JOUR, corrige, 'Première', t('08:00'))
    modifierCloture(JOUR, { ...corrige, wave: 1 }, 'Seconde', t('08:30'))
    const h = trouverCloture(JOUR)!.historique
    expect(h.map((e) => e.type)).toEqual(['soumission', 'modification', 'modification'])
    expect(h[2]).toMatchObject({ avant: corrige, motif: 'Seconde' })
  })

  it('le caissier ne peut toujours pas soumettre une seconde fois', () => {
    modifierCloture(JOUR, corrige, 'Corrigé', t('08:00'))
    expect(() => soumettreCloture(JOUR, montants)).toThrow(ClotureDejaSoumiseError)
  })
})

describe('anciennes données (avant l’historique des modifications)', () => {
  it('sont complétées à la lecture', () => {
    stockage.setItem(PREFIXE + 'clotures', JSON.stringify([
      { date: '2026-11-25', encaisse: montants, soumiseLe: '2026-11-25T20:00:00.000Z', valideeLe: '2026-11-26T08:00:00.000Z' },
    ]))
    const [c] = listerClotures()
    expect(c.historique.map((e) => e.type)).toEqual(['soumission', 'validation'])
  })
})
