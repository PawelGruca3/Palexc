import {
  CHANNELS,
  COMPANY_TYPES,
  DEAL_TRACKS,
  OWNERS,
  PILOT_TYPES,
  SOURCES,
  STAGES,
  type Channel,
  type CompanyType,
  type DealTrack,
  type Owner,
  type PilotType,
  type Source,
  type Stage,
} from './constants'
import { parseLooseDate } from './dates'
import { stageFromLeadQuality } from './rules'

export const IMPORT_FIELDS: { value: string; label: string }[] = [
  { value: 'ignore', label: 'Ignore' },
  { value: 'person_name', label: 'Person name' },
  { value: 'title', label: 'Role / title' },
  { value: 'email', label: 'Email' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'x_url', label: 'X / Twitter' },
  { value: 'other_url', label: 'Other URL' },
  { value: 'public_contact', label: 'Public contact' },
  { value: 'preferred_channel', label: 'Preferred channel' },
  { value: 'outreach_status', label: 'Outreach status' },
  { value: 'gdpr', label: 'GDPR basis note' },
  { value: 'person_notes', label: 'Person notes' },
  { value: 'owner', label: 'Owner' },
  { value: 'company_name', label: 'Company / product' },
  { value: 'website', label: 'Website' },
  { value: 'country', label: 'Country' },
  { value: 'company_linkedin', label: 'Company LinkedIn' },
  { value: 'buyer_track', label: 'Buyer track' },
  { value: 'company_type', label: 'Company type' },
  { value: 'field_tags', label: 'Field tags' },
  { value: 'company_notes', label: 'Company notes' },
  { value: 'deal_title', label: 'Deal title' },
  { value: 'stage', label: 'Stage' },
  { value: 'source', label: 'Source' },
  { value: 'source_url', label: 'Source URL' },
  { value: 'estimated_value_eur', label: 'Estimated value (EUR)' },
  { value: 'pilot_type', label: 'Pilot type' },
  { value: 'sku_or_offer', label: 'SKU / offer' },
  { value: 'next_action', label: 'Next action' },
  { value: 'next_action_due', label: 'Next action due' },
  { value: 'post_title', label: 'Post title' },
  { value: 'product_description', label: 'What the product is' },
  { value: 'subreddit', label: 'Subreddit' },
  { value: 'platform', label: 'Platform' },
  { value: 'ai_related', label: 'AI related' },
  { value: 'lead_quality', label: 'Lead quality' },
  { value: 'status_raw', label: 'Sheet status (note)' },
  { value: 'activity_date', label: 'Activity date' },
]

const REDDIT_COLUMNS: Record<string, string> = {
  date: 'activity_date',
  subreddit: 'subreddit',
  post_title: 'post_title',
  product_or_startup_name: 'company_name',
  what_product_is: 'product_description',
  platform: 'platform',
  ai_related: 'ai_related',
  reddit_username: 'person_name',
  post_url: 'source_url',
  public_contact: 'public_contact',
  website_url: 'website',
  lead_quality: 'lead_quality',
  status: 'status_raw',
}

const CONTACT_COLUMNS: Record<string, string> = {
  name: 'person_name',
  full_name: 'person_name',
  person: 'person_name',
  contact: 'person_name',
  company: 'company_name',
  company_name: 'company_name',
  organisation: 'company_name',
  organization: 'company_name',
  title: 'title',
  role: 'title',
  job_title: 'title',
  email: 'email',
  linkedin: 'linkedin',
  linkedin_url: 'linkedin',
  website: 'website',
  country: 'country',
  notes: 'person_notes',
  owner: 'owner',
  buyer_track: 'buyer_track',
  track: 'buyer_track',
  source: 'source',
  deal: 'deal_title',
  deal_title: 'deal_title',
  gdpr: 'gdpr',
  gdpr_basis_note: 'gdpr',
}

export type ImportPreset = 'reddit' | 'contacts' | 'custom'

export interface ParsedCsv {
  delimiter: ',' | ';' | '\t'
  headers: string[]
  rows: Record<string, string>[]
}

