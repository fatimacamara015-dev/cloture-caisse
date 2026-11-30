import { useEffect, useRef, useState } from 'react'

/** Largeur courante d'un conteneur (pour dessiner les graphiques SVG à la bonne taille). */
export function useLargeur<T extends HTMLElement>(initiale = 600) {
  const ref = useRef<T>(null)
  const [largeur, setLargeur] = useState(initiale)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setLargeur(el.clientWidth)
    const obs = new ResizeObserver(([e]) => setLargeur(Math.round(e.contentRect.width)))
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, largeur }
}
