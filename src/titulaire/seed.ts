import { decalerJours, estDimanche } from '../domain/dates'
import { formaterNombre } from '../domain/format'
import { LIBELLES_MOYENS, MOYENS, type Cloture, type DateJour, type MoyenPaiement, type Montants } from '../domain/types'
import { ecrire, lire } from '../storage/localStore'
import { listerClotures, nouvelleCloture, remplacerClotures } from '../storage/closuresStore'
import { remplacerCorrections, type Correction } from './correctionsStore'
import { ecrireVentes, lireVentes, type VentesParJour } from './ventesStore'

export const NB_JOURNEES = 60
const GRAINE = 20261126

type Aleatoire = () => number

/** PRNG déterministe (mulberry32) : mêmes données à chaque génération. */
function mulberry32(graine: number): Aleatoire {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hacher(texte: string): number {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619)
  return h >>> 0
}

const entre = (r: Aleatoire, min: number, max: number) => min + Math.floor(r() * (max - min + 1))
// Les prix en officine sont des multiples de 5 FCFA.
const arrondir5 = (n: number) => Math.round(n / 5) * 5
function choisir<T>(r: Aleatoire, liste: readonly T[]): T {
  return liste[Math.floor(r() * liste.length)]
}

/**
 * Ventes simulées (part payée par le client) pour une date : toujours les mêmes pour une date donnée.
 * Ordres de grandeur d'une officine de quartier à Dakar : les espèces dominent, Wave suit,
 * Orange Money est plus rare, la carte est marginale et souvent nulle. Le samedi est plus calme.
 */
export function ventesSimulees(date: DateJour): Montants {
  const r = mulberry32(hacher(date))
  const [a, m, j] = date.split('-').map(Number)
  const facteur = new Date(a, m - 1, j).getDay() === 6 ? 0.7 : 1
  const montant = (min: number, max: number) => arrondir5(entre(r, min, max) * facteur)
  return {
    especes: montant(320_000, 620_000),
    wave: montant(160_000, 360_000),
    orange_money: montant(45_000, 140_000),
    carte: r() < 0.35 ? 0 : montant(8_000, 55_000),
  }
}

/** Écarts typiques : erreurs de monnaie (25 à 500), billet manquant, erreur de classement. */
const MONTANTS_ECART = [25, 50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000]

type Scenario = 'aucun' | 'manque' | 'excedent' | 'compensation' | 'multiple'

const REPARTITION: [Scenario, number][] = [
  ['aucun', 22],
  ['manque', 11],
  ['excedent', 6],
  ['compensation', 5],
  ['multiple', 6],
]

function appliquerScenario(r: Aleatoire, scenario: Scenario, attendu: Montants): Montants {
  const encaisse = { ...attendu }
  const nonNuls = MOYENS.filter((m) => attendu[m] > 0)
  const retirer = (m: MoyenPaiement) => {
    encaisse[m] -= Math.min(choisir(r, MONTANTS_ECART), attendu[m])
  }
  switch (scenario) {
    case 'aucun':
      break
    case 'manque':
      retirer(choisir(r, nonNuls))
      break
    case 'excedent':
      encaisse[choisir(r, MOYENS)] += choisir(r, MONTANTS_ECART)
      break
    case 'compensation': {
      const de = choisir(r, nonNuls)
      const vers = choisir(r, MOYENS.filter((m) => m !== de))
      const montant = Math.min(choisir(r, MONTANTS_ECART), attendu[de])
      encaisse[de] -= montant
      encaisse[vers] += montant
      break
    }
    case 'multiple': {
      const melange = [...nonNuls].sort(() => r() - 0.5)
      for (const m of melange.slice(0, entre(r, 2, Math.min(3, melange.length)))) {
        if (r() < 0.5) retirer(m)
        else encaisse[m] += choisir(r, MONTANTS_ECART)
      }
      break
    }
  }
  return encaisse
}

interface JourneeEcrite {
  attendu: Montants
  /** Écarts finaux (après les éventuelles modifications). */
  ecarts: Partial<Montants>
  aValider: boolean
  /** Erreur de saisie corrigée par le titulaire après avoir été prévenu par le caissier (hors de l'app). */
  histoire?: { ecartsInitiaux: Partial<Montants>; motif: string }
}

/**
 * Les 10 dernières journées ouvrées, écrites à la main (de la plus récente à la plus ancienne).
 * Elles couvrent les situations réelles d'une officine et les exemples de la spec.
 */
