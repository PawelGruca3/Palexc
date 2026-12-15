import { AlarmClock, ArrowUpRight, Check, Copy, MessageSquareReply, Send, UserX, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LANGUAGE_LABELS, MESSAGE_KIND_LABELS, PLACEHOLDER, STAGE_LABELS, TRACK_LABELS, type Stage } from '../../shared/constants'
import type { QueueItem } from '../../shared/types'
import { api, messageOf } from '../api'
import { useApp } from '../context'
import { Avatar, TrackDot } from './ui'

const BUCKET_LABEL: Record<QueueItem['bucket'], string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  later: 'Later',
}

export function dueLabel(iso: string | null, today: string): string {
  if (!iso) return 'No date'
  if (iso === today) return 'Today'
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const t = new Date(`${today}T00:00:00Z`)
  const diff = Math.round((date.getTime() - t.getTime()) / 86_400_000)
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}

type Toast = { text: string; tone: 'ok' | 'error' }

export function OutreachWorkspace({
  items,
  today,
  onChanged,
  emptyTitle,
  emptyBody,
  verifiedStudents,
}: {
  items: QueueItem[]
  today: string
  onChanged: () => void
  emptyTitle: string
  emptyBody: string
  verifiedStudents: number | null
}) {
  const app = useApp()
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.message.id ?? null)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const selected = items.find((item) => item.message.id === selectedId) ?? items[0] ?? null

  useEffect(() => {
    if (!items.some((item) => item.message.id === selectedId)) setSelectedId(items[0]?.message.id ?? null)
  }, [items, selectedId])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const groups = useMemo(() => {
    const out: { bucket: QueueItem['bucket']; items: QueueItem[] }[] = []
    for (const item of items) {
      const last = out[out.length - 1]
      if (last && last.bucket === item.bucket) last.items.push(item)
      else out.push({ bucket: item.bucket, items: [item] })
    }
    return out
  }, [items])

  const move = useCallback(
    (delta: number) => {
      if (!items.length) return
      const index = Math.max(0, items.findIndex((item) => item.message.id === selected?.message.id))
      const next = items[Math.min(items.length - 1, Math.max(0, index + delta))]
      setSelectedId(next.message.id)
      listRef.current?.querySelector(`[data-id="${next.message.id}"]`)?.scrollIntoView({ block: 'nearest' })
    },
    [items, selected],
  )

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable]')) return
      if (event.key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault()
        move(1)
      } else if (event.key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault()
        move(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [move])

  const afterAction = async (id: string, text: string) => {
    const index = items.findIndex((item) => item.message.id === id)
    const next = items[index + 1] ?? items[index - 1] ?? null
    setLeaving(id)
    window.setTimeout(() => {
      setLeaving(null)
      setSelectedId(next?.message.id ?? null)
      onChanged()
      void app.reload()
    }, 160)
    setToast({ text, tone: 'ok' })
  }

  if (!items.length) {
    return (
      <div className="grid h-full place-items-center px-8">
        <div className="max-w-sm text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-white text-stone-400 ring-1 ring-line">
            <Check size={18} strokeWidth={1.75} />
          </span>
          <h2 className="mt-3 text-base">{emptyTitle}</h2>
          <p className="mt-1 text-sm text-stone-500">{emptyBody}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-full min-h-0">
      <div ref={listRef} className="w-[340px] shrink-0 overflow-y-auto border-r border-line bg-white" role="listbox" aria-label="People to contact">
        {groups.map((group) => (
          <section key={group.bucket}>
            <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b border-line bg-white/95 px-4 text-xs font-medium text-stone-500 backdrop-blur">
              {group.bucket === 'overdue' ? <span className="dot bg-state-late" /> : null}
              {BUCKET_LABEL[group.bucket]}
              <span className="nums text-stone-400">{group.items.length}</span>
            </h3>
            {group.items.map((item) => {
              const active = item.message.id === selected?.message.id
              return (
                <button
                  key={item.message.id}
                  data-id={item.message.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedId(item.message.id)}
                  className={`flex w-full items-start gap-3 border-b border-line/70 px-4 py-3 text-left transition-[background-color,opacity,transform] duration-150 ease-out ${
                    active ? 'bg-accent-soft' : 'hover:bg-stone-50'
                  } ${leaving === item.message.id ? 'translate-x-2 opacity-0' : ''}`}
                >
                  <Avatar name={item.person.name} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{item.person.name}</span>
                      {item.deal?.priority === 'high' ? <span className="text-2xs font-medium text-accent">High fit</span> : null}
                      <span className={`nums ml-auto shrink-0 text-xs ${item.bucket === 'overdue' ? 'text-state-late' : 'text-stone-400'}`}>
                        {dueLabel(item.message.due_date, today)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                      <TrackDot track={item.deal?.track} />
                      <span className="truncate">{item.company}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-stone-400">
                      {MESSAGE_KIND_LABELS[item.message.kind]} · {LANGUAGE_LABELS[item.message.language || 'en'] || item.message.language}
                    </span>
                  </span>
                </button>
              )
            })}
          </section>
        ))}
      </div>
      {selected ? (
        <Composer
          key={selected.message.id}
          item={selected}
          today={today}
          verifiedStudents={verifiedStudents}
          onDone={afterAction}
          onError={(text) => setToast({ text, tone: 'error' })}
          onNumberSet={() => {
            onChanged()
            void app.reload()
          }}
        />
      ) : null}
      {toast ? (
        <div
          role="status"
          className={`absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm shadow-pop ${
            toast.tone === 'ok' ? 'bg-ink text-white' : 'bg-white text-clay ring-1 ring-red-200'
          }`}
        >
          {toast.tone === 'ok' ? <Check size={15} strokeWidth={2} className="text-[#7ee2a8]" /> : null}
          {toast.text}
          <button type="button" aria-label="Dismiss" className="ml-1 opacity-60 hover:opacity-100" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      ) : null}
    </div>
  )
}

function Composer({
  item,
  today,
  verifiedStudents,
  onDone,
  onError,
  onNumberSet,
}: {
  item: QueueItem
  today: string
  verifiedStudents: number | null
  onDone: (id: string, text: string) => void
  onError: (text: string) => void
  onNumberSet: () => void
}) {
  const app = useApp()
  const [text, setText] = useState(item.message.rendered)
  const [busy, setBusy] = useState(false)
  const [number, setNumber] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  const needsNumber = text.includes(PLACEHOLDER)
  const by = app.view === 'founder_a' ? 'founder_a' : app.view === 'founder_b' ? 'founder_b' : item.person.owner
  const nextKind = item.message.kind === 'public_comment' && item.total_steps > 1 ? 'connection note' : 'follow-up check'

  useEffect(() => setText(item.message.rendered), [item.message.rendered])

  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [text])

  const send = async () => {
    if (needsNumber || busy) return
    setBusy(true)
    try {
      await navigator.clipboard?.writeText(text).catch(() => undefined)
      await api(`/api/outreach/${item.message.id}/sent`, { method: 'POST', body: JSON.stringify({ body: text, by }) })
      onDone(item.message.id, `Copied and logged for ${item.person.name}. Next: ${nextKind}.`)
    } catch (err) {
      onError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const defer = async (action: 'snooze' | 'skip') => {
    setBusy(true)
    try {
      await api(`/api/outreach/${item.message.id}/defer`, { method: 'POST', body: JSON.stringify({ action, days: 1 }) })
      onDone(item.message.id, action === 'skip' ? `Skipped ${item.person.name}.` : `${item.person.name} moved to tomorrow.`)
    } catch (err) {
      onError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const outcome = async (status: 'replied' | 'opted_out') => {
    setBusy(true)
    try {
      await api(`/api/people/${item.person.id}/reply`, { method: 'POST', body: JSON.stringify({ status, by }) })
      onDone(item.message.id, status === 'replied' ? `${item.person.name} marked as replied.` : `${item.person.name} opted out. No more messages.`)
    } catch (err) {
      onError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const saveNumber = async () => {
    try {
      await api('/api/verified-students', { method: 'PATCH', body: JSON.stringify({ value: number }) })
      onNumberSet()
    } catch (err) {
      onError(messageOf(err))
    }
  }

  const copyOnly = async () => {
    await navigator.clipboard?.writeText(text).catch(() => undefined)
  }

  const onKey = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      void send()
    }
  }

  const contextLines = (item.context || '')
    .split('\n')
    .filter((line) => line && !line.startsWith('Source:'))
  const stage = item.deal ? STAGE_LABELS[item.deal.stage as Stage] ?? item.deal.stage : null

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-white" onKeyDown={onKey}>
      <div className="mx-auto max-w-[680px] px-8 py-7">
        <div className="flex items-start gap-3.5">
          <Avatar name={item.person.name} size={40} />
          <div className="min-w-0 flex-1">
            <Link to={`/people/${item.person.id}`} className="text-lg font-semibold tracking-[-0.01em] hover:underline">
              {item.person.name}
            </Link>
            <p className="truncate text-sm text-stone-500">{[item.person.title, item.company].filter(Boolean).join(' · ')}</p>
          </div>
          {item.person.url ? (
            <a href={item.person.url} target="_blank" rel="noreferrer" className="btn-ghost shrink-0">
              Open profile <ArrowUpRight size={14} strokeWidth={1.75} />
            </a>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {item.deal ? (
            <span className="pill">
              <TrackDot track={item.deal.track} />
              {TRACK_LABELS[item.deal.track as keyof typeof TRACK_LABELS] ?? item.deal.track}
            </span>
          ) : null}
          {item.deal?.priority ? <span className="pill capitalize">{item.deal.priority} fit</span> : null}
          <span className="pill">
            {item.message.channel === 'linkedin' ? 'LinkedIn' : item.message.channel} · {LANGUAGE_LABELS[item.message.language || 'en'] || item.message.language}
          </span>
          {stage ? <span className="pill">{stage}</span> : null}
          <span className={`pill ${item.bucket === 'overdue' ? 'border-red-200 text-state-late' : ''}`}>Due {dueLabel(item.message.due_date, today).toLowerCase()}</span>
        </div>

        {contextLines.length ? (
          <div className="mt-5 rounded-lg bg-stone-50 px-4 py-3 text-sm leading-6 text-stone-600 ring-1 ring-inset ring-line">
            {contextLines.map((line) => {
              const [head, ...rest] = line.split(': ')
              return rest.length ? (
                <p key={line}>
                  <span className="font-medium text-ink">{head}:</span> {rest.join(': ')}
                </p>
              ) : (
                <p key={line}>{line}</p>
              )
            })}
          </div>
        ) : null}

        <div className="mt-6 flex items-baseline justify-between">
          <h2 className="text-sm">
            {MESSAGE_KIND_LABELS[item.message.kind]}
            <span className="ml-2 font-normal text-stone-400">
              Step {item.message.step > 2 ? item.message.step : item.message.step} of {Math.max(item.total_steps, item.message.step)}
            </span>
          </h2>
          <button type="button" onClick={() => void copyOnly()} className="btn-quiet h-7 px-2 text-xs">
            <Copy size={13} strokeWidth={1.75} /> Copy only
          </button>
        </div>
        <textarea
          ref={area}
          value={text}
          onChange={(event) => setText(event.target.value)}
          spellCheck
          className="input mt-2 min-h-[140px] resize-none px-3.5 py-3 text-base leading-7"
          aria-label="Message"
        />
        <p className="mt-1.5 text-xs text-stone-400">
          {text.length} characters{item.message.kind === 'connection_note' ? ' · LinkedIn notes allow 200' : ''} · edit freely, the CRM logs what you send
        </p>

        {needsNumber ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-[#FFFBEB] px-4 py-3">
            <p className="flex-1 text-sm text-[#7A4A06]">
              The message still says <span className="font-medium">{PLACEHOLDER}</span>. Enter the real number once and every message fills in, or edit the sentence out.
              {verifiedStudents ? null : ' Never guess it.'}
            </p>
            <div className="flex items-center gap-2">
              <input
                value={number}
                onChange={(event) => setNumber(event.target.value.replace(/[^0-9]/g, ''))}
                inputMode="numeric"
                placeholder="e.g. 40"
                aria-label="Verified students signed up"
                className="input w-24"
              />
              <button type="button" className="btn-ghost" disabled={!number} onClick={() => void saveNumber()}>
                Use number
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary h-9 px-4" disabled={needsNumber || busy} onClick={() => void send()}>
            <Send size={15} strokeWidth={1.75} /> Copy &amp; mark sent
            <span className="ml-1 rounded bg-white/20 px-1 text-[11px]">⌘↵</span>
          </button>
          <button type="button" className="btn-ghost h-9" disabled={busy} onClick={() => void defer('snooze')}>
            <AlarmClock size={15} strokeWidth={1.75} /> Tomorrow
          </button>
          <button type="button" className="btn-quiet h-9" disabled={busy} onClick={() => void defer('skip')}>
            Skip
          </button>
          <span className="ml-auto flex items-center gap-1">
            <button type="button" className="btn-quiet h-9" disabled={busy} onClick={() => void outcome('replied')}>
              <MessageSquareReply size={15} strokeWidth={1.75} /> Replied
            </button>
            <button type="button" className="btn-quiet h-9 hover:text-clay" disabled={busy} onClick={() => void outcome('opted_out')}>
              <UserX size={15} strokeWidth={1.75} /> Opted out
            </button>
          </span>
        </div>
        <p className="mt-3 text-xs text-stone-400">
          Post it yourself on {item.message.channel === 'linkedin' ? 'LinkedIn' : item.message.channel}; nothing is sent from here. Marking it sent logs the message, moves the deal to first contact and schedules the {nextKind}.
        </p>
      </div>
    </div>
  )
}