export interface ImportOptions {
  preset: ImportPreset
  defaultOwner: Owner
  defaultTrack: DealTrack
  today: string
}

export interface ImportPlanItem {
  row: number
  skipReason: string | null
  companyName: string | null
  website: string | null
  country: string | null
  companyLinkedin: string | null
  companyTrack: string | null
  companyType: string | null
  fieldTags: string[]
  companyNotes: string | null
  companySource: string | null
  personName: string | null
  title: string | null
  email: string | null
  linkedin: string | null
  xUrl: string | null
  otherUrl: string | null
  preferredChannel: string | null
  outreachStatus: string | null
  gdpr: string | null
  personNotes: string | null
  owner: Owner
  dealTitle: string | null
  dealTrack: DealTrack | null
  stage: Stage | null
  source: Source | null
  sourceUrl: string | null
  estimated: number | null
  pilotType: PilotType | null
  sku: string | null
  nextAction: string | null
  nextActionDue: string | null
  activityBody: string | null
  activityDate: string | null
}

export function normHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export function detectDelimiter(text: string): ',' | ';' | '\t' {
  let inQuotes = false
  let commas = 0
  let semis = 0
  let tabs = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++
        continue
      }
      inQuotes = !inQuotes
      continue
    }
    if (inQuotes) continue
    if (c === '\n') break
    if (c === ',') commas++
    else if (c === ';') semis++
    else if (c === '\t') tabs++
  }
  if (semis > commas && semis >= tabs) return ';'
  if (tabs > commas && tabs > semis) return '\t'
  return ','
}

export function parseCsv(input: string): ParsedCsv {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!text.trim()) return { delimiter: ',', headers: [], rows: [] }
  const delimiter = detectDelimiter(text)
  const matrix = parseMatrix(text, delimiter).filter((row) => row.some((cell) => cell.trim() !== ''))
  if (matrix.length === 0) return { delimiter, headers: [], rows: [] }
  const headers = uniqueHeaders(matrix[0])
  const rows = matrix.slice(1).map((cells) => {
    const record: Record<string, string> = {}
    headers.forEach((header, index) => {
      record[header] = (cells[index] ?? '').trim()
    })
    return record
  })
  return { delimiter, headers, rows }
}

function parseMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += c
      }
      continue
    }
    if (c === '"') {
      inQuotes = true
    } else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += c
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function uniqueHeaders(headers: string[]): string[] {
  const seen = new Map<string, number>()
  return headers.map((header) => {
    const base = header.trim() || 'column'
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return count === 0 ? base : `${base} (${count + 1})`
  })
}

export function detectPreset(headers: string[]): ImportPreset {
  const set = new Set(headers.map(normHeader))
  if (
    set.has('reddit_username') ||
    set.has('post_url') ||
    set.has('subreddit') ||
    set.has('product_or_startup_name')
  ) {
    return 'reddit'
  }
  if (set.has('name') || set.has('email') || set.has('company')) return 'contacts'
  return 'custom'
}

export function resolvePreset(headers: string[], requested?: string | null): ImportPreset {
  if (requested === 'reddit' || requested === 'contacts' || requested === 'custom') return requested
  return detectPreset(headers)
}

export function suggestMapping(headers: string[], preset: ImportPreset): Record<string, string> {
  const dict =
    preset === 'reddit'
      ? REDDIT_COLUMNS
      : preset === 'contacts'
        ? CONTACT_COLUMNS
        : { ...CONTACT_COLUMNS, ...REDDIT_COLUMNS }
  const mapping: Record<string, string> = {}
  for (const header of headers) {
    mapping[header] = dict[normHeader(header)] ?? 'ignore'
  }
  return mapping
}

export function applyMapping(row: Record<string, string>, mapping: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [header, field] of Object.entries(mapping)) {
    if (!field || field === 'ignore') continue
    const value = row[header]
    if (value == null || value.trim() === '') continue
    if (!out[field]) out[field] = value.trim()
  }
  return out
}