export const JOURNEES_RECENTES: JourneeEcrite[] = [
  // Aucun écart.
  { attendu: { especes: 412_350, wave: 236_800, orange_money: 74_500, carte: 18_900 }, ecarts: {}, aValider: true },
  // Paiement Wave enregistré en espèces : les écarts se compensent (critère 3).
  { attendu: { especes: 538_600, wave: 301_250, orange_money: 96_400, carte: 0 }, ecarts: { especes: -2_000, wave: 2_000 }, aValider: true },
  // Erreur de rendu de monnaie.
  { attendu: { especes: 467_275, wave: 254_100, orange_money: 88_750, carte: 32_500 }, ecarts: { especes: -500 }, aValider: true },
  // Manque de 2 000 en espèces (même écart que le critère 2).
  { attendu: { especes: 452_000, wave: 218_450, orange_money: 61_300, carte: 12_000 }, ecarts: { especes: -2_000 }, aValider: true },
  // Client ayant payé deux fois par Orange Money.
  { attendu: { especes: 389_900, wave: 276_350, orange_money: 102_800, carte: 0 }, ecarts: { orange_money: 1_500 }, aValider: false },
  // Billet de 5 000 manquant, et une vente Wave saisie en espèces.
  { attendu: { especes: 571_425, wave: 332_700, orange_money: 79_150, carte: 41_600 }, ecarts: { especes: -5_000, wave: 3_000 }, aValider: false },
  // Samedi, aucun écart.
  { attendu: { especes: 298_150, wave: 171_900, orange_money: 52_400, carte: 9_800 }, ecarts: {}, aValider: false },
  // Paiement Wave affiché par le client mais jamais reçu.
  { attendu: { especes: 503_800, wave: 289_600, orange_money: 117_250, carte: 26_300 }, ecarts: { wave: -10_000 }, aValider: false },
  // Paiement Wave saisi en carte par erreur, corrigé par le titulaire ; plus aucun écart.
  {
    attendu: { especes: 436_700, wave: 243_050, orange_money: 68_900, carte: 0 },
    ecarts: {},
    aValider: false,
    histoire: {
      ecartsInitiaux: { wave: -5_000, carte: 5_000 },
      motif: 'Paiement Wave de 5 000 saisi en carte, signalé par le caissier.',
    },
  },
  // Petite erreur de monnaie.
  { attendu: { especes: 481_175, wave: 265_400, orange_money: 93_600, carte: 15_750 }, ecarts: { especes: -25 }, aValider: false },
]

/** Les `n` derniers jours ouvrés avant `aujourdhui` (la pharmacie est fermée le dimanche), du plus ancien au plus récent. */
export function joursOuvresAvant(aujourdhui: DateJour, n: number): DateJour[] {
  const jours: DateJour[] = []
  for (let d = decalerJours(aujourdhui, -1); jours.length < n; d = decalerJours(d, -1)) {
    if (!estDimanche(d)) jours.push(d)
  }
  return jours.reverse()
}

function horodatage(date: DateJour, joursApres: number, heureMin: number, heureMax: number, r: Aleatoire): string {
  const [a, m, j] = decalerJours(date, joursApres).split('-').map(Number)
  return new Date(a, m - 1, j, entre(r, heureMin, heureMax), entre(r, 0, 59)).toISOString()
}

export interface JeuDeDonnees {
  clotures: Cloture[]
  ventes: VentesParJour
  corrections: Correction[]
}

/**
 * Exemple de correction exceptionnelle : sur la plus récente journée générée et validée dont deux écarts
 * se compensent (un paiement enregistré sur le mauvais moyen), le titulaire ajoute deux lignes inverses.
 */
function correctionsDemo(clotures: Cloture[], ventes: VentesParJour, nbGeneres: number): Correction[] {
  for (let i = nbGeneres - 1; i >= 0; i--) {
    const c = clotures[i]
    if (!c.valideeLe) continue
    const ecarts = MOYENS.map((m) => [m, c.encaisse[m] - ventes[c.date][m]] as const).filter(([, e]) => e !== 0)
    if (ecarts.length !== 2 || ecarts[0][1] + ecarts[1][1] !== 0) continue
    const [[enTrop, excedent], [enMoins]] = ecarts[0][1] > 0 ? ecarts : [ecarts[1], ecarts[0]]
    const nom = (m: MoyenPaiement) => (m === 'wave' || m === 'orange_money' ? LIBELLES_MOYENS[m] : LIBELLES_MOYENS[m].toLowerCase())
    const motif = `Paiement ${nom(enMoins)} de ${formaterNombre(excedent)} FCFA enregistré en ${nom(enTrop)}, signalé par le caissier.`
    const [a, mo, j] = decalerJours(c.date, 3).split('-').map(Number)
    const le = new Date(a, mo - 1, j, 10, 15).toISOString()
    const le2 = new Date(a, mo - 1, j, 10, 16).toISOString()
    return [
      { id: `${c.date}-demo-1`, date: c.date, moyen: enMoins, montant: excedent, motif, le },
      { id: `${c.date}-demo-2`, date: c.date, moyen: enTrop, montant: -excedent, motif, le: le2 },
    ]
  }
  return []
}

