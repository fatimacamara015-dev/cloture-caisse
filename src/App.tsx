import { lazy, Suspense, useState } from 'react'
import Accueil, { type Role } from './Accueil'
import { effacerTout } from './storage/localStore'
import { CroixPharmacie } from './ui/Icones'

// Chaque espace est chargé séparément : le code des ventes du système
// (espace titulaire) n'est jamais téléchargé quand on est caissier.
const EspaceCaissier = lazy(() => import('./caissier/EspaceCaissier'))
const EspaceTitulaire = lazy(() => import('./titulaire/EspaceTitulaire'))

const LIBELLES: Record<Role, string> = { caissier: 'Caissier', titulaire: 'Titulaire' }

export default function App() {
  // Pas de rôle retenu : chaque ouverture de l'app commence par la page d'accueil.
  const [role, setRole] = useState<Role | null>(null)
  const [confirmerReset, setConfirmerReset] = useState(false)
  // Change à chaque réinitialisation pour remonter l'espace affiché.
  const [generation, setGeneration] = useState(0)

  function reinitialiser() {
    effacerTout()
    setConfirmerReset(false)
    setGeneration((g) => g + 1)
  }

  return (
    <div className="app">
      <header className="entete">
        <div className="marque">
          <CroixPharmacie />
          <div>
            <p className="marque-nom">Pharmacie du Quartier</p>
            <h1>Clôture de caisse</h1>
          </div>
        </div>
        {role && (
          <div className="role-actif">
            <span>
              Vous êtes : <strong>{LIBELLES[role]}</strong>
            </span>
            <button type="button" className="secondaire petit" onClick={() => setRole(null)}>
              Changer de rôle
            </button>
          </div>
        )}
      </header>

      <main>
        {role === null ? (
          <Accueil onChoisir={setRole} />
        ) : (
          <Suspense fallback={<p className="chargement">Chargement…</p>}>
            {role === 'caissier' ? <EspaceCaissier key={generation} /> : <EspaceTitulaire key={generation} />}
          </Suspense>
        )}
      </main>

      <footer className="pied">
        <span>Données de démonstration.</span>{' '}
        {confirmerReset ? (
          <span>
            Tout effacer et recharger la démo ?{' '}
            <button type="button" className="lien danger" onClick={reinitialiser}>
              Oui, réinitialiser
            </button>{' '}
            <button type="button" className="lien" onClick={() => setConfirmerReset(false)}>
              Annuler
            </button>
          </span>
        ) : (
          <button type="button" className="lien" onClick={() => setConfirmerReset(true)}>
            Réinitialiser
          </button>
        )}
      </footer>
    </div>
  )
}
