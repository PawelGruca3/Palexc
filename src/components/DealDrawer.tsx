import { useEffect, useState } from 'react'
import {
  DEAL_TRACKS,
  PILOT_TYPES,
  PILOT_LABELS,
  SOURCES,
  STAGES,
  type DealTrack,
  type Owner,
  type Source,
  type Stage,
} from '../../shared/constants'
import type { Activity, Company, Deal, DocumentRef, Payment, Person } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { useLabels } from '../context'
import { formatDate, formatEur, moneyOrNull } from '../format'
import { ActivityForm } from './ActivityForm'
import { WonDialog } from './StageDialogs'
import { Button, ErrorNote, Field, Select, useConfirm } from './ui'

type Draft = {
  title: string
  company_id: string
  primary_contact_id: string
  buyer_track: DealTrack
  stage: Stage
  source: Source
  source_url: string
  owner: Owner
  estimated_value_eur: string
  contracted_value_eur: string
  next_action: string
  next_action_due: string
  pilot_type: string
  sku_or_offer: string
  win_loss_reason: string
}

function fromDeal(deal: Deal | null, owner: Owner, companyId: string): Draft {
  return {
    title: deal?.title || '',
    company_id: deal?.company_id || companyId,
    primary_contact_id: deal?.primary_contact_id || '',
    buyer_track: deal?.buyer_track || 'data_eval',
    stage: deal?.stage || 'new',
    source: deal?.source || 'other',
    source_url: deal?.source_url || '',
    owner: deal?.owner || owner,
    estimated_value_eur: deal?.estimated_value_eur == null ? '' : String(deal.estimated_value_eur),
    contracted_value_eur: deal?.contracted_value_eur == null ? '' : String(deal.contracted_value_eur),
    next_action: deal?.next_action || '',
    next_action_due: deal?.next_action_due || '',
    pilot_type: deal?.pilot_type || '',
    sku_or_offer: deal?.sku_or_offer || '',
    win_loss_reason: deal?.win_loss_reason || '',
  }
}

