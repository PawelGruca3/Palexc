import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { TRACK_LABELS } from '../../shared/constants'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const tone = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : 'btn-ghost'
  return <button {...props} className={`${tone} ${className}`} />
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-stone-600">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-stone-500">{hint}</span> : null}
    </label>
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input ${props.className || ''}`} />
}

export function ErrorNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-clay" role="alert">
      {children}
    </p>
  )
}

export function SuccessNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return <p className="rounded-md border border-teal/20 bg-teal-soft px-3 py-2 text-sm text-teal-deep">{children}</p>
}

export function PageHeader({
  eyebrow,
  title,
  lede,
  actions,
}: {
  eyebrow?: string
  title: string
  lede?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="text-xs uppercase tracking-[0.16em] text-stone-500">{eyebrow}</p> : null}
        <h1 className="font-serif text-3xl tracking-tight text-ink">{title}</h1>
        {lede ? <p className="mt-1 max-w-2xl text-sm leading-6 text-stone-600">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  )
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function DemoBadge() {
  return <span className="rounded border border-line px-1 py-0.5 text-[10px] uppercase tracking-wider text-stone-500">Demo</span>
}

export function TrackChip({ track }: { track: string }) {
  const label = TRACK_LABELS[track as keyof typeof TRACK_LABELS] || track
  const tone =
    track === 'data_eval'
      ? 'bg-teal-soft text-teal-deep'
      : track === 'product_testing'
        ? 'bg-amber-50 text-amber-950'
        : 'bg-stone-100 text-stone-600'
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>
}

export function ExternalLink({ href, children }: { href?: string | null; children?: ReactNode }) {
  if (!href) return <>—</>
  const url = /^https?:\/\//i.test(href) ? href : null
  if (!url) return <span>{children || href}</span>
  return (
    <a className="link" href={url} target="_blank" rel="noreferrer">
      {children || href.replace(/^https?:\/\//, '')}
    </a>
  )
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/40 p-4 sm:items-center" onMouseDown={onClose}>
      <div
        className="card w-full max-w-lg p-5"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="font-serif text-2xl">{title}</h2>
        <div className="mt-4 space-y-4">{children}</div>
      </div>
    </div>
  )
}

export function useConfirm() {
  const [state, setState] = useState<null | { title: string; body: string; confirm: string; action: () => Promise<void> }>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function ask(next: { title: string; body: string; confirm: string; action: () => Promise<void> }) {
    setError(null)
    setState(next)
  }

  async function run() {
    if (!state) return
    setBusy(true)
    setError(null)
    try {
      await state.action()
      setState(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not do that.')
    } finally {
      setBusy(false)
    }
  }

  const dialog = state ? (
    <Modal title={state.title} onClose={() => !busy && setState(null)}>
      <p className="text-sm leading-6 text-stone-700">{state.body}</p>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" type="button" onClick={() => setState(null)} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" type="button" onClick={() => void run()} disabled={busy}>
          {busy ? 'Working…' : state.confirm}
        </Button>
      </div>
    </Modal>
  ) : null

  return { ask, dialog }
}

export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="text-sm text-teal">
      {children}
    </Link>
  )
}
