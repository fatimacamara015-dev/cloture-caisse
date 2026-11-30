import { formaterDateHeure } from '../domain/dates'
import { formaterEcart, formaterNombre } from '../domain/format'
import { LIBELLES_MOYENS, MOYENS, type Evenement, type Montants } from '../domain/types'
import type { Correction } from './correctionsStore'

function Changements({ avant, apres }: { avant: Montants; apres: Montants }) {
  const changes = MOYENS.filter((m) => avant[m] !== apres[m])
  return (
    <ul className="changements">
      {changes.map((m) => (
        <li key={m}>
          {LIBELLES_MOYENS[m]} : <s>{formaterNombre(avant[m])}</s> → <strong>{formaterNombre(apres[m])}</strong> FCFA
        </li>
      ))}
    </ul>
  )
}

function libelle(e: Evenement): string {
  switch (e.type) {
    case 'soumission':
      return 'Soumise par le caissier'
    case 'modification':
      return e.reouverture ? 'Rouverte et modifiée par le titulaire' : 'Modifiée par le titulaire'
    case 'validation':
      return 'Validée par le titulaire'
  }
}

type Element = Evenement | { type: 'ligne_correction'; le: string; correction: Correction }

/** Journal des événements d'une journée (clôture et lignes de correction), du plus récent au plus ancien. */
export default function HistoriqueModifications({ historique, corrections }: { historique: Evenement[]; corrections: Correction[] }) {
  const elements: Element[] = [
    ...historique,
    ...corrections.map((c) => ({ type: 'ligne_correction' as const, le: c.le, correction: c })),
  ].sort((a, b) => a.le.localeCompare(b.le))
  return (
    <section className="historique-modifications" aria-labelledby="historique-titre">
      <h4 id="historique-titre">Historique des modifications</h4>
      <ol>
        {elements.reverse().map((e, i) =>
          e.type === 'ligne_correction' ? (
            <li key={e.correction.id} className="evenement evenement-correction">
              <p className="evenement-entete">
                <strong>Correction ajoutée par le titulaire</strong>
                <time dateTime={e.le}>{formaterDateHeure(e.le)}</time>
              </p>
              <p className="evenement-motif">Motif : « {e.correction.motif} »</p>
              <ul className="changements">
                <li>
                  {LIBELLES_MOYENS[e.correction.moyen]} : <strong>{formaterEcart(e.correction.montant)}</strong> sur l’encaissé (clôture d’origine inchangée)
                </li>
              </ul>
            </li>
          ) : (
          <li key={`${e.le}-${i}`} className={`evenement evenement-${e.type}`}>
            <p className="evenement-entete">
              <strong>{libelle(e)}</strong>
              <time dateTime={e.le}>{formaterDateHeure(e.le)}</time>
            </p>
            {e.type === 'modification' && (
              <>
                <p className="evenement-motif">Motif : « {e.motif} »</p>
                <Changements avant={e.avant} apres={e.apres} />
              </>
            )}
          </li>
          ),
        )}
      </ol>
    </section>
  )
}
