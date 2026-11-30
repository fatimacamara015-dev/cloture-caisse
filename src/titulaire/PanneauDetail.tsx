import { useEffect, useRef, useState } from 'react'
import { formaterDateHeure, formaterJour } from '../domain/dates'
import { ecartNet, natureEcart } from '../domain/ecarts'
import { formaterEcart, formaterFCFA, formaterNombre } from '../domain/format'
import { LIBELLES_MOYENS, MOYENS, type Montants, type MoyenPaiement } from '../domain/types'
import FormulaireCorrection from './FormulaireCorrection'
import FormulaireModification from './FormulaireModification'
import type { Journee, Voisines } from './historique'
import InfoBulle from './InfoBulle'
import HistoriqueModifications from './HistoriqueModifications'
import { BADGES, EXPLICATION_TOTAL, STATUTS } from './libelles'

interface Props {
  journee: Journee
  voisines: Voisines
  onValider: () => void
  onValiderEtSuivante: () => void
  onAller: (date: string) => void
  onFermer: () => void
  /** Renvoient un message d'erreur, ou null si l'action a réussi. */
  onModifier: (montants: Montants, motif: string) => string | null
  onCorriger: (moyen: MoyenPaiement, montant: number, motif: string) => string | null
}

type Mode = 'consultation' | 'modification' | 'correction'

const somme = (valeurs: number[]) => valeurs.reduce((s, v) => s + v, 0)

