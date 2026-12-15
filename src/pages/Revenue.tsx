import { useState } from 'react'
import { PAYMENT_KINDS, type PaymentKind } from '../../shared/constants'
import type { Payment, RevenueData } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { CashGate } from '../components/CashGate'
import { Button, ErrorNote, Field, Modal, PageHeader, Select, TrackChip, useConfirm } from '../components/ui'
import { useLabels } from '../context'
import { formatDate, formatEur, moneyOrNull } from '../format'
import { todayISO } from '../../shared/dates'

export function Revenue() {
  const labels = useLabels()
  const report = useFetch<RevenueData>('/api/revenue')
  const confirm = useConfirm()
  const [dealId, setDealId] = useState('')
  const [amount, setAmount] = useState('')
  const [paid, setPaid] = useState(todayISO())
  const [kind, setKind] = useState<PaymentKind>('prepaid')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Payment | null>(null)

  async function add(event: React.FormEvent) {
    event.preventDefault()
    const value = moneyOrNull(amount)
    if (value == null || value <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    setError(null)
    try {
      await api('/api/payments', { method: 'POST', body: JSON.stringify({ deal_id: dealId, amount_eur: value, paid_date: paid, kind, note: note || null }) })
      setAmount('')
      setNote('')
      report.reload()
    } catch (err) {
      setError(messageOf(err))
    }
  }

  if (report.error) return <ErrorNote>{report.error}</ErrorNote>
  if (!report.data) return <p className="text-sm text-stone-500">Loading revenue…</p>
  const data = report.data

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Revenue" lede="Cash that has arrived. Pipeline estimates are shown beside it so they are not mistaken for money in the bank." />
      <CashGate gate={data.cashGate} compact />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Money label="Cash received" value={formatEur(data.receivedAllTime)} hint="all payments" />
        <Money label="This month" value={formatEur(data.receivedThisMonth)} hint="by paid date" />
        <Money label="Still to collect" value={formatEur(data.outstandingOnWonEur)} hint={`won contracts ${formatEur(data.contractedWonEur)}`} />
        <Money label="Open pipeline" value={formatEur(data.pipelineValueEur)} hint="estimated, not cash" />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="card p-4 text-sm">
          <h2 className="font-serif text-xl">By track</h2>
          <p className="mt-2 flex justify-between"><span>Data / eval</span><span className="nums">{formatEur(data.byTrack.data_eval)}</span></p>
          <p className="mt-1 flex justify-between"><span>Product-testing</span><span className="nums">{formatEur(data.byTrack.product_testing)}</span></p>
        </section>
        <section className="card p-4 text-sm">
          <h2 className="font-serif text-xl">By kind</h2>
          {PAYMENT_KINDS.map((item) => (
            <p key={item} className="mt-1 flex justify-between"><span>{labels.kind(item)}</span><span className="nums">{formatEur(data.byKind[item] || 0)}</span></p>
          ))}
        </section>
      </div>
      <form className="card mt-4 grid gap-3 p-4 sm:grid-cols-2" onSubmit={(event) => void add(event)} autoComplete="off">
        <div className="sm:col-span-2">
          <h2 className="font-serif text-xl">Log a payment</h2>
          <p className="mt-1 text-sm text-stone-600">Only won deals can take a payment. Move a deal to Won to record the first one.</p>
        </div>
        <Field label="Won deal">
          <Select value={dealId} onChange={(event) => setDealId(event.target.value)} required>
            <option value="">Choose a deal</option>
            {data.wonDeals.map((deal) => (
              <option key={deal.id} value={deal.id}>{deal.company_name ? `${deal.company_name} — ` : ''}{deal.title}</option>
            ))}
          </Select>
        </Field>
        <Field label="Amount (EUR)">
          <input className="input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </Field>
        <Field label="Paid date">
          <input className="input" type="date" value={paid} onChange={(event) => setPaid(event.target.value)} required />
        </Field>
        <Field label="Kind">
          <Select value={kind} onChange={(event) => setKind(event.target.value as PaymentKind)}>
            {PAYMENT_KINDS.map((item) => <option key={item} value={item}>{labels.kind(item)}</option>)}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Note">
            <input className="input" value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={data.wonDeals.length === 0}>Add payment</Button>
        </div>
      </form>
      <div className="card mt-4 overflow-x-auto">
        <table className="data">
          <thead>
            <tr>
              <th>Date</th>
              <th>Company</th>
              <th>Deal</th>
              <th>Track</th>
              <th>Kind</th>
              <th>Amount</th>
              <th>Note</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.payments.map((payment) => (
              <tr key={payment.id}>
                <td>{formatDate(payment.paid_date)}</td>
                <td>{payment.company_name || '—'}</td>
                <td>{payment.deal_title}</td>
                <td>{payment.buyer_track ? <TrackChip track={payment.buyer_track} /> : '—'}</td>
                <td>{labels.kind(payment.kind)}</td>
                <td className="nums">{formatEur(payment.amount_eur)}</td>
                <td className="max-w-xs truncate">{payment.note || '—'}</td>
                <td className="whitespace-nowrap text-right">
                  <button type="button" className="text-sm text-teal" onClick={() => setEditing(payment)}>Edit</button>
                  <button
                    type="button"
                    className="ml-3 text-sm text-clay disabled:text-stone-300"
                    disabled={!payment.can_delete}
                    title={payment.can_delete ? 'Delete payment' : 'A won deal must keep at least one payment.'}
                    onClick={() =>
                      confirm.ask({
                        title: 'Delete this payment?',
                        body: 'It will leave the cash gate total.',
                        confirm: 'Delete payment',
                        action: async () => {
                          await api(`/api/payments/${payment.id}`, { method: 'DELETE' })
                          report.reload()
                        },
                      })
                    }
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {data.payments.length === 0 ? (
              <tr><td colSpan={8} className="text-stone-500">No payments logged.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {editing ? (
        <EditPayment
          payment={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            report.reload()
          }}
        />
      ) : null}
      {confirm.dialog}
    </div>
  )
}

function Money({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <section className="card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{label}</p>
      <p className="nums mt-2 font-serif text-2xl">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{hint}</p>
    </section>
  )
}

function EditPayment({ payment, onClose, onSaved }: { payment: Payment; onClose: () => void; onSaved: () => void }) {
  const labels = useLabels()
  const [amount, setAmount] = useState(String(payment.amount_eur))
  const [paid, setPaid] = useState(payment.paid_date)
  const [kind, setKind] = useState<PaymentKind>(payment.kind)
  const [note, setNote] = useState(payment.note || '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    const value = moneyOrNull(amount)
    if (value == null || value <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    setBusy(true)
    try {
      await api(`/api/payments/${payment.id}`, { method: 'PATCH', body: JSON.stringify({ amount_eur: value, paid_date: paid, kind, note: note || null }) })
      onSaved()
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Edit payment" onClose={onClose}>
      <form className="space-y-3" onSubmit={(event) => void save(event)} autoComplete="off">
        <Field label="Amount (EUR)">
          <input className="input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </Field>
        <Field label="Paid date">
          <input className="input" type="date" value={paid} onChange={(event) => setPaid(event.target.value)} required />
        </Field>
        <Field label="Kind">
          <Select value={kind} onChange={(event) => setKind(event.target.value as PaymentKind)}>
            {PAYMENT_KINDS.map((item) => <option key={item} value={item}>{labels.kind(item)}</option>)}
          </Select>
        </Field>
        <Field label="Note">
          <input className="input" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save payment'}</Button>
        </div>
      </form>
    </Modal>
  )
}
