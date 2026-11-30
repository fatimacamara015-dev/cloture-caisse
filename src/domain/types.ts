export const MOYENS = ['especes', 'wave', 'orange_money', 'carte'] as const

export type MoyenPaiement = (typeof MOYENS)[number]

export const LIBELLES_MOYENS: Record<MoyenPaiement, string> = {
  especes: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
  carte: 'Carte',
}

/** Montants en FCFA entiers, un par moyen de paiement. */
export type Montants = Record<MoyenPaiement, number>

/** Date locale au format AAAA-MM-JJ. */
export type DateJour = string

export type Acteur = 'caissier' | 'titulaire'

/**
 * Événement de l'historique d'une clôture. Ne contient que des montants encaissés (saisis par le
 * caissier ou corrigés par le titulaire) : jamais les ventes du système.
 */
export type Evenement =
  | { type: 'soumission'; le: string; par: 'caissier'; montants: Montants }
  | { type: 'modification'; le: string; par: 'titulaire'; avant: Montants; apres: Montants; motif: string; reouverture: boolean }
  | { type: 'validation'; le: string; par: 'titulaire' }

export type StatutCloture = 'a_valider' | 'validee'

/**
 * Clôture saisie par le caissier. Elle ne contient que ce qu'il a encaissé :
 * les ventes du système sont stockées à part et ne sont lues que par l'espace titulaire.
 */
export interface Cloture {
  date: DateJour
  /** Montants encaissés en vigueur (après les éventuelles modifications). */
  encaisse: Montants
  /** Horodatage ISO de la première soumission. */
  soumiseLe: string
  /** Horodatage ISO de la dernière validation, null si la clôture n'est pas (ou plus) validée. */
  valideeLe: string | null
  /** Tous les événements, du plus ancien au plus récent. */
  historique: Evenement[]
}

export function statutCloture(c: Pick<Cloture, 'valideeLe'>): StatutCloture {
  return c.valideeLe ? 'validee' : 'a_valider'
}

/** Vrai si le titulaire a modifié les montants après la soumission. */
export function estModifiee(c: Pick<Cloture, 'historique'>): boolean {
  return c.historique.some((e) => e.type === 'modification')
}

export function memesMontants(a: Montants, b: Montants): boolean {
  return MOYENS.every((m) => a[m] === b[m])
}
