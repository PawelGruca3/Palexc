import { Link } from 'react-router-dom'
import type { OverviewData } from '../../shared/types'
import { useFetch } from '../api'
import { BarChart } from '../components/Charts'
import { ErrorNote, PageHeader, TrackChip } from '../components/ui'
import { useLabels } from '../context'
import { formatDate, formatEur } from '../format'

export function Overview() {
  const labels = useLabels()
  const { data, error } = useFetch<OverviewData>('/api/overview')
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data) return <p className="text-sm text-muted">Loading…</p>
  return (
    <div className="space-y-4">
      <PageHeader title="Overview" />
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-xl">To do</h2>
            <Link className="link text-xs" to="/tasks">Tasks</Link>
          </div>
          {data.tasks.due.length === 0 && data.followUps.length === 0 ? <p className="mt-4 text-sm text-muted">Nothing due.</p> : null}
          <ul className="mt-3 divide-y divide-line">
            {data.tasks.due.map((task) => (
              <li key={task.id} className="py-2 text-sm">
                <span className={task.overdue ? 'text-danger' : ''}>{task.title}</span>
                <span className={`mt-0.5 block text-xs ${task.overdue ? 'text-danger' : 'text-muted'}`}>{formatDate(task.due_date)}</span>
              </li>
            ))}
            {data.followUps.map((deal) => (
              <li key={deal.id} className="py-2 text-sm">
                <Link className="link" to={`/pipeline?deal=${deal.id}`}>{deal.company_name || deal.title}</Link>
                <span className={`mt-0.5 block text-xs ${deal.overdue ? 'text-danger' : 'text-muted'}`}>
                  {labels.stage(deal.stage)} · {deal.next_action || 'No next action'}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <BarChart
          title="Tasks"
          items={[
            { label: 'Open', value: data.tasks.open },
            { label: 'Done', value: data.tasks.done },
          ]}
        />
        <BarChart title="Stage" items={data.stages.map((row) => ({ label: labels.stage(row.stage), value: row.count }))} />
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-xl">Revenue</h2>
            <Link className="link text-xs" to="/revenue">Ledger</Link>
          </div>
          <p className="nums mt-4 font-serif text-4xl">{formatEur(data.revenue.receivedAllTime)}</p>
          <p className="mt-1 text-sm text-muted">received · {formatEur(data.revenue.receivedThisMonth)} this month</p>
          <p className="mt-3 text-sm text-muted">Still to collect {formatEur(data.revenue.outstandingOnWonEur)}</p>
          <div className="meter mt-4" aria-hidden="true">
            <span style={{ width: `${Math.min(100, data.revenue.cashGate.targetEur > 0 ? (data.revenue.receivedAllTime / data.revenue.cashGate.targetEur) * 100 : 0)}%` }} />
          </div>
        </section>
      </div>
      <section className="card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-xl">In conversation</h2>
          <Link className="link text-xs" to="/pipeline">Pipeline</Link>
        </div>
        {data.conversations.length === 0 ? <p className="mt-4 text-sm text-muted">No open deals.</p> : null}
        <ul className="mt-3 divide-y divide-line">
          {data.conversations.map((deal) => (
            <li key={deal.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <Link className="link" to={`/pipeline?deal=${deal.id}`}>{deal.company_name || deal.title}</Link>
              <span className="flex items-center gap-2">
                <TrackChip track={deal.buyer_track} />
                <span className="text-muted">{labels.stage(deal.stage)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-xl">Webpages</h2>
          <Link className="link text-xs" to="/settings">Add in Settings</Link>
        </div>
        {data.pages.length > 0 ? <p className="mt-1 text-xs text-muted">Visit counts are not connected yet.</p> : null}
        {data.pages.length === 0 ? <p className="mt-4 text-sm text-muted">No pages yet.</p> : null}
        <ul className="mt-3 divide-y divide-line">
          {data.pages.map((page) => (
            <li key={page.id} className="flex items-center justify-between gap-4 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate">{page.label}</span>
                <a className="link block truncate text-xs" href={page.url} target="_blank" rel="noreferrer">{page.url.replace(/^https?:\/\//, '')}</a>
              </span>
              <span className="shrink-0 text-right text-xs text-muted">Visits —</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
