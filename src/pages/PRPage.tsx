import { Link, useParams } from 'react-router-dom'
import { isValidDay, longDate, numericDate } from '../data/dates'
import type { Model } from '../data/model'
import type { PR } from '../data/types'
import { track } from '../analytics'
import { Breadcrumb, ExternalButton, Md, NeutralBadge, ProductBadge, Sep, plural, statusText } from '../components/ui'
import { Main, NotFound, Skeleton, WithModel } from '../components/states'
import { dayPath, ticketPath } from '../paths'

export function DetailSkeleton() {
  return (
    <Main className="gap-8">
      <Skeleton className="h-11 w-72 max-w-full" />
      <Skeleton className="h-32" />
      <div className="flex flex-wrap gap-6">
        <Skeleton className="h-80 min-w-0 flex-[2_1_520px]" />
        <Skeleton className="h-60 min-w-0 flex-[1_1_300px]" />
      </div>
    </Main>
  )
}

function PRView({ pr, model }: { pr: PR; model: Model }) {
  const tickets = pr.ticketKeys.map((k) => model.getTicket(k)!).filter(Boolean)
  const hasDay = isValidDay(pr.day)
  const commits = Number(pr.nbCommits)
  const meta = [
    hasDay ? `Mergée le ${numericDate(pr.day)}${pr.time ? ` à ${pr.time}` : ''}` : null,
    pr.nbCommits ? (Number.isFinite(commits) ? plural(commits, 'commit', 'commits') : `${pr.nbCommits} commits`) : null,
  ].filter(Boolean)

  return (
    <Main className="gap-8 pt-6">
      <Breadcrumb>
        <Link to="/" className="inline-flex min-h-11 items-center">
          Journées
        </Link>
        {hasDay && (
          <>
            <Sep />
            <Link to={dayPath(pr.day)} className="inline-flex min-h-11 items-center">
              {longDate(pr.day)}
            </Link>
          </>
        )}
        <Sep />
        <span aria-current="page" className="text-ink">
          PR {pr.produit} #{pr.numero}
        </span>
      </Breadcrumb>

      <section className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular text-sm font-extrabold text-navy">PR #{pr.numero}</span>
            <ProductBadge produit={pr.produit} />
            <NeutralBadge>{pr.repo}</NeutralBadge>
          </div>
          <h1 className="m-0 text-2xl leading-[1.2] font-extrabold break-words sm:text-[32px]">{pr.titre || '—'}</h1>
          {meta.length > 0 && <p className="tabular m-0 text-[15px] text-muted">{meta.join(' · ')}</p>}
        </div>
        <ExternalButton href={pr.url} onClick={() => track('open_github', { pr: pr.id })}>
          Ouvrir dans GitHub
        </ExternalButton>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="desc" className="flex min-w-0 flex-[2_1_520px] flex-col gap-4 rounded-xl bg-card p-5 shadow-card sm:p-7">
          <h2 id="desc" className="m-0 text-lg font-extrabold">
            Description
          </h2>
          {pr.description ? <Md>{pr.description}</Md> : <p className="m-0 text-muted">—</p>}
        </section>

        {tickets.length > 0 && (
          <aside aria-labelledby="tl" className="min-w-0 flex-[1_1_300px] overflow-hidden rounded-xl bg-card shadow-card">
            <h2 id="tl" className="m-0 border-b border-line-soft px-5 py-4 font-sans text-sm font-bold tracking-normal">
              Tickets liés · {tickets.length}
            </h2>
            <ul className="m-0 list-none p-0">
              {tickets.map((t, i) => (
                <li key={t.cle} className={i < tickets.length - 1 ? 'border-b border-line-soft' : ''}>
                  <Link to={ticketPath(t.cle)} className="row-link flex flex-col gap-1 px-5 py-3.5 text-ink no-underline hover:text-ink">
                    <span className="flex justify-between gap-2">
                      <span className="tabular text-[13px] font-bold text-indigo">{t.cle}</span>
                      <span className={`text-xs font-bold ${statusText(t.statut)}`}>{t.statut || '—'}</span>
                    </span>
                    <span className="text-sm leading-[1.45]">{t.titre || '—'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </Main>
  )
}

export function PRPage() {
  const { repo = '', numero = '' } = useParams()
  return (
    <WithModel skeleton={<DetailSkeleton />}>
      {(model) => {
        const pr = model.getPR(repo, numero)
        return pr ? <PRView pr={pr} model={model} /> : <NotFound />
      }}
    </WithModel>
  )
}
