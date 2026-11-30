import type { MoyenPaiement } from '../domain/types'

// Pastille par moyen de paiement (initiales sur fond de couleur), sans reprendre les logos des marques.
const PASTILLES: Record<MoyenPaiement, { texte: string; classe: string }> = {
  especes: { texte: 'CFA', classe: 'pastille-especes' },
  wave: { texte: 'W', classe: 'pastille-wave' },
  orange_money: { texte: 'OM', classe: 'pastille-om' },
  carte: { texte: 'CB', classe: 'pastille-carte' },
}

export default function IconeMoyen({ moyen }: { moyen: MoyenPaiement }) {
  const p = PASTILLES[moyen]
  return (
    <span className={`pastille ${p.classe}`} aria-hidden="true">
      {p.texte}
    </span>
  )
}
