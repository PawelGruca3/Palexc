import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { LANGUAGE_LABELS } from '../../shared/constants'
import type { HomeData, QueueItem } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { OutreachWorkspace } from '../components/OutreachWorkspace'
import { useApp } from '../context'

const TRACKS = [
  ['all', 'All'],
  ['product_testing', 'Product-testing'],
  ['data_eval', 'Data / eval'],
] as const

export function Outreach() {
  const app = useApp()
  const queue = useFetch<QueueItem[]>(`/api/outreach?view=${app.view}`)
  const home = useFetch<HomeData>(`/api/home?view=${app.view}`)
  const [track, setTrack] = useState<(typeof TRACKS)[number][0]>('all')
  const [language, setLanguage] = useState('all')
  const [fit, setFit] = useState('all')
  const [query, setQuery] = useState('')

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (queue.data ?? []).filter(
      (item) =>
        (track === 'all' || item.deal?.track === track) &&
        (language === 'all' || (item.message.language || 'en') === language) &&
        (fit === 'all' || item.deal?.priority === fit) &&
        (!q || `${item.person.name} ${item.company ?? ''}`.toLowerCase().includes(q)),
    )
  }, [queue.data, track, language, fit, query])

  const languages = useMemo(() => [...new Set((queue.data ?? []).map((item) => item.message.language || 'en'))].sort(), [queue.data])

  const reload = () => {
    queue.reload()
    home.reload()
  }

  if (queue.error) return <p className="p-8 text-sm text-clay">{queue.error}</p>
  if (!queue.data || !home.data) return <div className="p-8 text-sm text-stone-400">Loading…</div>

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-white px-6">
        <div className="flex h-14 items-center gap-4">
          <h1 className="text-base">Outreach</h1>
          <span className="text-sm text-stone-400">
            <span className="nums font-medium text-ink">{queue.data.length}</span> people with a personalized message ready
          </span>
          <StudentNumber value={home.data.verifiedStudents} onSaved={reload} />
        </div>
        <div className="flex h-11 items-center gap-2">
          <div className="flex rounded-md bg-stone-100 p-0.5" role="tablist" aria-label="Track">
            {TRACKS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={track === key}
                onClick={() => setTrack(key)}
                className={`h-6 rounded-[5px] px-2.5 text-xs transition-colors ${track === key ? 'bg-white font-medium text-ink shadow-lift' : 'text-stone-500 hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <select className="input h-7 w-auto text-xs" value={fit} onChange={(event) => setFit(event.target.value)} aria-label="Fit">
            <option value="all">Any fit</option>
            <option value="high">High fit</option>
            <option value="medium">Medium fit</option>
            <option value="low">Low fit</option>
          </select>
          <select className="input h-7 w-auto text-xs" value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language">
            <option value="all">Any language</option>
            {languages.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_LABELS[code] || code}
              </option>
            ))}
          </select>
          <label className="relative ml-auto">
            <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by name or company" className="input h-7 w-60 pl-8 text-xs" />
          </label>
          <span className="text-xs text-stone-400">
            <span className="kbd">J</span> <span className="kbd">K</span> to move
          </span>
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <OutreachWorkspace
          items={items}
          today={home.data.today}
          onChanged={reload}
          verifiedStudents={home.data.verifiedStudents}
          emptyTitle={queue.data.length ? 'No one matches these filters' : 'Every message is sent'}
          emptyBody={queue.data.length ? 'Clear a filter to see the rest.' : 'Import a new research file to fill the queue again.'}
        />
      </div>
    </div>
  )
}

function StudentNumber({ value, onSaved }: { value: number | null; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ? String(value) : '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    try {
      await api('/api/verified-students', { method: 'PATCH', body: JSON.stringify({ value: draft }) })
      setEditing(false)
      setError(null)
      onSaved()
    } catch (err) {
      setError(messageOf(err))
    }
  }
  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="ml-auto flex items-center gap-2 text-sm text-stone-500 hover:text-ink">
        {value ? (
          <>
            <span className="dot bg-state-ok" />
            <span className="nums font-medium text-ink">{value}</span> verified students in messages
          </>
        ) : (
          <>
            <span className="dot bg-state-none" />
            Set the verified-student number
          </>
        )}
      </button>
    )
  }
  return (
    <span className="ml-auto flex items-center gap-2">
      <label className="text-sm text-stone-500" htmlFor="students">
        Verified students signed up
      </label>
      <input
        id="students"
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value.replace(/[^0-9]/g, ''))}
        onKeyDown={(event) => event.key === 'Enter' && void save()}
        className="input h-7 w-20"
        inputMode="numeric"
      />
      <button type="button" className="btn-primary h-7" onClick={() => void save()}>
        Save
      </button>
      <button type="button" className="btn-quiet h-7" onClick={() => setEditing(false)}>
        Cancel
      </button>
      {error ? <span className="text-xs text-clay">{error}</span> : null}
    </span>
  )
}
