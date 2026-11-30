import { useState, type FormEvent } from 'react'
import { natureEcart } from '../domain/ecarts'
import { formaterEcart, formaterNombre } from '../domain/format'
import { parseMontant } from '../domain/montant'
import { messageErreur, nettoyerFrappe, validerSaisie, type Erreurs, type Saisie } from '../domain/saisie'
import { LIBELLES_MOYENS, memesMontants, MOYENS, type Montants, type MoyenPaiement } from '../domain/types'

const enTexte = (n: number) => formaterNombre(n).replace(/ | /g, ' ')

interface Props {
  encaisse: Montants
  attendu: Montants
  reouverture: boolean
  onEnregistrer: (montants: Montants, motif: string) => string | null
  onAnnuler: () => void
}

/** Le titulaire corrige lui-même les montants encaissés, avec un motif obligatoire. */
export default function FormulaireModification({ encaisse, attendu, reouverture, onEnregistrer, onAnnuler }: Props) {
  const [saisie, setSaisie] = useState<Saisie>(() => Object.fromEntries(MOYENS.map((m) => [m, enTexte(encaisse[m])])) as Saisie)
  const [motif, setMotif] = useState('')
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const [erreurMotif, setErreurMotif] = useState<string | null>(null)
  const [erreurGenerale, setErreurGenerale] = useState<string | null>(null)

  function changer(m: MoyenPaiement, brut: string) {
    const valeur = nettoyerFrappe(brut)
    setSaisie((s) => ({ ...s, [m]: valeur }))
    if (erreurs[m] && parseMontant(valeur).ok) setErreurs((e) => ({ ...e, [m]: undefined }))
  }

  function enregistrer(e: FormEvent) {
    e.preventDefault()
    const r = validerSaisie(saisie)
    const motifOk = motif.trim().length >= 3
    setErreurs(r.ok ? {} : r.erreurs)
    setErreurMotif(motifOk ? null : 'Indiquez le motif de la modification (3 caractères minimum).')
    if (!r.ok || !motifOk) return
    if (memesMontants(r.montants, encaisse)) {
      setErreurGenerale('Aucun montant n’a changé.')
      return
    }
    setErreurGenerale(onEnregistrer(r.montants, motif))
  }

  return (
    <form className="formulaire-titulaire" noValidate onSubmit={enregistrer}>
      <h4>Modifier les montants encaissés</h4>
      {reouverture && <p className="aide">Cette clôture est validée : la modifier la fera repasser « à valider ».</p>}
      <div className="grille-modification">
        {MOYENS.map((m) => {
          const r = parseMontant(saisie[m])
          const ecart = r.ok ? r.valeur - attendu[m] : null
          const nature = ecart === null ? null : natureEcart(ecart)
          const message = messageErreur(erreurs[m])
          return (
            <div key={m} className={message ? 'ligne-modification en-erreur' : 'ligne-modification'}>
              <label htmlFor={`modif-${m}`}>{LIBELLES_MOYENS[m]}</label>
              <span className="attendu-rappel">attendu {formaterNombre(attendu[m])}</span>
              <input
                id={`modif-${m}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={saisie[m]}
                onChange={(e) => changer(m, e.target.value)}
                aria-invalid={message ? true : undefined}
                aria-describedby={message ? `modif-erreur-${m}` : undefined}
              />
              <span className={`apercu-ecart ${nature ?? ''}`}>{ecart === null ? '' : ecart === 0 ? '–' : formaterEcart(ecart, false)}</span>
              {message && (
                <span className="message-erreur" id={`modif-erreur-${m}`}>
                  {message}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <label className="libelle-motif" htmlFor="modif-motif">
        Motif (obligatoire)
      </label>
      <textarea
        id="modif-motif"
        rows={2}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
        placeholder="Ex. : paiement Wave saisi en espèces, vu avec le caissier."
        aria-invalid={erreurMotif ? true : undefined}
        aria-describedby={erreurMotif ? 'modif-motif-erreur' : undefined}
      />
      {erreurMotif && (
        <span className="message-erreur" id="modif-motif-erreur">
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
          Enregistrer la modification
        </button>
      </div>
    </form>
  )
}
