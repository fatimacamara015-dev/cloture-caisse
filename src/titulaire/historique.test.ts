import { beforeEach, describe, expect, it } from 'vitest'
import type { Cloture, Montants } from '../domain/types'
import { listerClotures, modifierCloture, nouvelleCloture, soumettreCloture, validerCloture } from '../storage/closuresStore'
import { definirStockage } from '../storage/localStore'
import { creerStockageMemoire } from '../test/stockageMemoire'
import {
  aValiderHorsPeriode,
  compterFiltresActifs,
  voisines,
  anneesDisponibles,
  bornesPeriode,
  construireJournees,
  etatListe,
  filtrer,
  FILTRES_PAR_DEFAUT,
  resumer,
  trier,
  type Filtres,
  type Journee,
} from './historique'

const AUJOURDHUI = '2026-11-30'
const BASE: Montants = { especes: 400_000, wave: 200_000, orange_money: 80_000, carte: 10_000 }

function cloture(date: string, ecarts: Partial<Montants>, validee = false): [Cloture, Montants] {
  const encaisse = { ...BASE }
  for (const [m, v] of Object.entries(ecarts) as [keyof Montants, number][]) encaisse[m] += v
  const c = nouvelleCloture(date, encaisse, `${date}T20:00:00.000Z`)
  if (validee) c.valideeLe = `${date}T22:00:00.000Z`
  return [c, BASE]
}

function jeu(...lignes: [Cloture, Montants][]): Journee[] {
  return construireJournees(
    lignes.map(([c]) => c),
    Object.fromEntries(lignes.map(([c, v]) => [c.date, v])),
  )
}

// Un petit historique couvrant tous les cas.
const journees = jeu(
  cloture('2026-11-28', {}, false), // sans écart, à valider
  cloture('2026-11-27', { especes: -2_000, wave: 2_000 }, false), // mixte, à valider
  cloture('2026-11-26', { especes: -500 }, true), // manque espèces, validée
  cloture('2026-11-24', { orange_money: 1_500 }, true), // excédent OM, validée
  cloture('2026-11-20', { wave: -10_000 }, true), // manque Wave, validée
  cloture('2026-11-10', { carte: -100 }, false), // manque carte, à valider, hors 7 jours
  cloture('2025-12-15', { especes: 25 }, true), // année précédente
)
const parDate = (d: string) => journees.find((j) => j.date === d)!
const dates = (js: Journee[]) => js.map((j) => j.date)
const avec = (f: Partial<Filtres>): Filtres => ({ ...FILTRES_PAR_DEFAUT, periode: { type: 'annee', annee: 2026 }, ...f })

describe('journées', () => {
  it('total des écarts d’une journée mixte = somme des valeurs absolues', () => {
    const mixte = parDate('2026-11-27')
    expect(mixte.type).toBe('mixte')
    expect(mixte.total).toBe(4_000)
  })

  it('journée sans écart : total 0 et type « aucun »', () => {
    expect(parDate('2026-11-28')).toMatchObject({ total: 0, type: 'aucun', aValider: true })
  })
})

describe('tri', () => {
  it('par défaut : à valider d’abord, puis date décroissante', () => {
    expect(dates(trier(journees, 'a_valider'))).toEqual([
      '2026-11-28', '2026-11-27', '2026-11-10',
      '2026-11-26', '2026-11-24', '2026-11-20', '2025-12-15',
    ])
  })

  it('par date décroissante', () => {
    expect(dates(trier(journees, 'date'))[0]).toBe('2026-11-28')
    expect(dates(trier(journees, 'date')).at(-1)).toBe('2025-12-15')
  })

  it('par total des écarts, le plus grand d’abord, puis date décroissante à égalité', () => {
    const egalite = jeu(cloture('2026-11-01', { especes: -500 }), cloture('2026-11-02', { wave: 500 }))
    expect(dates(trier(journees, 'total')).slice(0, 2)).toEqual(['2026-11-20', '2026-11-27'])
    expect(dates(trier(egalite, 'total'))).toEqual(['2026-11-02', '2026-11-01'])
  })

  it('ne modifie pas la liste d’origine', () => {
    const avant = dates(journees)
    trier(journees, 'total')
    expect(dates(journees)).toEqual(avant)
  })
})

