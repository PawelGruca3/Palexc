import { useState } from 'react'
import type { Template } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { Button, ErrorNote, PageHeader, SuccessNote } from '../components/ui'

export function Snippets() {
  const { data, error, reload } = useFetch<Template[]>('/api/templates')
  const [copied, setCopied] = useState<string | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  async function copy(template: Template) {
    setCopyError(null)
    try {
      await navigator.clipboard.writeText(template.body)
      setCopied(template.id)
      window.setTimeout(() => setCopied((current) => (current === template.id ? null : current)), 1500)
    } catch {
      setCopied(null)
      setCopyError('The browser blocked the clipboard. Select the text and copy it yourself.')
    }
  }

  async function save(id: string) {
    setFormError(null)
    try {
      await api(`/api/templates/${id}`, { method: 'PATCH', body: JSON.stringify({ name, body: draft }) })
      setEditing(null)
      reload()
    } catch (err) {
      setFormError(messageOf(err))
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Snippets" lede="Plain text you copy yourself. Nothing here is sent." />
      <ErrorNote>{error || formError || copyError}</ErrorNote>
      <div className="space-y-4">
        {(data || []).map((template) => (
          <article key={template.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">{template.name}</h2>
                <p className="text-xs uppercase tracking-[0.14em] text-stone-500">{[template.track, template.channel].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" type="button" onClick={() => void copy(template)}>{copied === template.id ? 'Copied' : 'Copy'}</Button>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setEditing(template.id)
                    setDraft(template.body)
                    setName(template.name)
                  }}
                >
                  Edit
                </Button>
              </div>
            </div>
            {editing === template.id ? (
              <div className="mt-3 space-y-2">
                <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
                <textarea className="input min-h-48" value={draft} onChange={(event) => setDraft(event.target.value)} />
                <div className="flex gap-2">
                  <Button type="button" onClick={() => void save(template.id)}>Save snippet</Button>
                  <Button variant="ghost" type="button" onClick={() => setEditing(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-stone-800">{template.body}</pre>
            )}
            {copied === template.id ? <SuccessNote>Copied. Paste it into your own email or reply.</SuccessNote> : null}
          </article>
        ))}
      </div>
    </div>
  )
}
