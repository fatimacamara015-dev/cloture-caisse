import { formaterJour } from '../domain/dates'
import { natureEcart } from '../domain/ecarts'
import { formaterEcart, formaterFCFA } from '../domain/format'
import { LIBELLES_MOYENS, MOYENS } from '../domain/types'
import type { Journee } from './historique'
import InfoBulle from './InfoBulle'
import { BADGES, EXPLICATION_TOTAL, STATUTS } from './libelles'

interface Props {
  journees: Journee[]
  onOuvrir: (date: string) => void
}

export default function TableauHistorique({ journees, onOuvrir }: Props) {
  return (
    <>
    <p className="indice-defilement">Faites glisser le tableau pour voir les écarts par moyen de paiement →</p>
    <div className="tableau-defilant">
      <table className="historique">
        <thead>
          <tr>
            <th className="col-date">Date</th>
            <th>Statut</th>
            <th>Type d’écart</th>
            <th className="nombre">
              Total des écarts <InfoBulle texte={EXPLICATION_TOTAL} />
            </th>
            {MOYENS.map((m) => (
              <th key={m} className="nombre">
                {LIBELLES_MOYENS[m]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {journees.map((j) => (
            <tr key={j.date} className={j.aValider ? 'cliquable a-valider' : 'cliquable'} onClick={() => onOuvrir(j.date)}>
              <td className="col-date">
                <button
                  type="button"
                  className="ouvrir"
                  aria-label={`Ouvrir la clôture du ${formaterJour(j.date)}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onOuvrir(j.date)
                  }}
                >
                  <span className="date-longue">{formaterJour(j.date)}</span>
                  <span className="date-courte">{formaterJour(j.date).slice(0, -5)}</span>
                </button>
              </td>
              <td>
                <span className={STATUTS[j.statut].classe}>{STATUTS[j.statut].libelle}</span>
                {j.modifiee && (
                  <span className="badge modifiee" title="Montants modifiés après la soumission">
                    Modifiée
                  </span>
                )}
                {j.corrigee && (
                  <span className="badge corrigee" title="Ligne(s) de correction ajoutée(s) par le titulaire">
                    Corrigée
                  </span>
                )}
              </td>
              <td>{j.type === 'aucun' ? <span className="vide">–</span> : <span className={`badge ${j.type}`}>{BADGES[j.type]}</span>}</td>
              <td className="nombre total">{j.total === 0 ? <span className="vide">–</span> : formaterFCFA(j.total)}</td>
              {MOYENS.map((m) => {
                const nature = natureEcart(j.ecarts[m])
                return (
                  <td key={m} className={`nombre ${nature ?? ''}`}>
                    {nature ? formaterEcart(j.ecarts[m]) : <span className="vide">–</span>}
                    {j.totalCorrections[m] !== 0 && <span className="mention-corrige bloc">corrigé</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}
