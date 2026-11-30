import type { DateJour } from './types'

/** Date locale (et non UTC) au format AAAA-MM-JJ. */
export function dateDuJour(maintenant: Date = new Date()): DateJour {
  const a = maintenant.getFullYear()
  const m = String(maintenant.getMonth() + 1).padStart(2, '0')
  const j = String(maintenant.getDate()).padStart(2, '0')
  return `${a}-${m}-${j}`
}

export function decalerJours(date: DateJour, jours: number): DateJour {
  const [a, m, j] = date.split('-').map(Number)
  return dateDuJour(new Date(a, m - 1, j + jours))
}

export function estDimanche(date: DateJour): boolean {
  const [a, m, j] = date.split('-').map(Number)
  return new Date(a, m - 1, j).getDay() === 0
}

/** « sam. 28/11/2026 » */
export function formaterJour(date: DateJour): string {
  const [a, m, j] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).format(
    new Date(a, m - 1, j),
  )
}

/** Horodatage ISO → « 27/11/2026 à 08:30 » (heure locale). */
export function formaterDateHeure(iso: string): string {
  const d = new Date(iso)
  const date = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
  const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d)
  return `${date} à ${heure}`
}

/** « 28/11 » */
export function formaterJourCourt(date: DateJour): string {
  const [, m, j] = date.split('-')
  return `${j}/${m}`
}
