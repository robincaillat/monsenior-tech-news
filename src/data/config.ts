/**
 * Table des produits : ordre d'affichage, couleurs et nature technique.
 * Ajouter un produit ici suffit pour qu'il apparaisse partout (section 6.8).
 */
export interface ProductConfig {
  id: string
  /** Un produit technique (Hub) ne rend pas une journée « full ». */
  technical: boolean
  fg: string
  bg: string
  dot: string
  /** Couleur du libellé sur le fond navy de la bannière. */
  onNavy: string
}

export const PRODUCTS: ProductConfig[] = [
  { id: 'Mon Espace', technical: false, fg: 'hsl(338 60% 41%)', bg: 'hsl(345 76% 95%)', dot: 'hsl(338 60% 41%)', onNavy: 'hsl(345 76% 85%)' },
  { id: 'Pulse', technical: false, fg: 'hsl(217 64% 35%)', bg: 'hsl(220 71% 95%)', dot: 'hsl(217 64% 47%)', onNavy: 'hsl(217 70% 80%)' },
  { id: 'Hub', technical: true, fg: 'hsl(215 25% 30%)', bg: 'hsl(215 20% 92%)', dot: 'hsl(215 25% 40%)', onNavy: 'hsl(215 20% 85%)' },
]

const FALLBACK: Omit<ProductConfig, 'id'> = {
  technical: false,
  fg: 'hsl(208 16% 32%)',
  bg: 'hsl(43 18% 93%)',
  dot: 'hsl(208 16% 42%)',
  onNavy: 'hsl(0 0% 85%)',
}

export function productConfig(id: string): ProductConfig {
  return PRODUCTS.find((p) => p.id === id) ?? { id, ...FALLBACK }
}

/** Rang d'un produit pour le tri ; un produit inconnu passe après les autres. */
export function productRank(id: string): number {
  const i = PRODUCTS.findIndex((p) => p.id === id)
  return i === -1 ? PRODUCTS.length : i
}

export const SOURCES = {
  prs: 'https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/prs',
  tickets: 'https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/tickets',
  journee: 'https://opensheet.elk.sh/1fmnn82ky-Ym2eag8u_wb4OkVXqjR7gUfkKWZXULpx5c/journee',
}
