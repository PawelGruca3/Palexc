import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Company } from '../../shared/types'
import { api, messageOf, useFetch } from '../api'
import { CompanyFields, companyPayload, emptyCompany, type CompanyDraft } from '../components/RecordForms'
import { Button, EmptyState, ErrorNote, Modal, PageHeader, TrackChip } from '../components/ui'
import { useLabels } from '../context'

export function Companies() {
  const labels = useLabels()
  const { data, error, reload } = useFetch<Company[]>('/api/companies')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CompanyDraft>(emptyCompany)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data || []).filter((company) => !q || `${company.name} ${company.country || ''} ${company.field_tags.join(' ')}`.toLowerCase().includes(q))
  }, [data, query])

  async function create(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      await api('/api/companies', { method: 'POST', body: JSON.stringify(companyPayload(draft)) })
      setOpen(false)
      setDraft(emptyCompany())
      reload()
    } catch (err) {
      setFormError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Companies"
        lede=""
        actions={
          <Button
            type="button"
            onClick={() => {
              setDraft(emptyCompany())
              setOpen(true)
            }}
          >
            Add company
          </Button>
        }
      />
      <ErrorNote>{error}</ErrorNote>
      {data && data.length === 0 ? (
        <EmptyState title="No companies yet" body="Add the first company, or import a lead sheet." action={<Link className="btn-primary" to="/import">Import CSV</Link>} />
      ) : (
        <>
          <div className="card mb-4 p-4">
            <input className="input max-w-sm" placeholder="Search companies" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="card overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Track</th>
                  <th>Type</th>
                  <th>Country</th>
                  <th>People</th>
                  <th>Deals</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((company) => (
                  <tr key={company.id}>
                    <td>
                      <Link className="link font-medium" to={`/companies/${company.id}`}>
                        {company.name}
                      </Link>
                    </td>
                    <td><TrackChip track={company.buyer_track} /></td>
                    <td className="text-muted">{labels.type(company.company_type)}</td>
                    <td>{company.country || '—'}</td>
                    <td className="nums">{company.people_count ?? 0}</td>
                    <td className="nums">{company.deals_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {open ? (
        <Modal title="Add company" onClose={() => setOpen(false)}>
          <form className="space-y-4" onSubmit={(event) => void create(event)} autoComplete="off">
            <CompanyFields value={draft} onChange={setDraft} />
            <ErrorNote>{formError}</ErrorNote>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save company'}</Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
