import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Company, Deal, Person } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { CompanyFields, companyFrom, companyPayload, type CompanyDraft } from '../components/RecordForms'
import { BackLink, Button, ErrorNote, PageHeader, TrackChip, useConfirm } from '../components/ui'
import { useLabels } from '../context'
import { formatEur } from '../format'

export function CompanyDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const labels = useLabels()
  const confirm = useConfirm()
  const { data, error, reload } = useFetch<{ company: Company; people: Person[]; deals: Deal[] }>(`/api/companies/${id}`)
  const [draft, setDraft] = useState<CompanyDraft | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (data?.company) setDraft(companyFrom(data.company))
  }, [data?.company])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    setFormError(null)
    try {
      await api(`/api/companies/${id}`, { method: 'PATCH', body: JSON.stringify(companyPayload(draft)) })
      reload()
    } catch (err) {
      setFormError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!data || !draft) return <p className="text-sm text-stone-500">Loading company…</p>

  return (
    <div className="mx-auto max-w-4xl">
      <BackLink to="/companies">All companies</BackLink>
      <PageHeader title={data.company.name} lede={data.company.is_demo ? 'Demo company. Delete it when you are done looking around.' : undefined} />
      <form className="card space-y-4 p-5" onSubmit={(event) => void save(event)} autoComplete="off">
        <CompanyFields value={draft} onChange={setDraft} />
        <ErrorNote>{formError}</ErrorNote>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
          <Button
            variant="danger"
            type="button"
            onClick={() =>
              confirm.ask({
                title: 'Delete this company?',
                body: 'People and deals stay, but they will no longer point at this company.',
                confirm: 'Delete company',
                action: async () => {
                  await api(`/api/companies/${id}`, { method: 'DELETE' })
                  navigate('/companies')
                },
              })
            }
          >
            Delete
          </Button>
        </div>
      </form>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl">People</h2>
            <Link className="text-sm text-teal" to={`/people?new=1&company=${id}`}>Add person</Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {data.people.map((person) => (
              <li key={person.id} className="py-2 text-sm">
                <Link className="link" to={`/people/${person.id}`}>{person.name}</Link>
                <span className="block text-xs text-stone-500">{person.title || labels.outreach(person.outreach_status)}</span>
              </li>
            ))}
            {data.people.length === 0 ? <li className="py-2 text-sm text-stone-500">No people linked yet.</li> : null}
          </ul>
        </section>
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl">Deals</h2>
            <Link className="text-sm text-teal" to={`/pipeline?new=1&company=${id}`}>Add deal</Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {data.deals.map((deal) => (
              <li key={deal.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <Link className="link" to={`/pipeline?deal=${deal.id}`}>{deal.title}</Link>
                  <span className="mt-1 block"><TrackChip track={deal.buyer_track} /></span>
                </span>
                <span className="text-right text-xs text-stone-500">
                  {labels.stage(deal.stage)}
                  <br />
                  {deal.stage === 'won'
                    ? `${formatEur(deal.payment_total)} in · ${formatEur(deal.contracted_value_eur)} contracted`
                    : formatEur(deal.estimated_value_eur)}
                </span>
              </li>
            ))}
            {data.deals.length === 0 ? <li className="py-2 text-sm text-stone-500">No deals yet.</li> : null}
          </ul>
        </section>
      </div>
      {confirm.dialog}
    </div>
  )
}
