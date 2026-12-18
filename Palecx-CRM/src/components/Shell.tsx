import { useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from '../context'
import { Companies } from '../pages/Companies'
import { CompanyDetail } from '../pages/CompanyDetail'
import { Overview } from '../pages/Overview'
import { Guide } from '../pages/Guide'
import { ImportPage } from '../pages/Import'
import { People } from '../pages/People'
import { PersonDetail } from '../pages/PersonDetail'
import { Pipeline } from '../pages/Pipeline'
import { Reports } from '../pages/Reports'
import { Revenue } from '../pages/Revenue'
import { Settings } from '../pages/Settings'
import { Snippets } from '../pages/Snippets'
import { Tasks } from '../pages/Tasks'

type NavItem = { to: string; label: string; end?: boolean; badge?: 'deals' | 'tasks' }

const links: NavItem[] = [
  { to: '/', label: 'Overview', end: true },
  { to: '/pipeline', label: 'Pipeline', badge: 'deals' },
  { to: '/tasks', label: 'Tasks', badge: 'tasks' },
  { to: '/revenue', label: 'Revenue' },
  { to: '/settings', label: 'Settings' },
]

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  function toggle() {
    const next = !document.documentElement.classList.contains('dark')
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('palecx.theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return { dark, toggle }
}

export function Shell() {
  const app = useApp()
  const theme = useTheme()
  const location = useLocation()
  if (!app.settings) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="pane max-w-md px-8 py-10 text-center">
          <p className="font-serif text-3xl">PALECX</p>
          <p className="mt-2 text-sm text-muted">{app.error || 'Loading…'}</p>
          {app.error ? (
            <button className="btn-primary mt-4" onClick={() => void app.reload()}>
              Try again
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col gap-4 p-3 sm:p-4 lg:h-screen lg:flex-row lg:p-5">
      <aside className="pane flex w-full shrink-0 flex-col px-4 py-5 lg:h-full lg:w-[248px] lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="font-serif text-2xl leading-none tracking-tight">PalecX</div>
          <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" aria-pressed={theme.dark} onClick={theme.toggle}>
            {theme.dark ? 'Light' : 'Dark'}
          </button>
        </div>
        <nav className="mt-6 space-y-2">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end ?? false} className={({ isActive }) => `navlink ${isActive ? 'navlink-active' : ''}`}>
              <span>{link.label}</span>
              {link.badge === 'tasks' && app.alerts.overdueTasks > 0 ? <Badge n={app.alerts.overdueTasks} /> : null}
              {link.badge === 'deals' && app.alerts.overdueDeals > 0 ? <Badge n={app.alerts.overdueDeals} /> : null}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="pane flex min-h-[70vh] min-w-0 flex-1 flex-col lg:h-full lg:min-h-0 lg:overflow-hidden">
        {app.gdprVisible ? (
          <div className="banner rounded-t-[28px]">
            <p>{app.settings.gdpr_banner}</p>
            <button type="button" className="shrink-0 text-xs uppercase tracking-wide text-muted" onClick={app.dismissGdpr}>
              Dismiss
            </button>
          </div>
        ) : null}
        <main key={location.pathname} className="page min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          <Routes location={location}>
            <Route path="/" element={<Overview />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/companies/:id" element={<CompanyDetail />} />
            <Route path="/people" element={<People />} />
            <Route path="/people/:id" element={<PersonDetail />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/revenue" element={<Revenue />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/snippets" element={<Snippets />} />
            <Route path="/guide" element={<Guide />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<p className="text-sm text-muted">That page is not in the CRM.</p>} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

function Badge({ n }: { n: number }) {
  return <span className="ml-auto rounded-full bg-canvas px-1.5 text-[10px] leading-4 text-ink">{n}</span>
}
