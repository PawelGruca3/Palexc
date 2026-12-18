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
      <span className="mb-1 block text-xs uppercase tracking-[0.12em] text-muted">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input ${props.className || ''}`} />
}

export function ErrorNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <p className="note-error" role="alert">
      {children}
    </p>
  )
}

export function SuccessNote({ children }: { children?: ReactNode }) {
  if (!children) return null
  return <p className="note-ok">{children}</p>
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
        {eyebrow ? <p className="text-xs uppercase tracking-[0.16em] text-muted">{eyebrow}</p> : null}
        <h1 className="font-serif text-3xl tracking-tight text-ink">{title}</h1>
        {lede ? <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  )
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function TrackChip({ track }: { track: string }) {
  const label = TRACK_LABELS[track as keyof typeof TRACK_LABELS] || track
  const tone = track === 'product_testing' ? 'chip chip-solid' : 'chip'
  return <span className={tone}>{label}</span>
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
    <div className="overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center" onMouseDown={onClose}>
      <div
        className="card pop-in w-full max-w-lg p-5"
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
      <p className="text-sm leading-6 text-ink">{state.body}</p>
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
    <Link to={to} className="link text-sm">
      {children}
    </Link>
  )
}
