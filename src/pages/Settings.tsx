import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { STAGES } from '../../shared/constants'
import type { TrackedPage } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { Button, ErrorNote, Field, PageHeader, SuccessNote, useConfirm } from '../components/ui'
import { useApp, useLabels, useSettings } from '../context'

export function Settings() {
  const settings = useSettings()
  const labels = useLabels()
  const app = useApp()
  const confirm = useConfirm()
  const [founderA, setFounderA] = useState(settings.founder_a_name)
  const [founderB, setFounderB] = useState(settings.founder_b_name)
  const [target, setTarget] = useState(String(settings.cash_gate_target_eur))
  const [date, setDate] = useState(settings.cash_gate_date)
  const [banner, setBanner] = useState(settings.gdpr_banner)
  const [stages, setStages] = useState<Record<string, string>>({ ...settings.stage_labels })
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setFounderA(settings.founder_a_name)
    setFounderB(settings.founder_b_name)
    setTarget(String(settings.cash_gate_target_eur))
    setDate(settings.cash_gate_date)
    setBanner(settings.gdpr_banner)
    setStages({ ...settings.stage_labels })
  }, [settings])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setSaved(false)
    setError(null)
    try {
      await api('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          founder_a_name: founderA,
          founder_b_name: founderB,
          cash_gate_target_eur: Number(target),
          cash_gate_date: date,
          gdpr_banner: banner,
          stage_labels: stages,
        }),
      })
      await app.reload()
      setSaved(true)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function download(path: string, filename: string) {
    const response = await fetch(path)
    if (!response.ok) {
      setError('Could not export.')
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  async function restore(file: File | undefined) {
    if (!file) return
    const text = await file.text()
    let payload: unknown
    try {
      payload = JSON.parse(text)
    } catch {
      setError('That file is not JSON.')
      return
    }
    confirm.ask({
      title: 'Replace the whole database?',
      body: 'Current companies, people, deals, payments, and tasks will be overwritten by this file.',
      confirm: 'Replace data',
      action: async () => {
        await api('/api/restore', { method: 'POST', body: JSON.stringify(payload) })
        await app.reload()
        window.location.assign('/')
      },
    })
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" />
      <Webpages />
      <form className="card mt-4 space-y-4 p-5" onSubmit={(event) => void save(event)} autoComplete="off">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Founder A">
            <input className="input" value={founderA} onChange={(event) => setFounderA(event.target.value)} required />
          </Field>
          <Field label="Founder B">
            <input className="input" value={founderB} onChange={(event) => setFounderB(event.target.value)} required />
          </Field>
          <Field label="Cash gate target (EUR)">
            <input className="input" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} required />
          </Field>
          <Field label="Cash gate date">
            <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
        </div>
        <Field label="GDPR reminder">
          <textarea className="input min-h-24" value={banner} onChange={(event) => setBanner(event.target.value)} required />
        </Field>
        <div>
          <h2 className="font-serif text-2xl">Stage names</h2>
          <div className="mt-3 grid gap-3">
            {STAGES.map((stage) => (
              <Field key={stage} label={labels.stage(stage)}>
                <input className="input" value={stages[stage] || ''} onChange={(event) => setStages((current) => ({ ...current, [stage]: event.target.value }))} />
              </Field>
            ))}
          </div>
        </div>
        <ErrorNote>{error}</ErrorNote>
        {saved ? <SuccessNote>Saved.</SuccessNote> : null}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</Button>
      </form>
      <section className="card mt-4 space-y-3 p-5">
        <h2 className="font-serif text-2xl">Backup</h2>
        <p className="text-sm leading-6 text-muted">JSON is the full database. CSV is one list at a time, for a spreadsheet.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" type="button" onClick={() => void download('/api/export/json', 'palecx-backup.json')}>Export JSON</Button>
          {['companies', 'people', 'deals', 'payments', 'tasks', 'activities'].map((entity) => (
            <Button key={entity} variant="ghost" type="button" onClick={() => void download(`/api/export/csv?entity=${entity}`, `${entity}.csv`)}>
              {entity}.csv
            </Button>
          ))}
        </div>
        <Field label="Restore from JSON" hint="This replaces everything currently stored.">
          <input className="block text-sm" type="file" accept="application/json,.json" onChange={(event) => void restore(event.target.files?.[0])} />
        </Field>
      </section>
      <p className="mt-4 flex flex-wrap gap-4 text-sm">
        <Link className="link" to="/import">Import</Link>
        <Link className="link" to="/snippets">Snippets</Link>
        <Link className="link" to="/guide">How we use this</Link>
        <Link className="link" to="/reports">Reports</Link>
      </p>
      {confirm.dialog}
    </div>
  )
}

function Webpages() {
  const pages = useFetch<TrackedPage[]>('/api/pages')
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await api('/api/pages', { method: 'POST', body: JSON.stringify({ label: label || null, url }) })
      setLabel('')
      setUrl('')
      pages.reload()
    } catch (err) {
      setError(messageOf(err))
    }
  }

  async function remove(id: string) {
    setError(null)
    try {
      await api(`/api/pages/${id}`, { method: 'DELETE' })
      pages.reload()
    } catch (err) {
      setError(messageOf(err))
    }
  }

  return (
    <section className="card p-5">
      <h2 className="font-serif text-xl">Webpages</h2>
      <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]" onSubmit={(event) => void add(event)} autoComplete="off">
        <Field label="Name">
          <input className="input" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Homepage" />
        </Field>
        <Field label="Address">
          <input className="input" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" required />
        </Field>
        <div className="self-end">
          <Button type="submit">Add</Button>
        </div>
      </form>
      <ErrorNote>{error || pages.error}</ErrorNote>
      <ul className="mt-3 divide-y divide-line">
        {(pages.data || []).map((page) => (
          <li key={page.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block truncate">{page.label}</span>
              <span className="block truncate text-xs text-muted">{page.url}</span>
            </span>
            <button type="button" className="text-xs text-danger" onClick={() => void remove(page.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