/**
 * Génère 60 journées ouvrées avant aujourd'hui. Aujourd'hui reste libre pour la saisie du caissier.
 * Les 10 plus récentes sont écrites à la main ; les 4 plus récentes et une plus ancienne sont à valider.
 */
export function genererJeuDeDonnees(aujourdhui: DateJour, graine = GRAINE): JeuDeDonnees {
  const r = mulberry32(graine)
  const scenarios = REPARTITION.flatMap(([s, n]) => Array<Scenario>(n).fill(s))
  for (let i = scenarios.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1))
    ;[scenarios[i], scenarios[k]] = [scenarios[k], scenarios[i]]
  }

  const jours = joursOuvresAvant(aujourdhui, NB_JOURNEES)
  const nbGeneres = NB_JOURNEES - JOURNEES_RECENTES.length
  const clotures: Cloture[] = []
  const ventes: VentesParJour = {}
  jours.forEach((date, i) => {
    let attendu: Montants
    let encaisse: Montants
    let aValider: boolean
    let ecrite: JourneeEcrite | undefined
    if (i < nbGeneres) {
      attendu = ventesSimulees(date)
      encaisse = appliquerScenario(r, scenarios[i], attendu)
      aValider = i === nbGeneres - 6
    } else {
      ecrite = JOURNEES_RECENTES[NB_JOURNEES - 1 - i]
      attendu = { ...ecrite.attendu }
      encaisse = { ...attendu }
      for (const m of MOYENS) encaisse[m] += ecrite.ecarts[m] ?? 0
      aValider = ecrite.aValider
    }
    // Le titulaire traite les clôtures le lendemain matin (le lundi pour une clôture du samedi).
    const lendemain = estDimanche(decalerJours(date, 1)) ? 2 : 1
    const histoire = ecrite?.histoire
    let cloture: Cloture
    if (histoire) {
      const initial = { ...attendu }
      for (const m of MOYENS) initial[m] += histoire.ecartsInitiaux[m] ?? 0
      cloture = nouvelleCloture(date, initial, horodatage(date, 0, 19, 21, r))
      const le = horodatage(date, lendemain, 8, 8, r)
      cloture = {
        ...cloture,
        encaisse,
        historique: [
          ...cloture.historique,
          { type: 'modification', le, par: 'titulaire', avant: initial, apres: encaisse, motif: histoire.motif, reouverture: false },
        ],
      }
    } else {
      cloture = nouvelleCloture(date, encaisse, horodatage(date, 0, 19, 21, r))
    }
    if (!aValider) {
      const le = horodatage(date, lendemain, histoire ? 14 : 8, histoire ? 16 : 10, r)
      cloture = { ...cloture, valideeLe: le, historique: [...cloture.historique, { type: 'validation', le, par: 'titulaire' }] }
    }
    clotures.push(cloture)
    ventes[date] = attendu
  })
  return { clotures, ventes, corrections: correctionsDemo(clotures, ventes, nbGeneres) }
}

const CLE_INITIALISATION = 'demo-initialisee:v5'

/**
 * Charge les données de démo au premier lancement, puis s'assure que chaque clôture
 * (dont celle du jour, soumise par le caissier) a ses ventes du système.
 */
export function initialiserDonneesDemo(aujourdhui: DateJour): void {
  const dejaFait = lire(CLE_INITIALISATION, false, (v): v is boolean => typeof v === 'boolean')
  if (!dejaFait) {
    const jeu = genererJeuDeDonnees(aujourdhui)
    // Les jeux de démo précédents sont remplacés ; seule une clôture saisie aujourd'hui est conservée.
    const duJour = listerClotures().filter((c) => c.date === aujourdhui)
    remplacerClotures([...jeu.clotures, ...duJour])
    ecrireVentes(jeu.ventes)
    remplacerCorrections(jeu.corrections)
    ecrire(CLE_INITIALISATION, true)
  }

  const ventes = lireVentes()
  let manquantes = false
  for (const c of listerClotures()) {
    if (!ventes[c.date]) {
      ventes[c.date] = ventesSimulees(c.date)
      manquantes = true
    }
  }
  if (manquantes) ecrireVentes(ventes)
}
