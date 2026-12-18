import {
  ACTIVITY_TYPES,
  CHANNELS,
  COMPANY_TRACKS,
  COMPANY_TYPES,
  DEAL_TRACKS,
  DEFAULT_CASH_TARGET,
  DEFAULT_GDPR_BANNER,
  FUNNEL_STAGES,
  OUTREACH_STATUSES,
  OWNERS,
  PAYMENT_KINDS,
  PILOT_TYPES,
  SOURCES,
  STAGES,
  STAGE_LABELS,
  type ActivityType,
  type Channel,
  type CompanyTrack,
  type CompanyType,
  type DealTrack,
  type FounderView,
  type Outreach,
  type Owner,
  type PaymentKind,
  type PilotType,
  type Source,
  type Stage,
} from '../shared/constants'
import { daysUntil, monthKey, todayISO } from '../shared/dates'
import {
  activityBlockReason,
  canDeletePayment,
  funnelReached,
  isOpenStage,
  isOverdue,
  isDueSoon,
  outstanding,
  sumPayments,
  validateWonTransition,
} from '../shared/rules'
import type {
  Activity,
  CashGate,
  Company,
  DashboardData,
  Deal,
  DocumentRef,
  OverviewData,
  Payment,
  Person,
  ReportsData,
  RevenueData,
  Settings,
  Task,
  Template,
  TrackedPage,
} from '../shared/types'
import type { Db } from './db'
import { asBool, fail, isRecord, newId, nowIso, oneOf, optDate, optMoney, optStr, reqMoney, reqStr, round2, tagsOf } from './validate'

type Row = Record<string, unknown>

function all(db: Db, sql: string, ...params: unknown[]): Row[] {
  return db.prepare(sql).all(...params) as Row[]
}

function get(db: Db, sql: string, ...params: unknown[]): Row | null {
  return (db.prepare(sql).get(...params) as Row | undefined) ?? null
}

function text(row: Row, key: string): string {
  return row[key] == null ? '' : String(row[key])
}

function textOrNull(row: Row, key: string): string | null {
  const value = row[key]
  if (value == null || value === '') return null
  return String(value)
}

function numOrNull(row: Row, key: string): number | null {
  const value = row[key]
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function num(row: Row, key: string): number {
  return Number(row[key] ?? 0) || 0
}

function flag(row: Row, key: string): boolean {
  return row[key] === 1 || row[key] === true
}

function parseTags(value: unknown): string[] {
  if (typeof value !== 'string' || !value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed) ? parsed.map((tag) => String(tag)).filter(Boolean) : []
  } catch {
    return []
  }
}

function pick<T>(body: Record<string, unknown>, key: string, current: T, parse: (value: unknown) => T): T {
  if (!(key in body)) return current
  return parse(body[key])
}

function optEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T | null {
  if (value == null || value === '') return null
  return oneOf(value, allowed, label)
}

function assertRef(db: Db, table: 'companies' | 'people' | 'deals', id: string | null, label: string) {
  if (!id) return
  if (!get(db, `select id from ${table} where id = ?`, id)) fail(400, `${label} not found.`)
}

function writeSetting(db: Db, key: string, value: string) {
  db.prepare(
    `insert into settings (key, value) values (?, ?)
     on conflict(key) do update set value = excluded.value`,
  ).run(key, value)
}

export function getSettings(db: Db): Settings {
  const map = Object.fromEntries(all(db, 'select key, value from settings').map((row) => [text(row, 'key'), text(row, 'value')]))
  let custom: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(map.stage_labels || '{}') as unknown
    if (isRecord(parsed)) custom = parsed
  } catch {
    custom = {}
  }
  const stage_labels: Record<string, string> = { ...STAGE_LABELS }
  for (const stage of STAGES) {
    const label = optStr(custom[stage])
    if (label) stage_labels[stage] = label
  }
  const target = Number(map.cash_gate_target_eur)
  return {
    founder_a_name: map.founder_a_name || 'Pawel',
    founder_b_name: map.founder_b_name || 'Co-founder',
    cash_gate_target_eur: Number.isFinite(target) && target > 0 ? target : DEFAULT_CASH_TARGET,
    cash_gate_date: map.cash_gate_date || todayISO(),
    gdpr_banner: map.gdpr_banner || DEFAULT_GDPR_BANNER,
    stage_labels,
  }
}

export function updateSettings(db: Db, body: Record<string, unknown>): Settings {
  if ('founder_a_name' in body) {
    const name = reqStr(body.founder_a_name, 'Founder A name')
    if (name.length > 80) fail(400, 'Keep the founder name under 80 characters.')
    writeSetting(db, 'founder_a_name', name)
  }
  if ('founder_b_name' in body) {
    const name = reqStr(body.founder_b_name, 'Founder B name')
    if (name.length > 80) fail(400, 'Keep the founder name under 80 characters.')
    writeSetting(db, 'founder_b_name', name)
  }
  if ('cash_gate_target_eur' in body) {
    const target = optMoney(body.cash_gate_target_eur)
    if (target == null || target <= 0) fail(400, 'Cash gate target must be greater than zero.')
    writeSetting(db, 'cash_gate_target_eur', String(target))
  }
  if ('cash_gate_date' in body) {
    const date = optDate(body.cash_gate_date)
    if (!date) fail(400, 'Cash gate date is required.')
    writeSetting(db, 'cash_gate_date', date)
  }
  if ('gdpr_banner' in body) {
    const banner = reqStr(body.gdpr_banner, 'GDPR reminder')
    if (banner.length > 1000) fail(400, 'Keep the GDPR reminder under 1000 characters.')
    writeSetting(db, 'gdpr_banner', banner)
  }
  if ('stage_labels' in body) {
    if (!isRecord(body.stage_labels)) fail(400, 'Stage labels must be an object.')
    const current = getSettings(db)
    const merged = { ...current.stage_labels }
    for (const stage of STAGES) {
      if (stage in body.stage_labels) {
        const label = optStr(body.stage_labels[stage])
        if (label) merged[stage] = label
      }
    }
    writeSetting(db, 'stage_labels', JSON.stringify(merged))
  }
  return getSettings(db)
}

