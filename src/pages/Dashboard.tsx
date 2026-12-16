import { Link } from 'react-router-dom'
import type { DashboardData } from '../../shared/types'
import { useFetch } from '../api'
import { BarChart } from '../components/Charts'
import { CashGate } from '../components/CashGate'
import { ErrorNote, PageHeader } from '../components/ui'
import { useLabels } from '../context'
import { formatDate, formatEur } from '../format'

export function Dashboard() {
  const labels = useLabels()
  const { data, error } = useFetch<DashboardData>('/api/dashboard?view=both')
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data) return <p className="text-sm text-muted">Loading today…</p>
  return (
    <div>
      <PageHeader
        title="Today"
        actions={
          data.totalDeals === 0 ? (
            <div className="flex gap-2">
              <Link className="btn-primary" to="/companies">Add a company</Link>
              <Link className="btn-ghost" to="/import">Import</Link>
            </div>
          ) : null
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
        <CashGate gate={data.cashGate} contractedWon={data.contractedWonEur} />
        <BarChart
          title="Open deals"
          items={[
            { label: 'Data / eval', value: data.openByTrack.data_eval },
            { label: 'Product-testing', value: data.openByTrack.product_testing },
          ]}
        />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat to="/pipeline?track=data_eval" label="Data / eval" value={String(data.openByTrack.data_eval)} hint="open deals" />
        <Stat to="/pipeline?track=product_testing" label="Product-testing" value={String(data.openByTrack.product_testing)} hint="open deals" />
        <Stat to="/tasks?due=today" label="Due today" value={String(data.dueTodayTasks)} hint={data.overdueTasks ? `${data.overdueTasks} overdue` : 'tasks'} />
        <Stat to="/pipeline?next=missing" label="No next action" value={String(data.dealsWithoutNextAction)} hint="open deals" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Stat to="/people?status=blocked" label="Opt-outs" value={String(data.optOuts)} hint="do not start a new contact" />
        <Stat to="/pipeline" label="Open pipeline" value={formatEur(data.pipelineValueEur)} hint="estimated, not cash" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-serif text-2xl">My stuff</h2>
          <h3 className="mt-4 text-xs uppercase tracking-[0.14em] text-muted">Tasks due or overdue</h3>
          {data.myTasks.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing due.</p> : null}
          <ul className="mt-2 divide-y divide-line">
            {data.myTasks.map((task) => (
              <li key={task.id} className="py-2 text-sm">
                <span className={task.overdue ? 'font-medium text-danger' : ''}>{task.title}</span>
                <span className={`mt-0.5 block text-xs ${task.overdue ? 'text-danger' : 'text-muted'}`}>{formatDate(task.due_date)}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-xs uppercase tracking-[0.14em] text-muted">Deals needing a next step</h3>
          {data.myDeals.length === 0 ? <p className="mt-2 text-sm text-muted">No overdue follow-ups.</p> : null}
          <ul className="mt-2 divide-y divide-line">
            {data.myDeals.map((deal) => (
              <li key={deal.id} className="py-2 text-sm">
                <Link className="link" to={`/pipeline?deal=${deal.id}`}>
                  {deal.title}
                </Link>
                <span className={`mt-0.5 block text-xs ${deal.overdue ? 'font-medium text-danger' : 'text-muted'}`}>
                  {deal.next_action || 'No next action'} · {formatDate(deal.next_action_due)}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="font-serif text-2xl">Recent activity</h2>
          <ul className="mt-3 space-y-3">
            {data.recentActivities.map((activity) => (
              <li key={activity.id} className="border-b border-line pb-3 text-sm">
                <p className="text-xs text-muted">
                  {labels.activity(activity.type)} · {formatDate(activity.occurred_at)} · {labels.owner(activity.created_by)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{activity.body}</p>
                <p className="mt-1 text-xs text-muted">{[activity.person_name, activity.deal_title].filter(Boolean).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function Stat({ to, label, value, hint }: { to: string; label: string; value: string; hint: string }) {
  return (
    <Link to={to} className="card block p-4 hover:border-ink/30">
      <p className="text-xs uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="nums mt-2 font-serif text-3xl">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Link>
  )
}
