import { formaterEcart } from '../../domain/format'
import { LIBELLES_MOYENS } from '../../domain/types'
import type { MoyenPaiement } from '../../domain/types'
import type { EcartsMoyen } from '../analyse'
import { cheminBarre } from './dessin'
import { useLargeur } from './useLargeur'

const LIBELLE = 104
const VALEUR = 78
const EPAISSEUR = 14
const LIGNE = 34

/** Barres horizontales de part et d'autre de 0 : manques à gauche, excédents à droite. */
export default function GraphiqueEcartsMoyen({ lignes, onChoisir }: { lignes: EcartsMoyen[]; onChoisir?: (m: MoyenPaiement) => void }) {
  const { ref, largeur } = useLargeur<HTMLDivElement>()
  const max = Math.max(1, ...lignes.map((l) => Math.max(-l.manques, l.excedents)))
  const demi = Math.max((largeur - LIBELLE - 2 * VALEUR) / 2, 30)
  const x0 = LIBELLE + VALEUR + demi
  const echelle = (v: number) => (v / max) * demi
  const hauteur = lignes.length * LIGNE + 8
  return (
    <div className="graphique" ref={ref}>
      <svg width={largeur} height={hauteur} aria-label="Manques et excédents cumulés par moyen de paiement. Détail dans « Voir les données ».">
        <line x1={x0} x2={x0} y1={0} y2={hauteur} className="axe-base" />
        {lignes.map((l, i) => {
          const y = 4 + i * LIGNE + (LIGNE - EPAISSEUR) / 2
          const xm = x0 - echelle(-l.manques)
          const xe = x0 + echelle(l.excedents)
          const cliquable = onChoisir && l.nbJournees > 0
          return (
            <g
              key={l.moyen}
              className={cliquable ? 'ligne-cliquable' : undefined}
              role={cliquable ? 'button' : undefined}
              tabIndex={cliquable ? 0 : undefined}
              aria-label={cliquable ? `Voir les ${l.nbJournees} journées en écart sur ${LIBELLES_MOYENS[l.moyen]}` : undefined}
              onClick={cliquable ? () => onChoisir(l.moyen) : undefined}
              onKeyDown={cliquable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onChoisir(l.moyen)) : undefined}
            >
              <rect x={0} y={4 + i * LIGNE} width={largeur} height={LIGNE} className="fond-ligne" />
              <title>{`${LIBELLES_MOYENS[l.moyen]} : manques ${l.manques ? formaterEcart(l.manques) : '0'}, excédents ${l.excedents ? formaterEcart(l.excedents) : '0'}, ${l.nbJournees} journée(s) en écart`}</title>
              <text x={0} y={y + EPAISSEUR / 2} className="etiquette-ligne" dominantBaseline="middle">
                {LIBELLES_MOYENS[l.moyen]}
              </text>
              {l.manques !== 0 && <path d={cheminBarre(x0 - 1, xm, y, EPAISSEUR)} fill="var(--manque)" />}
              {l.excedents !== 0 && <path d={cheminBarre(x0 + 1, xe, y, EPAISSEUR)} fill="var(--excedent)" />}
              {l.manques !== 0 && (
                <text x={xm - 6} y={y + EPAISSEUR / 2} className="valeur-barre" textAnchor="end" dominantBaseline="middle">
                  {formaterEcart(l.manques, false)}
                </text>
              )}
              {l.excedents !== 0 && (
                <text x={xe + 6} y={y + EPAISSEUR / 2} className="valeur-barre" dominantBaseline="middle">
                  {formaterEcart(l.excedents, false)}
                </text>
              )}
              {l.manques === 0 && l.excedents === 0 && (
                <text x={x0 + 6} y={y + EPAISSEUR / 2} className="valeur-barre vide" dominantBaseline="middle">
                  aucun écart
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