export default function PanneauDetail({ journee, voisines, onValider, onValiderEtSuivante, onAller, onFermer, onModifier, onCorriger }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogue = ref.current
    if (dialogue && !dialogue.open) dialogue.showModal()
    return () => dialogue?.close()
  }, [])

  const { cloture, attendu, ecarts, ecartsOrigine, type, total, statut, modifiee, corrigee, corrections, totalCorrections } = journee
  const net = ecartNet(ecarts)
  // Le mode (consultation, modification ou correction) revient à « consultation » quand on change de clôture.
  const [etatMode, setEtatMode] = useState<{ date: string; mode: Mode }>({ date: cloture.date, mode: 'consultation' })
  const mode = etatMode.date === cloture.date ? etatMode.mode : 'consultation'
  const changerMode = (m: Mode) => setEtatMode({ date: cloture.date, mode: m })
  const reouverture = statut === 'validee'

  return (
    <dialog
      ref={ref}
      className="panneau"
      aria-labelledby="panneau-titre"
      onCancel={(e) => {
        e.preventDefault()
        onFermer()
      }}
      onClick={(e) => {
        // Clic sur le fond (hors du contenu) : fermeture.
        if (e.target === e.currentTarget) onFermer()
      }}
      onKeyDown={(e) => {
        // Flèches gauche / droite : clôture précédente / suivante (sauf dans un champ).
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return
        if (e.key === 'ArrowLeft' && voisines.precedente) onAller(voisines.precedente)
        if (e.key === 'ArrowRight' && voisines.suivante) onAller(voisines.suivante)
      }}
    >
      <div className="panneau-contenu">
        <header className="panneau-entete">
          <h3 id="panneau-titre">Clôture du {formaterJour(cloture.date)}</h3>
          <button type="button" className="fermer" aria-label="Fermer" onClick={onFermer}>
            ✕
          </button>
        </header>

        <p className="panneau-etiquettes">
          <span className={STATUTS[statut].classe}>{STATUTS[statut].libelle}</span>
          {type === 'aucun' ? (
            <span className="sans-ecart">Aucun écart</span>
          ) : (
            <span className={`badge ${type}`}>{BADGES[type]}</span>
          )}
          {modifiee && <span className="badge modifiee">Modifiée</span>}
          {corrigee && <span className="badge corrigee">Corrigée</span>}
        </p>


        <div className="tableau-defilant">
          <table className="detail">
            <caption>Montants en FCFA</caption>
            <thead>
              <tr>
                <th>Moyen</th>
                <th className="nombre">Attendu</th>
                <th className="nombre">Encaissé</th>
                {corrigee && <th className="nombre">Correction</th>}
                <th className="nombre">Écart</th>
              </tr>
            </thead>
            <tbody>
              {MOYENS.map((m) => {
                const nature = natureEcart(ecarts[m])
                return (
                  <tr key={m} className={nature ?? undefined}>
                    <th scope="row">{LIBELLES_MOYENS[m]}</th>
                    <td className="nombre">{formaterNombre(attendu[m])}</td>
                    <td className="nombre">{formaterNombre(cloture.encaisse[m])}</td>
                    {corrigee && (
                      <td className="nombre correction">{totalCorrections[m] === 0 ? <span className="vide">–</span> : formaterEcart(totalCorrections[m], false)}</td>
                    )}
                    <td className="nombre ecart">
                      {nature ? formaterEcart(ecarts[m], false) : '–'}
                      {nature && <span className="nature">{nature === 'manque' ? 'manque' : 'excédent'}</span>}
                      {totalCorrections[m] !== 0 && (
                        <span className="mention-corrige">
                          corrigé (origine {ecartsOrigine[m] === 0 ? '0' : formaterEcart(ecartsOrigine[m], false)})
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="nombre">{formaterNombre(somme(MOYENS.map((m) => attendu[m])))}</td>
                <td className="nombre">{formaterNombre(somme(MOYENS.map((m) => cloture.encaisse[m])))}</td>
                {corrigee && (
                  <td className="nombre">{formaterEcart(somme(MOYENS.map((m) => totalCorrections[m])), false) || '0'}</td>
                )}
                <td className="nombre">{net === 0 ? '0' : formaterEcart(net, false)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="total-ecarts">
          Total des écarts <InfoBulle texte={EXPLICATION_TOTAL} /> :{' '}
          <strong>{total === 0 ? '–' : formaterFCFA(total)}</strong>
          {corrigee && <span className="mention-corrige"> (corrigé)</span>}
        </p>

        <p className="horodatages">Soumise le {formaterDateHeure(cloture.soumiseLe)}</p>

        {mode === 'modification' && (
          <FormulaireModification
            encaisse={cloture.encaisse}
            attendu={attendu}
            reouverture={reouverture}
            onAnnuler={() => changerMode('consultation')}
            onEnregistrer={(montants, motif) => {
              const erreur = onModifier(montants, motif)
              if (!erreur) changerMode('consultation')
              return erreur
            }}
          />
        )}

        {mode === 'correction' && (
          <FormulaireCorrection
            ecarts={ecarts}
            onAnnuler={() => changerMode('consultation')}
            onAjouter={(moyen, montant, motif) => {
              const erreur = onCorriger(moyen, montant, motif)
              if (!erreur) changerMode('consultation')
              return erreur
            }}
          />
        )}

        {mode === 'consultation' && (
          <>
            {statut === 'a_valider' && (
              <div className="actions-validation">
                <button type="button" className="principal" onClick={onValider}>
                  Valider la journée
                </button>
                {voisines.suivanteAValider && (
                  <button type="button" className="secondaire" onClick={onValiderEtSuivante}>
                    Valider et ouvrir la suivante à valider
                  </button>
                )}
              </div>
            )}
            {statut === 'validee' && (
              <div className="validee-bloc">
                <p className="validee-le" role="status">
                  Validée le {formaterDateHeure(cloture.valideeLe!)}.
                </p>
                {voisines.suivanteAValider && (
                  <button type="button" className="secondaire" onClick={() => onAller(voisines.suivanteAValider!)}>
                    Ouvrir la suivante à valider
                  </button>
                )}
              </div>
            )}
            <div className="actions-correction">
              <button type="button" className="secondaire" onClick={() => changerMode('modification')}>
                Modifier les montants
              </button>
              <button type="button" className="secondaire" onClick={() => changerMode('correction')}>
                Ajouter une correction
              </button>
            </div>
            <p className="aide petit-texte">
              « Modifier les montants » change la clôture{statut === 'validee' ? ' et la rouvre (« à valider »)' : ''}. « Ajouter une correction » laisse la
              clôture d’origine intacte et la journée garde son statut. Tout est tracé dans l’historique.
            </p>
          </>
        )}

        <HistoriqueModifications historique={cloture.historique} corrections={corrections} />

        {voisines.total > 1 && voisines.position > 0 && (
          <nav className="navigation-cloture" aria-label="Navigation entre les clôtures">
            <button type="button" className="secondaire" disabled={!voisines.precedente} onClick={() => voisines.precedente && onAller(voisines.precedente)}>
              ← Précédente
            </button>
            <span>
              {voisines.position} / {voisines.total}
            </span>
            <button type="button" className="secondaire" disabled={!voisines.suivante} onClick={() => voisines.suivante && onAller(voisines.suivante)}>
              Suivante →
            </button>
          </nav>
        )}
      </div>
    </dialog>
  )
}
