import { MOYENS, type MoyenPaiement, type Montants } from './types'

export type NatureEcart = 'manque' | 'excedent'
export type TypeEcart = 'aucun' | 'manque' | 'excedent' | 'mixte'

/** Écart = encaissé − attendu, pour chaque moyen de paiement. */
export function ecartsParLigne(attendu: Montants, encaisse: Montants): Montants {
  const ecarts = {} as Montants
  for (const m of MOYENS) ecarts[m] = encaisse[m] - attendu[m]
  return ecarts
}

export function natureEcart(ecart: number): NatureEcart | null {
  if (ecart < 0) return 'manque'
  if (ecart > 0) return 'excedent'
  return null
}

/** Somme signée des écarts (le « total » du tableau). Peut valoir 0 malgré des écarts. */
export function ecartNet(ecarts: Montants): number {
  return MOYENS.reduce((s, m) => s + ecarts[m], 0)
}

/** Écart de la journée = somme des valeurs absolues. Sert au tri et à l'affichage de l'historique. */
export function ecartJournee(ecarts: Montants): number {
  return MOYENS.reduce((s, m) => s + Math.abs(ecarts[m]), 0)
}

export function moyensEnEcart(ecarts: Montants, nature?: NatureEcart): MoyenPaiement[] {
  return MOYENS.filter((m) => (nature ? natureEcart(ecarts[m]) === nature : ecarts[m] !== 0))
}

/** Une journée est « avec écart » dès qu'une ligne est différente de 0. */
export function aEcart(ecarts: Montants): boolean {
  return moyensEnEcart(ecarts).length > 0
}

export function typeEcart(ecarts: Montants): TypeEcart {
  const manque = moyensEnEcart(ecarts, 'manque').length > 0
  const excedent = moyensEnEcart(ecarts, 'excedent').length > 0
  if (manque && excedent) return 'mixte'
  if (manque) return 'manque'
  if (excedent) return 'excedent'
  return 'aucun'
}
