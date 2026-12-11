import { NavLink, Outlet, useLocation } from 'react-router-dom'

const tab = (active: boolean) =>
  `flex items-center min-h-11 border-b-2 no-underline ${
    active ? 'border-navy text-navy hover:text-navy' : 'border-transparent text-muted hover:text-ink'
  }`

export function Layout() {
  const { pathname } = useLocation()
  const onDashboard = pathname.startsWith('/dashboard')
  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="bg-card border-b border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 px-5 sm:px-8">
          <a href="/" className="flex items-center gap-4 py-4 no-underline" aria-label="Quoi de neuf, accueil">
            <span className="text-xl font-extrabold tracking-[-0.02em] text-navy">MonSenior</span>
            <span aria-hidden="true" className="h-6 w-px bg-line" />
            <span className="text-sm font-semibold text-muted">Quoi de neuf</span>
          </a>
          <nav aria-label="Vues" className="flex gap-6 self-stretch text-sm font-semibold">
            <NavLink to="/" className={() => tab(!onDashboard)} aria-current={!onDashboard ? 'page' : undefined}>
              Journées
            </NavLink>
            <NavLink to="/dashboard" className={() => tab(onDashboard)} aria-current={onDashboard ? 'page' : undefined}>
              Dashboard
            </NavLink>
          </nav>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
