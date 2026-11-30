import { useState, type ReactNode } from 'react'
import { formaterJourCourt } from '../../domain/dates'
import { echelleAxe, graduations, montantCourt } from '../analyse'
import { cheminColonne } from './dessin'
import { useLargeur } from './useLargeur'

export interface Segment {
  cle: string
  valeur: number
  couleur: string
}

interface Props<T> {
  points: T[]
  date: (p: T) => string
  /** Segments empilés au-dessus de 0 (dans l'ordre, du bas vers le haut). */
  positifs: (p: T) => Segment[]
  /** Segments sous 0 (valeurs négatives). */
  negatifs?: (p: T) => Segment[]
  infobulle: (p: T) => ReactNode
  description: string
  hauteur?: number
  /** Clic (ou Entrée au clavier) sur une journée : ouvrir son détail. */
  onChoisir?: (p: T) => void
}

const MARGE = { gauche: 52, droite: 8, haut: 10, bas: 26 }
const ECART_SEGMENTS = 2

/** Colonnes par journée (empilées et/ou de part et d'autre de 0), avec infobulle au survol et au clavier. */
export default function GraphiqueJours<T>({ points, date, positifs, negatifs, infobulle, description, hauteur = 200, onChoisir }: Props<T>) {
  const { ref, largeur } = useLargeur<HTMLDivElement>()
  const [actif, setActif] = useState<number | null>(null)
  const n = points.length
  const totalPos = points.map((p) => positifs(p).reduce((s, x) => s + Math.max(0, x.valeur), 0))
  const totalNeg = points.map((p) => (negatifs ? negatifs(p).reduce((s, x) => s + Math.min(0, x.valeur), 0) : 0))
  const ticks = graduations(Math.min(0, ...totalNeg), Math.max(0, ...totalPos), 4)
  const echelle = echelleAxe(ticks)
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]
  const lp = Math.max(largeur - MARGE.gauche - MARGE.droite, 50)
  const hp = hauteur - MARGE.haut - MARGE.bas
  const y = (v: number) => MARGE.haut + ((yMax - v) / (yMax - yMin || 1)) * hp
  const bande = lp / Math.max(n, 1)
  const lc = Math.max(2, Math.min(24, bande * 0.62))
  const xBande = (i: number) => MARGE.gauche + i * bande
  const pasEtiquette = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(lp / 64))))
  const y0 = y(0)

  function segments(liste: Segment[], vers: 1 | -1, i: number) {
    const x = xBande(i) + (bande - lc) / 2
    let cumul = 0
    const visibles = liste.filter((s) => s.valeur !== 0)
    return visibles.map((s, k) => {
      const debut = cumul
      cumul += s.valeur
      const yA = y(debut)
      const yB = y(cumul)
      const dernier = k === visibles.length - 1
      // Écart de 2px (couleur du fond) entre segments empilés.
      const yBase = k === 0 ? yA : yA - vers * ECART_SEGMENTS
      if (Math.abs(yB - yBase) < 0.5 || (vers === 1 ? yB > yBase : yB < yBase)) return null
      const d = dernier
        ? cheminColonne(x, yBase, yB, lc)
        : `M${x},${Math.min(yBase, yB)}h${lc}v${Math.abs(yB - yBase)}h${-lc}Z`
      return <path key={s.cle} d={d} fill={s.couleur} />
    })
  }

  // L'infobulle se place à côté de la journée survolée, du côté où il reste de la place, pour ne pas la masquer.
  const aDroite = actif !== null && xBande(actif) + bande / 2 < largeur / 2
  const positionInfobulle =
    actif === null ? {} : aDroite ? { left: xBande(actif) + bande + 6 } : { right: largeur - xBande(actif) + 6 }

  return (
    <div className="graphique" ref={ref}>
      <svg
        width={largeur}
        height={hauteur}
        role="img"
        aria-label={description}
        tabIndex={0}
        onPointerLeave={() => setActif(null)}
        onBlur={() => setActif(null)}
        onFocus={() => setActif((a) => a ?? n - 1)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setActif((a) => Math.max(0, (a ?? n) - 1))
          if (e.key === 'ArrowRight') setActif((a) => Math.min(n - 1, (a ?? -1) + 1))
          if (e.key === 'Escape') setActif(null)
          if ((e.key === 'Enter' || e.key === ' ') && actif !== null && onChoisir) {
            e.preventDefault()
            onChoisir(points[actif])
          }
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(t)} y2={y(t)} className={t === 0 ? 'axe-base' : 'grille'} />
            <text x={MARGE.gauche - 6} y={y(t)} className="graduation" textAnchor="end" dominantBaseline="middle">
              {montantCourt(t, echelle)}
            </text>
          </g>
        ))}
        {actif !== null && <rect x={xBande(actif)} y={MARGE.haut} width={bande} height={hp} className="bande-active" />}
        {points.map((p, i) => (
          <g key={date(p)}>
            {segments(positifs(p), 1, i)}
            {negatifs && segments(negatifs(p), -1, i)}
          </g>
        ))}
        <line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y0} y2={y0} className="axe-base" />
        {points.map((p, i) =>
          i % pasEtiquette === 0 || i === n - 1 ? (
            <text key={date(p)} x={xBande(i) + bande / 2} y={hauteur - 8} className="graduation" textAnchor="middle">
              {formaterJourCourt(date(p))}
            </text>
          ) : null,
        )}
        {points.map((p, i) => (
          <rect
            key={date(p)}
            x={xBande(i)}
            y={MARGE.haut}
            width={bande}
            height={hp}
            fill="transparent"
            className={onChoisir ? 'zone-cliquable' : undefined}
            onPointerEnter={() => setActif(i)}
            onPointerDown={() => setActif(i)}
            onClick={() => onChoisir?.(p)}
          />
        ))}
      </svg>
      {actif !== null && points[actif] && (
        <div className="infobulle-graphique" style={positionInfobulle} role="status">
          {infobulle(points[actif])}
          {onChoisir && <p className="infobulle-action">Cliquer pour ouvrir la journée</p>}
        </div>
      )}
    </div>
  )
}
