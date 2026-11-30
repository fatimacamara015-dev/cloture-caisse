import type { TypeEcart } from '../domain/ecarts'

export const BADGES: Record<Exclude<TypeEcart, 'aucun'>, string> = {
  manque: 'Manque',
  excedent: 'Excédent',
  mixte: 'Mixte',
}

export const EXPLICATION_TOTAL =
  'Somme des écarts en valeur absolue. Espèces −2 000 et Wave +2 000 donnent 4 000 : les écarts qui se compensent ne sont pas masqués.'

export const STATUTS = {
  a_valider: { libelle: 'À valider', classe: 'statut a-valider' },
  validee: { libelle: 'Validée', classe: 'statut valide' },
} as const