describe('période', () => {
  it('7 derniers jours : aujourd’hui et J−6 inclus, J−7 exclu (par défaut)', () => {
    expect(bornesPeriode({ type: '7j' }, AUJOURDHUI)).toEqual({ du: '2026-11-24', au: '2026-11-30' })
    expect(dates(filtrer(journees, FILTRES_PAR_DEFAUT, AUJOURDHUI))).toEqual([
      '2026-11-28', '2026-11-27', '2026-11-26', '2026-11-24',
    ])
  })

  it('30 derniers jours', () => {
    expect(bornesPeriode({ type: '30j' }, AUJOURDHUI)).toEqual({ du: '2026-11-01', au: '2026-11-30' })
  })

  it('par année', () => {
    expect(dates(filtrer(journees, avec({ periode: { type: 'annee', annee: 2025 } }), AUJOURDHUI))).toEqual(['2025-12-15'])
    expect(anneesDisponibles(journees, AUJOURDHUI)).toEqual([2026, 2025])
  })

  it('dates personnalisées, bornes incluses', () => {
    const f = avec({ periode: { type: 'personnalisee', du: '2026-11-20', au: '2026-11-26' } })
    expect(dates(filtrer(journees, f, AUJOURDHUI))).toEqual(['2026-11-26', '2026-11-24', '2026-11-20'])
  })

  it('dates personnalisées inversées : période non appliquée', () => {
    const f = avec({ periode: { type: 'personnalisee', du: '2026-11-26', au: '2026-11-20' } })
    expect(bornesPeriode(f.periode, AUJOURDHUI)).toBeNull()
    expect(filtrer(journees, f, AUJOURDHUI)).toHaveLength(journees.length)
  })

  it('signale les clôtures à valider cachées par la période', () => {
    expect(dates(aValiderHorsPeriode(journees, { type: '7j' }, AUJOURDHUI))).toEqual(['2026-11-10'])
    expect(aValiderHorsPeriode(journees, { type: 'annee', annee: 2026 }, AUJOURDHUI)).toEqual([])
  })
})

describe('filtres combinés', () => {
  it('« à valider » ET « avec écart » (critère 8)', () => {
    expect(dates(filtrer(journees, avec({ statut: 'a_valider', ecart: 'avec' }), AUJOURDHUI))).toEqual([
      '2026-11-27', '2026-11-10',
    ])
  })

  it('« validée » ET « sans écart » : aucun résultat', () => {
    const r = filtrer(journees, avec({ statut: 'validee', ecart: 'sans' }), AUJOURDHUI)
    expect(r).toEqual([])
    expect(etatListe(journees.length, r.length)).toBe('aucun_resultat')
  })

  it('moyen de paiement = Wave (critère 9)', () => {
    expect(dates(filtrer(journees, avec({ moyens: ['wave'] }), AUJOURDHUI))).toEqual(['2026-11-27', '2026-11-20'])
  })

  it('plusieurs moyens combinés en OU', () => {
    expect(dates(filtrer(journees, avec({ moyens: ['wave', 'orange_money'] }), AUJOURDHUI))).toEqual([
      '2026-11-27', '2026-11-24', '2026-11-20',
    ])
  })

  it('« manque » + « Wave » = manque sur Wave : l’excédent Wave de la journée mixte est exclu', () => {
    expect(dates(filtrer(journees, avec({ ecart: 'manque', moyens: ['wave'] }), AUJOURDHUI))).toEqual(['2026-11-20'])
  })

  it('une journée mixte apparaît dans « manque » et dans « excédent »', () => {
    expect(dates(filtrer(journees, avec({ ecart: 'manque' }), AUJOURDHUI))).toContain('2026-11-27')
    expect(dates(filtrer(journees, avec({ ecart: 'excedent' }), AUJOURDHUI))).toContain('2026-11-27')
  })

  it('filtre « mixte »', () => {
    expect(dates(filtrer(journees, avec({ ecart: 'mixte' }), AUJOURDHUI))).toEqual(['2026-11-27'])
  })

  it('« sans écart » combiné à un moyen en écart : aucun résultat', () => {
    expect(filtrer(journees, avec({ ecart: 'sans', moyens: ['wave'] }), AUJOURDHUI)).toEqual([])
  })
})