function mapCompany(row: Row): Company {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    website: textOrNull(row, 'website'),
    country: textOrNull(row, 'country'),
    linkedin_url: textOrNull(row, 'linkedin_url'),
    buyer_track: text(row, 'buyer_track') as CompanyTrack,
    company_type: text(row, 'company_type') as CompanyType,
    field_tags: parseTags(row.field_tags),
    notes: textOrNull(row, 'notes'),
    source: textOrNull(row, 'source'),
    is_demo: flag(row, 'is_demo'),
    created_at: text(row, 'created_at'),
    updated_at: text(row, 'updated_at'),
    people_count: row.people_count == null ? undefined : num(row, 'people_count'),
    deals_count: row.deals_count == null ? undefined : num(row, 'deals_count'),
  }
}

const COMPANY_SQL = `
  select c.*,
    (select count(*) from people p where p.company_id = c.id) as people_count,
    (select count(*) from deals d where d.company_id = c.id) as deals_count
  from companies c`

export function listCompanies(db: Db): Company[] {
  return all(db, `${COMPANY_SQL} order by c.name collate nocase`).map(mapCompany)
}

export function getCompany(db: Db, id: string): Company | null {
  const row = get(db, `${COMPANY_SQL} where c.id = ?`, id)
  return row ? mapCompany(row) : null
}

