import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import Markdown from 'react-markdown'
import { productConfig } from '../data/config'

const pill = 'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold'

export function ProductBadge({ produit }: { produit: string }) {
  if (!produit) return null
  const c = productConfig(produit)
  return (
    <span className={pill} style={{ background: c.bg, color: c.fg }}>
      {produit}
    </span>
  )
}

export function NeutralBadge({ children }: { children: ReactNode }) {
  return <span className={`${pill} bg-sand text-sand-ink`}>{children}</span>
}

export function statusColors(statut: string): string {
  if (statut === 'Production') return 'bg-prod-bg text-prod'
  if (statut === 'Mergée') return 'bg-indigo-bg text-indigo'
  return 'bg-sand text-sand-ink'
}

export function StatusBadge({ statut }: { statut: string }) {
  if (!statut) return <span className="text-muted">—</span>
  return <span className={`${pill} ${statusColors(statut)}`}>{statut}</span>
}

/** Couleur du texte seul (encart « Tickets liés »). */
export function statusText(statut: string): string {
  if (statut === 'Production') return 'text-prod'
  if (statut === 'Mergée') return 'text-indigo'
  return 'text-sand-ink'
}

export function Dot({ produit, title }: { produit: string; title?: string }) {
  return (
    <span
      title={title}
      aria-hidden={title ? undefined : true}
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ background: productConfig(produit).dot }}
    />
  )
}

export function ExternalButton({ href, children, onClick }: { href: string; children: ReactNode; onClick?: () => void }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-navy px-[18px] text-sm font-semibold text-white no-underline transition-[background-color] duration-150 ease-out hover:bg-[hsl(225_47%_18%)] hover:text-white"
    >
      {children}
      <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
    </a>
  )
}

const external = {
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
}

/** Markdown complet, sans HTML brut (react-markdown n'interprète pas le HTML). */
export function Md({ children }: { children: string }) {
  return (
    <div className="prose-md">
      <Markdown components={external}>{children}</Markdown>
    </div>
  )
}

/** Markdown sur une ligne : gras, code, liens, sans paragraphe englobant. */
export function InlineMd({ children }: { children: string }) {
  return (
    <Markdown components={{ ...external, p: ({ children }) => <>{children}</> }} allowedElements={['p', 'strong', 'em', 'code', 'a', 'del']} unwrapDisallowed>
      {children}
    </Markdown>
  )
}

export function Breadcrumb({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Fil d’Ariane" className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-muted">
      {children}
    </nav>
  )
}

export const Sep = () => <span aria-hidden="true">/</span>

/** `n` suivi du nom au singulier ou au pluriel. */
export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`
