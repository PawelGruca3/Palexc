import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CHANNELS, OUTREACH_STATUSES } from '../../shared/constants'
import type { Company, Person } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { PersonFields, emptyPerson, personPayload, type PersonDraft } from '../components/RecordForms'
import { Button, DemoBadge, EmptyState, ErrorNote, Modal, PageHeader, Select } from '../components/ui'
import { useApp, useLabels } from '../context'

export function People() {
  const labels = useLabels()
  const { view } = useApp()
  const [params] = useSearchParams()
  const people = useFetch<Person[]>('/api/people')
  const companies = useFetch<Company[]>('/api/companies')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState(params.get('status') || 'all')
  const [owner, setOwner] = useState('all')
  const [channel, setChannel] = useState('all')
  const [open, setOpen] = useState(params.get('new') === '1')
  const [draft, setDraft] = useState<PersonDraft>(emptyPerson(view === 'founder_b' ? 'founder_b' : 'founder_a', params.get('company') || ''))
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (params.get('status')) setStatus(params.get('status') || 'all')
  }, [params])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (people.data || []).filter((person) => {
      if (q && !`${person.name} ${person.email || ''} ${person.company_name || ''}`.toLowerCase().includes(q)) return false
      if (status === 'blocked' && person.outreach_status !== 'opted_out' && person.outreach_status !== 'do_not_contact') return false
      if (status !== 'all' && status !== 'blocked' && person.outreach_status !== status) return false
      if (owner !== 'all' && person.owner !== owner) return false
      if (channel !== 'all' && person.preferred_channel !== channel) return false
      return true
    })
  }, [people.data, query, status, owner, channel])

  async function create(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      await api('/api/people', { method: 'POST', body: JSON.stringify(personPayload(draft)) })
      setOpen(false)
      setDraft(emptyPerson(view === 'founder_b' ? 'founder_b' : 'founder_a'))
      people.reload()
    } catch (err) {
      setFormError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="People"
        lede="Only store what they made public or gave you."
        actions={<Button type="button" onClick={() => setOpen(true)}>Add person</Button>}
      />
      <ErrorNote>{people.error || companies.error}</ErrorNote>
      {people.data && people.data.length === 0 ? (
        <EmptyState title="No people yet" body="Add a contact or import a CSV." action={<Link className="btn-primary" to="/import">Import CSV</Link>} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <input className="input max-w-xs" placeholder="Search people" value={query} onChange={(event) => setQuery(event.target.value)} />
            <Select className="max-w-[12rem]" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">Any status</option>
              <option value="blocked">Opted out or do not contact</option>
              {OUTREACH_STATUSES.map((item) => <option key={item} value={item}>{labels.outreach(item)}</option>)}
            </Select>
            <Select className="max-w-[10rem]" value={owner} onChange={(event) => setOwner(event.target.value)}>
              <option value="all">Any owner</option>
              <option value="founder_a">{labels.owner('founder_a')}</option>
              <option value="founder_b">{labels.owner('founder_b')}</option>
            </Select>
            <Select className="max-w-[10rem]" value={channel} onChange={(event) => setChannel(event.target.value)}>
              <option value="all">Any channel</option>
              {CHANNELS.map((item) => <option key={item} value={item}>{labels.channel(item)}</option>)}
            </Select>
          </div>
          <div className="card overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Channel</th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <Link className="link font-medium" to={`/people/${person.id}`}>{person.name}</Link>
                      {person.is_demo ? <span className="ml-2"><DemoBadge /></span> : null}
                      <span className="block text-xs text-stone-500">{person.title}</span>
                    </td>
                    <td>{person.company_name || '—'}</td>
                    <td className={person.outreach_status === 'opted_out' || person.outreach_status === 'do_not_contact' ? 'font-medium text-clay' : ''}>{labels.outreach(person.outreach_status)}</td>
                    <td>{labels.channel(person.preferred_channel)}</td>
                    <td>{labels.owner(person.owner)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {open ? (
        <Modal title="Add person" onClose={() => setOpen(false)}>
          <form className="space-y-4" onSubmit={(event) => void create(event)} autoComplete="off">
            <PersonFields value={draft} onChange={setDraft} companies={companies.data || []} />
            <ErrorNote>{formError}</ErrorNote>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save person'}</Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
