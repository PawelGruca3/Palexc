import {
  BarChart3,
  BookOpen,
  Building2,
  CheckSquare,
  Euro,
  FileText,
  Inbox,
  KanbanSquare,
  Search,
  Send,
  Settings as SettingsIcon,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from '../context'
import { Companies } from '../pages/Companies'
import { CompanyDetail } from '../pages/CompanyDetail'
import { Guide } from '../pages/Guide'
import { Home } from '../pages/Home'
import { ImportPage } from '../pages/Import'
import { Outreach } from '../pages/Outreach'
import { People } from '../pages/People'
import { PersonDetail } from '../pages/PersonDetail'
import { Pipeline } from '../pages/Pipeline'
import { Profile } from '../pages/Profile'
import { Reports } from '../pages/Reports'
import { Revenue } from '../pages/Revenue'
import { Settings } from '../pages/Settings'
import { Snippets } from '../pages/Snippets'
import { Tasks } from '../pages/Tasks'
import type { FounderView } from '../../shared/constants'
import { CommandMenu } from './CommandMenu'
import { Avatar } from './ui'

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean; count?: 'outreach' | 'tasks' }

const main: Item[] = [
  { to: '/', label: 'Today', icon: Inbox, end: true },
  { to: '/outreach', label: 'Outreach', icon: Send, count: 'outreach' },
  { to: '/pipeline', label: 'Pipeline', icon: KanbanSquare },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare, count: 'tasks' },
]
const records: Item[] = [
  { to: '/people', label: 'People', icon: Users },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/revenue', label: 'Money', icon: Euro },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
]
const tools: Item[] = [
  { to: '/snippets', label: 'Snippets', icon: FileText },
  { to: '/import', label: 'Import', icon: Upload },
  { to: '/guide', label: 'How we work', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

const FULL_BLEED = ['/', '/outreach']

export function Shell() {
  const app = useApp()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMenuOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!app.settings || !app.profiles) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="max-w-md text-center">
          <p className="text-base font-semibold">PALECX</p>
          <p className="mt-1 text-sm text-stone-500">{app.error || 'Loading…'}</p>
          {app.error ? (
            <button className="btn-primary mt-4" onClick={() => void app.reload()}>
              Try again
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  const me = app.view === 'founder_a' ? app.profiles.founder_a : app.profiles.founder_b
  const meKey = app.view === 'founder_a' ? 'founder_a' : 'founder_b'
  const names: Record<FounderView, string> = {
    founder_a: app.profiles.founder_a.short_name,
    founder_b: app.profiles.founder_b.short_name,
    both: 'Both',
  }
  const counts = { outreach: app.outreachReady, tasks: app.alerts.overdueTasks + app.alerts.dueToday }
  const fullBleed = FULL_BLEED.includes(location.pathname)

  const renderItem = (item: Item) => {
    const Icon = item.icon
    const n = item.count ? counts[item.count] : 0
    return (
      <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `navlink ${isActive ? 'navlink-active' : ''}`}>
        <Icon size={16} strokeWidth={1.75} className="shrink-0" />
        <span className="truncate">{item.label}</span>
        {n > 0 ? <span className="nums ml-auto text-xs text-stone-500">{n}</span> : null}
      </NavLink>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-[232px] shrink-0 flex-col border-r border-line bg-canvas">
        <div className="flex h-12 items-center gap-2 px-4">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-ink text-xs font-semibold text-white">P</span>
          <span className="text-sm font-semibold tracking-[-0.01em]">PALECX</span>
        </div>
        <div className="px-3">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex h-8 w-full items-center gap-2 rounded-md border border-line bg-white px-2.5 text-sm text-stone-400 transition-colors hover:border-stone-300"
          >
            <Search size={14} strokeWidth={1.75} />
            <span>Search</span>
            <span className="kbd ml-auto">⌘K</span>
          </button>
        </div>
        <nav className="mt-3 flex-1 overflow-y-auto px-3 pb-4">
          <div className="space-y-px">{main.map(renderItem)}</div>
          <p className="label mb-1 mt-5 px-2.5">Records</p>
          <div className="space-y-px">{records.map(renderItem)}</div>
          <p className="label mb-1 mt-5 px-2.5">Workspace</p>
          <div className="space-y-px">{tools.map(renderItem)}</div>
        </nav>
        <div className="border-t border-line p-3">
          <div className="grid grid-cols-3 rounded-md bg-stone-200/70 p-0.5" role="radiogroup" aria-label="Show work of">
            {(['founder_b', 'founder_a', 'both'] as FounderView[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={app.view === option}
                className={`h-6 truncate rounded-[5px] px-1 text-xs transition-colors ${app.view === option ? 'bg-white font-medium text-ink shadow-lift' : 'text-stone-500 hover:text-ink'}`}
                onClick={() => app.setView(option)}
              >
                {names[option]}
              </button>
            ))}
          </div>
          <NavLink
            to={`/profile/${meKey}`}
            className={({ isActive }) => `mt-2 flex items-center gap-2.5 rounded-md p-1.5 transition-colors hover:bg-stone-200/60 ${isActive ? 'bg-stone-200/80' : ''}`}
          >
            <Avatar name={me.name} size={28} tone="accent" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{me.name}</span>
              <span className="block truncate text-xs text-stone-500">{[me.role, me.city].filter(Boolean).join(' · ')}</span>
            </span>
          </NavLink>
        </div>
      </aside>
      <main className={`min-w-0 flex-1 ${fullBleed ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        <div className={fullBleed ? 'h-full' : 'mx-auto max-w-[1200px] px-8 py-7'}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/outreach" element={<Outreach />} />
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
            <Route path="/profile/:owner" element={<Profile />} />
            <Route path="*" element={<p className="text-sm text-stone-500">That page is not in the CRM.</p>} />
          </Routes>
        </div>
      </main>
      {menuOpen ? <CommandMenu onClose={() => setMenuOpen(false)} /> : null}
    </div>
  )
}
