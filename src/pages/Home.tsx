import { Link } from 'react-router-dom'
import { productConfig, productRank } from '../data/config'
import { longDate, shortDate, weekdayName } from '../data/dates'
import type { Day, DayTopic } from '../data/types'
import { Dot } from '../components/ui'
import { Main, Skeleton, WithModel } from '../components/states'
import { dayPath } from '../paths'

function HomeSkeleton() {
  return (
    <Main className="gap-12 pt-12">
      <Skeleton className="h-12 w-80 max-w-full" />
      <Skeleton className="h-72 rounded-2xl" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[220px]" />
        ))}
      </div>
    </Main>
  )
}

/**
 * Garde au plus `max` topics en servant chaque produit à tour de rôle,
 * pour qu'aucun produit du jour ne disparaisse, puis remet l'ordre d'origine.
 */
export function pickTopics(topics: DayTopic[], max: number): DayTopic[] {
  if (topics.length <= max) return topics
  const queues = new Map<string, number[]>()
  topics.forEach((t, i) => queues.set(t.produit, [...(queues.get(t.produit) ?? []), i]))
  const picked: number[] = []
  while (picked.length < max) {
    for (const q of queues.values()) if (q.length && picked.length < max) picked.push(q.shift()!)
  }
  return picked.sort((a, b) => a - b).map((i) => topics[i])
}

/** Une journée a sa place sur l'accueil si elle a un résumé ou au moins une PR. */
export const onHome = (day: Day) => day.resume !== '' || day.status !== 'empty'

/** Produits cités par le résumé, sinon ceux des PR du jour. */
export function dayProducts(day: Day): string[] {
  if (!day.resume) return day.produits
  const cited = day.resumeParts.flatMap((p) => (p.produit && !productConfig(p.produit).technical ? [p.produit] : []))
  return [...new Set(cited)].sort((a, b) => productRank(a) - productRank(b))
}

/** Les points du résumé, un par ligne, pour la bannière ; sinon les topics des PR. */
export function bannerTopics(day: Day): DayTopic[] {
  if (!day.resume) return day.topics
  return day.resumeParts.flatMap((p) => p.items.map((topic) => ({ produit: p.produit ?? '', topic })))
}

function Banner({ day }: { day: Day }) {
  return (
    <Link
      to={dayPath(day.date)}
      className="hero card-link flex flex-1 flex-wrap items-stretch gap-x-12 gap-y-6 rounded-2xl bg-navy p-6 text-white no-underline hover:text-white sm:p-10"
    >
      <div className="flex flex-[1_1_280px] flex-col justify-between gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-[rgb(203,217,246)] uppercase">Dernière journée</span>
          <span className="font-display text-[40px] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance sm:text-[56px]">
            {longDate(day.date)}
          </span>
        </div>
        <span className="inline-flex h-11 items-center self-start rounded-lg bg-white px-[18px] text-sm font-bold text-navy">Lire la journée</span>
      </div>
      <ul className="m-0 flex flex-[1_1_360px] list-none flex-col justify-center p-0">
        {pickTopics(bannerTopics(day), 6).map((t, i, list) => (
          <li
            key={`${t.produit}-${t.topic}`}
            className={`flex flex-col gap-1 py-3.5 ${i < list.length - 1 ? 'border-b border-white/15' : ''}`}
          >
            {t.produit && (
              <span className="text-xs font-semibold" style={{ color: productConfig(t.produit).onNavy }}>
                {t.produit}
              </span>
            )}
            <span className="text-lg leading-snug font-bold text-pretty sm:text-xl">{t.topic}</span>
          </li>
        ))}
      </ul>
    </Link>
  )
}

const cardHead = (day: Day) => (
  <div className="flex flex-col">
    <span className="text-[13px] font-semibold text-muted">{weekdayName(day.date)}</span>
    <span className="tabular text-[28px] leading-[1.1] font-extrabold tracking-[-0.02em]">{shortDate(day.date)}</span>
  </div>
)

