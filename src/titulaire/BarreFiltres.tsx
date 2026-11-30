import { useEffect, useRef, useState } from 'react'
import { decalerJours } from '../domain/dates'
import { LIBELLES_MOYENS, MOYENS, type MoyenPaiement } from '../domain/types'
import { IconeFiltres } from '../ui/Icones'
import {
  bornesPeriode,
  compterFiltresActifs,
  type FiltreEcart,
  type FiltreModification,
  type FiltreStatut,
  type Filtres,
  type Periode,
} from './historique'

interface Props {
  filtres: Filtres
  annees: number[]
  aujourdhui: string
  onFiltres: (f: Filtres) => void
  onReinitialiser: () => void
}

const OPTIONS_STATUT: [FiltreStatut, string][] = [
  ['tous', 'Tous'],
  ['a_valider', 'À valider'],
  ['validee', 'Validée'],
]

const OPTIONS_MODIFICATION: [FiltreModification, string][] = [
  ['toutes', 'Toutes'],
  ['modifiees', 'Montants modifiés'],
  ['corrigees', 'Avec correction'],
  ['intactes', 'Ni l’un ni l’autre'],
]

const OPTIONS_ECART: [FiltreEcart, string][] = [
  ['tous', 'Tous'],
  ['avec', 'Avec écart'],
  ['sans', 'Sans écart'],
  ['manque', 'Manque'],
  ['excedent', 'Excédent'],
  ['mixte', 'Mixte'],
]

function resumeMoyens(moyens: MoyenPaiement[]): string {
  if (moyens.length === 0) return 'Tous'
  if (moyens.length === MOYENS.length) return 'Les 4'
  return moyens.map((m) => (m === 'orange_money' ? 'OM' : LIBELLES_MOYENS[m])).join(', ')
}