describe('vue d’ensemble', () => {
  it('compte les manques des journées qui se compensent (critère 17)', () => {
    const r = resumer(jeu(cloture('2026-11-27', { especes: -2_000, wave: 2_000 }), cloture('2026-11-26', { carte: -500 }, true)))
    expect(r).toEqual({ nbJournees: 2, nbAValider: 1, nbAvecEcart: 2, totalManques: -2_500 })
  })
})

describe('états de la liste', () => {
  it('vide quand il n’y a aucune clôture', () => {
    expect(construireJournees([], {})).toEqual([])
    expect(etatListe(0, 0)).toBe('vide')
  })
  it('liste quand il y a des résultats', () => {
    expect(etatListe(7, 3)).toBe('liste')
  })
})

describe('validation et lecture seule', () => {
  beforeEach(() => definirStockage(creerStockageMemoire()))

  it('une clôture validée sort de « à valider » et garde sa date de validation', () => {
    soumettreCloture('2026-11-30', BASE, new Date('2026-11-30T20:00:00Z'))
    const ventes = { '2026-11-30': BASE }
    expect(construireJournees(listerClotures(), ventes)[0].aValider).toBe(true)

    validerCloture('2026-11-30', new Date('2026-12-01T08:30:00Z'))
    const apres = construireJournees(listerClotures(), ventes)[0]
    expect(apres.aValider).toBe(false)
    expect(apres.cloture.valideeLe).toBe('2026-12-01T08:30:00.000Z')

    // Une seconde validation ne change rien : la clôture est en lecture seule.
    validerCloture('2026-11-30', new Date('2026-12-05T10:00:00Z'))
    expect(listerClotures()[0].valideeLe).toBe('2026-12-01T08:30:00.000Z')
  })
})

describe('filtres actifs', () => {
  it('compte les familles modifiées', () => {
    expect(compterFiltresActifs(FILTRES_PAR_DEFAUT)).toBe(0)
    expect(compterFiltresActifs({ ...FILTRES_PAR_DEFAUT, statut: 'a_valider', moyens: ['wave', 'carte'] })).toBe(2)
    expect(compterFiltresActifs(avec({ ecart: 'manque' }))).toBe(2) // année + type d'écart
  })
})

describe('navigation dans le panneau de détail', () => {
  const liste = trier(journees, 'a_valider') // 28/11, 27/11, 10/11 à valider, puis les validées

  it('précédente, suivante et position', () => {
    expect(voisines(liste, '2026-11-27')).toMatchObject({ precedente: '2026-11-28', suivante: '2026-11-10', position: 2, total: 7 })
    expect(voisines(liste, '2026-11-28').precedente).toBeNull()
    expect(voisines(liste, '2025-12-15').suivante).toBeNull()
  })

  it('suivante à valider : la prochaine dans l’ordre affiché, en reprenant au début', () => {
    expect(voisines(liste, '2026-11-28').suivanteAValider).toBe('2026-11-27')
    expect(voisines(liste, '2026-11-10').suivanteAValider).toBe('2026-11-28')
    expect(voisines(liste, '2026-11-26').suivanteAValider).toBe('2026-11-28')
  })

  it('aucune suivante à valider quand c’est la dernière', () => {
    const seule = trier(jeu(cloture('2026-11-28', {}), cloture('2026-11-27', {}, true)), 'date')
    expect(voisines(seule, '2026-11-28').suivanteAValider).toBeNull()
  })
})

