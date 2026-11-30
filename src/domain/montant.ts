export type ErreurMontant = 'vide' | 'negatif' | 'decimal' | 'non_numerique'

export type ResultatMontant =
  | { ok: true; valeur: number }
  | { ok: false; erreur: ErreurMontant }

export const MESSAGES_ERREUR_MONTANT: Record<ErreurMontant, string> = {
  vide: 'Saisissez un montant (0 si rien n’a été encaissé).',
  negatif: 'Le montant ne peut pas être négatif.',
  decimal: 'Saisissez un montant entier en FCFA, sans virgule ni point.',
  non_numerique: 'Saisissez uniquement des chiffres.',
}

// Espace, espace insécable et espace fine insécable (utilisée par le format fr-FR).
const ESPACES = /[   ]/g

/**
 * Lit un montant saisi en FCFA entiers. « 50 000 » vaut 50000, et 0 est accepté.
 * Le point et la virgule sont refusés : ils signalent un montant décimal.
 */
export function parseMontant(saisie: string): ResultatMontant {
  const texte = saisie.trim().replace(ESPACES, '')
  if (texte === '') return { ok: false, erreur: 'vide' }
  if (/^-[\d.,]+$/.test(texte)) return { ok: false, erreur: 'negatif' }
  if (/^\d*[.,]\d*$/.test(texte) && /\d/.test(texte)) return { ok: false, erreur: 'decimal' }
  if (!/^\d+$/.test(texte)) return { ok: false, erreur: 'non_numerique' }
  const valeur = Number(texte)
  // Garde-fou technique : au-delà, JavaScript ne représente plus l'entier exactement.
  if (!Number.isSafeInteger(valeur)) return { ok: false, erreur: 'non_numerique' }
  return { ok: true, valeur }
}
