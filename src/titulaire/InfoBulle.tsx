import { useId, useState } from 'react'

/** Icône ⓘ : explication au survol, au focus clavier et au toucher (téléphone). */
export default function InfoBulle({ texte }: { texte: string }) {
  const id = useId()
  const [ouverte, setOuverte] = useState(false)
  return (
    <span className={ouverte ? 'info-bulle ouverte' : 'info-bulle'}>
      <button
        type="button"
        className="info-bulle-bouton"
        aria-label="Explication"
        aria-describedby={id}
        aria-expanded={ouverte}
        onClick={(e) => {
          e.stopPropagation()
          setOuverte((o) => !o)
        }}
        onBlur={() => setOuverte(false)}
      >
        ⓘ
      </button>
      <span role="tooltip" id={id} className="info-bulle-texte">
        {texte}
      </span>
    </span>
  )
}
