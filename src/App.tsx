import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { NotFound } from './components/states'
import { AnnoncePage } from './pages/AnnoncePage'
import { Dashboard } from './pages/Dashboard'
import { DayPage } from './pages/DayPage'
import { Home } from './pages/Home'
import { PRPage } from './pages/PRPage'
import { TicketPage } from './pages/TicketPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  // Accolades obligatoires : dans les navigateurs récents, scrollTo renvoie une
  // promesse, que React prendrait pour une fonction de nettoyage et ferait planter
  // le changement de page.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="jours/:date" element={<DayPage />} />
          <Route path="prs/:repo/:numero" element={<PRPage />} />
          <Route path="tickets/:cle" element={<TicketPage />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="annonce" element={<AnnoncePage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
