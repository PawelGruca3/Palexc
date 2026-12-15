import { useState } from 'react'
import { ACTIVITY_TYPES, type ActivityType, type Owner } from '../../shared/constants'
import { todayISO } from '../../shared/dates'
import { api, messageOf } from '../api'
import { useApp, useLabels } from '../context'
import { Button, ErrorNote, Field, Select } from './ui'

export function ActivityForm({
  personId,
  dealId,
  outreachStatus,
  onSaved,
}: {
  personId?: string | null
  dealId?: string | null
  outreachStatus?: string | null
  onSaved: () => void
}) {
  const { view } = useApp()
  const labels = useLabels()
  const locked = outreachStatus === 'opted_out' || outreachStatus === 'do_not_contact'
  const [type, setType] = useState<ActivityType>('note')
  const [body, setBody] = useState('')
  const [occurred, setOccurred] = useState(todayISO())
  const [author, setAuthor] = useState<Owner>(view === 'founder_b' ? 'founder_b' : 'founder_a')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/api/activities', {
        method: 'POST',
        body: JSON.stringify({
          person_id: personId || null,
          deal_id: dealId || null,
          type: locked ? 'note' : type,
          body,
          occurred_at: occurred,
          created_by: author,
        }),
      })
      setBody('')
      setType('note')
      onSaved()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)} autoComplete="off">
      {locked ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-clay">
          {outreachStatus === 'opted_out'
            ? 'This person opted out. You can log a note, not a new contact attempt.'
            : 'This person is marked do not contact. You can log a note, not a new contact attempt.'}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Type">
          <Select value={locked ? 'note' : type} onChange={(event) => setType(event.target.value as ActivityType)} disabled={locked}>
            {ACTIVITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {labels.activity(item)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={occurred} onChange={(event) => setOccurred(event.target.value)} required />
        </Field>
        <Field label="Author">
          <Select value={author} onChange={(event) => setAuthor(event.target.value as Owner)}>
            <option value="founder_a">{labels.owner('founder_a')}</option>
            <option value="founder_b">{labels.owner('founder_b')}</option>
          </Select>
        </Field>
      </div>
      <Field label="What happened">
        <textarea className="input min-h-24" value={body} onChange={(event) => setBody(event.target.value)} required />
      </Field>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Log activity'}
      </Button>
    </form>
  )
}
