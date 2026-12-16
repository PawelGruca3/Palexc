import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { STAGES, type Stage } from '../../shared/constants'
import type { Deal } from '../../shared/types'
import { useLabels } from '../context'
import { formatDate, formatEur } from '../format'
import { TrackChip } from './ui'

export function Kanban({
  deals,
  stages,
  onOpen,
  onStage,
}: {
  deals: Deal[]
  stages: readonly Stage[]
  onOpen: (deal: Deal) => void
  onStage: (deal: Deal, stage: Stage) => void
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  function onDragEnd(event: DragEndEvent) {
    const deal = deals.find((item) => item.id === event.active.id)
    const stage = String(event.over?.id || '').replace(/^col:/, '') as Stage
    if (!deal || !stage || deal.stage === stage) return
    onStage(deal, stage)
  }
  const columns = stages.length ? stages : STAGES
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {columns.map((stage) => (
          <Column key={stage} stage={stage} deals={deals.filter((deal) => deal.stage === stage)} onOpen={onOpen} />
        ))}
      </div>
    </DndContext>
  )
}

function Column({ stage, deals, onOpen }: { stage: Stage; deals: Deal[]; onOpen: (deal: Deal) => void }) {
  const labels = useLabels()
  const { setNodeRef, isOver } = useDroppable({ id: `col:${stage}` })
  return (
    <section ref={setNodeRef} className={`glass w-64 shrink-0 rounded-2xl p-2 ${isOver ? 'ring-1 ring-ink' : ''}`}>
      <header className="flex items-baseline justify-between px-1 py-2">
        <h2 className="text-sm font-medium text-ink">{labels.stage(stage)}</h2>
        <span className="nums text-xs text-muted">{deals.length}</span>
      </header>
      <div className="min-h-48 space-y-2">
        {deals.map((deal) => (
          <Card key={deal.id} deal={deal} onOpen={onOpen} />
        ))}
      </div>
    </section>
  )
}

function Card({ deal, onOpen }: { deal: Deal; onOpen: (deal: Deal) => void }) {
  const labels = useLabels()
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id })
  const money = deal.stage === 'won' ? `${formatEur(deal.payment_total)} in` : formatEur(deal.estimated_value_eur)
  return (
    <article ref={setNodeRef} className={`card p-3 ${isDragging ? 'opacity-40' : ''}`}>
      <div className="flex items-start gap-2">
        <button type="button" className="cursor-grab px-0.5 text-muted" aria-label="Drag deal" {...listeners} {...attributes}>
          ::
        </button>
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(deal)}>
          <div className="flex flex-wrap items-center gap-1">
            <TrackChip track={deal.buyer_track} />
          </div>
          <p className="mt-2 text-sm font-medium leading-5">{deal.title}</p>
          <p className="mt-1 truncate text-xs text-muted">{deal.company_name || 'No company'}</p>
          <p className="nums mt-2 text-sm">{money}</p>
          {deal.next_action ? <p className="mt-1 line-clamp-2 text-xs text-muted">{deal.next_action}</p> : <p className="mt-1 text-xs text-muted">No next action</p>}
          {deal.next_action_due ? (
            <p className={`mt-1 text-xs ${deal.overdue ? 'font-medium text-danger' : 'text-muted'}`}>{formatDate(deal.next_action_due)}</p>
          ) : null}
          <p className="mt-2 text-xs text-muted">{labels.owner(deal.owner)}</p>
        </button>
      </div>
    </article>
  )
}
