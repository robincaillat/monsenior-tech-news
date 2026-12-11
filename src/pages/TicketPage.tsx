import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fullDateTime } from '../data/dates'
import type { Model } from '../data/model'
import type { Ticket } from '../data/types'
import { track } from '../analytics'
import { Breadcrumb, ExternalButton, InlineMd, NeutralBadge, ProductBadge, Sep, StatusBadge, plural } from '../components/ui'
import { Main, NotFound, WithModel } from '../components/states'
import { prPath, ticketPath } from '../paths'
import { DetailSkeleton } from './PRPage'

function Meta({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`bg-card px-5 py-4 ${wide ? 'col-span-full' : ''}`}>
      <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">{label}</dt>
      <dd className="m-0 mt-1.5 text-[15px] font-semibold">{children}</dd>
    </div>
  )
}

function TicketList({ id, title, tickets, footer }: { id: string; title: string; tickets: Ticket[]; footer?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-xl bg-card shadow-card">
      <h2 id={id} className="m-0 border-b border-line-soft px-5 py-4 font-sans text-sm font-bold tracking-normal">
        {title}
      </h2>
      <ul className="m-0 list-none p-0">
        {tickets.map((t, i) => (
          <li key={t.cle} className={`flex flex-col gap-0.5 px-5 py-3 ${i < tickets.length - 1 ? 'border-b border-line-soft' : ''}`}>
            <Link to={ticketPath(t.cle)} className="tabular -my-3 inline-flex min-h-11 items-center self-start text-[13px] font-bold">
              {t.cle}
            </Link>
            <span className="text-sm leading-[1.45]">{t.titre || '—'}</span>
          </li>
        ))}
      </ul>
      {footer}
    </section>
  )
}

function TicketView({ ticket, model }: { ticket: Ticket; model: Model }) {
  const prs = ticket.prIds.map((id) => model.prs.find((p) => p.id === id)!).filter(Boolean)
  const sameKeys = new Set(prs.flatMap((p) => p.ticketKeys))
  sameKeys.delete(ticket.cle)
  const samePr = model.tickets.filter((t) => sameKeys.has(t.cle))
  const epicAll = ticket.epicCle ? model.tickets.filter((t) => t.epicCle === ticket.epicCle && t.cle !== ticket.cle) : []
  const epicShown = epicAll.filter((t) => !sameKeys.has(t.cle)).slice(0, 3)

  return (
    <Main className="gap-8">
      <Breadcrumb>
        <Link to="/dashboard" className="inline-flex min-h-11 items-center">
          Dashboard
        </Link>
        <Sep />
        <span aria-current="page" className="tabular text-ink">
          {ticket.cle}
        </span>
      </Breadcrumb>

      <section className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular text-sm font-extrabold text-navy">{ticket.cle}</span>
            {ticket.type && <NeutralBadge>{ticket.type}</NeutralBadge>}
            {ticket.statut && <StatusBadge statut={ticket.statut} />}
            <ProductBadge produit={ticket.produit} />
          </div>
          <h1 className="m-0 text-[28px] leading-[1.15] font-extrabold sm:text-4xl">{ticket.titre || '—'}</h1>
        </div>
        <ExternalButton href={ticket.url} onClick={() => track('open_jira', { ticket: ticket.cle })}>
          Ouvrir dans Jira
        </ExternalButton>
      </section>

      <dl className="m-0 grid grid-cols-1 gap-px sm:grid-cols-2 overflow-hidden rounded-xl bg-line-soft shadow-card">
        <Meta label="Date de production">
          <span className="tabular">{ticket.dateProduction ? fullDateTime(ticket.dateProduction) : '—'}</span>
        </Meta>
        <Meta label="Pôle">
          {ticket.poles.length
            ? ticket.poles.map((p, i) => (
                <span key={p}>
                  {i > 0 && ', '}
                  <Link to={`/dashboard?pole=${encodeURIComponent(p)}`}>{p}</Link>
                </span>
              ))
            : '—'}
        </Meta>
        <Meta label="Epic" wide>
          {ticket.epicCle || ticket.epicTitre ? (
            <>
              {ticket.epicCle && <span className="tabular">{ticket.epicCle}</span>}
              {ticket.epicCle && ticket.epicTitre && ' · '}
              {ticket.epicTitre}
            </>
          ) : (
            '—'
          )}
        </Meta>
      </dl>

      <div className="flex flex-wrap items-start gap-6">
        {prs.length > 0 && (
          <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-6">
            {prs.map((pr, i) => {
              const item = pr.items.find((it) => it.key === ticket.cle)
              const commits = Number(pr.nbCommits)
              const meta = [
                pr.dateMerge ? `mergée le ${fullDateTime(pr.dateMerge)}` : null,
                pr.nbCommits ? (Number.isFinite(commits) ? plural(commits, 'commit', 'commits') : `${pr.nbCommits} commits`) : null,
              ].filter(Boolean)
              const hid = `pr-${i}`
              return (
                <section key={pr.id} aria-labelledby={hid} className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-card sm:p-6">
                  <h2 id={hid} className="m-0 text-lg font-extrabold">
                    PR liée
                  </h2>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <Link to={prPath(pr)} className="tabular inline-flex min-h-11 items-center text-sm font-bold">
                      {pr.produit || pr.repo} #{pr.numero}
                    </Link>
                    {meta.length > 0 && <span className="tabular text-[13px] font-medium text-muted">{meta.join(' · ')}</span>}
                  </div>
                  <p className="m-0 text-base leading-normal font-semibold">{pr.titre || '—'}</p>
                  {item && (
                    <div className="flex flex-col gap-2 rounded-lg bg-page px-5 py-4">
                      <p className="m-0 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">Description de la PR pour ce ticket</p>
                      <p className="m-0 text-[15px] leading-[1.6]">
                        <InlineMd>{item.raw}</InlineMd>
                      </p>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}

        {(samePr.length > 0 || epicAll.length > 0) && (
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            {samePr.length > 0 && <TicketList id="meme-pr" title="Dans la même PR" tickets={samePr} />}
            {epicAll.length > 0 && (
              <TicketList
                id="meme-epic"
                title={`Même epic · ${plural(epicAll.length, 'ticket', 'tickets')}`}
                tickets={epicShown}
                footer={
                  <Link
                    to={`/dashboard?type=ticket&epic=${encodeURIComponent(ticket.epicCle)}`}
                    className={`flex min-h-11 items-center px-5 text-[13px] font-semibold ${epicShown.length ? 'border-t border-line-soft' : ''}`}
                  >
                    Voir dans le Dashboard
                  </Link>
                }
              />
            )}
          </aside>
        )}
      </div>
    </Main>
  )
}

export function TicketPage() {
  const { cle = '' } = useParams()
  return (
    <WithModel skeleton={<DetailSkeleton />}>
      {(model) => {
        const ticket = model.getTicket(cle)
        return ticket ? <TicketView ticket={ticket} model={model} /> : <NotFound />
      }}
    </WithModel>
  )
}
