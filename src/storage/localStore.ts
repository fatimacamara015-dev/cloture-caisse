/** Sous-ensemble de l'API Storage dont l'app a besoin (permet un stockage mémoire en test). */
export interface Stockage {
  getItem(cle: string): string | null
  setItem(cle: string, valeur: string): void
  removeItem(cle: string): void
  key(index: number): string | null
  readonly length: number
}

export const PREFIXE = 'cloture-caisse:v1:'

function stockageNavigateur(): Stockage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

let stockage: Stockage | null = stockageNavigateur()

/** Réservé aux tests. */
export function definirStockage(s: Stockage | null): void {
  stockage = s
}

export function lire<T>(cle: string, defaut: T, estValide: (v: unknown) => v is T): T {
  try {
    const brut = stockage?.getItem(PREFIXE + cle)
    if (brut == null) return defaut
    const valeur: unknown = JSON.parse(brut)
    return estValide(valeur) ? valeur : defaut
  } catch {
    return defaut
  }
}

export function ecrire(cle: string, valeur: unknown): boolean {
  try {
    if (!stockage) return false
    stockage.setItem(PREFIXE + cle, JSON.stringify(valeur))
    return true
  } catch {
    return false
  }
}

/** Efface toutes les données de l'app (clôtures, ventes, préférences). */
export function effacerTout(): void {
  try {
    if (!stockage) return
    const cles: string[] = []
    for (let i = 0; i < stockage.length; i++) {
      const cle = stockage.key(i)
      if (cle?.startsWith(PREFIXE)) cles.push(cle)
    }
    for (const cle of cles) stockage.removeItem(cle)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}