export function DealDrawer({
  deal,
  creating,
  companies,
  people,
  defaultOwner,
  defaultCompanyId,
  onClose,
  onSaved,
}: {
  deal: Deal | null
  creating: boolean
  companies: Company[]
  people: Person[]
  defaultOwner: Owner
  defaultCompanyId: string
  onClose: () => void
  onSaved: (follow?: Deal) => void
}) {
  const labels = useLabels()
  const confirm = useConfirm()
  const [form, setForm] = useState<Draft>(() => fromDeal(deal, defaultOwner, defaultCompanyId))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [won, setWon] = useState(false)
  const detail = useFetch<{ deal: Deal; payments: Payment[]; activities: Activity[]; documents: DocumentRef[] } | null>(
    deal ? `/api/deals/${deal.id}` : null,
  )
  const loaded = deal && detail.data && 'payments' in detail.data ? detail.data : null

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !won) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, won])

  const contacts = people.filter((person) => !form.company_id || person.company_id === form.company_id || person.id === form.primary_contact_id)
  const contact = people.find((person) => person.id === form.primary_contact_id)
  const set = (patch: Partial<Draft>) => setForm((current) => ({ ...current, ...patch }))

  function payload(stage = form.stage) {
    const estimated = moneyOrNull(form.estimated_value_eur)
    const contracted = moneyOrNull(form.contracted_value_eur)
    if (form.estimated_value_eur.trim() && estimated == null) throw new Error('Estimated value must be a number.')
    if (form.contracted_value_eur.trim() && contracted == null) throw new Error('Contracted value must be a number.')
    return {
      title: form.title,
      company_id: form.company_id || null,
      primary_contact_id: form.primary_contact_id || null,
      buyer_track: form.buyer_track,
      stage,
      source: form.source,
      source_url: form.source_url || null,
      owner: form.owner,
      estimated_value_eur: estimated,
      contracted_value_eur: contracted,
      next_action: form.next_action || null,
      next_action_due: form.next_action_due || null,
      pilot_type: form.pilot_type || null,
      sku_or_offer: form.sku_or_offer || null,
      win_loss_reason: form.win_loss_reason || null,
    }
  }

  async function save(event?: React.FormEvent, extra?: Record<string, unknown>) {
    event?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const body = { ...payload(), ...extra }
      const enteringWon = body.stage === 'won' && deal?.stage !== 'won'
      if (enteringWon && !extra?.first_payment) {
        setWon(true)
        setBusy(false)
        return
      }
      const path = deal ? `/api/deals/${deal.id}` : '/api/deals'
      const method = deal ? 'PATCH' : 'POST'
      const saved = await api<Deal>(path, { method, body: JSON.stringify(body) })
      const follow = deal?.stage !== 'first_contact' && saved.stage === 'first_contact'
      onSaved(follow ? saved : undefined)
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-stone-900/30" onMouseDown={onClose}>
      <aside className="flex h-full w-full max-w-xl flex-col bg-paper shadow-card" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-label={creating ? 'New deal' : 'Deal'}>
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-serif text-2xl">{creating ? 'New deal' : 'Deal'}</h2>
          <div className="flex gap-2">
            <Button variant="ghost" type="button" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" form="deal-form" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </header>
        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-4">
          <form id="deal-form" className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void save(event)} autoComplete="off">
            <div className="sm:col-span-2">
              <Field label="Title">
                <input className="input" value={form.title} onChange={(event) => set({ title: event.target.value })} required autoFocus />
              </Field>
            </div>
            <Field label="Company">
              <Select
                value={form.company_id}
                onChange={(event) => {
                  const company_id = event.target.value
                  const stillValid = people.some((person) => person.id === form.primary_contact_id && (!company_id || person.company_id === company_id))
                  set({ company_id, primary_contact_id: stillValid ? form.primary_contact_id : '' })
                }}
              >
                <option value="">No company</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Primary contact">
              <Select value={form.primary_contact_id} onChange={(event) => set({ primary_contact_id: event.target.value })}>
                <option value="">No contact</option>
                {contacts.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Buyer track">
              <Select value={form.buyer_track} onChange={(event) => set({ buyer_track: event.target.value as DealTrack })}>
                {DEAL_TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {labels.track(track)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Stage">
              <Select value={form.stage} onChange={(event) => set({ stage: event.target.value as Stage })}>
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {labels.stage(stage)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Source">
              <Select value={form.source} onChange={(event) => set({ source: event.target.value as Source })}>
                {SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {labels.source(source)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Source URL">
              <input className="input" value={form.source_url} onChange={(event) => set({ source_url: event.target.value })} />
            </Field>
            <Field label="Owner">
              <Select value={form.owner} onChange={(event) => set({ owner: event.target.value as Owner })}>
                <option value="founder_a">{labels.owner('founder_a')}</option>
                <option value="founder_b">{labels.owner('founder_b')}</option>
              </Select>
            </Field>
            <Field label="Pilot type">
              <Select value={form.pilot_type} onChange={(event) => set({ pilot_type: event.target.value })}>
                <option value="">Not set</option>
                {PILOT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {PILOT_LABELS[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Estimated value (EUR)" hint="Forecast only. Not cash.">
              <input className="input" inputMode="decimal" value={form.estimated_value_eur} onChange={(event) => set({ estimated_value_eur: event.target.value })} />
            </Field>
            <Field label="Contracted value (EUR)">
              <input className="input" inputMode="decimal" value={form.contracted_value_eur} onChange={(event) => set({ contracted_value_eur: event.target.value })} />
            </Field>
            <Field label="Next action">
              <input className="input" value={form.next_action} onChange={(event) => set({ next_action: event.target.value })} />
            </Field>
            <Field label="Next action due">
              <input className="input" type="date" value={form.next_action_due} onChange={(event) => set({ next_action_due: event.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="SKU or offer">
                <input className="input" value={form.sku_or_offer} onChange={(event) => set({ sku_or_offer: event.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Win / loss reason">
                <textarea className="input min-h-20" value={form.win_loss_reason} onChange={(event) => set({ win_loss_reason: event.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <ErrorNote>{error}</ErrorNote>
            </div>
          </form>

          {deal ? (
            <>
              <section className="space-y-3">
                <h3 className="font-serif text-xl">Payments</h3>
                {loaded?.payments.length ? (
                  <ul className="space-y-2 text-sm">
                    {loaded.payments.map((payment) => (
                      <li key={payment.id} className="flex justify-between gap-3 border-b border-line py-2">
                        <span>
                          {formatDate(payment.paid_date)} · {labels.kind(payment.kind)}
                          {payment.note ? <span className="block text-stone-500">{payment.note}</span> : null}
                        </span>
                        <span className="nums">{formatEur(payment.amount_eur)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-stone-500">No payments yet.</p>
                )}
                {(loaded?.deal.stage || deal.stage) === 'won' ? <PaymentAdd dealId={deal.id} onSaved={detail.reload} /> : null}
              </section>
              <section className="space-y-3">
                <h3 className="font-serif text-xl">Activity</h3>
                <ActivityForm personId={form.primary_contact_id} dealId={deal.id} outreachStatus={contact?.outreach_status || deal.contact_outreach_status} onSaved={detail.reload} />
                <ActivityList
                  items={loaded?.activities || []}
                  onDelete={(id) =>
                    confirm.ask({
                      title: 'Delete this activity?',
                      body: 'The note will be removed from the timeline.',
                      confirm: 'Delete activity',
                      action: async () => {
                        await api(`/api/activities/${id}`, { method: 'DELETE' })
                        detail.reload()
                      },
                    })
                  }
                />
              </section>
              <section className="space-y-3">
                <h3 className="font-serif text-xl">Files</h3>
                <DocumentAdd dealId={deal.id} onSaved={detail.reload} />
                <ul className="space-y-2 text-sm">
                  {(loaded?.documents || []).map((document) => (
                    <li key={document.id} className="flex items-start justify-between gap-3 border-b border-line py-2">
                      <span>
                        <span className="font-medium">{document.label}</span>
                        <span className="block break-all text-stone-500">{document.url_or_path}</span>
                      </span>
                      <button
                        type="button"
                        className="text-xs text-clay"
                        onClick={() =>
                          confirm.ask({
                            title: 'Remove this file reference?',
                            body: 'The CRM only forgets the link. It does not delete a file on disk.',
                            confirm: 'Remove',
                            action: async () => {
                              await api(`/api/documents/${document.id}`, { method: 'DELETE' })
                              detail.reload()
                            },
                          })
                        }
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <Button
                variant="danger"
                type="button"
                onClick={() =>
                  confirm.ask({
                    title: 'Delete this deal?',
                    body: 'Payments on this deal leave the revenue tracker. This cannot be undone.',
                    confirm: 'Delete deal',
                    action: async () => {
                      await api(`/api/deals/${deal.id}`, { method: 'DELETE' })
                      onSaved()
                    },
                  })
                }
              >
                Delete deal
              </Button>
            </>
          ) : (
            <p className="text-sm text-stone-500">Save the deal, then log activity, files, and later payments.</p>
          )}
        </div>
      </aside>
      {won ? (
        <WonDialog
          contracted={moneyOrNull(form.contracted_value_eur) ?? moneyOrNull(form.estimated_value_eur)}
          onClose={() => setWon(false)}
          onConfirm={async (body) => {
            await save(undefined, body)
            setWon(false)
          }}
        />
      ) : null}
      {confirm.dialog}
    </div>
  )
}

function PaymentAdd({ dealId, onSaved }: { dealId: string; onSaved: () => void }) {
  const [amount, setAmount] = useState('')
  const [paid, setPaid] = useState('')
  const [kind, setKind] = useState('prepaid')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const value = moneyOrNull(amount)
    if (value == null || value <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    try {
      await api('/api/payments', { method: 'POST', body: JSON.stringify({ deal_id: dealId, amount_eur: value, paid_date: paid, kind, note: note || null }) })
      setAmount('')
      setNote('')
      setError(null)
      onSaved()
    } catch (err) {
      setError(messageOf(err))
    }
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)} autoComplete="off">
      <Field label="Another payment (EUR)">
        <input className="input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
      </Field>
      <Field label="Paid date">
        <input className="input" type="date" value={paid} onChange={(event) => setPaid(event.target.value)} required />
      </Field>
      <Field label="Kind">
        <Select value={kind} onChange={(event) => setKind(event.target.value)}>
          {['prepaid', 'license', 'subscription', 'other'].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Note">
        <input className="input" value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div className="sm:col-span-2">
        <ErrorNote>{error}</ErrorNote>
        <Button className="mt-2" type="submit">
          Add payment
        </Button>
      </div>
    </form>
  )
}

function DocumentAdd({ dealId, onSaved }: { dealId: string; onSaved: () => void }) {
  const [label, setLabel] = useState('')
  const [path, setPath] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    try {
      await api('/api/documents', { method: 'POST', body: JSON.stringify({ label, url_or_path: path, deal_id: dealId, notes: notes || null }) })
      setLabel('')
      setPath('')
      setNotes('')
      setError(null)
      onSaved()
    } catch (err) {
      setError(messageOf(err))
    }
  }
  return (
    <form className="grid gap-3" onSubmit={(event) => void submit(event)} autoComplete="off">
      <Field label="Label">
        <input className="input" value={label} onChange={(event) => setLabel(event.target.value)} required />
      </Field>
      <Field label="URL or local path">
        <input className="input" value={path} onChange={(event) => setPath(event.target.value)} required />
      </Field>
      <Field label="Note">
        <input className="input" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <ErrorNote>{error}</ErrorNote>
      <Button variant="ghost" type="submit">
        Add file reference
      </Button>
    </form>
  )
}

function ActivityList({ items, onDelete }: { items: Activity[]; onDelete: (id: string) => void }) {
  const labels = useLabels()
  if (!items.length) return <p className="text-sm text-stone-500">No activity yet.</p>
  return (
    <ul className="space-y-3">
      {items.map((activity) => (
        <li key={activity.id} className="border-b border-line pb-3 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-medium">
              {labels.activity(activity.type)} · {formatDate(activity.occurred_at)}
            </span>
            <button type="button" className="text-xs text-clay" onClick={() => onDelete(activity.id)}>
              Delete
            </button>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-stone-700">{activity.body}</p>
          <p className="mt-1 text-xs text-stone-500">{labels.owner(activity.created_by)}</p>
        </li>
      ))}
    </ul>
  )
}
