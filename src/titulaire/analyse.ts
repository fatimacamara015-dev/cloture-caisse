import { decalerJours } from '../domain/dates'
import { MOYENS, type DateJour, type MoyenPaiement, type Montants } from '../domain/types'
import { bornesPeriode, type Journee, type Periode } from './historique'

/** Une journée vue par l'analyse : montants encaissés corrigés (clôture + lignes de correction). */
export interface PointJour {
  date: DateJour
  encaisse: Montants
  totalEncaisse: number
  totalAttendu: number
  /** Somme des écarts négatifs (≤ 0). */
  manques: number
  /** Somme des écarts positifs (≥ 0). */
  excedents: number
  corrigee: boolean
}

const somme = (m: Montants) => MOYENS.reduce((s, k) => s + m[k], 0)

function encaisseCorrige(j: Journee): Montants {
  const e = { ...j.cloture.encaisse }
  for (const m of MOYENS) e[m] += j.totalCorrections[m]
  return e
}

export function pointsParJour(journees: Journee[]): PointJour[] {
  return [...journees]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((j) => {
      const encaisse = encaisseCorrige(j)
      let manques = 0
      let excedents = 0
      for (const m of MOYENS) {
        if (j.ecarts[m] < 0) manques += j.ecarts[m]
        else excedents += j.ecarts[m]
      }
      return { date: j.date, encaisse, totalEncaisse: somme(encaisse), totalAttendu: somme(j.attendu), manques, excedents, corrigee: j.corrigee }
    })
}

export interface Kpis {
  nbJournees: number
  encaisse: number
  attendu: number
  /** Encaissé − attendu (manques et excédents se compensent ici). */
  ecartNet: number
  /** Part des journées sans écart, entre 0 et 1 ; null sans journée. */
  tauxSansEcart: number | null
  /** Total des écarts (valeurs absolues) divisé par le nombre de journées ; null sans journée. */
  ecartMoyen: number | null
}

export function calculerKpis(journees: Journee[]): Kpis {
  const points = pointsParJour(journees)
  const n = journees.length
  const encaisse = points.reduce((s, p) => s + p.totalEncaisse, 0)
  const attendu = points.reduce((s, p) => s + p.totalAttendu, 0)
  const totalEcarts = journees.reduce((s, j) => s + j.total, 0)
  return {
    nbJournees: n,
    encaisse,
    attendu,
    ecartNet: encaisse - attendu,
    tauxSansEcart: n ? journees.filter((j) => j.type === 'aucun').length / n : null,
    ecartMoyen: n ? Math.round(totalEcarts / n) : null,
  }
}

/** Période de même durée juste avant la période choisie (l'année précédente pour un filtre par année). */
export function periodePrecedente(periode: Periode, aujourdhui: DateJour): Periode | null {
  const bornes = bornesPeriode(periode, aujourdhui)
  if (!bornes) return null
  if (periode.type === 'annee') return { type: 'annee', annee: periode.annee - 1 }
  const duree = (Date.parse(bornes.au) - Date.parse(bornes.du)) / 86_400_000 + 1
  return { type: 'personnalisee', du: decalerJours(bornes.du, -duree), au: decalerJours(bornes.du, -1) }
}

export interface PartMoyen {
  moyen: MoyenPaiement
  montant: number
  /** Entre 0 et 1. */
  part: number
}

/** Répartition des encaissements (corrigés) par moyen de paiement, dans l'ordre fixe des moyens. */
export function repartitionMoyens(journees: Journee[]): PartMoyen[] {
  const totaux = Object.fromEntries(MOYENS.map((m) => [m, 0])) as Montants
  for (const p of pointsParJour(journees)) for (const m of MOYENS) totaux[m] += p.encaisse[m]
  const total = somme(totaux)
  return MOYENS.map((m) => ({ moyen: m, montant: totaux[m], part: total ? totaux[m] / total : 0 }))
}

export interface EcartsMoyen {
  moyen: MoyenPaiement
  manques: number
  excedents: number
  nbJournees: number
}

/** Manques et excédents cumulés par moyen de paiement, du moyen le plus touché au moins touché. */
export function ecartsParMoyen(journees: Journee[]): EcartsMoyen[] {
  return MOYENS.map((moyen) => {
    let manques = 0
    let excedents = 0
    let nbJournees = 0
    for (const j of journees) {
      const e = j.ecarts[moyen]
      if (e < 0) manques += e
      if (e > 0) excedents += e
      if (e !== 0) nbJournees++
    }
    return { moyen, manques, excedents, nbJournees }
  }).sort((a, b) => b.excedents - b.manques - (a.excedents - a.manques))
}

/** Graduations « rondes » de 0 (ou du minimum) au maximum, pour un axe. */
export function graduations(min: number, max: number, cible = 4): number[] {
  const etendue = Math.max(max - min, 1)
  const brut = etendue / cible
  const puissance = 10 ** Math.floor(Math.log10(brut))
  // Montants en FCFA entiers : jamais de pas inférieur à 1.
  const pas = Math.max(1, [1, 2, 2.5, 5, 10].map((f) => f * puissance).find((p) => p >= brut)!)
  const debut = Math.floor(min / pas) * pas
  const fin = Math.max(Math.ceil(max / pas) * pas, debut + pas)
  const ticks: number[] = []
  for (let v = debut; v <= fin + pas / 2; v += pas) ticks.push(Math.round(v))
  return ticks
}