describe('clôtures modifiées par le titulaire', () => {
  beforeEach(() => definirStockage(creerStockageMemoire()))

  function etat() {
    for (const d of ['2026-11-26', '2026-11-27', '2026-11-28']) soumettreCloture(d, BASE, new Date(`${d}T20:00:00Z`))
    modifierCloture('2026-11-26', { ...BASE, wave: 0 }, 'Wave saisi en double')
    validerCloture('2026-11-26')
    validerCloture('2026-11-27')
    modifierCloture('2026-11-27', { ...BASE, carte: 0 }, 'Erreur signalée après validation') // rouvre
    const ventes = { '2026-11-26': BASE, '2026-11-27': BASE, '2026-11-28': BASE }
    return construireJournees(listerClotures(), ventes)
  }

  it('statut et indicateur « modifiée »', () => {
    expect(etat().map((j) => [j.date, j.statut, j.modifiee])).toEqual([
      ['2026-11-26', 'validee', true],
      ['2026-11-27', 'a_valider', true],
      ['2026-11-28', 'a_valider', false],
    ])
  })

  it('filtre « modifiées » / « non modifiées »', () => {
    const js = etat()
    const f = (x: Partial<Filtres>) => dates(filtrer(js, { ...FILTRES_PAR_DEFAUT, ...x }, AUJOURDHUI))
    expect(f({ modification: 'modifiees' })).toEqual(['2026-11-26', '2026-11-27'])
    expect(f({ modification: 'intactes' })).toEqual(['2026-11-28'])
    expect(f({ modification: 'modifiees', statut: 'a_valider' })).toEqual(['2026-11-27'])
    expect(compterFiltresActifs({ ...FILTRES_PAR_DEFAUT, modification: 'modifiees' })).toBe(1)
  })
})

describe('lignes de correction', () => {
  const ventes = { '2026-11-27': BASE, '2026-11-26': BASE, '2026-11-25': BASE }
  const clotures = [
    nouvelleCloture('2026-11-27', { ...BASE, especes: BASE.especes + 5_000, wave: BASE.wave - 5_000 }, '2026-11-27T20:00:00.000Z'),
    nouvelleCloture('2026-11-26', { ...BASE, especes: BASE.especes - 500 }, '2026-11-26T20:00:00.000Z'),
    nouvelleCloture('2026-11-25', BASE, '2026-11-25T20:00:00.000Z'),
  ]
  clotures[0].valideeLe = '2026-11-28T08:00:00.000Z'
  const corr = (date: string, moyen: 'especes' | 'wave' | 'orange_money' | 'carte', montant: number, le: string) =>
    ({ id: `${date}-${le}`, date, moyen, montant, motif: 'Test', le })
  const corrections = [
    corr('2026-11-27', 'wave', 5_000, '2026-11-28T09:00:00.000Z'),
    corr('2026-11-27', 'especes', -5_000, '2026-11-28T09:01:00.000Z'),
    corr('2026-11-26', 'especes', 200, '2026-11-27T09:00:00.000Z'),
  ]
  const js = construireJournees(clotures, ventes, corrections)
  const j = (d: string) => js.find((x) => x.date === d)!

  it('écart corrigé = encaissé + corrections − attendu ; l’écart d’origine est conservé', () => {
    expect(j('2026-11-27').ecartsOrigine).toMatchObject({ especes: 5_000, wave: -5_000 })
    expect(j('2026-11-27').ecarts).toMatchObject({ especes: 0, wave: 0 })
    expect(j('2026-11-27')).toMatchObject({ type: 'aucun', total: 0, corrigee: true })
    expect(j('2026-11-27').totalCorrections).toEqual({ especes: -5_000, wave: 5_000, orange_money: 0, carte: 0 })
  })

  it('la clôture d’origine n’est pas modifiée et une journée validée reste validée', () => {
    expect(j('2026-11-27').cloture.encaisse.especes).toBe(BASE.especes + 5_000)
    expect(j('2026-11-27').statut).toBe('validee')
    expect(j('2026-11-27').modifiee).toBe(false)
  })

  it('le total des écarts, les manques et les filtres utilisent l’écart corrigé', () => {
    expect(j('2026-11-26')).toMatchObject({ total: 300, type: 'manque' })
    expect(resumer(js)).toMatchObject({ nbAvecEcart: 1, totalManques: -300 })
    const f = (x: Partial<Filtres>) => dates(filtrer(js, { ...FILTRES_PAR_DEFAUT, ...x }, AUJOURDHUI))
    expect(f({ ecart: 'avec' })).toEqual(['2026-11-26'])
    expect(f({ moyens: ['wave'] })).toEqual([])
    expect(f({ modification: 'corrigees' })).toEqual(['2026-11-27', '2026-11-26'])
    expect(f({ modification: 'intactes' })).toEqual(['2026-11-25'])
  })

  it('corrections rangées par heure d’ajout, rattachées à leur seule journée', () => {
    expect(j('2026-11-27').corrections.map((c) => c.moyen)).toEqual(['wave', 'especes'])
    expect(j('2026-11-25').corrections).toEqual([])
  })
})
