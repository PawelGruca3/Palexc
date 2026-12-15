import { Building2, CornerDownLeft, KanbanSquare, Search, User } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Company, Deal, Person } from '../../shared/types'
import { api } from '../api'

type Entry = { id: string; label: string; hint: string; to: string; kind: 'page' | 'person' | 'company' | 'deal' }

const PAGES: Entry[] = [
  ['Today', '/'],
  ['Outreach', '/outreach'],
  ['Pipeline', '/pipeline'],
  ['Tasks', '/tasks'],
  ['People', '/people'],
  ['Companies', '/companies'],
  ['Money', '/revenue'],
  ['Reports', '/reports'],
  ['Snippets', '/snippets'],
  ['Import', '/import'],
  ['Settings', '/settings'],
].map(([label, to]) => ({ id: `page:${to}`, label, hint: 'Go to', to, kind: 'page' as const }))

export function CommandMenu({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [records, setRecords] = useState<Entry[]>([])

  useEffect(() => {
    input.current?.focus()
    Promise.all([api<Person[]>('/api/people'), api<Company[]>('/api/companies'), api<Deal[]>('/api/deals')])
      .then(([people, companies, deals]) =>
        setRecords([
          ...people.map((p) => ({ id: p.id, label: p.name, hint: p.company_name || 'Person', to: `/people/${p.id}`, kind: 'person' as const })),
          ...companies.map((c) => ({ id: c.id, label: c.name, hint: c.country || 'Company', to: `/companies/${c.id}`, kind: 'company' as const })),
          ...deals.map((d) => ({ id: d.id, label: d.title, hint: 'Deal', to: `/pipeline?deal=${d.id}`, kind: 'deal' as const })),
        ]),
      )
      .catch(() => setRecords([]))
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return PAGES.slice(0, 8)
    const match = (e: Entry) => e.label.toLowerCase().includes(q) || e.hint.toLowerCase().includes(q)
    return [...PAGES.filter(match), ...records.filter(match)].slice(0, 12)
  }, [query, records])

  useEffect(() => setActive(0), [query])

  const go = (entry: Entry | undefined) => {
    if (!entry) return
    navigate(entry.to)
    onClose()
  }

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(results.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') go(results[active])
  }

  const icon = (kind: Entry['kind']) =>
    kind === 'person' ? <User size={15} strokeWidth={1.75} /> : kind === 'company' ? <Building2 size={15} strokeWidth={1.75} /> : kind === 'deal' ? <KanbanSquare size={15} strokeWidth={1.75} /> : <CornerDownLeft size={15} strokeWidth={1.75} />

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/20 pt-[14vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="mx-auto w-full max-w-[560px] overflow-hidden rounded-xl bg-white shadow-pop"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onKey}
      >
        <div className="flex h-12 items-center gap-2.5 border-b border-line px-4">
          <Search size={16} strokeWidth={1.75} className="text-stone-400" />
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people, companies, deals, or jump to a page"
            className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-stone-400"
          />
          <span className="kbd">Esc</span>
        </div>
        <ul className="max-h-[360px] overflow-y-auto p-1.5" role="listbox">
          {results.length === 0 ? <li className="px-3 py-6 text-center text-sm text-stone-500">Nothing matches “{query}”.</li> : null}
          {results.map((entry, index) => (
            <li key={entry.id} role="option" aria-selected={index === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => go(entry)}
                className={`flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-sm ${index === active ? 'bg-stone-100' : ''}`}
              >
                <span className="text-stone-400">{icon(entry.kind)}</span>
                <span className="truncate">{entry.label}</span>
                <span className="ml-auto truncate text-xs text-stone-400">{entry.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
