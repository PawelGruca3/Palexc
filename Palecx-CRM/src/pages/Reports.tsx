import type { ReportsData } from '../../shared/types'
import { useFetch } from '../api'
import { BarChart } from '../components/Charts'
import { ErrorNote, PageHeader, TrackChip } from '../components/ui'
import { useLabels } from '../context'
import { formatEur } from '../format'

export function Reports() {
  const labels = useLabels()
  const { data, error } = useFetch<ReportsData>('/api/reports')
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data) return <p className="text-sm text-muted">Loading reports…</p>
  const top = data.funnel[0]?.reached || 0
  return (
    <div className="space-y-4">
      <PageHeader title="Reports" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Callout label="Open pipeline" value={formatEur(data.pipelineValueEur)} />
        <Callout label="Contracted on won deals" value={formatEur(data.contractedWonEur)} />
        <Callout
          label="Contacted → replied"
          value={data.response.rate == null ? '—' : `${Math.round(data.response.rate * 100)}%`}
          hint={`${data.response.replied} replied out of ${data.response.contacted} contacted`}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart title="Deals in each stage" items={data.funnel.filter((row) => row.inStage > 0).map((row) => ({ label: labels.stage(row.stage), value: row.inStage }))} />
        <BarChart title="Cash by month" items={data.cashByMonth.map((row) => ({ label: row.month, value: row.amount, display: formatEur(row.amount) }))} />
      </div>
      <section className="card overflow-x-auto p-5">
        <h2 className="font-serif text-xl">Stage detail</h2>
        <p className="mt-1 text-sm text-muted">Reached is this stage or further. Lost {data.lost}. Nurture {data.nurture}.</p>
        <table className="data mt-3">
          <thead><tr><th>Stage</th><th>In stage</th><th>Reached</th><th>Share of funnel</th></tr></thead>
          <tbody>
            {data.funnel.map((row) => (
              <tr key={row.stage}>
                <td>{labels.stage(row.stage)}</td>
                <td className="nums">{row.inStage}</td>
                <td className="nums">{row.reached}</td>
                <td className="nums">{top ? `${Math.round((row.reached / top) * 100)}%` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card overflow-x-auto p-4">
        <h2 className="font-serif text-2xl">Deals by source</h2>
        <table className="data mt-3">
          <thead><tr><th>Source</th><th>Deals</th><th>Open estimate</th></tr></thead>
          <tbody>
            {data.bySource.map((row) => (
              <tr key={row.source}><td>{labels.source(row.source)}</td><td className="nums">{row.count}</td><td className="nums">{formatEur(row.estimated)}</td></tr>
            ))}
            {data.bySource.length === 0 ? <tr><td colSpan={3}>No deals yet.</td></tr> : null}
          </tbody>
        </table>
      </section>
      <section className="card overflow-x-auto p-4">
        <h2 className="font-serif text-2xl">Deals by track</h2>
        <table className="data mt-3">
          <thead><tr><th>Track</th><th>Open</th><th>Open estimate</th><th>Won contract</th><th>Cash received</th></tr></thead>
          <tbody>
            {data.byTrack.map((row) => (
              <tr key={row.track}>
                <td><TrackChip track={row.track} /></td>
                <td className="nums">{row.openCount}</td>
                <td className="nums">{formatEur(row.openEstimated)}</td>
                <td className="nums">{formatEur(row.contractedWon)}</td>
                <td className="nums">{formatEur(row.received)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function Callout({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <section className="card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="nums mt-2 font-serif text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </section>
  )
}
