import { useMemo, useState } from 'react'
import { dateDuJour, formaterJourCourt } from '../domain/dates'
import type { Montants, MoyenPaiement } from '../domain/types'
import { ActionImpossibleError, listerClotures, modifierCloture, validerCloture } from '../storage/closuresStore'
import { periodePrecedente } from './analyse'
import Analyse from './analyse/Analyse'
import BarreFiltres from './BarreFiltres'
import {
  aValiderHorsPeriode,
  anneesDisponibles,
  bornesPeriode,
  construireJournees,
  etatListe,
  filtrer,
  FILTRES_PAR_DEFAUT,
  resumer,
  trier,
  TRI_PAR_DEFAUT,
  type Filtres,
  type Periode,
  type Tri,
  voisines as calculerVoisines,
} from './historique'
import { ajouterCorrection, CorrectionInvalideError, lireCorrections } from './correctionsStore'
import PanneauDetail from './PanneauDetail'
import { initialiserDonneesDemo } from './seed'
import TableauHistorique from './TableauHistorique'
import VueEnsemble from './VueEnsemble'
import { lireVentes } from './ventesStore'

type Vue = 'liste' | 'analyse'

function libellePrecedente(periode: Periode, precedente: Periode, aujourdhui: string): string {
  if (periode.type === '7j') return 'les 7 jours précédents'
  if (periode.type === '30j') return 'les 30 jours précédents'
  if (precedente.type === 'annee') return String(precedente.annee)
  const b = bornesPeriode(precedente, aujourdhui)!
  return `la période du ${formaterJourCourt(b.du)} au ${formaterJourCourt(b.au)}`
}

function charger() {
  return construireJournees(listerClotures(), lireVentes(), lireCorrections())
}

