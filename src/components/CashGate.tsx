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
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Cash gate</p>
          <p className="nums mt-1 font-serif text-4xl tracking-tight">{formatEur(gate.receivedEur)}</p>
          <p className="mt-1 text-sm text-muted">
            received of {formatEur(gate.targetEur)} by {formatDate(gate.targetDate)}
          </p>
        </div>
        <p className="text-sm text-muted">{daysLabel(gate.daysRemaining)}</p>
      </div>
      <div className="meter mt-4" aria-hidden="true">
        <span style={{ width: `${width}%` }} />
      </div>
      <p className="nums mt-2 text-xs text-muted">{Math.round(percent)}% of the prepaid target</p>
      {!compact && contractedWon != null ? (
        <p className="mt-3 text-sm leading-6 text-muted">
          Won deals are contracted at {formatEur(contractedWon)}. That figure is not cash until a payment is logged.
        </p>
      ) : null}
    </section>
  )
}
