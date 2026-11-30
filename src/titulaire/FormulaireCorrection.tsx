import { useState, type FormEvent } from 'react'
import { natureEcart } from '../domain/ecarts'
import { formaterEcart } from '../domain/format'
import { MESSAGES_ERREUR_MONTANT, parseMontant } from '../domain/montant'
import { nettoyerFrappe } from '../domain/saisie'
import { LIBELLES_MOYENS, MOYENS, type Montants, type MoyenPaiement } from '../domain/types'

interface Props {
  /** Écarts corrigés actuels de la journée, pour l'aperçu. */
  ecarts: Montants
  onAjouter: (moyen: MoyenPaiement, montant: number, motif: string) => string | null
  onAnnuler: () => void
}

const apercu = (e: number) => (e === 0 ? '–' : formaterEcart(e))

/** Ligne de correction exceptionnelle : ne modifie pas la clôture d'origine ni le statut de la journée. */
export default function FormulaireCorrection({ ecarts, onAjouter, onAnnuler }: Props) {
  const [moyen, setMoyen] = useState<MoyenPaiement>('especes')
  const [sens, setSens] = useState<1 | -1>(1)
  const [montant, setMontant] = useState('')
  const [motif, setMotif] = useState('')
  const [erreurMontant, setErreurMontant] = useState<string | null>(null)
  const [erreurMotif, setErreurMotif] = useState<string | null>(null)
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null)

  const r = parseMontant(montant)
  const valeur = r.ok && r.valeur > 0 ? sens * r.valeur : null
  const apres = valeur === null ? null : ecarts[moyen] + valeur

  function ajouter(e: FormEvent) {
    e.preventDefault()
    const motifOk = motif.trim().length >= 3
    const errMontant = !r.ok
      ? r.erreur === 'vide'
        ? 'Saisissez le montant de la correction.'
        : r.erreur === 'negatif'
          ? 'Saisissez un montant positif et choisissez le sens « Retirer de l’encaissé ».'
          : MESSAGES_ERREUR_MONTANT[r.erreur]
      : r.valeur === 0
        ? 'Le montant doit être supérieur à 0.'
        : null
    setErreurMontant(errMontant)
    setErreurMotif(motifOk ? null : 'Indiquez le motif de la correction (3 caractères minimum).')
    if (errMontant || !motifOk || valeur === null) return
    setErreurGenerale(onAjouter(moyen, valeur, motif))
  }

  return (
    <form className="formulaire-titulaire" noValidate onSubmit={ajouter}>
      <h4>Ajouter une correction</h4>
      <p className="aide">La clôture d’origine n’est pas modifiée et la journée garde son statut. La correction compte dans les écarts, avec la mention « corrigé ».</p>
      <div className="ligne-correction">
        <div className="champ-correction">
          <label htmlFor="corr-moyen">Moyen de paiement</label>
          <select id="corr-moyen" value={moyen} onChange={(e) => setMoyen(e.target.value as MoyenPaiement)}>
            {MOYENS.map((m) => (
              <option key={m} value={m}>
                {LIBELLES_MOYENS[m]}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="champ-correction sens">
          <legend>Sens</legend>
          <label>
            <input type="radio" name="corr-sens" checked={sens === 1} onChange={() => setSens(1)} /> + Ajouter à l’encaissé
          </label>
          <label>
            <input type="radio" name="corr-sens" checked={sens === -1} onChange={() => setSens(-1)} /> − Retirer de l’encaissé
          </label>
        </fieldset>
        <div className="champ-correction">
          <label htmlFor="corr-montant">Montant (FCFA)</label>
          <input
            id="corr-montant"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={montant}
            onChange={(e) => {
              setMontant(nettoyerFrappe(e.target.value))
              setErreurMontant(null)
            }}
            aria-invalid={erreurMontant ? true : undefined}
            aria-describedby={erreurMontant ? 'corr-montant-erreur' : undefined}
          />
          {erreurMontant && (
            <span className="message-erreur" id="corr-montant-erreur">
              {erreurMontant}
            </span>
          )}
        </div>
      </div>
      <p className="apercu-correction" aria-live="polite">
        Écart {LIBELLES_MOYENS[moyen]} : <span className={natureEcart(ecarts[moyen]) ?? ''}>{apercu(ecarts[moyen])}</span>
        {apres !== null && (
          <>
            {' '}
            → <strong className={natureEcart(apres) ?? ''}>{apercu(apres)}</strong> (corrigé)
          </>
        )}
      </p>
      <label className="libelle-motif" htmlFor="corr-motif">
        Motif (obligatoire)
      </label>
      <textarea
        id="corr-motif"
        rows={2}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
        placeholder="Ex. : paiement Wave enregistré en espèces, signalé par le caissier."
        aria-invalid={erreurMotif ? true : undefined}
        aria-describedby={erreurMotif ? 'corr-motif-erreur' : undefined}
      />
      {erreurMotif && (
        <span className="message-erreur" id="corr-motif-erreur">
          {erreurMotif}
        </span>
      )}
      {erreurGenerale && (
        <p className="message-erreur" role="alert">
          {erreurGenerale}
        </p>
      )}
      <div className="actions-formulaire">
        <button type="button" className="secondaire" onClick={onAnnuler}>
          Annuler
        </button>
        <button type="submit" className="principal">
          Ajouter la correction
        </button>
      </div>
    </form>
  )
}