export default function EspaceTitulaire() {
  const aujourdhui = dateDuJour()
  const [journees, setJournees] = useState(() => {
    initialiserDonneesDemo(aujourdhui)
    return charger()
  })
  const [filtres, setFiltres] = useState<Filtres>(FILTRES_PAR_DEFAUT)
  const [tri, setTri] = useState<Tri>(TRI_PAR_DEFAUT)
  const [selection, setSelection] = useState<string | null>(null)
  const [vue, setVue] = useState<Vue>('liste')

  const affichees = useMemo(() => trier(filtrer(journees, filtres, aujourdhui), tri), [journees, filtres, tri, aujourdhui])
  const resume = resumer(affichees)
  const horsPeriode = aValiderHorsPeriode(journees, filtres.periode, aujourdhui)
  const etat = etatListe(journees.length, affichees.length)
  const journeeOuverte = journees.find((j) => j.date === selection)
  const voisines = journeeOuverte ? calculerVoisines(affichees, journeeOuverte.date) : null
  const bornes = bornesPeriode(filtres.periode, aujourdhui)
  const libellePeriode = bornes ? `du ${formaterJourCourt(bornes.du)} au ${formaterJourCourt(bornes.au)}` : 'toute la période (dates personnalisées non appliquées)'
  // Comparaison avec la période précédente de même durée, mêmes autres filtres.
  const precedente = useMemo(() => periodePrecedente(filtres.periode, aujourdhui), [filtres.periode, aujourdhui])
  const journeesPrecedentes = useMemo(
    () => (precedente ? filtrer(journees, { ...filtres, periode: precedente }, aujourdhui) : []),
    [journees, filtres, precedente, aujourdhui],
  )

  function reinitialiser() {
    setFiltres(FILTRES_PAR_DEFAUT)
    setTri(TRI_PAR_DEFAUT)
  }

  function valider(date: string) {
    validerCloture(date)
    setJournees(charger())
  }

  /** Exécute une action du titulaire ; renvoie le message d'erreur à afficher, ou null. */
  function agir(action: () => void): string | null {
    try {
      action()
      setJournees(charger())
      return null
    } catch (err) {
      return err instanceof ActionImpossibleError || err instanceof CorrectionInvalideError ? err.message : 'L’enregistrement a échoué. Réessayez.'
    }
  }

  function validerEtSuivante(date: string, suivante: string | null) {
    valider(date)
    if (suivante) setSelection(suivante)
  }

  function afficherHorsPeriode() {
    const plusAncienne = horsPeriode.reduce((min, j) => (j.date < min ? j.date : min), aujourdhui)
    setFiltres({ ...FILTRES_PAR_DEFAUT, statut: 'a_valider', periode: { type: 'personnalisee', du: plusAncienne, au: aujourdhui } })
    setTri(TRI_PAR_DEFAUT)
  }

  if (etat === 'vide') {
    return (
      <section>
        <h2>Historique</h2>
        <p className="etat-vide">Aucune clôture pour l’instant.</p>
      </section>
    )
  }

  return (
    <section>
      <h2>Historique</h2>

      <BarreFiltres
        filtres={filtres}
        annees={anneesDisponibles(journees, aujourdhui)}
        aujourdhui={aujourdhui}
        onFiltres={setFiltres}
        onReinitialiser={reinitialiser}
      />

      {horsPeriode.length > 0 && (
        <p className="avertissement" role="status">
          {horsPeriode.length === 1
            ? '1 clôture à valider est en dehors de la période affichée.'
            : `${horsPeriode.length} clôtures à valider sont en dehors de la période affichée.`}{' '}
          <button type="button" className="lien" onClick={afficherHorsPeriode}>
            Les afficher
          </button>
        </p>
      )}

      <div className="onglets" role="tablist" aria-label="Affichage">
        {(
          [
            ['liste', 'Liste des clôtures'],
            ['analyse', 'Analyse'],
          ] as const
        ).map(([v, libelle]) => (
          <button
            key={v}
            type="button"
            role="tab"
            id={`onglet-${v}`}
            aria-selected={vue === v}
            aria-controls="panneau-vue"
            className={vue === v ? 'onglet actif' : 'onglet'}
            onClick={() => setVue(v)}
          >
            {libelle}
          </button>
        ))}
      </div>

      <div id="panneau-vue" role="tabpanel" aria-labelledby={`onglet-${vue}`}>
      {etat === 'aucun_resultat' ? (
        <div className="etat-vide">
          <p>Aucune journée ne correspond à ces filtres.</p>
          <button type="button" className="secondaire" onClick={reinitialiser}>
            Réinitialiser les filtres
          </button>
        </div>
      ) : vue === 'analyse' ? (
        <Analyse
          journees={affichees}
          precedentes={journeesPrecedentes}
          libellePrecedente={precedente ? libellePrecedente(filtres.periode, precedente, aujourdhui) : null}
          libellePeriode={libellePeriode}
          onOuvrir={setSelection}
          onFiltrerMoyen={(moyen) => {
            setFiltres({ ...filtres, moyens: [moyen], ecart: 'tous' })
            setVue('liste')
          }}
        />
      ) : (
        <>
          <VueEnsemble resume={resume} />
          <div className="barre-tableau">
            <span className="nb-resultats">
              {affichees.length} {affichees.length > 1 ? 'clôtures' : 'clôture'}
            </span>
            <label className="tri">
              Trier par
              <select id="f-tri" value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
                <option value="a_valider">À valider d’abord</option>
                <option value="date">Date (récente d’abord)</option>
                <option value="total">Total des écarts (plus grand d’abord)</option>
              </select>
            </label>
          </div>
          <TableauHistorique journees={affichees} onOuvrir={setSelection} />
        </>
      )}
      </div>

      {journeeOuverte && (
        <PanneauDetail
          journee={journeeOuverte}
          voisines={voisines!}
          onValider={() => valider(journeeOuverte.date)}
          onValiderEtSuivante={() => validerEtSuivante(journeeOuverte.date, voisines!.suivanteAValider)}
          onAller={setSelection}
          onFermer={() => setSelection(null)}
          onModifier={(montants: Montants, motif: string) => agir(() => modifierCloture(journeeOuverte.date, montants, motif))}
          onCorriger={(moyen: MoyenPaiement, montant: number, motif: string) =>
            agir(() => ajouterCorrection(journeeOuverte.date, moyen, montant, motif))
          }
        />
      )}
    </section>
  )
}
