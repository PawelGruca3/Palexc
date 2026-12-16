import { useState } from 'react'
import type { Template } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { Button, EmptyState, ErrorNote, Field, PageHeader, SuccessNote } from '../components/ui'

export function Snippets() {
  const { data, error, reload } = useFetch<Template[]>('/api/templates')
  const [copied, setCopied] = useState<string | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newBody, setNewBody] = useState('')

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

  async function create(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    try {
      await api('/api/templates', { method: 'POST', body: JSON.stringify({ name: newName, body: newBody }) })
      setNewName('')
      setNewBody('')
      setCreating(false)
      reload()
    } catch (err) {
      setFormError(messageOf(err))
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
      <PageHeader
        title="Snippets"
        actions={<Button type="button" onClick={() => setCreating((open) => !open)}>{creating ? 'Close' : 'New snippet'}</Button>}
      />
      <ErrorNote>{error || formError || copyError}</ErrorNote>
      {creating ? (
        <form className="card mb-4 space-y-3 p-5" onSubmit={(event) => void create(event)} autoComplete="off">
          <Field label="Name"><input className="input" value={newName} onChange={(event) => setNewName(event.target.value)} required /></Field>
          <Field label="Text"><textarea className="input min-h-32" value={newBody} onChange={(event) => setNewBody(event.target.value)} required /></Field>
          <Button type="submit">Save</Button>
        </form>
      ) : null}
      {data && data.length === 0 && !creating ? <EmptyState title="No snippets" body="Add wording you want to copy later." /> : null}
      <div className="space-y-4">
        {(data || []).map((template) => (
          <article key={template.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">{template.name}</h2>
                {[template.track, template.channel].filter(Boolean).length ? (
                  <p className="text-xs uppercase tracking-[0.14em] text-muted">{[template.track, template.channel].filter(Boolean).join(' · ')}</p>
                ) : null}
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
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-ink">{template.body}</pre>
            )}
            {copied === template.id ? <SuccessNote>Copied.</SuccessNote> : null}
          </article>
        ))}
      </div>
    </div>
  )
}
