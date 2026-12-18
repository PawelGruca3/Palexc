import { FUNNEL_STAGES, OUTREACH_ACTIVITY_TYPES, type Stage } from './constants'
import { addDays } from './dates'

export function isOpenStage(stage: string): boolean {
  return stage !== 'won' && stage !== 'lost'
}

export function isOverdue(due: string | null | undefined, stage: string, today: string): boolean {
  if (!due) return false
  if (!isOpenStage(stage)) return false
  return due.slice(0, 10) < today
}

export function isDueSoon(due: string | null | undefined, stage: string, today: string): boolean {
  if (!due) return false
  if (!isOpenStage(stage)) return false
  return due.slice(0, 10) <= addDays(today, 7)
}

export function sumPayments(payments: { amount_eur: number }[]): number {
  const total = payments.reduce((sum, payment) => sum + (Number(payment.amount_eur) || 0), 0)
  return Math.round(total * 100) / 100
}

export function gatePercent(received: number, target: number): number {
  if (!(target > 0)) return 0
  return (received / target) * 100
}

/** Cash still expected on a won contract. Never treats the contract itself as money received. */
export function outstanding(contracted: number | null | undefined, received: number): number {
  const contractedValue = contracted ?? 0
  return Math.max(0, Math.round((contractedValue - received) * 100) / 100)
}

export function validateWonTransition(input: {
  contractedValueEur: number | null
  paymentAmountEur: number | null
  paidDate: string | null
}): { ok: true } | { ok: false; error: string } {
  if (input.contractedValueEur == null || !(input.contractedValueEur > 0)) {
    return { ok: false, error: 'A won deal needs a contracted amount greater than zero.' }
  }
  if (input.paymentAmountEur == null || !(input.paymentAmountEur > 0)) {
    return { ok: false, error: 'A won deal needs a real payment amount greater than zero.' }
  }
  if (!input.paidDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)) {
    return { ok: false, error: 'A won deal needs the date the payment arrived.' }
  }
  return { ok: true }
}

export function canDeletePayment(stage: string, paymentCount: number): boolean {
  if (stage === 'won' && paymentCount <= 1) return false
  return true
}

export function activityBlockReason(outreachStatus: string | null | undefined, type: string): string | null {
  if (outreachStatus !== 'opted_out' && outreachStatus !== 'do_not_contact') return null
  if (!(OUTREACH_ACTIVITY_TYPES as readonly string[]).includes(type)) return null
  if (outreachStatus === 'opted_out') {
    return 'This person opted out. Log a note about that, not a new contact attempt.'
  }
  return 'This person is marked do not contact. Log a note, not a new contact attempt.'
}

export function funnelReached(stages: string[], stage: Stage | string): number {
  const target = FUNNEL_STAGES.indexOf(stage as (typeof FUNNEL_STAGES)[number])
  if (target < 0) return 0
  return stages.filter((item) => {
    const index = FUNNEL_STAGES.indexOf(item as (typeof FUNNEL_STAGES)[number])
    return index >= target
  }).length
}

export function stageFromLeadQuality(value: string | undefined | null): 'new' | 'qualified' {
  const v = (value || '').trim().toLowerCase()
  if (!v) return 'new'
  if (['high', 'qualified', 'strong', 'a', 'yes', 'good', 'hot'].includes(v)) return 'qualified'
  if (v.includes('qualif') || v.includes('worth')) return 'qualified'
  return 'new'
}
