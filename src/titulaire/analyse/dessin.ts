import type { MoyenPaiement } from '../../domain/types'

/** Couleurs des moyens de paiement dans les graphiques (palette validée : contraste, daltonisme). */
export const COULEURS_MOYENS: Record<MoyenPaiement, string> = {
  especes: 'var(--serie-especes)',
  wave: 'var(--serie-wave)',
  orange_money: 'var(--serie-om)',
  carte: 'var(--serie-carte)',
}

/** Chemin d'une colonne : coins arrondis (4px) du côté de la valeur, carrés côté ligne de base. */
export function cheminColonne(x: number, yBase: number, yValeur: number, largeur: number, rayon = 4): string {
  const h = Math.abs(yValeur - yBase)
  if (h < 0.5) return ''
  const r = Math.min(rayon, h, largeur / 2)
  if (yValeur < yBase) {
    // Vers le haut
    return `M${x},${yBase}V${yValeur + r}Q${x},${yValeur} ${x + r},${yValeur}H${x + largeur - r}Q${x + largeur},${yValeur} ${x + largeur},${yValeur + r}V${yBase}Z`
  }
  return `M${x},${yBase}V${yValeur - r}Q${x},${yValeur} ${x + r},${yValeur}H${x + largeur - r}Q${x + largeur},${yValeur} ${x + largeur},${yValeur - r}V${yBase}Z`
}

/** Chemin d'une barre horizontale : coins arrondis du côté de la valeur. */
export function cheminBarre(xBase: number, xValeur: number, y: number, epaisseur: number, rayon = 4): string {
  const l = Math.abs(xValeur - xBase)
  if (l < 0.5) return ''
  const r = Math.min(rayon, l, epaisseur / 2)
  const s = xValeur > xBase ? 1 : -1
  return `M${xBase},${y}H${xValeur - s * r}Q${xValeur},${y} ${xValeur},${y + r}V${y + epaisseur - r}Q${xValeur},${y + epaisseur} ${xValeur - s * r},${y + epaisseur}H${xBase}Z`
}
