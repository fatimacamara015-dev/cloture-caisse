import { formaterFCFA } from '../domain/format'
import type { Resume } from './historique'

export default function VueEnsemble({ resume }: { resume: Resume }) {
  const { nbJournees, nbAValider, nbAvecEcart, totalManques } = resume
  return (
    <dl className="vue-ensemble" aria-live="polite">
      <div className="carte-chiffre">
        <dt>Journées</dt>
        <dd>{nbJournees}</dd>
      </div>
      <div className={nbAValider > 0 ? 'carte-chiffre a-valider' : 'carte-chiffre'}>
        <dt>À valider</dt>
        <dd>{nbAValider}</dd>
      </div>
      <div className="carte-chiffre">
        <dt>Avec écart</dt>
        <dd>{nbAvecEcart}</dd>
      </div>
      <div className={totalManques < 0 ? 'carte-chiffre manque' : 'carte-chiffre'}>
        <dt>Manques</dt>
        <dd>{totalManques < 0 ? `−${formaterFCFA(-totalManques)}` : formaterFCFA(0)}</dd>
      </div>
    </dl>
  )
}
