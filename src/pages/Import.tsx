import { useState } from 'react'
import contactSample from '../../docs/templates/contacts.csv?raw'
import redditSample from '../../docs/templates/reddit-tester-leads.csv?raw'
import { IMPORT_FIELDS, type ImportPreset } from '../../shared/csv'
import { api, messageOf } from '../api'
import { Button, ErrorNote, Field, PageHeader, Select, SuccessNote } from '../components/ui'
import { useApp, useLabels } from '../context'

type PreviewItem = {
  row: number
  skipReason: string | null
  companyName: string | null
  personName: string | null
  dealTitle: string | null
  stage: string | null
  dealTrack: string | null
  sourceUrl: string | null
}

type Preview = {
  headers: string[]
  preset: ImportPreset
  mapping: Record<string, string>
  total: number
  planned: number
  skipped: number
  items: PreviewItem[]
}

type CommitResult = {
  created: { companies: number; people: number; deals: number; activities: number }
  skipped: string[]
  warnings: string[]
}

export function ImportPage() {
  const labels = useLabels()
  const { view } = useApp()
  const [csv, setCsv] = useState('')
  const [preset, setPreset] = useState<ImportPreset | ''>('')
  const [owner, setOwner] = useState(view === 'founder_b' ? 'founder_b' : 'founder_a')
  const [track, setTrack] = useState<'data_eval' | 'product_testing'>('product_testing')
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<Preview | null>(null)
  const [result, setResult] = useState<CommitResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const stale = preview ? JSON.stringify(preview.mapping) !== JSON.stringify(mapping) || preview.preset !== (preset || preview.preset) : false

  async function runPreview(nextPreset = preset, nextMapping?: Record<string, string>) {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const body: Record<string, unknown> = { csv, defaultOwner: owner, defaultTrack: track }
      if (nextPreset) body.preset = nextPreset
      if (nextMapping) body.mapping = nextMapping
      const response = await api<Preview>('/api/import/preview', { method: 'POST', body: JSON.stringify(body) })
      setPreview(response)
      setMapping(response.mapping)
      setPreset(response.preset)
      if (response.preset === 'reddit') setTrack('product_testing')
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function commit() {
    setBusy(true)
    setError(null)
    try {
      const response = await api<CommitResult>('/api/import/commit', {
        method: 'POST',
        body: JSON.stringify({ csv, preset: preset || preview?.preset, mapping, defaultOwner: owner, defaultTrack: track }),
      })
      setResult(response)
      setPreview(null)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  function loadFile(file: File | undefined) {
    if (!file) return
    void file.text().then((text) => {
      setCsv(text)
      setPreview(null)
      setResult(null)
    })
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Import"
        lede="Map columns yourself, or use the Reddit tester preset. Sample files live in docs/templates."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="ghost" type="button" onClick={() => { setCsv(redditSample); setPreset('reddit'); setTrack('product_testing'); setPreview(null) }}>
          Fill Reddit sample
        </Button>
        <Button variant="ghost" type="button" onClick={() => { setCsv(contactSample); setPreset('contacts'); setTrack('data_eval'); setPreview(null) }}>
          Fill contacts sample
        </Button>
      </div>
      <div className="card space-y-4 p-5">
        <Field label="CSV file">
          <input className="block text-sm" type="file" accept=".csv,text/csv" onChange={(event) => loadFile(event.target.files?.[0])} />
        </Field>
        <Field label="Or paste CSV">
          <textarea className="input min-h-40 font-mono text-xs" value={csv} onChange={(event) => { setCsv(event.target.value); setPreview(null) }} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Preset">
            <Select value={preset} onChange={(event) => { setPreset(event.target.value as ImportPreset | ''); setPreview(null) }}>
              <option value="">Detect from headers</option>
              <option value="reddit">Reddit tester leads</option>
              <option value="contacts">Generic contacts</option>
              <option value="custom">Custom mapping</option>
            </Select>
          </Field>
          <Field label="Owner for new rows">
            <Select value={owner} onChange={(event) => setOwner(event.target.value as 'founder_a' | 'founder_b')}>
              <option value="founder_a">{labels.owner('founder_a')}</option>
              <option value="founder_b">{labels.owner('founder_b')}</option>
            </Select>
          </Field>
          <Field label="Deal track if the file does not say" hint="Reddit imports always use product-testing.">
            <Select value={track} onChange={(event) => setTrack(event.target.value as 'data_eval' | 'product_testing')}>
              <option value="product_testing">Product-testing</option>
              <option value="data_eval">Data / eval</option>
            </Select>
          </Field>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button type="button" disabled={busy || !csv.trim()} onClick={() => void runPreview(preset)}>
          {busy ? 'Reading…' : 'Preview import'}
        </Button>
      </div>
      {preview ? (
        <section className="mt-4 space-y-4">
          <div className="card overflow-x-auto p-4">
            <h2 className="font-serif text-2xl">Column mapping</h2>
            <p className="mt-1 text-sm text-stone-600">{preview.planned} rows ready, {preview.skipped} skipped, {preview.total} total.</p>
            <table className="data mt-3">
              <thead><tr><th>CSV column</th><th>CRM field</th></tr></thead>
              <tbody>
                {preview.headers.map((header) => (
                  <tr key={header}>
                    <td className="font-mono text-xs">{header}</td>
                    <td>
                      <Select
                        value={mapping[header] || 'ignore'}
                        onChange={(event) => setMapping((current) => ({ ...current, [header]: event.target.value }))}
                      >
                        {IMPORT_FIELDS.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card overflow-x-auto">
            <table className="data">
              <thead><tr><th>Row</th><th>Company</th><th>Person</th><th>Deal</th><th>Stage</th><th></th></tr></thead>
              <tbody>
                {preview.items.map((item) => (
                  <tr key={item.row}>
                    <td className="nums">{item.row}</td>
                    <td>{item.companyName || '—'}</td>
                    <td>{item.personName || '—'}</td>
                    <td>{item.dealTitle || '—'}</td>
                    <td>{item.stage ? labels.stage(item.stage) : '—'}</td>
                    <td className="text-clay">{item.skipReason || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" type="button" disabled={busy} onClick={() => void runPreview(preset || preview.preset, mapping)}>Update preview</Button>
            <Button type="button" disabled={busy || stale || preview.planned === 0} onClick={() => void commit()}>
              Import {preview.planned} rows
            </Button>
            {stale ? <p className="self-center text-sm text-stone-500">Mapping changed. Update the preview before importing.</p> : null}
          </div>
        </section>
      ) : null}
      {result ? (
        <div className="mt-4">
          <SuccessNote>
            Created {result.created.companies} companies, {result.created.people} people, {result.created.deals} deals, and {result.created.activities} notes.
          </SuccessNote>
          {result.warnings.length || result.skipped.length ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-600">
              {[...result.warnings, ...result.skipped].map((line) => <li key={line}>{line}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
