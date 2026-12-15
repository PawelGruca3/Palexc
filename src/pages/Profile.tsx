import { ArrowUpRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Owner } from '../../shared/constants'
import type { Activity, Deal, FounderProfile, Task } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { Avatar } from '../components/ui'
import { useApp } from '../context'
import { formatDate, formatEur } from '../format'

const SENT_TYPES = ['linkedin', 'email', 'reddit_reply', 'call']

const FIELDS: { key: keyof FounderProfile; label: string; hint?: string; wide?: boolean }[] = [
  { key: 'name', label: 'Full name' },
  { key: 'short_name', label: 'First name', hint: 'Used in the switcher and in task lists.' },
  { key: 'role', label: 'Role' },
  { key: 'city', label: 'City' },
  { key: 'school', label: 'University' },
  { key: 'email', label: 'Work email', hint: 'Optional. Stays in this laptop’s database.' },
  { key: 'linkedin', label: 'LinkedIn URL', wide: true },
  { key: 'focus', label: 'Focus', wide: true },
  { key: 'signature', label: 'Message signature', hint: 'How your notes end, e.g. “— Alexander, PALECX”.', wide: true },
]

export function Profile() {
  const { owner = 'founder_b' } = useParams()
  const who: Owner = owner === 'founder_a' ? 'founder_a' : 'founder_b'
  const other: Owner = who === 'founder_a' ? 'founder_b' : 'founder_a'
  const app = useApp()
  const profile = app.profiles?.[who]
  const [draft, setDraft] = useState<FounderProfile | null>(profile ?? null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const deals = useFetch<Deal[]>('/api/deals')
  const tasks = useFetch<Task[]>('/api/tasks')
  const activities = useFetch<Activity[]>('/api/activities')

  useEffect(() => setDraft(profile ?? null), [profile])

  if (!profile || !draft) return null

  const mine = (deals.data ?? []).filter((deal) => deal.owner === who)
  const open = mine.filter((deal) => deal.stage !== 'won' && deal.stage !== 'lost')
  const byMe = (activities.data ?? []).filter((a) => a.created_by === who)
  const sent = byMe.filter((a) => SENT_TYPES.includes(a.type))
  const openTasks = (tasks.data ?? []).filter((t) => t.owner === who && !t.done)

  const save = async () => {
    setError(null)
    try {
      await api(`/api/profiles/${who}`, { method: 'PATCH', body: JSON.stringify(draft) })
      await app.reload()
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(messageOf(err))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={profile.name} size={56} tone="accent" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl">{profile.name}</h1>
          <p className="text-sm text-stone-500">{[profile.role, profile.city, profile.school].filter(Boolean).join(' · ')}</p>
          {profile.focus ? <p className="mt-0.5 text-sm text-stone-600">{profile.focus}</p> : null}
        </div>
        <Link to={`/profile/${other}`} className="btn-ghost">
          {app.profiles?.[other].short_name}’s profile
        </Link>
      </div>

      <dl className="grid grid-cols-4 divide-x divide-line rounded-lg border border-line bg-white">
        {[
          ['Open deals', String(open.length)],
          ['Open pipeline', formatEur(open.reduce((sum, d) => sum + (d.estimated_value_eur ?? 0), 0))],
          ['Messages sent', String(sent.length)],
          ['Open tasks', String(openTasks.length)],
        ].map(([label, value]) => (
          <div key={label} className="px-5 py-4">
            <dt className="label">{label}</dt>
            <dd className="nums mt-1 text-xl font-semibold tracking-[-0.01em]">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-6">
        <section className="card p-5">
          <h2 className="text-sm">Profile</h2>
          <p className="mt-0.5 text-sm text-stone-500">Shown in the sidebar and used to sign and assign work.</p>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
            {FIELDS.map((field) => (
              <label key={field.key} className={field.wide ? 'col-span-2 block' : 'block'}>
                <span className="mb-1.5 block text-xs font-medium text-stone-600">{field.label}</span>
                <input
                  className="input"
                  value={draft[field.key] ?? ''}
                  onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                />
                {field.hint ? <span className="mt-1 block text-xs text-stone-400">{field.hint}</span> : null}
              </label>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => void save()}>
              Save profile
            </button>
            {saved ? <span className="text-sm text-state-ok">Saved</span> : null}
            {error ? <span className="text-sm text-clay">{error}</span> : null}
            {profile.linkedin ? (
              <a href={profile.linkedin} target="_blank" rel="noreferrer" className="btn-quiet ml-auto">
                LinkedIn <ArrowUpRight size={14} strokeWidth={1.75} />
              </a>
            ) : null}
          </div>
        </section>

        <section>
          <h2 className="label mb-2">Recent work</h2>
          {byMe.length ? (
            <ol className="card divide-y divide-line">
              {byMe.slice(0, 6).map((activity) => (
                <li key={activity.id} className="px-4 py-3">
                  <p className="line-clamp-2 text-sm leading-5">{activity.body.split('\n')[0]}</p>
                  <p className="mt-0.5 text-xs text-stone-400">
                    {formatDate(activity.occurred_at)}
                    {activity.person_name ? ` · ${activity.person_name}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-stone-400">Nothing logged yet.</p>
          )}
        </section>
      </div>
    </div>
  )
}
