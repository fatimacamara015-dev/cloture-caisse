const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** 1234567 → « 1 234 567 » */
export function formaterNombre(montant: number): string {
  return nombre.format(montant)
}

/** 1234567 → « 1 234 567 FCFA » */
export function formaterFCFA(montant: number): string {
  return `${formaterNombre(montant)} FCFA`
}

/** Écart avec son signe : « +2 000 FCFA », « −2 000 FCFA », « 0 FCFA » (sans l'unité si `avecUnite` est faux). */
export function formaterEcart(montant: number, avecUnite = true): string {
  const absolu = avecUnite ? formaterFCFA(Math.abs(montant)) : formaterNombre(Math.abs(montant))
  if (montant === 0) return absolu
  return `${montant > 0 ? '+' : '−'}${absolu}`
}
