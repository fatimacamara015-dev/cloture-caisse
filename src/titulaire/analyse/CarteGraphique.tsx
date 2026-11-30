import type { ReactNode } from 'react'

export interface ElementLegende {
  libelle: string
  couleur: string
}

interface Props {
  titre: string
  sousTitre?: string
  legende?: ElementLegende[]
  /** Tableau équivalent au graphique (accessibilité : rien n'est lisible seulement au survol). */
  tableau: ReactNode
  children: ReactNode
}

export default function CarteGraphique({ titre, sousTitre, legende, tableau, children }: Props) {
  return (
    <section className="carte-graphique">
      <header>
        <h3>{titre}</h3>
        {sousTitre && <p className="sous-titre-graphique">{sousTitre}</p>}
        {legende && legende.length > 1 && (
          <ul className="legende">
            {legende.map((l) => (
              <li key={l.libelle}>
                <span className="legende-cle" style={{ background: l.couleur }} aria-hidden="true" />
                {l.libelle}
              </li>
            ))}
          </ul>
        )}
      </header>
      {children}
      <details className="donnees-graphique">
        <summary>Voir les données</summary>
        <div className="tableau-defilant">{tableau}</div>
      </details>
    </section>
  )
}