export default function BarreFiltres({ filtres, annees, aujourdhui, onFiltres, onReinitialiser }: Props) {
  // Sur téléphone, les filtres sont repliés derrière un bouton ; sur ordinateur, toujours visibles.
  const [ouverts, setOuverts] = useState(false)
  const [menuOuvert, setMenuOuvert] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)

  // Menu des moyens de paiement : fermeture au clic en dehors et à Échap.
  useEffect(() => {
    if (!menuOuvert) return
    // Fermeture au moment du clic (et non quand le doigt se pose) : le menu se replie après que le clic
    // a atteint sa cible, donc rien ne bouge sous le doigt (cas du bouton « Réinitialiser » sur téléphone).
    function clicDehors(e: MouseEvent) {
      const cible = e.target as Element
      if (menu.current?.contains(cible)) return
      setMenuOuvert(false)
      // Un clic sur le tableau sert seulement à fermer le menu : il n'ouvre pas une clôture par mégarde.
      if (cible.closest('table.historique')) {
        e.stopPropagation()
        e.preventDefault()
      }
    }
    function echap(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setMenuOuvert(false)
      menu.current?.querySelector('summary')?.focus()
    }
    document.addEventListener('click', clicDehors, true)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('click', clicDehors, true)
      document.removeEventListener('keydown', echap)
    }
  }, [menuOuvert])
  const { periode } = filtres
  const periodeInvalide = periode.type === 'personnalisee' && bornesPeriode(periode, aujourdhui) === null
  const actifs = compterFiltresActifs(filtres)

  function changerTypePeriode(type: Periode['type']) {
    if (type === 'annee') onFiltres({ ...filtres, periode: { type, annee: annees[0] } })
    else if (type === 'personnalisee')
      onFiltres({ ...filtres, periode: { type, du: decalerJours(aujourdhui, -29), au: aujourdhui } })
    else onFiltres({ ...filtres, periode: { type } })
  }

  function basculerMoyen(m: MoyenPaiement) {
    const moyens = filtres.moyens.includes(m) ? filtres.moyens.filter((x) => x !== m) : [...filtres.moyens, m]
    onFiltres({ ...filtres, moyens: MOYENS.filter((x) => moyens.includes(x)) })
  }

  return (
    <div className={ouverts ? 'zone-filtres ouverts' : 'zone-filtres'}>
      <button type="button" className="bouton-filtres secondaire" aria-expanded={ouverts} onClick={() => setOuverts((o) => !o)}>
        <IconeFiltres />
        Filtres
        {actifs > 0 && <span className="compteur">{actifs}</span>}
      </button>

      <form className="filtres" onSubmit={(e) => e.preventDefault()} aria-label="Filtres de l’historique">
        <div className="champ">
          <label htmlFor="f-periode">Période</label>
          <select id="f-periode" value={periode.type} onChange={(e) => changerTypePeriode(e.target.value as Periode['type'])}>
            <option value="7j">7 derniers jours</option>
            <option value="30j">30 derniers jours</option>
            <option value="annee">Année</option>
            <option value="personnalisee">Dates personnalisées</option>
          </select>
        </div>

        {periode.type === 'annee' && (
          <div className="champ">
            <label htmlFor="f-annee">Année</label>
            <select
              id="f-annee"
              value={periode.annee}
              onChange={(e) => onFiltres({ ...filtres, periode: { type: 'annee', annee: Number(e.target.value) } })}
            >
              {annees.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        )}

        {periode.type === 'personnalisee' && (
          <div className="champ dates">
            <span className="libelle">Du … au … (inclus)</span>
            <div className="dates-ligne">
              <input
                type="date"
                aria-label="Du"
                value={periode.du}
                max={aujourdhui}
                onChange={(e) => onFiltres({ ...filtres, periode: { ...periode, du: e.target.value } })}
              />
              <input
                type="date"
                aria-label="Au"
                value={periode.au}
                max={aujourdhui}
                onChange={(e) => onFiltres({ ...filtres, periode: { ...periode, au: e.target.value } })}
              />
            </div>
            {periodeInvalide && (
              <span className="erreur" role="alert">
                La date de début doit précéder la date de fin. La période n’est pas appliquée.
              </span>
            )}
          </div>
        )}

        <div className="champ">
          <label htmlFor="f-statut">Statut</label>
          <select
            id="f-statut"
            value={filtres.statut}
            onChange={(e) => onFiltres({ ...filtres, statut: e.target.value as FiltreStatut })}
          >
            {OPTIONS_STATUT.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="champ">
          <label htmlFor="f-ecart">Type d’écart</label>
          <select
            id="f-ecart"
            value={filtres.ecart}
            onChange={(e) => onFiltres({ ...filtres, ecart: e.target.value as FiltreEcart })}
          >
            {OPTIONS_ECART.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="champ">
          <span className="libelle" id="f-moyens-libelle">
            Moyen en écart
          </span>
          <details
            ref={menu}
            className="menu-moyens"
            open={menuOuvert}
            onToggle={(e) => setMenuOuvert(e.currentTarget.open)}
          >
            <summary aria-describedby="f-moyens-libelle">{resumeMoyens(filtres.moyens)}</summary>
            <fieldset>
              <legend className="visuellement-cache">Moyen de paiement en écart (au moins un)</legend>
              {MOYENS.map((m) => (
                <label key={m} className="case">
                  <input type="checkbox" checked={filtres.moyens.includes(m)} onChange={() => basculerMoyen(m)} />
                  {LIBELLES_MOYENS[m]}
                </label>
              ))}
            </fieldset>
          </details>
        </div>

        <div className="champ">
          <label htmlFor="f-modification">Ajustements</label>
          <select
            id="f-modification"
            value={filtres.modification}
            onChange={(e) => onFiltres({ ...filtres, modification: e.target.value as FiltreModification })}
          >
            {OPTIONS_MODIFICATION.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="champ action">
          <button
            type="button"
            className="lien"
            onClick={onReinitialiser}
            disabled={actifs === 0}
          >
            Réinitialiser{actifs > 0 ? ` (${actifs} filtre${actifs > 1 ? 's' : ''} actif${actifs > 1 ? 's' : ''})` : ''}
          </button>
        </div>
      </form>
    </div>
  )
}
