// Icônes en SVG inline, sans dépendance. Décoratives : masquées aux lecteurs d'écran.
import type { ReactNode } from 'react'

function Svg({ children, taille = 24, className }: { children: ReactNode; taille?: number; className?: string }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" className={className}>
      {children}
    </svg>
  )
}

export function CroixPharmacie({ taille = 32 }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <rect x="1" y="1" width="22" height="22" rx="5" fill="var(--primaire)" />
      <path d="M9.5 5h5v4.5H19v5h-4.5V19h-5v-4.5H5v-5h4.5z" fill="#fff" />
    </Svg>
  )
}

export function Coche({ taille = 56 }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <circle cx="12" cy="12" r="11" fill="var(--primaire)" />
      <path d="m7 12.5 3.2 3.2L17 9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

export function IconeCaisse({ taille = 40 }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <rect x="3" y="10" width="18" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="6" y="4" width="9" height="6" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 14h2M11 14h2M15 14h2M7 17h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  )
}

export function IconeSuivi({ taille = 40 }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 15l3-3 3 2 4-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 7h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </Svg>
  )
}

export function IconeFiltres({ taille = 18 }: { taille?: number }) {
  return (
    <Svg taille={taille}>
      <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  )
}
