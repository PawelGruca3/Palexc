import { gatePercent } from '../../shared/rules'
import type { CashGate as CashGateData } from '../../shared/types'
import { daysLabel, formatDate, formatEur } from '../format'

export function CashGate({
  gate,
  contractedWon,
  compact = false,
}: {
  gate: CashGateData
  contractedWon?: number
  compact?: boolean
}) {
  const percent = gatePercent(gate.receivedEur, gate.targetEur)
  const width = Math.max(0, Math.min(100, percent))
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-stone-500">Cash gate</p>
          <p className="nums mt-1 font-serif text-4xl tracking-tight">{formatEur(gate.receivedEur)}</p>
          <p className="mt-1 text-sm text-stone-600">
            received of {formatEur(gate.targetEur)} by {formatDate(gate.targetDate)}
          </p>
        </div>
        <p className="text-sm text-stone-600">{daysLabel(gate.daysRemaining)}</p>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
        <div className="h-full rounded-full bg-teal" style={{ width: `${width}%` }} />
      </div>
      <p className="nums mt-2 text-xs text-stone-500">{Math.round(percent)}% of the prepaid target</p>
      {!compact && contractedWon != null ? (
        <p className="mt-3 text-sm leading-6 text-stone-600">
          Won deals are contracted at {formatEur(contractedWon)}. That figure is not cash until a payment is logged.
        </p>
      ) : null}
    </section>
  )
}
