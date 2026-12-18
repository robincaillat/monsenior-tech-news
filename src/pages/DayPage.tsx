import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { productConfig, productRank } from '../data/config'
import { longDate } from '../data/dates'
import type { Day, PR } from '../data/types'
import { track } from '../analytics'
import { Dot, ProductBadge, plural } from '../components/ui'
import { Main, NotFound, Skeleton, WithModel } from '../components/states'
import { prPath, ticketPath } from '../paths'

function DaySkeleton() {
  return (
    <Main className="gap-10">
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-14 w-96 max-w-full" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[7fr_3fr]">
        <Skeleton className="h-96" />
        <Skeleton className="h-72" />
      </div>
    </Main>
  )
}

function PrCard({ pr }: { pr: PR }) {
  const items = pr.items.filter((i) => !i.technical)
  const compact = items.length === 0 && pr.ticketKeys.length === 0
  const head = (
    <div className="flex flex-col gap-1">
      <span className="tabular text-xs font-semibold text-muted">
        PR #{pr.numero} · {pr.time}
      </span>
      <h3 className={`m-0 ${compact ? 'text-lg leading-[1.35] font-bold' : 'text-xl leading-[1.3] font-extrabold tracking-[-0.01em]'}`}>
        <Link to={prPath(pr)} className="text-ink no-underline hover:text-link-hover">
          {pr.displayTitle || pr.titre || '—'}
        </Link>
      </h3>
    </div>
  )
  const seePr = (
    <Link to={prPath(pr)} className="ml-auto inline-flex min-h-11 items-center text-sm font-semibold">
      Voir la PR
    </Link>
  )

  if (compact) {
    return (
      <article className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-card p-6 shadow-card">
        <div className="min-w-0 flex-[1_1_400px]">{head}</div>
        {seePr}
      </article>
    )
  }
  return (
    <article className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-card sm:p-6">
      {head}
      {items.length > 0 && (
        // Sujets seuls : le texte détaillé est sur la page PR.
        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-normal">
          {items.map((it, i) => (
            <li key={i} className="font-semibold">
              {it.topic}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {pr.ticketKeys.map((k) => (
          <Link
            key={k}
            to={ticketPath(k)}
            className="tabular row-link inline-flex min-h-9 items-center rounded-lg px-3 text-[13px] font-bold text-indigo no-underline shadow-ring"
          >
            {k}
          </Link>
        ))}
        {seePr}
      </div>
    </article>
  )
}

function ProductSection({ produit, prs }: { produit: string; prs: PR[] }) {
  const id = `p-${productRank(produit)}`
  const technical = productConfig(produit).technical
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="m-0 flex items-center gap-2.5 text-xl font-extrabold">
        <Dot produit={produit} />
        {produit || '—'}
        {technical && <span className="text-sm font-semibold tracking-normal text-muted">· côté technique</span>}
      </h2>
      {technical ? (
        <ul className="m-0 list-none overflow-hidden rounded-xl bg-card p-0 shadow-card">
          {prs.map((pr, i) => (
            <li key={pr.id} className={i < prs.length - 1 ? 'border-b border-line-soft' : ''}>
              <Link
                to={prPath(pr)}
                className="row-link flex min-h-11 flex-wrap items-baseline gap-x-4 gap-y-1 px-6 py-3.5 text-ink no-underline hover:text-ink"
              >
                <span className="tabular flex-[0_0_96px] text-xs font-semibold text-muted">
                  #{pr.numero} · {pr.time}
                </span>
                <span className="flex-[1_1_300px] text-[15px] leading-normal">{pr.titre || '—'}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        prs.map((pr) => <PrCard key={pr.id} pr={pr} />)
      )}
    </section>
  )
}

/** Le résumé de la journée (onglet `journee`) : une liste de points par produit. */
function Resume({ day }: { day: Day }) {
  return (
    <section aria-labelledby="resume" className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-card sm:p-7">
      <h2 id="resume" className="m-0 text-lg font-extrabold">
        En résumé
      </h2>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
        {day.resumeParts.map((p) => (
          <div key={p.produit ?? ''} className="flex flex-col items-start gap-3">
            {p.produit && <ProductBadge produit={p.produit} />}
            <ul className="m-0 flex list-disc flex-col gap-2 pl-5 marker:text-muted">
              {p.items.map((item) => (
                <li key={item} className="text-base leading-[1.5] text-pretty">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function DayView({ day }: { day: Day }) {
  useEffect(() => {
    track('day_open', { date: day.date })
  }, [day.date])

  const groups = new Map<string, PR[]>()
  for (const pr of day.prs) groups.set(pr.produit, [...(groups.get(pr.produit) ?? []), pr])
  const ordered = [...groups.keys()].sort((a, b) => productRank(a) - productRank(b))
  const noActivity = day.prs.length === 0 && day.tickets.length === 0
  const empty = noActivity && !day.resume

  return (
    <Main className="gap-10">
      <div className="flex flex-col gap-4">
        <Link to="/" className="inline-flex min-h-11 items-center self-start text-sm font-semibold">
          ← Toutes les journées
        </Link>
        <h1 className="m-0 text-[36px] leading-[1.1] font-extrabold sm:text-5xl">{longDate(day.date)}</h1>
        {!noActivity && (
          <p className="tabular m-0 text-base text-muted">
            {plural(day.prs.length, 'PR mergée', 'PR mergées')} ·{' '}
            {plural(day.tickets.length, 'ticket passé en production', 'tickets passés en production')}
          </p>
        )}
      </div>

      {empty && (
        <div className="flex flex-col items-start gap-2 rounded-xl bg-card p-6 shadow-card">
          <p className="m-0 text-base font-semibold">Pas de nouveauté ce jour-là</p>
          <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold">
            Voir toutes les journées
          </Link>
        </div>
      )}

      {day.resume && <Resume day={day} />}

      {!noActivity && (
        // 70 % pour les PR, 30 % pour les tickets ; une seule colonne sous 1024px.
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-10">
            {ordered.map((p) => (
              <ProductSection key={p} produit={p} prs={groups.get(p)!} />
            ))}
            {ordered.length === 0 && <p className="m-0 text-muted">Aucune PR mergée ce jour-là.</p>}
          </div>

      {day.tickets.length > 0 && (
        <section aria-labelledby="tk" className="flex min-w-0 flex-col gap-4">
          <h2 id="tk" className="m-0 text-xl font-extrabold">
            Tickets passés en production
          </h2>
          <ul className="m-0 list-none overflow-hidden rounded-xl bg-card p-0 shadow-card">
            {day.tickets.map((t, i) => (
              <li key={t.cle} className={i < day.tickets.length - 1 ? 'border-b border-line-soft' : ''}>
                <Link
                  to={ticketPath(t.cle)}
                  className="row-link flex min-h-11 flex-col gap-1 px-5 py-3.5 text-ink no-underline hover:text-ink"
                >
                  <span className="tabular text-[13px] font-bold text-indigo">{t.cle}</span>
                  <span className="text-sm leading-[1.45]">{t.titre || '—'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
        </div>
      )}
    </Main>
  )
}

export function DayPage() {
  const { date = '' } = useParams()
  return (
    <WithModel skeleton={<DaySkeleton />}>
      {(model) => {
        const day = model.getDay(date)
        return day ? <DayView day={day} /> : <NotFound />
      }}
    </WithModel>
  )
}
