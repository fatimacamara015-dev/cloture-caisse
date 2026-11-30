import { MOYENS, type DateJour, type Montants } from '../domain/types'
import { ecrire, lire } from '../storage/localStore'

// Ventes du système (part payée par le client, hors tiers payant).
// Ce module n'est importé que depuis l'espace titulaire, chargé à la demande.
const CLE = 'ventes'

export type VentesParJour = Record<DateJour, Montants>

function estVentes(v: unknown): v is VentesParJour {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  return Object.values(v).every(
    (m) =>
      typeof m === 'object' &&
      m !== null &&
      MOYENS.every((k) => Number.isSafeInteger((m as Record<string, unknown>)[k])),
  )
}

export function lireVentes(): VentesParJour {
  return lire(CLE, {}, estVentes)
}

export function ecrireVentes(ventes: VentesParJour): void {
  ecrire(CLE, ventes)
}
