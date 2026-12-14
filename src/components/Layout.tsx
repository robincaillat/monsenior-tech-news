import { AnnonceButton } from '../admin/AnnonceButton'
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
      <header className="box-content border-b border-line bg-card">
        <div className="mx-auto flex h-[var(--header-h)] max-w-[1200px] flex-wrap items-center justify-between gap-x-4 px-5 sm:flex-nowrap sm:px-8">
          <a href="/" className="flex h-[var(--header-row)] items-center gap-4 no-underline" aria-label="MonSenior, Les nouveautés tech : accueil">
            <img src="/logo.svg" alt="" width={124} height={24} className="block h-6 w-auto" />
            <span aria-hidden="true" className="h-6 w-px bg-line" />
            <span className="text-sm font-semibold text-muted">Les nouveautés tech</span>
          </a>
          <AnnonceButton className="ml-auto sm:order-last sm:ml-0" />
          <nav aria-label="Vues" className="flex h-11 gap-6 self-end text-sm font-semibold sm:h-auto sm:self-stretch">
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
