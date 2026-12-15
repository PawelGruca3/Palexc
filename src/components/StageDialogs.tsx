import { useState } from 'react'
import { PAYMENT_KINDS, PAYMENT_KIND_LABELS, type PaymentKind } from '../../shared/constants'
import { addDays, todayISO } from '../../shared/dates'
import { messageOf } from '../api'
import { moneyOrNull } from '../format'
import { Button, ErrorNote, Field, Modal, Select } from './ui'

export function WonDialog({
  contracted,
  onClose,
  onConfirm,
}: {
  contracted: number | null
  onClose: () => void
  onConfirm: (body: {
    contracted_value_eur: number
    first_payment: { amount_eur: number; paid_date: string; kind: PaymentKind; note: string | null }
  }) => Promise<void>
}) {
  const [contract, setContract] = useState(contracted ? String(contracted) : '')
  const [amount, setAmount] = useState('')
  const [paid, setPaid] = useState(todayISO())
  const [kind, setKind] = useState<PaymentKind>('prepaid')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const contractedValue = moneyOrNull(contract)
    const payment = moneyOrNull(amount)
    if (contractedValue == null || contractedValue <= 0) {
      setError('Enter the contracted amount.')
      return
    }
    if (payment == null || payment <= 0) {
      setError('Enter the cash that actually arrived.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onConfirm({
        contracted_value_eur: contractedValue,
        first_payment: { amount_eur: payment, paid_date: paid, kind, note: note.trim() || null },
      })
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Mark as won" onClose={onClose}>
      <form className="space-y-4" onSubmit={(event) => void submit(event)} autoComplete="off">
        <p className="text-sm leading-6 text-stone-600">
          A deal is won only after money arrives. The contract can be larger than the cash received today.
        </p>
        <Field label="Contracted value (EUR)">
          <input className="input" inputMode="decimal" value={contract} onChange={(event) => setContract(event.target.value)} required autoFocus />
        </Field>
        <Field label="Cash received now (EUR)" hint="This is what counts toward the cash gate.">
          <input className="input" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Paid date">
            <input className="input" type="date" value={paid} onChange={(event) => setPaid(event.target.value)} required />
          </Field>
          <Field label="Kind">
            <Select value={kind} onChange={(event) => setKind(event.target.value as PaymentKind)}>
              {PAYMENT_KINDS.map((item) => (
                <option key={item} value={item}>
                  {PAYMENT_KIND_LABELS[item]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Note">
          <input className="input" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Mark won'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function FollowUpDialog({
  initialAction,
  onClose,
  onSave,
}: {
  initialAction: string
  onClose: () => void
  onSave: (nextAction: string, due: string) => Promise<void>
}) {
  const [action, setAction] = useState(initialAction || 'Follow up')
  const [custom, setCustom] = useState(addDays(todayISO(), 3))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(due: string) {
    setBusy(true)
    setError(null)
    try {
      await onSave(action.trim() || 'Follow up', due)
    } catch (err) {
      setError(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="When should you follow up?" onClose={onClose}>
      <Field label="Next action">
        <input className="input" value={action} onChange={(event) => setAction(event.target.value)} autoFocus />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={() => void save(addDays(todayISO(), 3))}>
          In 3 days
        </Button>
        <Button type="button" disabled={busy} onClick={() => void save(addDays(todayISO(), 7))}>
          In 7 days
        </Button>
        <Button variant="ghost" type="button" onClick={onClose}>
          Skip
        </Button>
      </div>
      <div className="flex items-end gap-2">
        <Field label="Or pick a date">
          <input className="input" type="date" value={custom} onChange={(event) => setCustom(event.target.value)} />
        </Field>
        <Button variant="ghost" type="button" disabled={busy} onClick={() => void save(custom)}>
          Use date
        </Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </Modal>
  )
}
