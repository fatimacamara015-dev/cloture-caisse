import { useRef, useState, type FormEvent } from 'react'
import { dateDuJour, formaterDateHeure, formaterJour } from '../domain/dates'
import { formaterFCFA, formaterNombre } from '../domain/format'
import { parseMontant } from '../domain/montant'
import { LIBELLES_MOYENS, MOYENS, type MoyenPaiement, type Montants } from '../domain/types'
import { ClotureDejaSoumiseError, soumettreCloture, trouverCloture } from '../storage/closuresStore'
import { Coche } from '../ui/Icones'
import IconeMoyen from '../ui/IconeMoyen'
import { messageErreur, nettoyerFrappe, SAISIE_VIDE, validerSaisie, type Erreurs, type Saisie } from '../domain/saisie'

// L'espace caissier n'importe rien qui touche aux ventes du système ni aux écarts (règle de lint).

type Etape = 'saisie' | 'recapitulatif' | 'envoyee' | 'deja_envoyee'

const AIDES: Partial<Record<MoyenPaiement, string>> = {
  especes: 'Hors fond de caisse.',
}

export default function EspaceCaissier() {
  // Date fixée à l'ouverture : une clôture terminée après minuit reste celle de la journée commencée.
  const [jour] = useState(dateDuJour)
  const [etape, setEtape] = useState<Etape>(() => (trouverCloture(jour) ? 'deja_envoyee' : 'saisie'))
  // Heure d'envoi de sa propre clôture (jamais les ventes du système).
  const [envoyeeLe, setEnvoyeeLe] = useState<string | null>(() => trouverCloture(jour)?.soumiseLe ?? null)
  const [saisie, setSaisie] = useState<Saisie>(SAISIE_VIDE)
  const [erreurs, setErreurs] = useState<Erreurs>({})
  const [montants, setMontants] = useState<Montants | null>(null)
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null)
  const champs = useRef<Partial<Record<MoyenPaiement, HTMLInputElement | null>>>({})

  function changer(m: MoyenPaiement, brut: string) {
    const valeur = nettoyerFrappe(brut)
    setSaisie((s) => ({ ...s, [m]: valeur }))
    // Une erreur déjà affichée disparaît dès que le champ devient valide.
    if (erreurs[m] && parseMontant(valeur).ok) setErreurs((e) => ({ ...e, [m]: undefined }))
  }

  // En quittant un champ, on remet seulement en forme un montant valide. Les erreurs ne s'affichent
  // qu'à la vérification : un message qui apparaîtrait ici décalerait le bouton sous le doigt.
  function quitterChamp(m: MoyenPaiement) {
    const r = parseMontant(saisie[m])
    if (r.ok) setSaisie((s) => ({ ...s, [m]: formaterNombre(r.valeur).replace(/ | /g, ' ') }))
  }

  function verifier(e: FormEvent) {
    e.preventDefault()
    const r = validerSaisie(saisie)
    if (!r.ok) {
      setErreurs(r.erreurs)
      const premier = MOYENS.find((m) => r.erreurs[m])
      if (premier) champs.current[premier]?.focus()
      return
    }
    setErreurs({})
    setMontants(r.montants)
    setEtape('recapitulatif')
  }

  function envoyer() {
    if (!montants) return
    try {
      const cloture = soumettreCloture(jour, montants)
      setEnvoyeeLe(cloture.soumiseLe)
      setEtape('envoyee')
    } catch (err) {
      if (err instanceof ClotureDejaSoumiseError) {
        setEnvoyeeLe(trouverCloture(jour)?.soumiseLe ?? null)
        setEtape('deja_envoyee')
      }
      else setErreurEnvoi('La clôture n’a pas pu être enregistrée. Réessayez, ou prévenez le titulaire.')
    }
  }

  const titre = (
    <h2>
      Clôture du jour <span className="date-titre">{formaterJour(jour)}</span>
    </h2>
  )

  if (etape === 'envoyee' || etape === 'deja_envoyee') {
    return (
      <section className="caissier">
        {titre}
        <div className="confirmation" role="status">
          <Coche />
          <p className="confirmation-titre">
            {etape === 'envoyee' ? 'Clôture envoyée au titulaire.' : 'La clôture du jour a déjà été envoyée.'}
          </p>
          {envoyeeLe && <p className="confirmation-heure">Envoyée le {formaterDateHeure(envoyeeLe)}</p>}
          <p className="aide">Aucune nouvelle saisie n’est possible aujourd’hui. En cas d’erreur, prévenez le titulaire.</p>
        </div>
      </section>
    )
  }

  if (etape === 'recapitulatif' && montants) {
    const total = MOYENS.reduce((s, m) => s + montants[m], 0)
    return (
      <section className="caissier">
        {titre}
        <h3>Vérifiez vos montants avant l’envoi</h3>
        <p className="aide">Une fois envoyée, vous ne pourrez plus la modifier. En cas d’erreur, prévenez le titulaire.</p>
        <dl className="recapitulatif">
          {MOYENS.map((m) => (
            <div key={m}>
              <dt>
                <IconeMoyen moyen={m} />
                {LIBELLES_MOYENS[m]}
              </dt>
              <dd>{formaterFCFA(montants[m])}</dd>
            </div>
          ))}
          <div className="total">
            <dt>Total encaissé</dt>
            <dd>{formaterFCFA(total)}</dd>
          </div>
        </dl>
        {erreurEnvoi && (
          <p className="erreur" role="alert">
            {erreurEnvoi}
          </p>
        )}
        <div className="actions">
          <button type="button" className="secondaire" onClick={() => setEtape('saisie')}>
            Corriger
          </button>
          <button type="button" className="principal" onClick={envoyer}>
            Confirmer l’envoi
          </button>
        </div>
      </section>
    )
  }

  const remplis = MOYENS.filter((m) => parseMontant(saisie[m]).ok).length

  return (
    <section className="caissier">
      {titre}
      <p className="aide">Saisissez ce que vous avez encaissé aujourd’hui, en FCFA. Mettez 0 si rien n’a été encaissé.</p>
      <div className="progression" aria-live="polite">
        <span>
          {remplis === MOYENS.length ? 'Les 4 champs sont remplis.' : `${remplis} champ${remplis > 1 ? 's' : ''} rempli${remplis > 1 ? 's' : ''} sur ${MOYENS.length}`}
        </span>
        <span className="progression-barre" aria-hidden="true">
          <span style={{ width: `${(remplis / MOYENS.length) * 100}%` }} />
        </span>
      </div>
      <form noValidate onSubmit={verifier} className="formulaire-saisie">
        {MOYENS.map((m) => {
          const message = messageErreur(erreurs[m])
          const aide = AIDES[m]
          return (
            <div key={m} className={message ? 'champ-montant en-erreur' : 'champ-montant'}>
              <label htmlFor={`montant-${m}`}>
                <IconeMoyen moyen={m} />
                {LIBELLES_MOYENS[m]}
              </label>
              {aide && (
                <span className="aide-champ" id={`aide-${m}`}>
                  {aide}
                </span>
              )}
              <div className="saisie-unite">
                <input
                  id={`montant-${m}`}
                  ref={(el) => {
                    champs.current[m] = el
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={saisie[m]}
                  onChange={(e) => changer(m, e.target.value)}
                  onBlur={() => quitterChamp(m)}
                  aria-invalid={message ? true : undefined}
                  aria-describedby={[aide && `aide-${m}`, message && `erreur-${m}`].filter(Boolean).join(' ') || undefined}
                />
                <span className="unite">FCFA</span>
              </div>
              {message && (
                <span className="message-erreur" id={`erreur-${m}`}>
                  {message}
                </span>
              )}
            </div>
          )
        })}
        <button type="submit" className="principal">
          Vérifier avant l’envoi
        </button>
      </form>
    </section>
  )
}
