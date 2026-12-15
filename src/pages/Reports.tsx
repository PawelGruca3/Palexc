import type { ReportsData } from '../../shared/types'
import { useFetch } from '../api'
import { ErrorNote, PageHeader, TrackChip } from '../components/ui'
import { useLabels } from '../context'
import { formatEur } from '../format'

export function Reports() {
  const labels = useLabels()
  const { data, error } = useFetch<ReportsData>('/api/reports')
  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data) return <p className="text-sm text-stone-500">Loading reports…</p>
  const top = data.funnel[0]?.reached || 0
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader title="Reports" lede="A few counts. Open pipeline value is an estimate. Cash received is money already logged." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Callout label="Open pipeline" value={formatEur(data.pipelineValueEur)} />
        <Callout label="Contracted on won deals" value={formatEur(data.contractedWonEur)} />
        <Callout
          label="Contacted → replied"
          value={data.response.rate == null ? '—' : `${Math.round(data.response.rate * 100)}%`}
          hint={`${data.response.replied} replied out of ${data.response.contacted} contacted`}
        />
      </div>
      <section className="card overflow-x-auto p-4">
        <h2 className="font-serif text-2xl">Conversion by stage</h2>
        <p className="mt-1 text-sm text-stone-600">Reached means the deal is in this stage or further along. Lost and nurture sit outside that count. Lost: {data.lost}. Nurture: {data.nurture}.</p>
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
      <section className="card overflow-x-auto p-4">
        <h2 className="font-serif text-2xl">Cash received by month</h2>
        <table className="data mt-3">
          <thead><tr><th>Month</th><th>Amount</th></tr></thead>
          <tbody>
            {data.cashByMonth.map((row) => <tr key={row.month}><td>{row.month}</td><td className="nums">{formatEur(row.amount)}</td></tr>)}
            {data.cashByMonth.length === 0 ? <tr><td colSpan={2}>No payments yet.</td></tr> : null}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function Callout({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <section className="card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{label}</p>
      <p className="nums mt-2 font-serif text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-stone-500">{hint}</p> : null}
    </section>
  )
}