export function buildImportPlan(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  options: ImportOptions,
): ImportPlanItem[] {
  return rows.map((row, index) => {
    const mapped = applyMapping(row, mapping)
    const item = options.preset === 'reddit' ? planReddit(mapped, options, index + 2) : planGeneric(mapped, options, index + 2)
    return item
  })
}

function blankItem(row: number, owner: Owner, reason: string | null): ImportPlanItem {
  return {
    row,
    skipReason: reason,
    companyName: null,
    website: null,
    country: null,
    companyLinkedin: null,
    companyTrack: null,
    companyType: null,
    fieldTags: [],
    companyNotes: null,
    companySource: null,
    personName: null,
    title: null,
    email: null,
    linkedin: null,
    xUrl: null,
    otherUrl: null,
    preferredChannel: null,
    outreachStatus: null,
    gdpr: null,
    personNotes: null,
    owner,
    dealTitle: null,
    dealTrack: null,
    stage: null,
    source: null,
    sourceUrl: null,
    estimated: null,
    pilotType: null,
    sku: null,
    nextAction: null,
    nextActionDue: null,
    activityBody: null,
    activityDate: null,
  }
}

function planReddit(mapped: Record<string, string>, options: ImportOptions, row: number): ImportPlanItem {
  const item = blankItem(row, parseOwner(mapped.owner) ?? options.defaultOwner, null)
  const companyName = clean(mapped.company_name) || clean(mapped.post_title)
  const username = clean(mapped.person_name)
  const contact = classifyContact(mapped.public_contact || '')
  const email = clean(mapped.email) || contact.email
  const personName = username ? redditHandle(username) : email || contact.note || null
  if (!companyName && !personName) {
    item.skipReason = 'Row has no product name, post title, or person.'
    return item
  }
  const subreddit = clean(mapped.subreddit)?.replace(/^r\//i, '') || null
  const description = clean(mapped.product_description)
  const platform = clean(mapped.platform)
  const sheetStatus = clean(mapped.status_raw)
  const noteLines = [
    description && `What it is: ${description}`,
    platform && `Platform: ${platform}`,
    subreddit && `Subreddit: r/${subreddit}`,
    sheetStatus && `Sheet status: ${sheetStatus}`,
    contact.note && `Public contact: ${contact.note}`,
  ].filter(Boolean) as string[]
  const tags: string[] = []
  if (/^(y|yes|true|1)$/i.test(mapped.ai_related || '')) tags.push('ai')
  if (platform && platform.length <= 24) tags.push(platform.toLowerCase())

  item.companyName = companyName || personName
  item.website = clean(mapped.website)
  item.companyTrack = 'product_testing'
  item.companyType = 'startup'
  item.fieldTags = tags
  item.companyNotes = noteLines.join('\n') || null
  item.companySource = 'Reddit'
  item.personName = personName || 'Reddit poster'
  item.email = email
  item.otherUrl = contact.url
  item.preferredChannel = email ? 'email' : 'reddit_dm'
  item.outreachStatus = parseOutreach(mapped.outreach_status) ?? parseOutreach(mapped.status_raw) ?? 'not_contacted'
  item.gdpr = subreddit
    ? `They posted publicly asking for testers on r/${subreddit}.`
    : 'They posted publicly asking for testers.'
  item.personNotes = noteLines.join('\n') || null
  item.dealTitle = `${item.companyName} — tester pilot`
  item.dealTrack = 'product_testing'
  item.stage = stageFromLeadQuality(mapped.lead_quality)
  item.source = 'reddit'
  item.sourceUrl = clean(mapped.source_url)
  item.pilotType = 'testing'
  item.activityBody = [clean(mapped.post_title) && `Post: ${clean(mapped.post_title)}`, description, clean(mapped.source_url)]
    .filter(Boolean)
    .join('\n')
  item.activityDate = parseLooseDate(mapped.activity_date, options.today)
  return item
}

function planGeneric(mapped: Record<string, string>, options: ImportOptions, row: number): ImportPlanItem {
  const item = blankItem(row, parseOwner(mapped.owner) ?? options.defaultOwner, null)
  const companyName = clean(mapped.company_name)
  const personName = clean(mapped.person_name)
  if (!companyName && !personName) {
    item.skipReason = 'Row has no person name or company name.'
    return item
  }
  const contact = classifyContact(mapped.public_contact || '')
  item.companyName = companyName
  item.website = clean(mapped.website)
  item.country = clean(mapped.country)
  item.companyLinkedin = clean(mapped.company_linkedin)
  item.companyTrack = parseCompanyTrack(mapped.buyer_track) ?? 'unknown'
  item.companyType = parseCompanyType(mapped.company_type) ?? 'other'
  item.fieldTags = splitTags(mapped.field_tags)
  item.companyNotes = clean(mapped.company_notes)
  item.companySource = clean(mapped.source)
  item.personName = personName
  item.title = clean(mapped.title)
  item.email = clean(mapped.email) || contact.email
  item.linkedin = clean(mapped.linkedin)
  item.xUrl = clean(mapped.x_url)
  item.otherUrl = clean(mapped.other_url) || contact.url
  item.preferredChannel = parseChannel(mapped.preferred_channel) ?? (item.email ? 'email' : 'other')
  item.outreachStatus = parseOutreach(mapped.outreach_status) ?? 'not_contacted'
  item.gdpr = clean(mapped.gdpr)
  item.personNotes = [clean(mapped.person_notes), contact.note && `Public contact: ${contact.note}`].filter(Boolean).join('\n') || null
  const dealTitle = clean(mapped.deal_title)
  if (dealTitle) {
    item.dealTitle = dealTitle
    item.dealTrack = parseDealTrack(mapped.buyer_track) ?? options.defaultTrack
    item.stage = parseStage(mapped.stage) ?? 'new'
    item.source = parseSource(mapped.source) ?? 'other'
    item.sourceUrl = clean(mapped.source_url)
    item.estimated = parseEstimated(mapped.estimated_value_eur)
    item.pilotType = parsePilot(mapped.pilot_type)
    item.sku = clean(mapped.sku_or_offer)
    item.nextAction = clean(mapped.next_action)
    item.nextActionDue = clean(mapped.next_action_due) ? parseLooseDate(mapped.next_action_due, null) : null
  }
  return item
}

function redditHandle(username: string): string {
  if (username.includes('@') || username.includes(' ') || /^https?:\/\//i.test(username)) return username
  return username.startsWith('u/') ? username : `u/${username}`
}

export function classifyContact(value: string): { email: string | null; url: string | null; note: string | null } {
  const v = value.trim()
  if (!v) return { email: null, url: null, note: null }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { email: v, url: null, note: null }
  if (/^https?:\/\//i.test(v)) return { email: null, url: v, note: null }
  return { email: null, url: null, note: v }
}

export function parseOwner(value: string | undefined | null): Owner | null {
  const v = (value || '').trim().toLowerCase()
  if (!v) return null
  if (['b', 'founder_b', 'founder b', 'co-founder', 'cofounder', 'co founder'].includes(v)) return 'founder_b'
  if (v.includes('co-founder') || v.includes('cofounder')) return 'founder_b'
  if (['a', 'founder_a', 'founder a', 'pawel'].includes(v)) return 'founder_a'
  if ((OWNERS as readonly string[]).includes(v)) return v as Owner
  return null
}

function parseOutreach(value: string | undefined | null): string | null {
  const v = (value || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (!v) return null
  const aliases: Record<string, string> = {
    not_contacted: 'not_contacted',
    new: 'not_contacted',
    contacted: 'contacted',
    replied: 'replied',
    meeting_booked: 'meeting_booked',
    meeting: 'meeting_booked',
    opted_out: 'opted_out',
    opt_out: 'opted_out',
    unsubscribed: 'opted_out',
    do_not_contact: 'do_not_contact',
    dnc: 'do_not_contact',
  }
  return aliases[v] ?? null
}

function parseCompanyTrack(value: string | undefined): string | null {
  const v = (value || '').trim().toLowerCase()
  if (!v) return null
  if (v.includes('both')) return 'both'
  if (v.includes('unknown')) return 'unknown'
  if (v.includes('test') || v.includes('product')) return 'product_testing'
  if (v.includes('data') || v.includes('eval')) return 'data_eval'
  return null
}

function parseDealTrack(value: string | undefined): DealTrack | null {
  const track = parseCompanyTrack(value)
  if (track === 'data_eval' || track === 'product_testing') return track
  if ((DEAL_TRACKS as readonly string[]).includes(value || '')) return value as DealTrack
  return null
}

function parseCompanyType(value: string | undefined): CompanyType | null {
  const v = (value || '').trim().toLowerCase()
  if (!v) return null
  if (v.includes('legal')) return 'legaltech'
  if (v.includes('lab')) return 'ai_lab'
  if (v.includes('start')) return 'startup'
  if (v.includes('enterprise')) return 'enterprise'
  if (v.includes('partner') || v.includes('intro')) return 'partner'
  if ((COMPANY_TYPES as readonly string[]).includes(v)) return v as CompanyType
  if (v.includes('other')) return 'other'
  return null
}

function parseChannel(value: string | undefined): Channel | null {
  const v = (value || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (!v) return null
  if (v.includes('reddit')) return 'reddit_dm'
  if (v.includes('linkedin')) return 'linkedin'
  if (v.includes('mail') || v === 'email') return 'email'
  if (v.includes('intro')) return 'intro'
  if ((CHANNELS as readonly string[]).includes(v)) return v as Channel
  return null
}

function parseStage(value: string | undefined): Stage | null {
  const v = (value || '').trim().toLowerCase().replace(/[\s/—-]+/g, '_')
  if (!v) return null
  const aliases: Record<string, Stage> = {
    new: 'new',
    new_lead: 'new',
    qualified: 'qualified',
    first_contact: 'first_contact',
    first_contact_sent: 'first_contact',
    discovery: 'discovery',
    conversation: 'discovery',
    sample_offered: 'sample_offered',
    sample: 'sample_offered',
    pilot_running: 'pilot_running',
    pilot: 'pilot_running',
    negotiation: 'negotiation',
    quote: 'negotiation',
    won: 'won',
    lost: 'lost',
    paused: 'lost',
    nurture: 'nurture',
  }
  if (aliases[v]) return aliases[v]
  if ((STAGES as readonly string[]).includes(v)) return v as Stage
  return null
}

function parseSource(value: string | undefined): Source | null {
  const v = (value || '').trim().toLowerCase()
  if (!v) return null
  if (v.includes('reddit')) return 'reddit'
  if (v.includes('linkedin')) return 'linkedin'
  if (v === 'hn' || v.includes('hacker')) return 'hn'
  if (v.includes('indie')) return 'indie_hackers'
  if (v.includes('intro')) return 'intro'
  if (v.includes('email') || v.includes('mail')) return 'email'
  if (v.includes('event')) return 'event'
  if ((SOURCES as readonly string[]).includes(v)) return v as Source
  return null
}

function parsePilot(value: string | undefined): PilotType | null {
  const v = (value || '').trim().toLowerCase()
  if (!v) return null
  if (v.includes('free')) return 'free_learning'
  if (v.includes('subscription')) return 'subscription'
  if (v.includes('licen') || v.includes('pack')) return 'license'
  if (v.includes('test')) return 'testing'
  if (v.includes('paid')) return 'paid_pilot'
  if ((PILOT_TYPES as readonly string[]).includes(v)) return v as PilotType
  return null
}

function parseEstimated(value: string | undefined): number | null {
  if (!value || !value.trim()) return null
  const n = Number(value.replace(/[€\s]/g, '').replace(',', '.'))
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100) / 100
}

function splitTags(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(/[;,]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function clean(value: string | undefined): string | null {
  const v = (value || '').trim()
  return v.length ? v : null
}