export function saveCompany(db: Db, id: string | null, body: Record<string, unknown>): Company {
  const current = id ? getCompany(db, id) : null
  if (id && !current) fail(404, 'Company not found.')
  const name = pick(body, 'name', current?.name ?? null, (value) => optStr(value))
  if (!name) fail(400, 'Name is required.')
  if (name.length > 200) fail(400, 'Keep the company name under 200 characters.')
  const next = {
    name,
    website: pick(body, 'website', current?.website ?? null, optStr),
    country: pick(body, 'country', current?.country ?? null, optStr),
    linkedin_url: pick(body, 'linkedin_url', current?.linkedin_url ?? null, optStr),
    buyer_track: pick(body, 'buyer_track', current?.buyer_track ?? 'unknown', (value) => oneOf(value, COMPANY_TRACKS, 'Buyer track')),
    company_type: pick(body, 'company_type', current?.company_type ?? 'other', (value) => oneOf(value, COMPANY_TYPES, 'Company type')),
    field_tags: pick(body, 'field_tags', current?.field_tags ?? [], tagsOf),
    notes: pick(body, 'notes', current?.notes ?? null, optStr),
    source: pick(body, 'source', current?.source ?? null, optStr),
  }
  const updated = nowIso()
  if (!id) {
    const created = newId('co')
    db.prepare(
      `insert into companies (id, name, website, country, linkedin_url, buyer_track, company_type, field_tags, notes, source, is_demo, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    ).run(created, next.name, next.website, next.country, next.linkedin_url, next.buyer_track, next.company_type, JSON.stringify(next.field_tags), next.notes, next.source, updated, updated)
    return getCompany(db, created)!
  }
  db.prepare(
    `update companies set name = ?, website = ?, country = ?, linkedin_url = ?, buyer_track = ?, company_type = ?, field_tags = ?, notes = ?, source = ?, updated_at = ? where id = ?`,
  ).run(next.name, next.website, next.country, next.linkedin_url, next.buyer_track, next.company_type, JSON.stringify(next.field_tags), next.notes, next.source, updated, id)
  return getCompany(db, id)!
}

export function deleteCompany(db: Db, id: string) {
  if (!getCompany(db, id)) fail(404, 'Company not found.')
  db.prepare('delete from companies where id = ?').run(id)
}

function mapPerson(row: Row): Person {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    title: textOrNull(row, 'title'),
    email: textOrNull(row, 'email'),
    linkedin: textOrNull(row, 'linkedin'),
    x_url: textOrNull(row, 'x_url'),
    other_url: textOrNull(row, 'other_url'),
    company_id: textOrNull(row, 'company_id'),
    company_name: textOrNull(row, 'company_name'),
    preferred_channel: text(row, 'preferred_channel') as Channel,
    outreach_status: text(row, 'outreach_status') as Outreach,
    gdpr_basis_note: textOrNull(row, 'gdpr_basis_note'),
    owner: text(row, 'owner') as Owner,
    notes: textOrNull(row, 'notes'),
    is_demo: flag(row, 'is_demo'),
    created_at: text(row, 'created_at'),
    updated_at: text(row, 'updated_at'),
  }
}

const PERSON_SQL = `
  select p.*, c.name as company_name
  from people p
  left join companies c on c.id = p.company_id`

export function listPeople(db: Db): Person[] {
  return all(db, `${PERSON_SQL} order by p.name collate nocase`).map(mapPerson)
}

export function getPerson(db: Db, id: string): Person | null {
  const row = get(db, `${PERSON_SQL} where p.id = ?`, id)
  return row ? mapPerson(row) : null
}

export function savePerson(db: Db, id: string | null, body: Record<string, unknown>): Person {
  const current = id ? getPerson(db, id) : null
  if (id && !current) fail(404, 'Person not found.')
  const name = pick(body, 'name', current?.name ?? null, optStr)
  if (!name) fail(400, 'Name is required.')
  const company_id = pick(body, 'company_id', current?.company_id ?? null, optStr)
  assertRef(db, 'companies', company_id, 'Company')
  const next = {
    name,
    title: pick(body, 'title', current?.title ?? null, optStr),
    email: pick(body, 'email', current?.email ?? null, optStr),
    linkedin: pick(body, 'linkedin', current?.linkedin ?? null, optStr),
    x_url: pick(body, 'x_url', current?.x_url ?? null, optStr),
    other_url: pick(body, 'other_url', current?.other_url ?? null, optStr),
    company_id,
    preferred_channel: pick(body, 'preferred_channel', current?.preferred_channel ?? 'other', (value) => oneOf(value, CHANNELS, 'Preferred channel')),
    outreach_status: pick(body, 'outreach_status', current?.outreach_status ?? 'not_contacted', (value) => oneOf(value, OUTREACH_STATUSES, 'Outreach status')),
    gdpr_basis_note: pick(body, 'gdpr_basis_note', current?.gdpr_basis_note ?? null, optStr),
    owner: pick(body, 'owner', current?.owner ?? 'founder_a', (value) => oneOf(value, OWNERS, 'Owner')),
    notes: pick(body, 'notes', current?.notes ?? null, optStr),
  }
  const updated = nowIso()
  if (!id) {
    const created = newId('pe')
    db.prepare(
      `insert into people (id, name, title, email, linkedin, x_url, other_url, company_id, preferred_channel, outreach_status, gdpr_basis_note, owner, notes, is_demo, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    ).run(created, next.name, next.title, next.email, next.linkedin, next.x_url, next.other_url, next.company_id, next.preferred_channel, next.outreach_status, next.gdpr_basis_note, next.owner, next.notes, updated, updated)
    return getPerson(db, created)!
  }
  db.prepare(
    `update people set name = ?, title = ?, email = ?, linkedin = ?, x_url = ?, other_url = ?, company_id = ?, preferred_channel = ?, outreach_status = ?, gdpr_basis_note = ?, owner = ?, notes = ?, updated_at = ? where id = ?`,
  ).run(next.name, next.title, next.email, next.linkedin, next.x_url, next.other_url, next.company_id, next.preferred_channel, next.outreach_status, next.gdpr_basis_note, next.owner, next.notes, updated, id)
  return getPerson(db, id)!
}

export function deletePerson(db: Db, id: string) {
  if (!getPerson(db, id)) fail(404, 'Person not found.')
  const tx = db.transaction(() => {
    db.prepare('delete from activities where person_id = ? and deal_id is null').run(id)
    db.prepare('delete from people where id = ?').run(id)
  })
  tx()
}

function mapDeal(row: Row, today: string): Deal {
  const stage = text(row, 'stage')
  const due = textOrNull(row, 'next_action_due')
  return {
    id: text(row, 'id'),
    title: text(row, 'title'),
    company_id: textOrNull(row, 'company_id'),
    company_name: textOrNull(row, 'company_name'),
    primary_contact_id: textOrNull(row, 'primary_contact_id'),
    contact_name: textOrNull(row, 'contact_name'),
    contact_outreach_status: textOrNull(row, 'contact_outreach_status') as Outreach | null,
    buyer_track: text(row, 'buyer_track') as DealTrack,
    stage: stage as Stage,
    source: text(row, 'source') as Source,
    source_url: textOrNull(row, 'source_url'),
    owner: text(row, 'owner') as Owner,
    estimated_value_eur: numOrNull(row, 'estimated_value_eur'),
    contracted_value_eur: numOrNull(row, 'contracted_value_eur'),
    next_action: textOrNull(row, 'next_action'),
    next_action_due: due,
    pilot_type: textOrNull(row, 'pilot_type') as PilotType | null,
    sku_or_offer: textOrNull(row, 'sku_or_offer'),
    win_loss_reason: textOrNull(row, 'win_loss_reason'),
    closed_at: textOrNull(row, 'closed_at'),
    is_demo: flag(row, 'is_demo'),
    created_at: text(row, 'created_at'),
    updated_at: text(row, 'updated_at'),
    payment_total: round2(num(row, 'payment_total')),
    overdue: isOverdue(due, stage, today),
    due_soon: isDueSoon(due, stage, today),
  }
}

const DEAL_SQL = `
  select d.*,
    c.name as company_name,
    p.name as contact_name,
    p.outreach_status as contact_outreach_status,
    ifnull((select sum(amount_eur) from payments pay where pay.deal_id = d.id), 0) as payment_total
  from deals d
  left join companies c on c.id = d.company_id
  left join people p on p.id = d.primary_contact_id`

export function listDeals(db: Db): Deal[] {
  const today = todayISO()
  return all(db, `${DEAL_SQL} order by d.updated_at desc`).map((row) => mapDeal(row, today))
}

export function getDeal(db: Db, id: string): Deal | null {
  const row = get(db, `${DEAL_SQL} where d.id = ?`, id)
  return row ? mapDeal(row, todayISO()) : null
}

export function saveDeal(db: Db, id: string | null, body: Record<string, unknown>): Deal {
  const current = id ? getDeal(db, id) : null
  if (id && !current) fail(404, 'Deal not found.')
  const title = pick(body, 'title', current?.title ?? null, optStr)
  if (!title) fail(400, 'Title is required.')
  const company_id = pick(body, 'company_id', current?.company_id ?? null, optStr)
  const primary_contact_id = pick(body, 'primary_contact_id', current?.primary_contact_id ?? null, optStr)
  assertRef(db, 'companies', company_id, 'Company')
  assertRef(db, 'people', primary_contact_id, 'Person')
  const stage = pick(body, 'stage', current?.stage ?? 'new', (value) => oneOf(value, STAGES, 'Stage'))
  const contracted = pick(body, 'contracted_value_eur', current?.contracted_value_eur ?? null, optMoney)
  const enteringWon = stage === 'won' && current?.stage !== 'won'
  let payment: { amount_eur: number; paid_date: string; kind: PaymentKind; note: string | null } | null = null
  if (enteringWon) {
    const raw = isRecord(body.first_payment) ? body.first_payment : null
    const amount = raw ? optMoney(raw.amount_eur) : null
    const paid = raw ? optDate(raw.paid_date) : null
    const check = validateWonTransition({ contractedValueEur: contracted, paymentAmountEur: amount, paidDate: paid })
    if (!check.ok) fail(400, check.error)
    payment = {
      amount_eur: amount!,
      paid_date: paid!,
      kind: raw && raw.kind != null && raw.kind !== '' ? oneOf(raw.kind, PAYMENT_KINDS, 'Payment kind') : 'prepaid',
      note: raw ? optStr(raw.note) : null,
    }
  }
  let closed_at = current?.closed_at ?? null
  if (enteringWon && payment) closed_at = payment.paid_date
  else if (stage === 'lost' && current?.stage !== 'lost') closed_at = todayISO()
  else if (stage !== 'won' && stage !== 'lost') closed_at = null
  const next = {
    title,
    company_id,
    primary_contact_id,
    buyer_track: pick(body, 'buyer_track', current?.buyer_track ?? 'data_eval', (value) => oneOf(value, DEAL_TRACKS, 'Buyer track')),
    stage,
    source: pick(body, 'source', current?.source ?? 'other', (value) => oneOf(value, SOURCES, 'Source')),
    source_url: pick(body, 'source_url', current?.source_url ?? null, optStr),
    owner: pick(body, 'owner', current?.owner ?? 'founder_a', (value) => oneOf(value, OWNERS, 'Owner')),
    estimated_value_eur: pick(body, 'estimated_value_eur', current?.estimated_value_eur ?? null, optMoney),
    contracted_value_eur: contracted,
    next_action: pick(body, 'next_action', current?.next_action ?? null, optStr),
    next_action_due: pick(body, 'next_action_due', current?.next_action_due ?? null, optDate),
    pilot_type: pick(body, 'pilot_type', current?.pilot_type ?? null, (value) => optEnum(value, PILOT_TYPES, 'Pilot type')),
    sku_or_offer: pick(body, 'sku_or_offer', current?.sku_or_offer ?? null, optStr),
    win_loss_reason: pick(body, 'win_loss_reason', current?.win_loss_reason ?? null, optStr),
    closed_at,
  }
  const updated = nowIso()
  let dealId = id
  const tx = db.transaction(() => {
    if (!dealId) dealId = newId('de')
    if (!id) {
      db.prepare(
        `insert into deals (
          id, title, company_id, primary_contact_id, buyer_track, stage, source, source_url, owner,
          estimated_value_eur, contracted_value_eur, next_action, next_action_due, pilot_type, sku_or_offer,
          win_loss_reason, closed_at, is_demo, created_at, updated_at
        ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      ).run(
        dealId, next.title, next.company_id, next.primary_contact_id, next.buyer_track, next.stage, next.source, next.source_url, next.owner,
        next.estimated_value_eur, next.contracted_value_eur, next.next_action, next.next_action_due, next.pilot_type, next.sku_or_offer,
        next.win_loss_reason, next.closed_at, updated, updated,
      )
    } else {
      db.prepare(
        `update deals set title = ?, company_id = ?, primary_contact_id = ?, buyer_track = ?, stage = ?, source = ?, source_url = ?, owner = ?,
          estimated_value_eur = ?, contracted_value_eur = ?, next_action = ?, next_action_due = ?, pilot_type = ?, sku_or_offer = ?,
          win_loss_reason = ?, closed_at = ?, updated_at = ? where id = ?`,
      ).run(
        next.title, next.company_id, next.primary_contact_id, next.buyer_track, next.stage, next.source, next.source_url, next.owner,
        next.estimated_value_eur, next.contracted_value_eur, next.next_action, next.next_action_due, next.pilot_type, next.sku_or_offer,
        next.win_loss_reason, next.closed_at, updated, dealId,
      )
    }
    if (payment) {
      db.prepare(
        `insert into payments (id, deal_id, amount_eur, paid_date, kind, note, created_at) values (?, ?, ?, ?, ?, ?, ?)`,
      ).run(newId('pay'), dealId, payment.amount_eur, payment.paid_date, payment.kind, payment.note, updated)
    }
  })
  tx()
  const saved = getDeal(db, dealId!)
  if (!saved) fail(400, 'The deal could not be saved.')
  return saved
}

export function deleteDeal(db: Db, id: string) {
  if (!getDeal(db, id)) fail(404, 'Deal not found.')
  const tx = db.transaction(() => {
    db.prepare('delete from activities where deal_id = ? and person_id is null').run(id)
    db.prepare('delete from deals where id = ?').run(id)
  })
  tx()
}

function mapPayment(row: Row): Payment {
  const stage = text(row, 'deal_stage')
  const count = num(row, 'payment_count')
  return {
    id: text(row, 'id'),
    deal_id: text(row, 'deal_id'),
    amount_eur: num(row, 'amount_eur'),
    paid_date: text(row, 'paid_date'),
    kind: text(row, 'kind') as PaymentKind,
    note: textOrNull(row, 'note'),
    created_at: text(row, 'created_at'),
    deal_title: textOrNull(row, 'deal_title') ?? undefined,
    deal_stage: (textOrNull(row, 'deal_stage') ?? undefined) as Stage | undefined,
    company_name: textOrNull(row, 'company_name'),
    buyer_track: (textOrNull(row, 'buyer_track') ?? undefined) as DealTrack | undefined,
    can_delete: stage ? canDeletePayment(stage, count) : true,
  }
}

const PAYMENT_SQL = `
  select pay.*,
    d.title as deal_title,
    d.stage as deal_stage,
    d.buyer_track as buyer_track,
    c.name as company_name,
    (select count(*) from payments p2 where p2.deal_id = pay.deal_id) as payment_count
  from payments pay
  join deals d on d.id = pay.deal_id
  left join companies c on c.id = d.company_id`

export function listPayments(db: Db): Payment[] {
  return all(db, `${PAYMENT_SQL} order by pay.paid_date desc, pay.created_at desc`).map(mapPayment)
}

export function createPayment(db: Db, body: Record<string, unknown>): Payment {
  const deal = getDeal(db, reqStr(body.deal_id, 'Deal'))
  if (!deal) fail(404, 'Deal not found.')
  if (deal.stage !== 'won') fail(400, 'Log payments on deals that are Won — paid.')
  const amount = reqMoney(body.amount_eur, 'Payment amount')
  const paid = optDate(body.paid_date)
  if (!paid) fail(400, 'Paid date is required.')
  const kind = body.kind == null || body.kind === '' ? 'prepaid' : oneOf(body.kind, PAYMENT_KINDS, 'Payment kind')
  const id = newId('pay')
  db.prepare(`insert into payments (id, deal_id, amount_eur, paid_date, kind, note, created_at) values (?, ?, ?, ?, ?, ?, ?)`).run(
    id, deal.id, amount, paid, kind, optStr(body.note), nowIso(),
  )
  return listPayments(db).find((payment) => payment.id === id)!
}

export function updatePayment(db: Db, id: string, body: Record<string, unknown>): Payment {
  const current = listPayments(db).find((payment) => payment.id === id)
  if (!current) fail(404, 'Payment not found.')
  const amount = pick(body, 'amount_eur', current.amount_eur, (value) => reqMoney(value, 'Payment amount'))
  const paid = pick(body, 'paid_date', current.paid_date, (value) => {
    const date = optDate(value)
    if (!date) fail(400, 'Paid date is required.')
    return date
  })
  const kind = pick(body, 'kind', current.kind, (value) => oneOf(value, PAYMENT_KINDS, 'Payment kind'))
  const note = pick(body, 'note', current.note ?? null, optStr)
  db.prepare('update payments set amount_eur = ?, paid_date = ?, kind = ?, note = ? where id = ?').run(amount, paid, kind, note, id)
  return listPayments(db).find((payment) => payment.id === id)!
}

export function deletePayment(db: Db, id: string) {
  const current = listPayments(db).find((payment) => payment.id === id)
  if (!current) fail(404, 'Payment not found.')
  const count = num(get(db, 'select count(*) as n from payments where deal_id = ?', current.deal_id)!, 'n')
  const stage = current.deal_stage || ''
  if (!canDeletePayment(stage, count)) {
    fail(400, 'A won deal must keep at least one payment. Move the deal out of Won before deleting the last one.')
  }
  db.prepare('delete from payments where id = ?').run(id)
}

function mapActivity(row: Row): Activity {
  return {
    id: text(row, 'id'),
    person_id: textOrNull(row, 'person_id'),
    deal_id: textOrNull(row, 'deal_id'),
    person_name: textOrNull(row, 'person_name'),
    deal_title: textOrNull(row, 'deal_title'),
    type: text(row, 'type') as ActivityType,
    body: text(row, 'body'),
    occurred_at: text(row, 'occurred_at'),
    created_by: text(row, 'created_by') as Owner,
    created_at: text(row, 'created_at'),
  }
}

export function listActivities(db: Db): Activity[] {
  return all(
    db,
    `select a.*, p.name as person_name, d.title as deal_title
     from activities a
     left join people p on p.id = a.person_id
     left join deals d on d.id = a.deal_id
     order by a.occurred_at desc, a.created_at desc`,
  ).map(mapActivity)
}

export function createActivity(db: Db, body: Record<string, unknown>): Activity {
  const person_id = optStr(body.person_id)
  const deal_id = optStr(body.deal_id)
  if (!person_id && !deal_id) fail(400, 'Link the activity to a person or a deal.')
  assertRef(db, 'people', person_id, 'Person')
  assertRef(db, 'deals', deal_id, 'Deal')
  const type = oneOf(body.type ?? 'note', ACTIVITY_TYPES, 'Activity type')
  const note = reqStr(body.body, 'Activity')
  if (note.length > 20000) fail(400, 'That note is too long.')
  let status: string | null = null
  if (person_id) status = getPerson(db, person_id)?.outreach_status ?? null
  else if (deal_id) status = getDeal(db, deal_id)?.contact_outreach_status ?? null
  const blocked = activityBlockReason(status, type)
  if (blocked) fail(400, blocked)
  const occurred = optDate(body.occurred_at) ?? todayISO()
  const created_by = oneOf(body.created_by ?? 'founder_a', OWNERS, 'Author')
  const id = newId('ac')
  db.prepare(
    `insert into activities (id, person_id, deal_id, type, body, occurred_at, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, person_id, deal_id, type, note, occurred, created_by, nowIso())
  return listActivities(db).find((activity) => activity.id === id)!
}

export function deleteActivity(db: Db, id: string) {
  const result = db.prepare('delete from activities where id = ?').run(id)
  if (result.changes === 0) fail(404, 'Activity not found.')
}

function mapTask(row: Row, today: string): Task {
  const due = textOrNull(row, 'due_date')
  const done = flag(row, 'done')
  return {
    id: text(row, 'id'),
    title: text(row, 'title'),
    due_date: due,
    done,
    owner: text(row, 'owner') as Owner,
    deal_id: textOrNull(row, 'deal_id'),
    person_id: textOrNull(row, 'person_id'),
    deal_title: textOrNull(row, 'deal_title'),
    person_name: textOrNull(row, 'person_name'),
    created_at: text(row, 'created_at'),
    updated_at: text(row, 'updated_at'),
    overdue: !done && !!due && due < today,
  }
}

export function listTasks(db: Db): Task[] {
  const today = todayISO()
  return all(
    db,
    `select t.*, d.title as deal_title, p.name as person_name
     from tasks t
     left join deals d on d.id = t.deal_id
     left join people p on p.id = t.person_id
     order by t.done asc, ifnull(t.due_date, '9999-99-99') asc, t.title collate nocase`,
  ).map((row) => mapTask(row, today))
}

export function saveTask(db: Db, id: string | null, body: Record<string, unknown>): Task {
  const current = id ? listTasks(db).find((task) => task.id === id) ?? null : null
  if (id && !current) fail(404, 'Task not found.')
  const title = pick(body, 'title', current?.title ?? null, optStr)
  if (!title) fail(400, 'Title is required.')
  const deal_id = pick(body, 'deal_id', current?.deal_id ?? null, optStr)
  const person_id = pick(body, 'person_id', current?.person_id ?? null, optStr)
  assertRef(db, 'deals', deal_id, 'Deal')
  assertRef(db, 'people', person_id, 'Person')
  const next = {
    title,
    due_date: pick(body, 'due_date', current?.due_date ?? null, optDate),
    done: pick(body, 'done', current?.done ?? false, (value) => asBool(value)),
    owner: pick(body, 'owner', current?.owner ?? 'founder_a', (value) => oneOf(value, OWNERS, 'Owner')),
    deal_id,
    person_id,
  }
  const updated = nowIso()
  if (!id) {
    const created = newId('tk')
    db.prepare(
      `insert into tasks (id, title, due_date, done, owner, deal_id, person_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(created, next.title, next.due_date, next.done ? 1 : 0, next.owner, next.deal_id, next.person_id, updated, updated)
    return listTasks(db).find((task) => task.id === created)!
  }
  db.prepare(
    `update tasks set title = ?, due_date = ?, done = ?, owner = ?, deal_id = ?, person_id = ?, updated_at = ? where id = ?`,
  ).run(next.title, next.due_date, next.done ? 1 : 0, next.owner, next.deal_id, next.person_id, updated, id)
  return listTasks(db).find((task) => task.id === id)!
}

export function deleteTask(db: Db, id: string) {
  const result = db.prepare('delete from tasks where id = ?').run(id)
  if (result.changes === 0) fail(404, 'Task not found.')
}

function mapDocument(row: Row): DocumentRef {
  return {
    id: text(row, 'id'),
    label: text(row, 'label'),
    url_or_path: text(row, 'url_or_path'),
    deal_id: textOrNull(row, 'deal_id'),
    deal_title: textOrNull(row, 'deal_title'),
    notes: textOrNull(row, 'notes'),
    created_at: text(row, 'created_at'),
  }
}

export function listDocuments(db: Db): DocumentRef[] {
  return all(
    db,
    `select doc.*, d.title as deal_title from documents doc left join deals d on d.id = doc.deal_id order by doc.created_at desc`,
  ).map(mapDocument)
}

export function saveDocument(db: Db, body: Record<string, unknown>): DocumentRef {
  const label = reqStr(body.label, 'Label')
  const url = reqStr(body.url_or_path, 'Link or path')
  const deal_id = optStr(body.deal_id)
  assertRef(db, 'deals', deal_id, 'Deal')
  const id = newId('doc')
  db.prepare(`insert into documents (id, label, url_or_path, deal_id, notes, created_at) values (?, ?, ?, ?, ?, ?)`).run(
    id, label, url, deal_id, optStr(body.notes), nowIso(),
  )
  return listDocuments(db).find((doc) => doc.id === id)!
}

export function deleteDocument(db: Db, id: string) {
  const result = db.prepare('delete from documents where id = ?').run(id)
  if (result.changes === 0) fail(404, 'Document not found.')
}

export function listTemplates(db: Db): Template[] {
  return all(db, 'select * from templates order by sort_order asc, name collate nocase').map((row) => ({
    id: text(row, 'id'),
    name: text(row, 'name'),
    track: textOrNull(row, 'track'),
    channel: textOrNull(row, 'channel'),
    body: text(row, 'body'),
    sort_order: num(row, 'sort_order'),
  }))
}

export function createTemplate(db: Db, body: Record<string, unknown>): Template {
  const name = reqStr(body.name, 'Name')
  const textBody = reqStr(body.body, 'Snippet')
  const id = newId('tpl')
  const sort = num(db.prepare('select coalesce(max(sort_order), 0) + 1 as n from templates').get() as Row, 'n')
  db.prepare('insert into templates (id, name, track, channel, body, sort_order) values (?, ?, null, null, ?, ?)').run(id, name, textBody, sort)
  const saved = listTemplates(db).find((template) => template.id === id)
  if (!saved) fail(400, 'The snippet could not be saved.')
  return saved
}

export function updateTemplate(db: Db, id: string, body: Record<string, unknown>): Template {
  const current = listTemplates(db).find((template) => template.id === id)
  if (!current) fail(404, 'Snippet not found.')
  const name = pick(body, 'name', current.name, (value) => reqStr(value, 'Name'))
  const textBody = pick(body, 'body', current.body, (value) => reqStr(value, 'Snippet'))
  db.prepare('update templates set name = ?, body = ? where id = ?').run(name, textBody, id)
  return listTemplates(db).find((template) => template.id === id)!
}

export function listTrackedPages(db: Db): TrackedPage[] {
  return all(db, 'select * from tracked_pages order by created_at desc').map((row) => ({
    id: text(row, 'id'),
    label: text(row, 'label'),
    url: text(row, 'url'),
    created_at: text(row, 'created_at'),
  }))
}

export function createTrackedPage(db: Db, body: Record<string, unknown>): TrackedPage {
  const url = pageUrl(body.url)
  const fallback = new URL(url).hostname.replace(/^www\./, '')
  const label = optStr(body.label) || fallback
  const id = newId('pg')
  db.prepare('insert into tracked_pages (id, label, url, created_at) values (?, ?, ?, ?)').run(id, label, url, nowIso())
  const saved = listTrackedPages(db).find((page) => page.id === id)
  if (!saved) fail(400, 'The webpage could not be saved.')
  return saved
}

export function deleteTrackedPage(db: Db, id: string) {
  const result = db.prepare('delete from tracked_pages where id = ?').run(id)
  if (result.changes === 0) fail(404, 'Webpage not found.')
}

function pageUrl(value: unknown): string {
  const raw = reqStr(value, 'Webpage')
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    fail(400, 'Use a full address, starting with https://.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') fail(400, 'Use an http or https address.')
  return url.toString()
}

export function overview(db: Db): OverviewData {
  const today = todayISO()
  const tasks = listTasks(db)
  const deals = listDeals(db)
  const payments = listPayments(db)
  const openDeals = deals.filter((deal) => isOpenStage(deal.stage))
  const month = today.slice(0, 7)
  const won = deals.filter((deal) => deal.stage === 'won')
  return {
    tasks: {
      open: tasks.filter((task) => !task.done).length,
      done: tasks.filter((task) => task.done).length,
      due: tasks.filter((task) => !task.done && task.due_date && task.due_date <= today).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    },
    stages: STAGES.map((stage) => ({ stage, count: deals.filter((deal) => deal.stage === stage).length })).filter((row) => row.count > 0),
    conversations: openDeals.slice(0, 8),
    followUps: openDeals.filter((deal) => !deal.next_action || (deal.next_action_due && deal.next_action_due <= today)).slice(0, 8),
    revenue: {
      receivedAllTime: sumPayments(payments),
      receivedThisMonth: sumPayments(payments.filter((payment) => payment.paid_date.startsWith(month))),
      outstandingOnWonEur: round2(won.reduce((sum, deal) => sum + outstanding(deal.contracted_value_eur, deal.payment_total), 0)),
      cashGate: cashGate(db, sumPayments(payments)),
    },
    pages: listTrackedPages(db),
  }
}

function cashGate(db: Db, received: number): CashGate {
  const settings = getSettings(db)
  return {
    targetEur: settings.cash_gate_target_eur,
    targetDate: settings.cash_gate_date,
    receivedEur: round2(received),
    daysRemaining: daysUntil(settings.cash_gate_date, todayISO()),
  }
}

function parseView(value: string | undefined): FounderView {
  if (value === 'founder_a' || value === 'founder_b') return value
  return 'both'
}

function visible(owner: string, view: FounderView): boolean {
  return view === 'both' || owner === view
}

export function alerts(db: Db) {
  const today = todayISO()
  const tasks = listTasks(db)
  const deals = listDeals(db)
  return {
    dueToday: tasks.filter((task) => !task.done && task.due_date === today).length,
    overdueTasks: tasks.filter((task) => task.overdue).length,
    overdueDeals: deals.filter((deal) => deal.overdue).length,
  }
}

export function dashboard(db: Db, viewRaw: string | undefined): DashboardData {
  const view = parseView(viewRaw)
  const today = todayISO()
  const deals = listDeals(db).filter((deal) => visible(deal.owner, view))
  const tasks = listTasks(db).filter((task) => visible(task.owner, view))
  const people = listPeople(db).filter((person) => visible(person.owner, view))
  const payments = listPayments(db)
  const open = deals.filter((deal) => isOpenStage(deal.stage))
  return {
    openByTrack: {
      data_eval: open.filter((deal) => deal.buyer_track === 'data_eval').length,
      product_testing: open.filter((deal) => deal.buyer_track === 'product_testing').length,
    },
    dueTodayTasks: tasks.filter((task) => !task.done && task.due_date === today).length,
    overdueTasks: tasks.filter((task) => task.overdue).length,
    dealsWithoutNextAction: open.filter((deal) => !deal.next_action).length,
    optOuts: people.filter((person) => person.outreach_status === 'opted_out' || person.outreach_status === 'do_not_contact').length,
    cashGate: cashGate(db, sumPayments(payments)),
    pipelineValueEur: round2(open.reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
    contractedWonEur: round2(
      listDeals(db)
        .filter((deal) => deal.stage === 'won')
        .reduce((sum, deal) => sum + (deal.contracted_value_eur ?? 0), 0),
    ),
    myTasks: tasks.filter((task) => !task.done && task.due_date && task.due_date <= today).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    myDeals: open.filter((deal) => deal.next_action_due && deal.next_action_due <= today).sort((a, b) => (a.next_action_due || '').localeCompare(b.next_action_due || '')),
    recentActivities: listActivities(db).filter((activity) => view === 'both' || activity.created_by === view).slice(0, 8),
    hasDemo: listDeals(db).some((deal) => deal.is_demo) || listCompanies(db).some((company) => company.is_demo),
    totalDeals: listDeals(db).length,
  }
}

export function revenueReport(db: Db): RevenueData {
  const payments = listPayments(db)
  const deals = listDeals(db)
  const month = todayISO().slice(0, 7)
  const byKind: Record<string, number> = { prepaid: 0, license: 0, subscription: 0, other: 0 }
  const byTrack = { data_eval: 0, product_testing: 0 }
  for (const payment of payments) {
    byKind[payment.kind] = round2((byKind[payment.kind] ?? 0) + payment.amount_eur)
    if (payment.buyer_track === 'data_eval' || payment.buyer_track === 'product_testing') {
      byTrack[payment.buyer_track] = round2(byTrack[payment.buyer_track] + payment.amount_eur)
    }
  }
  const won = deals.filter((deal) => deal.stage === 'won')
  const open = deals.filter((deal) => isOpenStage(deal.stage))
  return {
    receivedAllTime: sumPayments(payments),
    receivedThisMonth: sumPayments(payments.filter((payment) => payment.paid_date.startsWith(month))),
    byTrack,
    byKind,
    contractedWonEur: round2(won.reduce((sum, deal) => sum + (deal.contracted_value_eur ?? 0), 0)),
    outstandingOnWonEur: round2(won.reduce((sum, deal) => sum + outstanding(deal.contracted_value_eur, deal.payment_total), 0)),
    pipelineValueEur: round2(open.reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
    cashGate: cashGate(db, sumPayments(payments)),
    payments,
    wonDeals: won.map((deal) => ({ id: deal.id, title: deal.title, company_name: deal.company_name ?? null })),
  }
}

export function reportsData(db: Db): ReportsData {
  const deals = listDeals(db)
  const people = listPeople(db)
  const payments = listPayments(db)
  const stages = deals.map((deal) => deal.stage)
  const contactedSet = new Set(['contacted', 'replied', 'meeting_booked', 'opted_out'])
  const repliedSet = new Set(['replied', 'meeting_booked'])
  const contacted = people.filter((person) => contactedSet.has(person.outreach_status)).length
  const replied = people.filter((person) => repliedSet.has(person.outreach_status)).length
  const months = new Map<string, number>()
  for (const payment of payments) {
    const key = monthKey(payment.paid_date)
    months.set(key, round2((months.get(key) ?? 0) + payment.amount_eur))
  }
  const open = deals.filter((deal) => isOpenStage(deal.stage))
  return {
    byStage: STAGES.map((stage) => ({
      stage,
      count: deals.filter((deal) => deal.stage === stage).length,
      estimated: round2(deals.filter((deal) => deal.stage === stage).reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
    })),
    funnel: FUNNEL_STAGES.map((stage) => ({
      stage,
      inStage: deals.filter((deal) => deal.stage === stage).length,
      reached: funnelReached(stages, stage),
    })),
    lost: deals.filter((deal) => deal.stage === 'lost').length,
    nurture: deals.filter((deal) => deal.stage === 'nurture').length,
    bySource: SOURCES.map((source) => ({
      source,
      count: deals.filter((deal) => deal.source === source).length,
      estimated: round2(deals.filter((deal) => deal.source === source && isOpenStage(deal.stage)).reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
    })).filter((row) => row.count > 0),
    byTrack: (['data_eval', 'product_testing'] as const).map((track) => ({
      track,
      openCount: open.filter((deal) => deal.buyer_track === track).length,
      openEstimated: round2(open.filter((deal) => deal.buyer_track === track).reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
      contractedWon: round2(deals.filter((deal) => deal.buyer_track === track && deal.stage === 'won').reduce((sum, deal) => sum + (deal.contracted_value_eur ?? 0), 0)),
      received: round2(payments.filter((payment) => payment.buyer_track === track).reduce((sum, payment) => sum + payment.amount_eur, 0)),
    })),
    response: { contacted, replied, rate: contacted === 0 ? null : replied / contacted },
    pipelineValueEur: round2(open.reduce((sum, deal) => sum + (deal.estimated_value_eur ?? 0), 0)),
    contractedWonEur: round2(deals.filter((deal) => deal.stage === 'won').reduce((sum, deal) => sum + (deal.contracted_value_eur ?? 0), 0)),
    cashByMonth: [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([month, amount]) => ({ month, amount })),
  }
}

const TABLES = ['companies', 'people', 'deals', 'payments', 'activities', 'tasks', 'documents', 'templates', 'tracked_pages'] as const

export function exportDatabase(db: Db) {
  const settings = Object.fromEntries(all(db, 'select key, value from settings').map((row) => [text(row, 'key'), text(row, 'value')]))
  const data: Record<string, unknown> = {
    version: 1,
    exported_at: nowIso(),
    settings,
  }
  for (const table of TABLES) data[table] = all(db, `select * from ${table}`)
  return data
}

export function restoreDatabase(db: Db, payload: unknown) {
  if (!isRecord(payload) || payload.version !== 1) fail(400, 'This backup is not a PALECX CRM v1 file.')
  if (!isRecord(payload.settings)) fail(400, 'The backup is missing settings.')
  const settings = payload.settings
  for (const table of TABLES) {
    if (table === 'tracked_pages') continue
    if (!Array.isArray(payload[table])) fail(400, `The backup is missing ${table}.`)
  }
  const tx = db.transaction(() => {
    db.prepare('delete from payments').run()
    db.prepare('delete from activities').run()
    db.prepare('delete from tasks').run()
    db.prepare('delete from documents').run()
    db.prepare('delete from deals').run()
    db.prepare('delete from people').run()
    db.prepare('delete from companies').run()
    db.prepare('delete from templates').run()
    db.prepare('delete from tracked_pages').run()
    db.prepare('delete from settings').run()
    insertRows(db, 'companies', payload.companies as unknown[], [
      'id', 'name', 'website', 'country', 'linkedin_url', 'buyer_track', 'company_type', 'field_tags', 'notes', 'source', 'is_demo', 'created_at', 'updated_at',
    ])
    insertRows(db, 'people', payload.people as unknown[], [
      'id', 'name', 'title', 'email', 'linkedin', 'x_url', 'other_url', 'company_id', 'preferred_channel', 'outreach_status', 'gdpr_basis_note', 'owner', 'notes', 'is_demo', 'created_at', 'updated_at',
    ])
    insertRows(db, 'deals', payload.deals as unknown[], [
      'id', 'title', 'company_id', 'primary_contact_id', 'buyer_track', 'stage', 'source', 'source_url', 'owner', 'estimated_value_eur', 'contracted_value_eur', 'next_action', 'next_action_due', 'pilot_type', 'sku_or_offer', 'win_loss_reason', 'closed_at', 'is_demo', 'created_at', 'updated_at',
    ])
    insertRows(db, 'payments', payload.payments as unknown[], ['id', 'deal_id', 'amount_eur', 'paid_date', 'kind', 'note', 'created_at'])
    insertRows(db, 'activities', payload.activities as unknown[], ['id', 'person_id', 'deal_id', 'type', 'body', 'occurred_at', 'created_by', 'created_at'])
    insertRows(db, 'tasks', payload.tasks as unknown[], ['id', 'title', 'due_date', 'done', 'owner', 'deal_id', 'person_id', 'created_at', 'updated_at'])
    insertRows(db, 'documents', payload.documents as unknown[], ['id', 'label', 'url_or_path', 'deal_id', 'notes', 'created_at'])
    insertRows(db, 'templates', payload.templates as unknown[], ['id', 'name', 'track', 'channel', 'body', 'sort_order'])
    if (Array.isArray(payload.tracked_pages)) {
      insertRows(db, 'tracked_pages', payload.tracked_pages, ['id', 'label', 'url', 'created_at'])
    }
    for (const [key, value] of Object.entries(settings)) {
      if (value == null) continue
      writeSetting(db, key, typeof value === 'string' ? value : JSON.stringify(value))
    }
    writeSetting(db, 'seeded', '1')
    writeSetting(db, 'blank_slate', '1')
  })
  try {
    tx()
  } catch (error) {
    if (error instanceof Error && error.message.includes('FOREIGN KEY')) {
      fail(400, 'That backup links records that do not belong together.')
    }
    throw error
  }
}

function insertRows(db: Db, table: string, rows: unknown[], columns: string[]) {
  const sql = `insert into ${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`
  const statement = db.prepare(sql)
  for (const row of rows) {
    if (!isRecord(row)) fail(400, `A ${table} row in the backup is not an object.`)
    if (!optStr(row.id)) fail(400, `A ${table} row in the backup is missing an id.`)
    statement.run(...columns.map((column) => normalizeCell(row[column])))
  }
}

function normalizeCell(value: unknown): string | number | null {
  if (value == null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'number') return value
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function csvCell(value: unknown): string {
  if (value == null) return ''
  let textValue = Array.isArray(value) ? value.join('; ') : String(value)
  if (/^[=+\-@]/.test(textValue)) textValue = `'${textValue}`
  if (/[",\n]/.test(textValue)) return `"${textValue.replace(/"/g, '""')}"`
  return textValue
}

export function exportCsv(db: Db, entity: string): { filename: string; body: string } {
  const tables: Record<string, { filename: string; headers: string[]; rows: unknown[][] }> = {
    companies: {
      filename: 'companies.csv',
      headers: ['name', 'website', 'country', 'linkedin', 'buyer_track', 'company_type', 'field_tags', 'source', 'notes'],
      rows: listCompanies(db).map((company) => [company.name, company.website, company.country, company.linkedin_url, company.buyer_track, company.company_type, company.field_tags.join('; '), company.source, company.notes]),
    },
    people: {
      filename: 'people.csv',
      headers: ['name', 'title', 'email', 'company', 'channel', 'outreach_status', 'owner', 'linkedin', 'gdpr_basis_note', 'notes'],
      rows: listPeople(db).map((person) => [person.name, person.title, person.email, person.company_name, person.preferred_channel, person.outreach_status, person.owner, person.linkedin, person.gdpr_basis_note, person.notes]),
    },
    deals: {
      filename: 'deals.csv',
      headers: ['title', 'company', 'contact', 'buyer_track', 'stage', 'source', 'owner', 'estimated_eur', 'contracted_eur', 'cash_received_eur', 'next_action', 'next_action_due', 'pilot_type', 'sku'],
      rows: listDeals(db).map((deal) => [deal.title, deal.company_name, deal.contact_name, deal.buyer_track, deal.stage, deal.source, deal.owner, deal.estimated_value_eur, deal.contracted_value_eur, deal.payment_total, deal.next_action, deal.next_action_due, deal.pilot_type, deal.sku_or_offer]),
    },
    payments: {
      filename: 'payments.csv',
      headers: ['paid_date', 'amount_eur', 'kind', 'company', 'deal', 'track', 'note'],
      rows: listPayments(db).map((payment) => [payment.paid_date, payment.amount_eur, payment.kind, payment.company_name, payment.deal_title, payment.buyer_track, payment.note]),
    },
    tasks: {
      filename: 'tasks.csv',
      headers: ['title', 'due_date', 'done', 'owner', 'deal', 'person'],
      rows: listTasks(db).map((task) => [task.title, task.due_date, task.done ? 'yes' : 'no', task.owner, task.deal_title, task.person_name]),
    },
    activities: {
      filename: 'activities.csv',
      headers: ['date', 'type', 'body', 'person', 'deal', 'author'],
      rows: listActivities(db).map((activity) => [activity.occurred_at, activity.type, activity.body, activity.person_name, activity.deal_title, activity.created_by]),
    },
  }
  const table = tables[entity]
  if (!table) fail(400, 'Choose companies, people, deals, payments, tasks, or activities.')
  const lines = [table.headers.join(','), ...table.rows.map((row) => row.map(csvCell).join(','))]
  return { filename: table.filename, body: lines.join('\n') }
}

