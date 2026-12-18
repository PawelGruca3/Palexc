import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DEAL_TRACKS, SOURCES, STAGES, type Owner, type Stage } from '../../shared/constants'
import { isOpenStage } from '../../shared/rules'
import type { Company, Deal, Person } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { DealDrawer } from '../components/DealDrawer'
import { Kanban } from '../components/Kanban'
import { FollowUpDialog, WonDialog } from '../components/StageDialogs'
import { BarChart } from '../components/Charts'
import { Button, EmptyState, ErrorNote, PageHeader, Select, TrackChip } from '../components/ui'
import { useLabels } from '../context'
import { formatDate, formatEur } from '../format'

type Editor = { creating: boolean; deal: Deal | null; companyId: string } | null

export function Pipeline() {
  const labels = useLabels()
  const [params] = useSearchParams()
  const deals = useFetch<Deal[]>('/api/deals')
  const companies = useFetch<Company[]>('/api/companies')
  const people = useFetch<Person[]>('/api/people')
  const [track, setTrack] = useState(params.get('track') || 'all')
  const [owner, setOwner] = useState('all')
  const [stage, setStage] = useState('all')
  const [source, setSource] = useState('all')
  const [dueSoon, setDueSoon] = useState(params.get('due') === 'soon')
  const [missing, setMissing] = useState(params.get('next') === 'missing')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<'board' | 'table'>(() => (localStorage.getItem('palecx.pipelineView') === 'table' ? 'table' : 'board'))
  const [editor, setEditor] = useState<Editor>(null)
  const [wonDeal, setWonDeal] = useState<Deal | null>(null)
  const [follow, setFollow] = useState<Deal | null>(null)
  const [moveError, setMoveError] = useState<string | null>(null)

  useEffect(() => {
    if (params.get('track')) setTrack(params.get('track') || 'all')
    setDueSoon(params.get('due') === 'soon')
    setMissing(params.get('next') === 'missing')
  }, [params])

  const openedFor = useRef('')
  useEffect(() => {
    if (!deals.data) return
    const signature = `${params.get('new') || ''}|${params.get('deal') || ''}|${params.get('company') || ''}`
    if (openedFor.current === signature) return
    openedFor.current = signature
    if (params.get('new') === '1') {
      setEditor({ creating: true, deal: null, companyId: params.get('company') || '' })
      return
    }
    const dealId = params.get('deal')
    if (!dealId) return
    const found = deals.data.find((deal) => deal.id === dealId)
    if (found) setEditor({ creating: false, deal: found, companyId: '' })
  }, [params, deals.data])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (deals.data || []).filter((deal) => {
      if (track !== 'all' && deal.buyer_track !== track) return false
      if (owner !== 'all' && deal.owner !== owner) return false
      if (stage !== 'all' && deal.stage !== stage) return false
      if (source !== 'all' && deal.source !== source) return false
      if (dueSoon && !deal.due_soon) return false
      if (missing && (deal.next_action || !isOpenStage(deal.stage))) return false
      if (q && !`${deal.title} ${deal.company_name || ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [deals.data, track, owner, stage, source, dueSoon, missing, query])

  function remember(next: 'board' | 'table') {
    localStorage.setItem('palecx.pipelineView', next)
    setMode(next)
  }

  async function move(deal: Deal, next: Stage) {
    if (deal.stage === next) return
    if (next === 'won') {
      setWonDeal(deal)
      return
    }
    setMoveError(null)
    try {
      const updated = await api<Deal>(`/api/deals/${deal.id}`, { method: 'PATCH', body: JSON.stringify({ stage: next }) })
      if (next === 'first_contact') setFollow(updated)
      deals.reload()
    } catch (error) {
      setMoveError(messageOf(error))
    }
  }

  const defaultOwner: Owner = 'founder_a'

  return (
    <div>
      <PageHeader
        title="Pipeline"
        actions={
          <>
            <Link className="btn-ghost" to="/companies">Companies</Link>
            <Link className="btn-ghost" to="/people">People</Link>
            <Link className="btn-ghost" to="/import">Import</Link>
            <Button variant="ghost" type="button" onClick={() => remember(mode === 'board' ? 'table' : 'board')}>
              {mode === 'board' ? 'Table' : 'Board'}
            </Button>
            <Button type="button" onClick={() => setEditor({ creating: true, deal: null, companyId: '' })}>
              Add deal
            </Button>
          </>
        }
      />
      <ErrorNote>{deals.error || moveError}</ErrorNote>
      <div className="mb-4 grid items-start gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
        <BarChart
          title="By stage"
          items={STAGES.map((item) => ({ label: labels.stage(item), value: (deals.data || []).filter((deal) => deal.stage === item).length })).filter((item) => item.value > 0)}
        />
      <div className="card flex flex-wrap gap-2 p-4">
        <input className="input max-w-xs" placeholder="Search deals" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Select className="max-w-[11rem]" value={track} onChange={(event) => setTrack(event.target.value)}>
          <option value="all">Both tracks</option>
          {DEAL_TRACKS.map((item) => <option key={item} value={item}>{labels.track(item)}</option>)}
        </Select>
        <Select className="max-w-[11rem]" value={owner} onChange={(event) => setOwner(event.target.value)}>
          <option value="all">Any owner</option>
          <option value="founder_a">{labels.owner('founder_a')}</option>
          <option value="founder_b">{labels.owner('founder_b')}</option>
        </Select>
        <Select className="max-w-[14rem]" value={stage} onChange={(event) => setStage(event.target.value)}>
          <option value="all">Any stage</option>
          {STAGES.map((item) => <option key={item} value={item}>{labels.stage(item)}</option>)}
        </Select>
        <Select className="max-w-[10rem]" value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="all">Any source</option>
          {SOURCES.map((item) => <option key={item} value={item}>{labels.source(item)}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={dueSoon} onChange={(event) => setDueSoon(event.target.checked)} />
          Due soon
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={missing} onChange={(event) => setMissing(event.target.checked)} />
          No next action
        </label>
      </div>
      </div>
      {deals.data && deals.data.length === 0 ? (
        <EmptyState title="No deals yet" body="Add a deal or import Reddit tester leads." action={<Button type="button" onClick={() => setEditor({ creating: true, deal: null, companyId: '' })}>Add the first deal</Button>} />
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing matches these filters" body="Clear a filter to see the rest of the pipeline." />
      ) : mode === 'board' ? (
        <Kanban deals={rows} stages={stage === 'all' ? STAGES : [stage as Stage]} onOpen={(deal) => setEditor({ creating: false, deal, companyId: '' })} onStage={(deal, next) => void move(deal, next)} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Deal</th>
                <th>Track</th>
                <th>Stage</th>
                <th>Source</th>
                <th>Owner</th>
                <th>Value</th>
                <th>Next action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((deal) => (
                <tr key={deal.id}>
                  <td>
                    <button type="button" className="link text-left font-medium" onClick={() => setEditor({ creating: false, deal, companyId: '' })}>
                      {deal.title}
                    </button>
                    <span className="block text-xs text-muted">{deal.company_name}</span>
                  </td>
                  <td><TrackChip track={deal.buyer_track} /></td>
                  <td>
                    <Select value={deal.stage} onChange={(event) => void move(deal, event.target.value as Stage)}>
                      {STAGES.map((item) => <option key={item} value={item}>{labels.stage(item)}</option>)}
                    </Select>
                  </td>
                  <td>{labels.source(deal.source)}</td>
                  <td>{labels.owner(deal.owner)}</td>
                  <td className="nums">{deal.stage === 'won' ? formatEur(deal.payment_total) : formatEur(deal.estimated_value_eur)}</td>
                  <td className={deal.overdue ? 'font-medium text-danger' : ''}>
                    {deal.next_action || '—'}
                    <span className="block text-xs">{formatDate(deal.next_action_due)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editor ? (
        <DealDrawer
          key={editor.deal?.id || `new-${editor.companyId}`}
          deal={editor.deal}
          creating={editor.creating}
          companies={companies.data || []}
          people={people.data || []}
          defaultOwner={defaultOwner}
          defaultCompanyId={editor.companyId}
          onClose={() => setEditor(null)}
          onSaved={(nextFollow) => {
            setEditor(null)
            if (nextFollow) setFollow(nextFollow)
            deals.reload()
          }}
        />
      ) : null}
      {wonDeal ? (
        <WonDialog
          contracted={wonDeal.contracted_value_eur ?? wonDeal.estimated_value_eur}
          onClose={() => setWonDeal(null)}
          onConfirm={async (body) => {
            await api(`/api/deals/${wonDeal.id}`, { method: 'PATCH', body: JSON.stringify({ stage: 'won', ...body }) })
            setWonDeal(null)
            deals.reload()
          }}
        />
      ) : null}
      {follow ? (
        <FollowUpDialog
          initialAction={follow.next_action || ''}
          onClose={() => setFollow(null)}
          onSave={async (nextAction, due) => {
            await api(`/api/deals/${follow.id}`, { method: 'PATCH', body: JSON.stringify({ next_action: nextAction, next_action_due: due }) })
            setFollow(null)
            deals.reload()
          }}
        />
      ) : null}
    </div>
  )
}
