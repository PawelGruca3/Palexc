import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Activity, Company, Deal, Person, Task } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { ActivityForm } from '../components/ActivityForm'
import { PersonFields, personFrom, personPayload, type PersonDraft } from '../components/RecordForms'
import { BackLink, Button, ErrorNote, PageHeader, useConfirm } from '../components/ui'
import { useLabels } from '../context'
import { formatDate } from '../format'

export function PersonDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const labels = useLabels()
  const confirm = useConfirm()
  const detail = useFetch<{ person: Person; activities: Activity[]; tasks: Task[]; deals: Deal[] }>(`/api/people/${id}`)
  const companies = useFetch<Company[]>('/api/companies')
  const [draft, setDraft] = useState<PersonDraft | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (detail.data?.person) setDraft(personFrom(detail.data.person))
  }, [detail.data?.person])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    setFormError(null)
    try {
      await api(`/api/people/${id}`, { method: 'PATCH', body: JSON.stringify(personPayload(draft)) })
      detail.reload()
    } catch (err) {
      setFormError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  if (detail.error) return <ErrorNote>{detail.error}</ErrorNote>
  if (!detail.data || !draft) return <p className="text-sm text-stone-500">Loading person…</p>
  const person = detail.data.person
  const blocked = person.outreach_status === 'opted_out' || person.outreach_status === 'do_not_contact'

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink to="/people">All people</BackLink>
      <PageHeader title={person.name} lede={person.is_demo ? 'Demo contact.' : person.title || undefined} />
      {blocked ? (
        <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-clay">
          {labels.outreach(person.outreach_status)}. Do not start a new contact attempt.
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <form className="card space-y-4 p-5" onSubmit={(event) => void save(event)} autoComplete="off">
          <PersonFields value={draft} onChange={setDraft} companies={companies.data || []} />
          <ErrorNote>{formError}</ErrorNote>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
            <Button
              variant="danger"
              type="button"
              onClick={() =>
                confirm.ask({
                  title: 'Delete this person?',
                  body: 'Deals keep going without this contact. Notes that were only about them are removed.',
                  confirm: 'Delete person',
                  action: async () => {
                    await api(`/api/people/${id}`, { method: 'DELETE' })
                    navigate('/people')
                  },
                })
              }
            >
              Delete
            </Button>
          </div>
        </form>
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="font-serif text-2xl">Timeline</h2>
            <div className="mt-4">
              <ActivityForm personId={person.id} outreachStatus={person.outreach_status} onSaved={detail.reload} />
            </div>
            <ul className="mt-4 space-y-3">
              {detail.data.activities.map((activity) => (
                <li key={activity.id} className="border-b border-line pb-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{labels.activity(activity.type)} · {formatDate(activity.occurred_at)}</span>
                    <button
                      type="button"
                      className="text-xs text-clay"
                      onClick={() =>
                        confirm.ask({
                          title: 'Delete this activity?',
                          body: 'The note will be removed from the timeline.',
                          confirm: 'Delete activity',
                          action: async () => {
                            await api(`/api/activities/${activity.id}`, { method: 'DELETE' })
                            detail.reload()
                          },
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap">{activity.body}</p>
                </li>
              ))}
              {detail.data.activities.length === 0 ? <li className="text-sm text-stone-500">No activity yet.</li> : null}
            </ul>
          </section>
          <section className="card p-5 text-sm">
            <h2 className="font-serif text-2xl">Deals</h2>
            <ul className="mt-3 divide-y divide-line">
              {detail.data.deals.map((deal) => (
                <li key={deal.id} className="py-2">
                  <Link className="link" to={`/pipeline?deal=${deal.id}`}>{deal.title}</Link>
                  <span className="block text-xs text-stone-500">{labels.stage(deal.stage)}</span>
                </li>
              ))}
              {detail.data.deals.length === 0 ? <li className="py-2 text-stone-500">No deals.</li> : null}
            </ul>
          </section>
        </div>
      </div>
      {confirm.dialog}
    </div>
  )
}
