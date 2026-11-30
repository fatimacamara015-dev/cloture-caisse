import { memesMontants, MOYENS, statutCloture, type Cloture, type DateJour, type Evenement, type Montants } from '../domain/types'
import { ecrire, lire } from './localStore'

// Ce module ne connaît que les montants encaissés : aucune vente du système ici.
const CLE = 'clotures'

function estMontants(v: unknown): v is Montants {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return MOYENS.every((m) => Number.isSafeInteger(o[m]) && (o[m] as number) >= 0)
}

function estEvenement(v: unknown): v is Evenement {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  if (typeof o.le !== 'string') return false
  switch (o.type) {
    case 'soumission':
      return estMontants(o.montants)
    case 'modification':
      return estMontants(o.avant) && estMontants(o.apres) && typeof o.motif === 'string'
    case 'validation':
      return true
    default:
      return false
  }
}

/** Lit une clôture ; les clôtures enregistrées avant l'historique des modifications sont complétées. */
function normaliser(v: unknown): Cloture | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  if (typeof o.date !== 'string' || !estMontants(o.encaisse) || typeof o.soumiseLe !== 'string') return null
  if (!(o.valideeLe === null || typeof o.valideeLe === 'string')) return null
  let historique: Evenement[]
  if (Array.isArray(o.historique) && o.historique.every(estEvenement)) {
    historique = o.historique
  } else {
    historique = [{ type: 'soumission', le: o.soumiseLe, par: 'caissier', montants: o.encaisse }]
    if (o.valideeLe) historique.push({ type: 'validation', le: o.valideeLe, par: 'titulaire' })
  }
  return { date: o.date, encaisse: o.encaisse, soumiseLe: o.soumiseLe, valideeLe: o.valideeLe, historique }
}

export function listerClotures(): Cloture[] {
  const brut = lire<unknown[]>(CLE, [], (v): v is unknown[] => Array.isArray(v))
  const clotures = brut.map(normaliser)
  // Une seule entrée illisible rend la liste suspecte : on ne l'affiche pas à moitié.
  return clotures.every((c): c is Cloture => c !== null) ? clotures : []
}

export function trouverCloture(date: DateJour): Cloture | undefined {
  return listerClotures().find((c) => c.date === date)
}

export function clotureSoumise(date: DateJour): boolean {
  return trouverCloture(date) !== undefined
}

export class ClotureDejaSoumiseError extends Error {
  constructor(date: DateJour) {
    super(`La clôture du ${date} a déjà été envoyée`)
  }
}

export class ActionImpossibleError extends Error {}

/** Clôture vierge, telle qu'enregistrée à la soumission. */
export function nouvelleCloture(date: DateJour, encaisse: Montants, le: string): Cloture {
  return {
    date,
    encaisse: { ...encaisse },
    soumiseLe: le,
    valideeLe: null,
    historique: [{ type: 'soumission', le, par: 'caissier', montants: { ...encaisse } }],
  }
}

export function soumettreCloture(date: DateJour, encaisse: Montants, maintenant = new Date()): Cloture {
  const clotures = listerClotures()
  if (clotures.some((c) => c.date === date)) throw new ClotureDejaSoumiseError(date)
  const cloture = nouvelleCloture(date, encaisse, maintenant.toISOString())
  if (!ecrire(CLE, [...clotures, cloture])) throw new Error('Impossible d’enregistrer la clôture')
  return cloture
}

function mettreAJour(date: DateJour, changer: (c: Cloture) => Cloture): Cloture {
  const clotures = listerClotures()
  const cloture = clotures.find((c) => c.date === date)
  if (!cloture) throw new ActionImpossibleError(`Aucune clôture pour le ${date}`)
  const nouvelle = changer(cloture)
  if (nouvelle === cloture) return cloture
  if (!ecrire(CLE, clotures.map((c) => (c.date === date ? nouvelle : c)))) throw new Error('Impossible d’enregistrer la clôture')
  return nouvelle
}

function motifValide(motif: string): string {
  const m = motif.trim()
  if (m.length < 3) throw new ActionImpossibleError('Le motif est obligatoire.')
  return m
}

/** Passe une clôture « à valider » en « validée ». Sans effet si elle l'est déjà. */
export function validerCloture(date: DateJour, maintenant = new Date()): Cloture {
  return mettreAJour(date, (c) => {
    if (statutCloture(c) === 'validee') return c
    const le = maintenant.toISOString()
    return { ...c, valideeLe: le, historique: [...c.historique, { type: 'validation', le, par: 'titulaire' }] }
  })
}

/**
 * Le titulaire modifie les montants encaissés, avec un motif obligatoire (le caissier, lui, ne peut pas modifier
 * une clôture soumise : il prévient le titulaire hors de l'application). Une clôture validée est rouverte.
 */
export function modifierCloture(date: DateJour, apres: Montants, motif: string, maintenant = new Date()): Cloture {
  const m = motifValide(motif)
  return mettreAJour(date, (c) => {
    if (memesMontants(c.encaisse, apres)) throw new ActionImpossibleError('Aucun montant n’a changé.')
    const evenement: Evenement = {
      type: 'modification',
      le: maintenant.toISOString(),
      par: 'titulaire',
      avant: { ...c.encaisse },
      apres: { ...apres },
      motif: m,
      reouverture: c.valideeLe !== null,
    }
    return { ...c, encaisse: { ...apres }, valideeLe: null, historique: [...c.historique, evenement] }
  })
}

/** Réservé à l'initialisation des données de démo. */
export function remplacerClotures(clotures: Cloture[]): void {
  ecrire(CLE, clotures)
}
