import type { Stockage } from '../storage/localStore'

export function creerStockageMemoire(): Stockage {
  const donnees = new Map<string, string>()
  return {
    getItem: (cle) => donnees.get(cle) ?? null,
    setItem: (cle, valeur) => void donnees.set(cle, valeur),
    removeItem: (cle) => void donnees.delete(cle),
    key: (i) => [...donnees.keys()][i] ?? null,
    get length() {
      return donnees.size
    },
  }
}
