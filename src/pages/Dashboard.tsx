import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PRODUCTS } from '../data/config'
import { groupByPole, type DashboardRow, type TypeFilter } from '../data/dashboard'
import type { Model } from '../data/model'
import { StatusBadge } from '../components/ui'
import { Main, Skeleton, WithModel } from '../components/states'

const PAGE = 50

const TYPES: [TypeFilter, string][] = [
  ['all', 'Tout'],
  ['pr', 'PR'],
  ['ticket', 'Tickets'],
]
const PRODUCT_FILTERS: [string, string][] = [['all', 'Tous'], ...PRODUCTS.map((p): [string, string] => [p.id, p.id]), ['none', 'Non renseigné']]

function DashboardSkeleton() {
  return (
    <Main className="gap-8 pt-10">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-24" />
      <Skeleton className="h-[480px]" />
    </Main>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`chip h-10 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold ${
        on ? 'border-navy bg-navy text-white' : 'border-field bg-card text-ink hover:bg-page'
      }`}
    >
      {children}
    </button>
  )
}

function Row({ r, last }: { r: DashboardRow; last: boolean }) {
  const td = `px-4 ${last ? '' : 'border-b border-line-soft'}`
  return (
    <tr className="transition-[background-color] duration-150 ease-out hover:bg-page/60">
      <td className={`${td} py-1`}>
        {r.kind === 'pr' ? (
          <span className="rounded-md bg-navy px-2.5 py-1 text-xs font-bold text-white">PR</span>
        ) : (
          <span className="rounded-md bg-indigo-bg px-2.5 py-1 text-xs font-bold text-indigo">Ticket</span>
        )}
      </td>
      <th scope="row" className={`${td} tabular py-1 text-left font-bold`}>
        <Link to={r.href} className="inline-flex min-h-11 items-center">
          {r.ref}
        </Link>
      </th>
      <td className={`${td} py-3 leading-[1.45]`}>{r.titre || '—'}</td>
      <td className={`${td} py-3`}>{r.produit || '—'}</td>
      <td className={`${td} py-3 text-[13px] leading-[1.45]`}>{r.poles.length ? r.poles.join(', ') : '—'}</td>
      <td className={`${td} py-3`}>
        <StatusBadge statut={r.statut} />
      </td>
      <td className={`${td} tabular py-3 text-[13px] text-muted`}>{r.liens}</td>
      <td className={`${td} tabular py-3 text-right whitespace-nowrap text-muted`}>{r.date}</td>
    </tr>
  )
}