/** Montant court : 950, 12 k, 1,2 M. `echelle` force l'unité (un seul format par axe). */
export function montantCourt(v: number, echelle?: 'unite' | 'k' | 'M'): string {
  const a = Math.abs(v)
  const signe = v < 0 ? '−' : ''
  const e = echelle ?? (a >= 1_000_000 ? 'M' : a >= 10_000 ? 'k' : 'unite')
  if (a === 0) return '0'
  if (e === 'M') return `${signe}${(a / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M`
  if (e === 'k') return `${signe}${(a / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k`
  return `${signe}${a.toLocaleString('fr-FR')}`
}

/** Unité commune à toutes les graduations d'un axe, d'après la plus grande. */
export function echelleAxe(ticks: number[]): 'unite' | 'k' | 'M' {
  const max = Math.max(...ticks.map(Math.abs))
  return max >= 1_000_000 ? 'M' : max >= 10_000 ? 'k' : 'unite'
}

export interface Constat {
  texte: string
  /** Journée à ouvrir depuis le constat, le cas échéant. */
  date?: DateJour
  /** Moyen de paiement à filtrer depuis le constat, le cas échéant. */
  moyen?: MoyenPaiement
  ton: 'alerte' | 'info' | 'positif'
}

const JOURS_SEMAINE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const jourSemaine = (date: DateJour) => {
  const [a, m, j] = date.split('-').map(Number)
  return new Date(a, m - 1, j).getDay()
}

/**
 * Deux à trois constats à retenir sur la période, calculés à partir des journées filtrées :
 * plus gros manque, moyen qui concentre les écarts, jour de la semaine le plus calme.
 */
export function constats(journees: Journee[], libelleMoyen: (m: MoyenPaiement) => string, montant: (v: number) => string): Constat[] {
  if (journees.length === 0) return []
  const liste: Constat[] = []
  const totalEcarts = journees.reduce((s, j) => s + j.total, 0)

  if (totalEcarts === 0) {
    liste.push({ texte: 'Aucun écart sur la période : tous les encaissements correspondent aux ventes.', ton: 'positif' })
  } else {
    // Plus gros manque d'une journée (somme de ses lignes en manque).
    let pire: { j: Journee; manque: number; moyen: MoyenPaiement } | null = null
    for (const j of journees) {
      const manque = MOYENS.reduce((s, m) => s + Math.min(0, j.ecarts[m]), 0)
      if (manque < 0 && (!pire || manque < pire.manque)) {
        const moyen = MOYENS.reduce((a, b) => (j.ecarts[b] < j.ecarts[a] ? b : a))
        pire = { j, manque, moyen }
      }
    }
    if (pire) {
      liste.push({
        texte: `Plus gros manque : ${montant(pire.manque)} le ${pire.j.date.slice(8, 10)}/${pire.j.date.slice(5, 7)}, surtout en ${libelleMoyen(pire.moyen)}.`,
        date: pire.j.date,
        ton: 'alerte',
      })
    }
    // Moyen qui concentre le plus d'écarts (en valeur absolue).
    const parMoyen = MOYENS.map((m) => ({ m, total: journees.reduce((s, j) => s + Math.abs(j.ecarts[m]), 0) }))
    const premier = parMoyen.reduce((a, b) => (b.total > a.total ? b : a))
    const part = Math.round((premier.total / totalEcarts) * 100)
    if (part >= 40) {
      const nom = libelleMoyen(premier.m)
      liste.push({ texte: `${nom.charAt(0).toUpperCase()}${nom.slice(1)} concentre ${part} % des écarts de la période.`, moyen: premier.m, ton: 'info' })
    }
  }

  // Jour de la semaine le plus calme (au moins 2 journées par jour de semaine comparé).
  const parJour = new Map<number, number[]>()
  for (const p of pointsParJour(journees)) {
    const js = jourSemaine(p.date)
    parJour.set(js, [...(parJour.get(js) ?? []), p.totalEncaisse])
  }
  const moyennes = [...parJour.entries()].filter(([, v]) => v.length >= 2).map(([js, v]) => ({ js, moy: v.reduce((s, x) => s + x, 0) / v.length }))
  if (moyennes.length >= 3) {
    const global = moyennes.reduce((s, x) => s + x.moy, 0) / moyennes.length
    const calme = moyennes.reduce((a, b) => (b.moy < a.moy ? b : a))
    const ecart = Math.round(((calme.moy - global) / global) * 100)
    if (ecart <= -10) {
      liste.push({ texte: `Le ${JOURS_SEMAINE[calme.js]} est le jour le plus calme (−${Math.abs(ecart)} % d’encaissé par rapport à la moyenne).`, ton: 'info' })
    }
  }
  return liste.slice(0, 3)
}

/** Série journalière d'un indicateur, pour la petite courbe de tendance des tuiles. */
export function tendance(journees: Journee[], mesure: 'encaisse' | 'ecartNet' | 'ecartTotal' | 'sansEcart'): number[] {
  const parDate = new Map(journees.map((j) => [j.date, j]))
  return pointsParJour(journees).map((p) => {
    const j = parDate.get(p.date)!
    if (mesure === 'encaisse') return p.totalEncaisse
    if (mesure === 'ecartNet') return p.manques + p.excedents
    if (mesure === 'ecartTotal') return j.total
    return j.type === 'aucun' ? 1 : 0
  })
}
