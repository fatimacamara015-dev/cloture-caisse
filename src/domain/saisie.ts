import { MESSAGES_ERREUR_MONTANT, parseMontant, type ErreurMontant } from './montant'
import { MOYENS, type MoyenPaiement, type Montants } from './types'

export type Saisie = Record<MoyenPaiement, string>
export type Erreurs = Partial<Record<MoyenPaiement, ErreurMontant>>

export const SAISIE_VIDE: Saisie = { especes: '', wave: '', orange_money: '', carte: '' }

export type ResultatSaisie = { ok: true; montants: Montants } | { ok: false; erreurs: Erreurs }

/** Valide les 4 champs : tous doivent être des montants entiers positifs ou nuls. */
export function validerSaisie(saisie: Saisie): ResultatSaisie {
  const montants = {} as Montants
  const erreurs: Erreurs = {}
  for (const m of MOYENS) {
    const r = parseMontant(saisie[m])
    if (r.ok) montants[m] = r.valeur
    else erreurs[m] = r.erreur
  }
  return Object.keys(erreurs).length === 0 ? { ok: true, montants } : { ok: false, erreurs }
}

/**
 * Retire à la frappe (ou au collage) tout ce qui n'est ni chiffre, ni espace, ni « - », « , » ou « . ».
 * Les lettres ne peuvent donc pas être saisies ; le signe moins, la virgule et le point restent
 * pour afficher un message explicite (montant négatif ou décimal).
 */
export function nettoyerFrappe(texte: string): string {
  return texte.replace(/[^\d \u00A0\u202F,.\-−]/g, '').replace(/−/g, '-')
}

export function messageErreur(erreur: ErreurMontant | undefined): string | null {
  return erreur ? MESSAGES_ERREUR_MONTANT[erreur] : null
}
