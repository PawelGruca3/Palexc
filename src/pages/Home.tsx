import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { STAGE_LABELS, type Stage } from '../../shared/constants'
import type { HomeData } from '../../shared/types'
import { api, useFetch } from '../api'
import { OutreachWorkspace, dueLabel } from '../components/OutreachWorkspace'
import { useApp } from '../context'
import { formatEur } from '../format'

const SHORT_STAGE: Record<string, string> = {
  new: 'New lead',
  qualified: 'Qualified',
  first_contact: 'First contact',
  discovery: 'Conversation',
  sample_offered: 'Sample offered',
  pilot_running: 'Pilot running',
  negotiation: 'Negotiation',
  won: 'Won — paid',
}

export function Home() {
  const app = useApp()
  const { data, error, reload } = useFetch<HomeData>(`/api/home?view=${app.view}`)

  if (error) return <p className="p-8 text-sm text-clay">{error}</p>
  if (!data) return <div className="p-8 text-sm text-stone-400">Loading…</div>

  const dueSoon = data.queue.filter((item) => item.bucket !== 'later')
  const items = dueSoon.length ? dueSoon : data.queue
  const counts = data.queueCounts
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${data.today}T00:00:00Z`))
  const due = counts.overdue + counts.today + counts.tomorrow

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-white px-6">
        <h1 className="text-base">Today</h1>
        <span className="text-sm text-stone-400">{date}</span>
        <span className="ml-auto flex items-center gap-4 text-sm text-stone-500">
          <span>
            <span className="nums font-medium text-ink">{due}</span> to contact by tomorrow
          </span>
          <span>
            <span className="nums font-medium text-ink">{counts.sentToday}</span> sent today
          </span>
          <Link to="/outreach" className="btn-ghost">
            All outreach <ArrowRight size={14} strokeWidth={1.75} />
          </Link>
        </span>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1">
          <OutreachWorkspace
            items={items}
            today={data.today}
            onChanged={reload}
            verifiedStudents={data.verifiedStudents}
            emptyTitle="Nobody to contact right now"
            emptyBody="Every ready message is sent or scheduled later. New leads come in through Import."
          />
        </div>
        <aside className="w-[300px] shrink-0 space-y-5 overflow-y-auto border-l border-line bg-canvas p-5">
          <CashCard cash={data.cash} />
          <PipelineCard pipeline={data.pipeline} />
          {data.arrivals.replies.length ? (
            <section>
              <h2 className="label mb-2">Replies to answer</h2>
              <ul className="card divide-y divide-line">
                {data.arrivals.replies.map((reply) => (
                  <li key={reply.id}>
                    <Link to={`/people/${reply.id}`} className="flex items-center justify-between px-3.5 py-2.5 text-sm hover:bg-stone-50">
                      <span className="truncate">{reply.name}</span>
                      <span className="text-xs text-stone-400">{reply.status === 'meeting_booked' ? 'Meeting' : 'Replied'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <TasksCard tasks={data.tasksDue} open={data.tasksOpen} today={data.today} onChanged={reload} />
        </aside>
      </div>
    </div>
  )
}

function CashCard({ cash }: { cash: HomeData['cash'] }) {
  const pct = cash.target > 0 ? Math.min(100, (cash.received / cash.target) * 100) : 0
  const days = Math.round((Date.parse(`${cash.targetDate}T00:00:00Z`) - Date.now()) / 86_400_000)
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="label">Cash received</h2>
        <span className="text-xs text-stone-400">{days > 0 ? `${days} days left` : 'Gate date passed'}</span>
      </div>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="nums text-2xl font-semibold tracking-[-0.02em]">{formatEur(cash.received)}</span>
        <span className="nums text-sm text-stone-400">of {formatEur(cash.target)}</span>
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${Math.max(pct, 0)}%` }} />
      </div>
      <dl className="mt-3 space-y-1 text-xs">
        <div className="flex justify-between">
          <dt className="text-stone-500">Open pipeline</dt>
          <dd className="nums text-stone-600">{formatEur(cash.openEstimate)} <span className="text-stone-400">estimate</span></dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-stone-500">Won, contracted</dt>
          <dd className="nums text-stone-600">{formatEur(cash.contracted)}</dd>
        </div>
      </dl>
      <Link to="/revenue" className="mt-3 inline-block text-xs text-accent hover:underline">
        Log a payment
      </Link>
    </section>
  )
}

function PipelineCard({ pipeline }: { pipeline: HomeData['pipeline'] }) {
  const max = Math.max(1, ...pipeline.map((row) => row.data_eval + row.product_testing))
  const total = pipeline.reduce((sum, row) => sum + row.data_eval + row.product_testing, 0)
  return (
    <section className="card">
      <div className="flex items-baseline justify-between px-4 pb-2 pt-4">
        <h2 className="label">Pipeline</h2>
        <span className="flex items-center gap-2.5 text-2xs text-stone-500">
          <span className="flex items-center gap-1"><span className="dot bg-track-test" />Testing</span>
          <span className="flex items-center gap-1"><span className="dot bg-track-eval" />Eval</span>
        </span>
      </div>
      <ul className="px-4 pb-3">
        {pipeline.map((row) => {
          const n = row.data_eval + row.product_testing
          return (
            <li key={row.stage}>
              <Link to={`/pipeline?stage=${row.stage}`} className="group grid grid-cols-[1fr_64px_28px] items-center gap-2 py-1 text-xs">
                <span className={`truncate ${n ? 'text-ink' : 'text-stone-400'} group-hover:underline`} title={STAGE_LABELS[row.stage as Stage]}>
                  {SHORT_STAGE[row.stage]}
                </span>
                <span className="flex h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <span className="bg-track-test" style={{ width: `${(row.product_testing / max) * 100}%` }} />
                  <span className="bg-track-eval" style={{ width: `${(row.data_eval / max) * 100}%` }} />
                </span>
                <span className={`nums text-right ${n ? 'text-ink' : 'text-stone-400'}`}>{n}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <Link to="/pipeline" className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-stone-500 hover:text-ink">
        <span>
          <span className="nums font-medium text-ink">{total}</span> deals
        </span>
        <ArrowRight size={13} strokeWidth={1.75} />
      </Link>
    </section>
  )
}

function TasksCard({ tasks, open, today, onChanged }: { tasks: HomeData['tasksDue']; open: number; today: string; onChanged: () => void }) {
  const app = useApp()
  const toggle = async (id: string) => {
    await api(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ done: true }) })
    onChanged()
    void app.reload()
  }
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="label">Tasks due</h2>
        <Link to="/tasks" className="text-xs text-stone-500 hover:text-ink">
          {open} open
        </Link>
      </div>
      {tasks.length ? (
        <ul className="card divide-y divide-line">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
              <input
                type="checkbox"
                aria-label={`Done: ${task.title}`}
                onChange={() => void toggle(task.id)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-stone-300 accent-[#2F6BEB]"
              />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-5">{task.title}</span>
                <span className={`text-xs ${task.overdue ? 'text-state-late' : 'text-stone-400'}`}>
                  {dueLabel(task.due_date, today)} · {task.owner === 'founder_a' ? app.profiles?.founder_a.short_name : app.profiles?.founder_b.short_name}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone-400">Nothing due by tomorrow.</p>
      )}
    </section>
  )
}
