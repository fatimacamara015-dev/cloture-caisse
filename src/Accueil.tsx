import type { ReactNode } from 'react'
import { IconeCaisse, IconeSuivi } from './ui/Icones'

export type Role = 'caissier' | 'titulaire'

const CHOIX: { role: Role; titre: string; description: string; icone: ReactNode }[] = [
  {
    role: 'caissier',
    titre: 'Je suis caissier',
    description: 'Saisir ce que j’ai encaissé aujourd’hui et envoyer la clôture.',
    icone: <IconeCaisse />,
  },
  {
    role: 'titulaire',
    titre: 'Je suis titulaire',
    description: 'Valider les clôtures et suivre les écarts dans l’historique.',
    icone: <IconeSuivi />,
  },
]

export default function Accueil({ onChoisir }: { onChoisir: (r: Role) => void }) {
  return (
    <section className="accueil" aria-labelledby="accueil-titre">
      <h2 id="accueil-titre">Qui êtes-vous ?</h2>
      <p className="aide">Choisissez votre rôle pour continuer.</p>
      <div className="choix-roles">
        {CHOIX.map((c) => (
          <button key={c.role} type="button" className={`carte-role carte-${c.role}`} onClick={() => onChoisir(c.role)}>
            <span className="carte-role-icone">{c.icone}</span>
            <span className="carte-role-titre">{c.titre}</span>
            <span className="carte-role-description">{c.description}</span>
            <span className="carte-role-fleche" aria-hidden="true">
              →
            </span>
          </button>
        ))}
      </div>
      <p className="note-demo">Version de démonstration : pas de mot de passe, le rôle se choisit ici.</p>
    </section>
  )
}
