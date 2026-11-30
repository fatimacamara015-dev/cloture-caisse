/** Petite courbe de tendance (une valeur par journée) : ligne discrète, dernier point accentué. */
export default function Tendance({ valeurs, libelle }: { valeurs: number[]; libelle: string }) {
  if (valeurs.length < 2) return null
  const l = 96
  const h = 26
  const min = Math.min(...valeurs)
  const max = Math.max(...valeurs)
  const x = (i: number) => 3 + (i / (valeurs.length - 1)) * (l - 6)
  const y = (v: number) => 3 + (max === min ? (h - 6) / 2 : ((max - v) / (max - min)) * (h - 6))
  const points = valeurs.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const dernier = valeurs.length - 1
  return (
    <svg className="tendance" width={l} height={h} role="img" aria-label={libelle}>
      <polyline points={points} fill="none" stroke="var(--tendance)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(dernier)} cy={y(valeurs[dernier])} r={3} fill="var(--primaire)" stroke="var(--surface)" strokeWidth={1.5} />
    </svg>
  )
}
