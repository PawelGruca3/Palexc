import { NavLink, Route, Routes } from 'react-router-dom'
import { useApp } from '../context'
import { Companies } from '../pages/Companies'
import { CompanyDetail } from '../pages/CompanyDetail'
import { Dashboard } from '../pages/Dashboard'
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
import type { FounderView } from '../../shared/constants'

const links = [
  { to: '/', label: 'Today', end: true },
  { to: '/pipeline', label: 'Pipeline', badge: 'deals' as const },
  { to: '/tasks', label: 'Tasks', badge: 'tasks' as const },
  { to: '/companies', label: 'Companies' },
  { to: '/people', label: 'People' },
  { to: '/revenue', label: 'Revenue' },
  { to: '/import', label: 'Import' },
  { to: '/reports', label: 'Reports' },
  { to: '/snippets', label: 'Snippets' },
  { to: '/guide', label: 'How we use this' },
  { to: '/settings', label: 'Settings' },
]

export function Shell() {
  const app = useApp()
  if (!app.settings) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="max-w-md text-center">
          <p className="font-serif text-3xl">PALECX</p>
          <p className="mt-2 text-sm text-stone-600">{app.error || 'Loading the CRM…'}</p>
          {app.error ? (
            <button className="btn-primary mt-4" onClick={() => void app.reload()}>
              Try again
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  const names = {
    founder_a: app.settings.founder_a_name,
    founder_b: app.settings.founder_b_name,
    both: 'Both',
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-paper lg:min-h-screen lg:border-b-0 lg:border-r">
        <div className="px-5 pb-3 pt-5">
          <div className="font-serif text-2xl leading-none tracking-tight">PalecX</div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-stone-500">Local CRM</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:block lg:space-y-0.5 lg:overflow-visible lg:pb-6">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `navlink whitespace-nowrap ${isActive ? 'navlink-active' : ''}`}>
              <span>{link.label}</span>
              {link.badge === 'tasks' && app.alerts.overdueTasks > 0 ? <Badge n={app.alerts.overdueTasks} /> : null}
              {link.badge === 'deals' && app.alerts.overdueDeals > 0 ? <Badge n={app.alerts.overdueDeals} /> : null}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <p className="px-1 text-[11px] uppercase tracking-[0.16em] text-stone-500">Showing</p>
          <div className="mt-2 grid grid-cols-3 gap-1 lg:grid-cols-1">
            {(['founder_a', 'founder_b', 'both'] as FounderView[]).map((option) => (
              <button
                key={option}
                type="button"
                className={`truncate rounded-md px-2 py-1.5 text-left text-xs ${app.view === option ? 'bg-teal text-white' : 'bg-stone-100 text-stone-700'}`}
                onClick={() => app.setView(option)}
              >
                {names[option]}
              </button>
            ))}
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        {app.gdprVisible ? (
          <div className="flex items-start justify-between gap-4 border-b border-amber-200 bg-[#f6efe2] px-5 py-2.5 text-sm text-stone-800 sm:px-8">
            <p>{app.settings.gdpr_banner}</p>
            <button type="button" className="shrink-0 text-xs uppercase tracking-wide text-stone-600" onClick={app.dismissGdpr}>
              Dismiss
            </button>
          </div>
        ) : null}
        <main className="px-5 py-6 sm:px-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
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
            <Route path="*" element={<p className="text-sm text-stone-600">That page is not in the CRM.</p>} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

function Badge({ n }: { n: number }) {
  return <span className="ml-auto rounded-full bg-clay px-1.5 text-[10px] leading-4 text-white">{n}</span>
}
