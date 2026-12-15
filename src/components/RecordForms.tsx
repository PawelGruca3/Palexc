import {
  CHANNELS,
  CHANNEL_LABELS,
  COMPANY_TRACKS,
  COMPANY_TYPES,
  COMPANY_TYPE_LABELS,
  OUTREACH_STATUSES,
  OUTREACH_LABELS,
  TRACK_LABELS,
  type Channel,
  type CompanyTrack,
  type CompanyType,
  type Outreach,
  type Owner,
} from '../../shared/constants'
import type { Company, Person } from '../../shared/types'
import { useLabels } from '../context'
import { Field, Select } from './ui'

export type CompanyDraft = {
  name: string
  website: string
  country: string
  linkedin_url: string
  buyer_track: CompanyTrack
  company_type: CompanyType
  field_tags: string
  source: string
  notes: string
}

export type PersonDraft = {
  name: string
  title: string
  email: string
  linkedin: string
  x_url: string
  other_url: string
  company_id: string
  preferred_channel: Channel
  outreach_status: Outreach
  gdpr_basis_note: string
  owner: Owner
  notes: string
}

export function emptyCompany(): CompanyDraft {
  return {
    name: '',
    website: '',
    country: '',
    linkedin_url: '',
    buyer_track: 'unknown',
    company_type: 'other',
    field_tags: '',
    source: '',
    notes: '',
  }
}

export function companyFrom(company: Company): CompanyDraft {
  return {
    name: company.name,
    website: company.website || '',
    country: company.country || '',
    linkedin_url: company.linkedin_url || '',
    buyer_track: company.buyer_track,
    company_type: company.company_type,
    field_tags: company.field_tags.join(', '),
    source: company.source || '',
    notes: company.notes || '',
  }
}

export function companyPayload(draft: CompanyDraft) {
  return {
    name: draft.name,
    website: draft.website || null,
    country: draft.country || null,
    linkedin_url: draft.linkedin_url || null,
    buyer_track: draft.buyer_track,
    company_type: draft.company_type,
    field_tags: draft.field_tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    source: draft.source || null,
    notes: draft.notes || null,
  }
}

export function emptyPerson(owner: Owner, companyId = ''): PersonDraft {
  return {
    name: '',
    title: '',
    email: '',
    linkedin: '',
    x_url: '',
    other_url: '',
    company_id: companyId,
    preferred_channel: 'other',
    outreach_status: 'not_contacted',
    gdpr_basis_note: '',
    owner,
    notes: '',
  }
}

export function personFrom(person: Person): PersonDraft {
  return {
    name: person.name,
    title: person.title || '',
    email: person.email || '',
    linkedin: person.linkedin || '',
    x_url: person.x_url || '',
    other_url: person.other_url || '',
    company_id: person.company_id || '',
    preferred_channel: person.preferred_channel,
    outreach_status: person.outreach_status,
    gdpr_basis_note: person.gdpr_basis_note || '',
    owner: person.owner,
    notes: person.notes || '',
  }
}

export function personPayload(draft: PersonDraft) {
  return {
    name: draft.name,
    title: draft.title || null,
    email: draft.email || null,
    linkedin: draft.linkedin || null,
    x_url: draft.x_url || null,
    other_url: draft.other_url || null,
    company_id: draft.company_id || null,
    preferred_channel: draft.preferred_channel,
    outreach_status: draft.outreach_status,
    gdpr_basis_note: draft.gdpr_basis_note || null,
    owner: draft.owner,
    notes: draft.notes || null,
  }
}

export function CompanyFields({ value, onChange }: { value: CompanyDraft; onChange: (next: CompanyDraft) => void }) {
  const set = (patch: Partial<CompanyDraft>) => onChange({ ...value, ...patch })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Name">
        <input className="input" value={value.name} onChange={(event) => set({ name: event.target.value })} required />
      </Field>
      <Field label="Website">
        <input className="input" value={value.website} onChange={(event) => set({ website: event.target.value })} />
      </Field>
      <Field label="Country / region">
        <input className="input" value={value.country} onChange={(event) => set({ country: event.target.value })} />
      </Field>
      <Field label="LinkedIn">
        <input className="input" value={value.linkedin_url} onChange={(event) => set({ linkedin_url: event.target.value })} />
      </Field>
      <Field label="Buyer track">
        <Select value={value.buyer_track} onChange={(event) => set({ buyer_track: event.target.value as CompanyTrack })}>
          {COMPANY_TRACKS.map((track) => (
            <option key={track} value={track}>
              {TRACK_LABELS[track]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Company type">
        <Select value={value.company_type} onChange={(event) => set({ company_type: event.target.value as CompanyType })}>
          {COMPANY_TYPES.map((type) => (
            <option key={type} value={type}>
              {COMPANY_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Field tags" hint="Optional. Comma separated, such as law, medicine.">
        <input className="input" value={value.field_tags} onChange={(event) => set({ field_tags: event.target.value })} />
      </Field>
      <Field label="Source">
        <input className="input" value={value.source} onChange={(event) => set({ source: event.target.value })} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Notes">
          <textarea className="input min-h-24" value={value.notes} onChange={(event) => set({ notes: event.target.value })} />
        </Field>
      </div>
    </div>
  )
}

export function PersonFields({
  value,
  onChange,
  companies,
}: {
  value: PersonDraft
  onChange: (next: PersonDraft) => void
  companies: { id: string; name: string }[]
}) {
  const labels = useLabels()
  const set = (patch: Partial<PersonDraft>) => onChange({ ...value, ...patch })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Name">
        <input className="input" value={value.name} onChange={(event) => set({ name: event.target.value })} required />
      </Field>
      <Field label="Role">
        <input className="input" value={value.title} onChange={(event) => set({ title: event.target.value })} />
      </Field>
      <Field label="Email" hint="Leave blank unless they published it or gave it to you.">
        <input className="input" type="email" value={value.email} onChange={(event) => set({ email: event.target.value })} />
      </Field>
      <Field label="Company">
        <Select value={value.company_id} onChange={(event) => set({ company_id: event.target.value })}>
          <option value="">No company</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="LinkedIn">
        <input className="input" value={value.linkedin} onChange={(event) => set({ linkedin: event.target.value })} />
      </Field>
      <Field label="X">
        <input className="input" value={value.x_url} onChange={(event) => set({ x_url: event.target.value })} />
      </Field>
      <Field label="Other public URL">
        <input className="input" value={value.other_url} onChange={(event) => set({ other_url: event.target.value })} />
      </Field>
      <Field label="Preferred channel">
        <Select value={value.preferred_channel} onChange={(event) => set({ preferred_channel: event.target.value as Channel })}>
          {CHANNELS.map((channel) => (
            <option key={channel} value={channel}>
              {CHANNEL_LABELS[channel]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Outreach status">
        <Select value={value.outreach_status} onChange={(event) => set({ outreach_status: event.target.value as Outreach })}>
          {OUTREACH_STATUSES.map((status) => (
            <option key={status} value={status}>
              {OUTREACH_LABELS[status]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Owner">
        <Select value={value.owner} onChange={(event) => set({ owner: event.target.value as Owner })}>
          <option value="founder_a">{labels.owner('founder_a')}</option>
          <option value="founder_b">{labels.owner('founder_b')}</option>
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Why we may store this">
          <input className="input" value={value.gdpr_basis_note} onChange={(event) => set({ gdpr_basis_note: event.target.value })} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Notes">
          <textarea className="input min-h-24" value={value.notes} onChange={(event) => set({ notes: event.target.value })} />
        </Field>
      </div>
    </div>
  )
}
