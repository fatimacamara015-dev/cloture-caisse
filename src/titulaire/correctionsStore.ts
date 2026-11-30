import { MOYENS, type DateJour, type MoyenPaiement, type Montants } from '../domain/types'
import { ecrire, lire } from '../storage/localStore'

/**
 * Ligne de correction exceptionnelle ajoutée par le titulaire à une journée, sans modifier la clôture
 * d'origine (y compris sur une journée validée). Stockée à part ; jamais chargée côté caissier.
 */
export interface Correction {
  id: string
  date: DateJour
  moyen: MoyenPaiement
  /** Montant signé en FCFA : positif = ajouté à l'encaissé, négatif = retiré. Jamais nul. */
  montant: number
  motif: string
  /** Horodatage ISO de l'ajout. */
  le: string
}

const CLE = 'corrections'

function estCorrection(v: unknown): v is Correction {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return (
    typeof o.id === 'string' &&
    typeof o.date === 'string' &&
    MOYENS.includes(o.moyen as MoyenPaiement) &&
    Number.isSafeInteger(o.montant) &&
    o.montant !== 0 &&
    typeof o.motif === 'string' &&
    typeof o.le === 'string'
  )
}

export function lireCorrections(): Correction[] {
  return lire(CLE, [], (v): v is Correction[] => Array.isArray(v) && v.every(estCorrection))
}

export class CorrectionInvalideError extends Error {}

export function ajouterCorrection(
  date: DateJour,
  moyen: MoyenPaiement,
  montant: number,
  motif: string,
  maintenant = new Date(),
): Correction {
  const m = motif.trim()
  if (m.length < 3) throw new CorrectionInvalideError('Le motif est obligatoire.')
  if (!Number.isSafeInteger(montant) || montant === 0) throw new CorrectionInvalideError('Le montant doit être un entier différent de 0.')
  const corrections = lireCorrections()
  const correction: Correction = { id: `${date}-${corrections.length + 1}-${maintenant.getTime()}`, date, moyen, montant, motif: m, le: maintenant.toISOString() }
  if (!ecrire(CLE, [...corrections, correction])) throw new Error('Impossible d’enregistrer la correction')
  return correction
}

/** Somme des corrections d'une journée, par moyen de paiement. */
export function totalCorrections(corrections: Correction[]): Montants {
  const total = Object.fromEntries(MOYENS.map((m) => [m, 0])) as Montants
  for (const c of corrections) total[c.moyen] += c.montant
  return total
}

/** Réservé à l'initialisation des données de démo. */
export function remplacerCorrections(corrections: Correction[]): void {
  ecrire(CLE, corrections)
}
