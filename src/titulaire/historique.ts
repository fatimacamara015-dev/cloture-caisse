import { decalerJours } from '../domain/dates'
import { ecartJournee, ecartsParLigne, typeEcart, type TypeEcart } from '../domain/ecarts'
import { estModifiee, MOYENS, statutCloture, type Cloture, type DateJour, type MoyenPaiement, type Montants, type StatutCloture } from '../domain/types'
import { totalCorrections, type Correction } from './correctionsStore'
import type { VentesParJour } from './ventesStore'

/** Une clôture vue par le titulaire : saisie du caissier + ventes du système + écarts calculés. */
export interface Journee {
  date: DateJour
  cloture: Cloture
  attendu: Montants
  /** Écarts de la clôture d'origine (encaissé − attendu), avant corrections. */
  ecartsOrigine: Montants
  /** Écarts corrigés (encaissé + corrections − attendu) : ce sont eux qui comptent partout. */
  ecarts: Montants
  /** Lignes de correction exceptionnelles de la journée, de la plus ancienne à la plus récente. */
  corrections: Correction[]
  /** Somme des corrections par moyen de paiement. */
  totalCorrections: Montants
  corrigee: boolean
  type: TypeEcart
  /** Total des écarts = somme des écarts en valeur absolue. */
  total: number
  statut: StatutCloture
  aValider: boolean
  /** Montants modifiés par le titulaire après la soumission. */
  modifiee: boolean
}

export function construireJournees(clotures: Cloture[], ventes: VentesParJour, corrections: Correction[] = []): Journee[] {
  return clotures
    .filter((c) => ventes[c.date])
    .map((c) => {
      const ecartsOrigine = ecartsParLigne(ventes[c.date], c.encaisse)
      const duJour = corrections.filter((x) => x.date === c.date).sort((a, b) => a.le.localeCompare(b.le))
      const ajustements = totalCorrections(duJour)
      const ecarts = { ...ecartsOrigine }
      for (const m of MOYENS) ecarts[m] += ajustements[m]
      return {
        date: c.date,
        cloture: c,
        attendu: ventes[c.date],
        ecartsOrigine,
        ecarts,
        corrections: duJour,
        totalCorrections: ajustements,
        corrigee: duJour.length > 0,
        type: typeEcart(ecarts),
        total: ecartJournee(ecarts),
        statut: statutCloture(c),
        aValider: statutCloture(c) === 'a_valider',
        modifiee: estModifiee(c),
      }
    })
}

export type Periode =
  | { type: '7j' }
  | { type: '30j' }
  | { type: 'annee'; annee: number }
  | { type: 'personnalisee'; du: DateJour; au: DateJour }

export type FiltreStatut = 'tous' | 'a_valider' | 'validee'
/** Ajustements après soumission : montants modifiés par le titulaire et/ou lignes de correction. */
export type FiltreModification = 'toutes' | 'modifiees' | 'corrigees' | 'intactes'
export type FiltreEcart = 'tous' | 'avec' | 'sans' | 'manque' | 'excedent' | 'mixte'

export interface Filtres {
  periode: Periode
  statut: FiltreStatut
  ecart: FiltreEcart
  /** Moyens de paiement en écart, combinés en OU. Vide = pas de filtre. */
  moyens: MoyenPaiement[]
  modification: FiltreModification
}

export const FILTRES_PAR_DEFAUT: Filtres = { periode: { type: '7j' }, statut: 'tous', ecart: 'tous', moyens: [], modification: 'toutes' }

export type Tri = 'a_valider' | 'date' | 'total'
export const TRI_PAR_DEFAUT: Tri = 'a_valider'

/** Bornes incluses de la période, ou null si la période personnalisée est incohérente. */
export function bornesPeriode(periode: Periode, aujourdhui: DateJour): { du: DateJour; au: DateJour } | null {
  switch (periode.type) {
    case '7j':
      return { du: decalerJours(aujourdhui, -6), au: aujourdhui }
    case '30j':
      return { du: decalerJours(aujourdhui, -29), au: aujourdhui }
    case 'annee':
      return { du: `${periode.annee}-01-01`, au: `${periode.annee}-12-31` }
    case 'personnalisee':
      if (!periode.du || !periode.au || periode.du > periode.au) return null
      return { du: periode.du, au: periode.au }
  }
}

function dansPeriode(j: Journee, periode: Periode, aujourdhui: DateJour): boolean {
  const bornes = bornesPeriode(periode, aujourdhui)
  // Période personnalisée incohérente : on n'applique pas ce filtre (l'erreur est signalée à l'écran).
  return !bornes || (j.date >= bornes.du && j.date <= bornes.au)
}

function ligneCorrespond(ecart: number, filtre: FiltreEcart): boolean {
  if (filtre === 'manque') return ecart < 0
  if (filtre === 'excedent') return ecart > 0
  return ecart !== 0
}