function DayCard({ day }: { day: Day }) {
  if (day.resume) {
    return (
      <Link
        to={dayPath(day.date)}
        className="card-link flex min-h-[220px] flex-1 flex-col gap-3.5 rounded-xl bg-card p-5 text-ink no-underline shadow-card hover:text-ink"
      >
        <div className="flex items-start justify-between gap-2">
          {cardHead(day)}
          <div className="flex gap-1.5 pt-1.5">
            {dayProducts(day).map((p) => (
              <Dot key={p} produit={p} title={p} />
            ))}
          </div>
        </div>
        <div className="flex flex-grow flex-col gap-3">
          {day.resumeParts.map((p) => (
            <div key={p.produit ?? ''} className="flex flex-col gap-1">
              {p.produit && (
                <span className="text-xs font-semibold" style={{ color: productConfig(p.produit).fg }}>
                  {p.produit}
                </span>
              )}
              <ul className="m-0 flex list-disc flex-col gap-1 pl-[18px] marker:text-muted">
                {p.items.map((item) => (
                  <li key={item} className="text-[15px] leading-[1.4] font-semibold">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <span className="text-[13px] font-semibold text-link">Lire la journée</span>
      </Link>
    )
  }
  if (day.status === 'tech') {
    return (
      <Link
        to={dayPath(day.date)}
        className="card-link flex min-h-[220px] flex-1 flex-col gap-3.5 rounded-xl bg-white/55 p-5 text-ink no-underline shadow-ring hover:text-ink"
      >
        {cardHead(day)}
        {day.tickets.length > 0 ? (
          <div className="flex flex-grow flex-col gap-2">
            <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">Tickets passés en production</span>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {day.tickets.slice(0, 4).map((t) => (
                <li key={t.cle} className="text-[15px] leading-[1.4] font-semibold">
                  {t.titre}
                </li>
              ))}
            </ul>
            {day.tickets.length > 4 && <span className="text-[13px] text-muted">et {day.tickets.length - 4} autres</span>}
          </div>
        ) : (
          <p className="m-0 flex-grow text-sm leading-normal text-muted">Changements techniques uniquement</p>
        )}
        <span className="text-[13px] font-semibold text-link">Voir le détail</span>
      </Link>
    )
  }
  return (
    <Link
      to={dayPath(day.date)}
      className="card-link flex min-h-[220px] flex-1 flex-col gap-3.5 rounded-xl bg-card p-5 text-ink no-underline shadow-card hover:text-ink"
    >
      <div className="flex items-start justify-between gap-2">
        {cardHead(day)}
        <div className="flex gap-1.5 pt-1.5">
          {day.produits.map((p) => (
            <Dot key={p} produit={p} title={p} />
          ))}
        </div>
      </div>
      <ul className="m-0 flex flex-grow list-none flex-col gap-2 p-0">
        {pickTopics(day.topics, 4).map((t) => (
          <li key={`${t.produit}-${t.topic}`} className="text-[15px] leading-[1.4] font-semibold">
            {t.topic}
          </li>
        ))}
      </ul>
      <span className="text-[13px] font-semibold text-link">Lire la journée</span>
    </Link>
  )
}

export function Home() {
  return (
    <WithModel skeleton={<HomeSkeleton />}>
      {(model) => {
        const days = model.getDays().filter(onHome)
        const latest = days.find((d) => d.resume || d.status === 'full')
        const rest = days.filter((d) => d !== latest)
        return (
          <Main className="gap-6 pt-10">
            {/* La vitrine suit son contenu, sans dépasser 90 % de l'écran. */}
            <div className="flex flex-col gap-8">
              {/* Titre gardé pour les lecteurs d'écran : il est affiché dans la barre du haut. */}
              <h1 className="sr-only">Les nouveautés tech</h1>
              {latest && <Banner day={latest} />}
            </div>
            {rest.length > 0 && (
              <section aria-labelledby="avant" className="flex flex-col gap-4">
                <h2 id="avant" className="m-0 text-xl font-extrabold">
                  Les jours précédents
                </h2>
                <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4 p-0">
                  {rest.map((d) => (
                    <li key={d.date} className="flex">
                      <DayCard day={d} />
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {days.length === 0 && <p className="m-0 text-muted">Aucune nouveauté pour l’instant.</p>}
          </Main>
        )
      }}
    </WithModel>
  )
}