function DashboardView({ model }: { model: Model }) {
  const [params, setParams] = useSearchParams()
  const type = (['pr', 'ticket'].includes(params.get('type') ?? '') ? params.get('type') : 'all') as TypeFilter
  const produit = params.get('produit') || 'all'
  const q = params.get('q') ?? ''
  const epic = params.get('epic') ?? ''
  const pole = params.get('pole') || 'all'
  const grouped = params.get('groupe') === 'pole'
  const [limit, setLimit] = useState(PAGE)

  const set = (key: string, value: string, def = 'all') => {
    const next = new URLSearchParams(params)
    if (!value || value === def) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const rows = useMemo(() => model.getDashboardRows({ type, produit, q, epic, pole }), [model, type, produit, q, epic, pole])
  const total = model.prs.length + model.tickets.length
  useEffect(() => {
    setLimit(PAGE)
  }, [type, produit, q, epic, pole])

  const epicTitle = epic ? model.tickets.find((t) => t.epicCle === epic)?.epicTitre : ''
  // Regroupé, tout s'affiche : couper au milieu d'un groupe serait trompeur.
  const shown = grouped ? rows : rows.slice(0, limit)
  const groups = grouped ? groupByPole(rows) : [{ pole: undefined, rows: shown }]
  const th = 'px-4 py-3 text-left text-[11px] font-semibold tracking-[0.06em] text-muted uppercase border-b border-line-soft'

  return (
    <Main className="gap-8 pt-10">
      <h1 className="m-0 text-[32px] leading-[1.1] font-extrabold sm:text-[40px]">Dashboard</h1>

      <section aria-labelledby="liste" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="liste" className="m-0 text-xl font-extrabold">
            PR et tickets
          </h2>
          <label className="flex w-full flex-col gap-1 text-xs font-semibold text-muted sm:w-auto">
            Rechercher
            <input
              type="search"
              value={q}
              onChange={(e) => set('q', e.target.value, '')}
              placeholder="Référence ou titre"
              className="box-border h-11 w-full rounded-lg border border-field bg-card px-3 text-sm font-medium text-ink sm:w-[280px]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <div role="group" aria-label="Type" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Type</span>
            {TYPES.map(([id, label]) => (
              <Chip key={id} on={type === id} onClick={() => set('type', id)}>
                {label}
              </Chip>
            ))}
          </div>
          <div role="group" aria-label="Produit" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Produit</span>
            {PRODUCT_FILTERS.map(([id, label]) => (
              <Chip key={id} on={produit === id} onClick={() => set('produit', id)}>
                {label}
              </Chip>
            ))}
          </div>
          {model.poles.length > 0 && (
            <div role="group" aria-label="Pôle" className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted">Pôle</span>
              {[['all', 'Tous'], ...model.poles.map((p) => [p, p]), ['none', 'Non renseigné']].map(([id, label]) => (
                <Chip key={id} on={pole === id} onClick={() => set('pole', id)}>
                  {label}
                </Chip>
              ))}
            </div>
          )}
          <div role="group" aria-label="Affichage" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Affichage</span>
            <Chip on={grouped} onClick={() => set('groupe', grouped ? '' : 'pole', '')}>
              Regrouper par pôle
            </Chip>
          </div>
          {epic && (
            <div role="group" aria-label="Epic" className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted">Epic</span>
              <button
                type="button"
                onClick={() => set('epic', '', '')}
                className="chip inline-flex h-10 max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-full border border-navy bg-navy px-3.5 text-[13px] font-semibold text-white"
                aria-label={`Retirer le filtre epic ${epic}`}
              >
                <span className="tabular shrink-0 whitespace-nowrap">{epic}</span>
                {epicTitle && <span className="min-w-0 max-w-[260px] truncate font-medium opacity-85">· {epicTitle}</span>}
                <X size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl bg-card shadow-card">
          <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th scope="col" className={`${th} w-[8%]`}>Type</th>
                <th scope="col" className={`${th} w-[15%]`}>Référence</th>
                <th scope="col" className={`${th} w-[31%]`}>Titre</th>
                <th scope="col" className={`${th} w-[10%]`}>Produit</th>
                <th scope="col" className={`${th} w-[10%]`}>Pôle</th>
                <th scope="col" className={`${th} w-[10%]`}>Statut</th>
                <th scope="col" className={`${th} w-[8%]`}>Liens</th>
                <th scope="col" className={`${th} w-[10%] text-right`}>Date</th>
              </tr>
            </thead>
            {groups.map((g, gi) => (
              <tbody key={g.pole === undefined ? 'all' : (g.pole ?? '∅')}>
                {g.pole !== undefined && (
                  <tr>
                    <th
                      scope="colgroup"
                      colSpan={8}
                      className={`bg-page px-4 py-2.5 text-left text-[13px] font-bold ${gi > 0 ? 'border-t border-line' : ''} border-b border-line-soft`}
                    >
                      {g.pole ?? 'Pôle non renseigné'} <span className="tabular font-semibold text-muted">· {g.rows.length}</span>
                    </th>
                  </tr>
                )}
                {g.rows.map((r, i) => (
                  <Row key={`${r.kind}-${r.id}`} r={r} last={i === g.rows.length - 1} />
                ))}
              </tbody>
            ))}
            {rows.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted">
                    Aucune ligne ne correspond à ces filtres.
                  </td>
                </tr>
              </tbody>
            )}
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="tabular m-0 text-[13px] text-muted">
            {shown.length} {shown.length > 1 ? 'lignes affichées' : 'ligne affichée'} sur {total}
            {shown.length < rows.length && ` (${rows.length} correspondent aux filtres)`}
          </p>
          {shown.length < rows.length && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className="chip h-11 cursor-pointer rounded-lg border border-field bg-card px-4 text-sm font-semibold text-ink hover:bg-page"
            >
              Afficher {Math.min(PAGE, rows.length - shown.length)} lignes de plus
            </button>
          )}
        </div>
      </section>
    </Main>
  )
}

export function Dashboard() {
  return <WithModel skeleton={<DashboardSkeleton />}>{(model) => <DashboardView model={model} />}</WithModel>
}