function correspondEcart(j: Journee, filtres: Filtres): boolean {
  const { ecart, moyens } = filtres
  if (ecart === 'sans') return j.type === 'aucun' && moyens.length === 0
  if (ecart === 'mixte' && j.type !== 'mixte') return false
  // Avec des moyens cochés, la condition porte sur la même ligne : « manque » + « Wave » = manque sur Wave.
  const lignes = moyens.length > 0 ? moyens : MOYENS
  if (ecart === 'tous' && moyens.length === 0) return true
  return lignes.some((m) => ligneCorrespond(j.ecarts[m], ecart))
}

function correspondStatut(j: Journee, statut: FiltreStatut): boolean {
  return statut === 'tous' || j.statut === statut
}

function correspondModification(j: Journee, filtre: FiltreModification): boolean {
  if (filtre === 'modifiees') return j.modifiee
  if (filtre === 'corrigees') return j.corrigee
  if (filtre === 'intactes') return !j.modifiee && !j.corrigee
  return true
}

/** Les familles de filtres se combinent en ET. */
export function filtrer(journees: Journee[], filtres: Filtres, aujourdhui: DateJour): Journee[] {
  return journees.filter(
    (j) =>
      dansPeriode(j, filtres.periode, aujourdhui) &&
      correspondStatut(j, filtres.statut) &&
      correspondEcart(j, filtres) &&
      correspondModification(j, filtres.modification),
  )
}

const parDateDecroissante = (a: Journee, b: Journee) => b.date.localeCompare(a.date)

export function trier(journees: Journee[], tri: Tri): Journee[] {
  const copie = [...journees]
  switch (tri) {
    case 'a_valider':
      return copie.sort((a, b) => Number(b.aValider) - Number(a.aValider) || parDateDecroissante(a, b))
    case 'date':
      return copie.sort(parDateDecroissante)
    case 'total':
      return copie.sort((a, b) => b.total - a.total || parDateDecroissante(a, b))
  }
}

export interface Resume {
  nbJournees: number
  nbAValider: number
  nbAvecEcart: number
  /** Somme des lignes en manque (négative), y compris dans les journées où les écarts se compensent. */
  totalManques: number
}

export function resumer(journees: Journee[]): Resume {
  let totalManques = 0
  for (const j of journees) for (const m of MOYENS) if (j.ecarts[m] < 0) totalManques += j.ecarts[m]
  return {
    nbJournees: journees.length,
    nbAValider: journees.filter((j) => j.aValider).length,
    nbAvecEcart: journees.filter((j) => j.type !== 'aucun').length,
    totalManques,
  }
}

export type EtatListe = 'vide' | 'aucun_resultat' | 'liste'

export function etatListe(nbTotal: number, nbAffichees: number): EtatListe {
  if (nbTotal === 0) return 'vide'
  return nbAffichees === 0 ? 'aucun_resultat' : 'liste'
}

/** Clôtures à valider que la période choisie cache (pour ne pas les oublier). */
export function aValiderHorsPeriode(journees: Journee[], periode: Periode, aujourdhui: DateJour): Journee[] {
  return journees.filter((j) => j.aValider && !dansPeriode(j, periode, aujourdhui))
}

/** Années proposées dans le filtre : celles des clôtures, plus l'année en cours, de la plus récente à la plus ancienne. */
export function anneesDisponibles(journees: Journee[], aujourdhui: DateJour): number[] {
  const annees = new Set(journees.map((j) => Number(j.date.slice(0, 4))))
  annees.add(Number(aujourdhui.slice(0, 4)))
  return [...annees].sort((a, b) => b - a)
}

/** Nombre de familles de filtres modifiées par rapport aux valeurs par défaut. */
export function compterFiltresActifs(filtres: Filtres): number {
  return (
    Number(filtres.periode.type !== FILTRES_PAR_DEFAUT.periode.type) +
    Number(filtres.statut !== FILTRES_PAR_DEFAUT.statut) +
    Number(filtres.ecart !== FILTRES_PAR_DEFAUT.ecart) +
    Number(filtres.moyens.length > 0) +
    Number(filtres.modification !== FILTRES_PAR_DEFAUT.modification)
  )
}

export interface Voisines {
  precedente: DateJour | null
  suivante: DateJour | null
  /** Prochaine clôture à valider dans l'ordre affiché, après la clôture courante (puis en reprenant au début). */
  suivanteAValider: DateJour | null
  position: number
  total: number
}

/** Navigation dans le panneau de détail, selon l'ordre de la liste affichée. */
export function voisines(affichees: Journee[], date: DateJour): Voisines {
  const i = affichees.findIndex((j) => j.date === date)
  const apres = [...affichees.slice(i + 1), ...affichees.slice(0, Math.max(i, 0))]
  return {
    precedente: i > 0 ? affichees[i - 1].date : null,
    suivante: i >= 0 && i < affichees.length - 1 ? affichees[i + 1].date : null,
    suivanteAValider: apres.find((j) => j.aValider && j.date !== date)?.date ?? null,
    position: i + 1,
    total: affichees.length,
  }
}
