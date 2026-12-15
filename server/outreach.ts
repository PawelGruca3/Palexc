import { addDays, todayISO } from '../shared/dates'
import { activityBlockReason, isOpenStage, sumPayments } from '../shared/rules'
import {
  MESSAGE_KINDS,
  MESSAGE_KIND_LABELS,
  OWNERS,
  PRIORITIES,
  PLACEHOLDER,
  type ActivityType,
  type MessageKind,
  type Owner,
  type Priority,
} from '../shared/constants'
import type { FounderProfile, HomeData, OutreachMessage, QueueItem } from '../shared/types'
import type { Db } from './db'
import { getSettings, listActivities, listDeals, listPayments, listPeople, listTasks } from './store'
import { fail, isRecord, newId, nowIso, oneOf, optDate, optMoney, optStr, reqStr, round2 } from './validate'

type Row = Record<string, unknown>

const rows = (db: Db, sql: string, ...params: unknown[]) => db.prepare(sql).all(...params) as Row[]
const row = (db: Db, sql: string, ...params: unknown[]) => (db.prepare(sql).get(...params) as Row | undefined) ?? null
const s = (r: Row, k: string) => (r[k] == null || r[k] === '' ? null : String(r[k]))

/* ---------- schema migrations (safe on existing databases) ---------- */

export function migrate(db: Db) {
  const cols = (table: string) => new Set(rows(db, `pragma table_info(${table})`).map((r) => String(r.name)))
  const add = (table: string, column: string, type: string) => {
    if (!cols(table).has(column)) db.exec(`alter table ${table} add column ${column} ${type}`)
  }
  add('deals', 'priority', 'TEXT')
  add('deals', 'external_ref', 'TEXT')
  add('people', 'language', 'TEXT')
  add('people', 'country', 'TEXT')
  db.exec(`
    CREATE TABLE IF NOT EXISTS outreach_messages (
      id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
      deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL,
      kind TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'linkedin',
      language TEXT,
      body TEXT NOT NULL,
      step INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ready',
      due_date TEXT,
      sent_at TEXT,
      sent_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_person ON outreach_messages(person_id);
    CREATE INDEX IF NOT EXISTS idx_messages_status ON outreach_messages(status);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_deals_external_ref ON deals(external_ref) WHERE external_ref IS NOT NULL;
  `)
}

/* ---------- founder profiles ---------- */

const PROFILE_DEFAULTS: Record<Owner, FounderProfile> = {
  founder_a: {
    name: 'Pawel Gruca',
    short_name: 'Pawel',
    role: 'Co-founder',
    city: 'Munich',
    school: null,
    focus: 'Network, intros and partners.',
    email: null,
    linkedin: null,
    signature: '— Pawel, PALECX',
  },
  founder_b: {
    name: 'Alexander Colucci',
    short_name: 'Alexander',
    role: 'Co-founder',
    city: 'Berlin',
    school: 'CODE University',
    focus: 'Ops, quality process, auditor recruiting.',
    email: null,
    linkedin: null,
    signature: '— Alexander, PALECX',
  },
}

export function getProfiles(db: Db): Record<Owner, FounderProfile> {
  const out = {} as Record<Owner, FounderProfile>
  for (const owner of OWNERS) {
    const raw = row(db, 'select value from settings where key = ?', `${owner}_profile`)
    let stored: Record<string, unknown> = {}
    try {
      const parsed = raw ? (JSON.parse(String(raw.value)) as unknown) : {}
      if (isRecord(parsed)) stored = parsed
    } catch {
      stored = {}
    }
    const base = PROFILE_DEFAULTS[owner]
    const profile = { ...base } as FounderProfile
    for (const key of Object.keys(base) as (keyof FounderProfile)[]) {
      if (key in stored) (profile as unknown as Record<string, unknown>)[key] = optStr(stored[key])
    }
    profile.name = profile.name || base.name
    profile.short_name = profile.short_name || profile.name.split(' ')[0]
    out[owner] = profile
  }
  return out
}

export function saveProfile(db: Db, owner: string, body: Record<string, unknown>): Record<Owner, FounderProfile> {
  const who = oneOf(owner, OWNERS, 'Founder')
  const current = getProfiles(db)[who]
  const next = { ...current }
  for (const key of Object.keys(current) as (keyof FounderProfile)[]) {
    if (key in body) {
      const value = optStr(body[key])
      if (value && value.length > 300) fail(400, 'Keep each profile field under 300 characters.')
      ;(next as unknown as Record<string, unknown>)[key] = value
    }
  }
  if (!next.name) fail(400, 'Name is required.')
  next.short_name = next.short_name || next.name.split(' ')[0]
  const write = db.prepare(`insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value`)
  write.run(`${who}_profile`, JSON.stringify(next))
  write.run(`${who}_name`, next.short_name)
  return getProfiles(db)
}

export function getVerifiedStudents(db: Db): number | null {
  const raw = row(db, `select value from settings where key = 'verified_students'`)
  const n = raw ? Number(raw.value) : NaN
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null
}

export function setVerifiedStudents(db: Db, value: unknown): number | null {
  if (value == null || value === '') {
    db.prepare(`delete from settings where key = 'verified_students'`).run()
    return null
  }
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1 || n > 1_000_000) fail(400, 'Enter the real number of verified students (a whole number).')
  db.prepare(`insert into settings (key, value) values ('verified_students', ?) on conflict(key) do update set value = excluded.value`).run(String(n))
  return n
}

/* ---------- message rendering ---------- */

const STUDENT_PHRASE: Record<string, (n: number) => string> = {
  en: (n) => `${n} verified students signed up`,
  de: (n) => `${n} verifizierte Studierende angemeldet`,
  fr: (n) => `${n} étudiants vérifiés inscrits`,
  it: (n) => `${n} studenti verificati iscritti`,
  nl: (n) => `${n} geverifieerde studenten aangemeld`,
  es: (n) => `${n} estudiantes verificados inscritos`,
}

export function renderBody(body: string, language: string | null, students: number | null): string {
  if (!students || !body.includes(PLACEHOLDER)) return body
  const phrase = (STUDENT_PHRASE[language || 'en'] || STUDENT_PHRASE.en)(students)
  return body.split(PLACEHOLDER).join(phrase)
}

/* ---------- messages ---------- */

function mapMessage(r: Row, students: number | null): OutreachMessage {
  const body = String(r.body)
  const rendered = renderBody(body, s(r, 'language'), students)
  return {
    id: String(r.id),
    person_id: String(r.person_id),
    deal_id: s(r, 'deal_id'),
    kind: String(r.kind) as MessageKind,
    channel: String(r.channel),
    language: s(r, 'language'),
    body,
    rendered,
    needs_number: rendered.includes(PLACEHOLDER),
    step: Number(r.step) || 1,
    status: String(r.status) as OutreachMessage['status'],
    due_date: s(r, 'due_date'),
    sent_at: s(r, 'sent_at'),
    sent_by: s(r, 'sent_by') as Owner | null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }
}

export function listMessagesFor(db: Db, personId: string): OutreachMessage[] {
  const students = getVerifiedStudents(db)
  return rows(db, `select * from outreach_messages where person_id = ? order by step, created_at`, personId).map((r) => mapMessage(r, students))
}

function getMessage(db: Db, id: string): OutreachMessage {
  const r = row(db, 'select * from outreach_messages where id = ?', id)
  if (!r) fail(404, 'Message not found.')
  return mapMessage(r, getVerifiedStudents(db))
}

export function createMessage(db: Db, body: Record<string, unknown>): OutreachMessage {
  const person_id = reqStr(body.person_id, 'Person')
  if (!row(db, 'select id from people where id = ?', person_id)) fail(400, 'Person not found.')
  const deal_id = optStr(body.deal_id)
  const kind = oneOf(body.kind ?? 'dm', MESSAGE_KINDS, 'Message type')
  const text = reqStr(body.body, 'Message')
  const maxStep = Number(row(db, 'select max(step) as m from outreach_messages where person_id = ?', person_id)?.m ?? 0)
  const id = newId('msg')
  const now = nowIso()
  db.prepare(
    `insert into outreach_messages (id, person_id, deal_id, kind, channel, language, body, step, status, due_date, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?)`,
  ).run(id, person_id, deal_id, kind, optStr(body.channel) ?? 'linkedin', optStr(body.language), text, maxStep + 1, optDate(body.due_date) ?? todayISO(), now, now)
  return getMessage(db, id)
}

export function updateMessage(db: Db, id: string, body: Record<string, unknown>): OutreachMessage {
  const current = getMessage(db, id)
  const text = 'body' in body ? reqStr(body.body, 'Message') : current.body
  if (text.length > 5000) fail(400, 'That message is too long.')
  const due = 'due_date' in body ? optDate(body.due_date) : current.due_date
  db.prepare('update outreach_messages set body = ?, due_date = ?, updated_at = ? where id = ?').run(text, due, nowIso(), id)
  return getMessage(db, id)
}

const ACTIVITY_FOR_CHANNEL: Record<string, ActivityType> = {
  linkedin: 'linkedin',
  email: 'email',
  reddit: 'reddit_reply',
  reddit_dm: 'reddit_reply',
  intro: 'intro_request',
}

function nextGap(kind: MessageKind): number {
  if (kind === 'public_comment') return 1
  return 3
}

/** The human sent the message by hand. Log it, advance the deal, schedule the next step. */
export function markSent(db: Db, id: string, body: Record<string, unknown>) {
  const message = getMessage(db, id)
  if (message.status === 'sent') fail(400, 'This message is already marked as sent.')
  const person = listPeople(db).find((p) => p.id === message.person_id)
  if (!person) fail(404, 'Person not found.')
  const activityType = ACTIVITY_FOR_CHANNEL[message.channel] ?? 'other'
  const blocked = activityBlockReason(person.outreach_status, activityType)
  if (blocked) fail(400, blocked)
  const finalText = 'body' in body ? renderBody(reqStr(body.body, 'Message'), message.language, getVerifiedStudents(db)) : message.rendered
  if (finalText.includes(PLACEHOLDER)) {
    fail(400, 'Replace [X verified students signed up] with the real number first (set it once in Outreach, or edit the text).')
  }
  const by = oneOf(body.by ?? person.owner, OWNERS, 'Founder')
  const today = todayISO()
  const now = nowIso()
  const deal = message.deal_id ? listDeals(db).find((d) => d.id === message.deal_id) ?? null : null
  const following = rows(
    db,
    `select * from outreach_messages where person_id = ? and status = 'ready' and id != ? order by step limit 1`,
    message.person_id,
    id,
  )[0]
  const gap = nextGap(message.kind)
  const tx = db.transaction(() => {
    db.prepare(`update outreach_messages set status = 'sent', body = ?, sent_at = ?, sent_by = ?, updated_at = ? where id = ?`).run(finalText, today, by, now, id)
    db.prepare(
      `insert into activities (id, person_id, deal_id, type, body, occurred_at, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(newId('ac'), person.id, message.deal_id, activityType, `${MESSAGE_KIND_LABELS[message.kind]} sent:\n${finalText}`, today, by, now)
    if (person.outreach_status === 'not_contacted') {
      db.prepare(`update people set outreach_status = 'contacted', updated_at = ? where id = ?`).run(now, person.id)
    }
    if (following) {
      db.prepare('update outreach_messages set due_date = ?, updated_at = ? where id = ?').run(addDays(today, gap), now, following.id)
    }
    if (deal && isOpenStage(deal.stage)) {
      const stage = deal.stage === 'new' || deal.stage === 'qualified' ? 'first_contact' : deal.stage
      const nextAction = following
        ? `Send the ${MESSAGE_KIND_LABELS[String(following.kind) as MessageKind].toLowerCase()}`
        : 'Check for a reply; follow up once if silent'
      const nextDue = addDays(today, following ? gap : 7)
      db.prepare('update deals set stage = ?, next_action = ?, next_action_due = ?, updated_at = ? where id = ?').run(stage, nextAction, nextDue, now, deal.id)
    }
  })
  tx()
  return { ok: true }
}

/** Push to a later day (snooze) or drop the message (skip). */
export function deferMessage(db: Db, id: string, body: Record<string, unknown>) {
  const message = getMessage(db, id)
  if (message.status !== 'ready') fail(400, 'Only a ready message can be snoozed or skipped.')
  const now = nowIso()
  if (body.action === 'skip') {
    db.prepare(`update outreach_messages set status = 'skipped', updated_at = ? where id = ?`).run(now, id)
  } else {
    const days = Math.min(30, Math.max(1, Number(body.days) || 1))
    db.prepare('update outreach_messages set due_date = ?, updated_at = ? where id = ?').run(addDays(todayISO(), days), now, id)
  }
  return { ok: true }
}

/** The person answered: mark them replied (or booked) and log a note. */
export function markReplied(db: Db, personId: string, body: Record<string, unknown>) {
  const person = listPeople(db).find((p) => p.id === personId)
  if (!person) fail(404, 'Person not found.')
  const status = body.status === 'meeting_booked' ? 'meeting_booked' : body.status === 'opted_out' ? 'opted_out' : 'replied'
  const now = nowIso()
  const by = oneOf(body.by ?? person.owner, OWNERS, 'Founder')
  const note = optStr(body.note)
  const deal = listDeals(db).find((d) => d.primary_contact_id === personId && isOpenStage(d.stage)) ?? null
  const tx = db.transaction(() => {
    db.prepare('update people set outreach_status = ?, updated_at = ? where id = ?').run(status, now, personId)
    const label = status === 'opted_out' ? 'Asked not to be contacted. Marked opted out.' : status === 'meeting_booked' ? 'Meeting booked.' : 'Replied.'
    db.prepare(
      `insert into activities (id, person_id, deal_id, type, body, occurred_at, created_by, created_at) values (?, ?, ?, 'note', ?, ?, ?, ?)`,
    ).run(newId('ac'), personId, deal?.id ?? null, note ? `${label}\n${note}` : label, todayISO(), by, now)
    if (status === 'opted_out') {
      db.prepare(`update outreach_messages set status = 'skipped', updated_at = ? where person_id = ? and status = 'ready'`).run(now, personId)
      if (deal) db.prepare(`update deals set stage = 'lost', win_loss_reason = 'Opted out', closed_at = ?, updated_at = ? where id = ?`).run(todayISO(), now, deal.id)
    } else if (deal) {
      db.prepare(`update outreach_messages set status = 'skipped', updated_at = ? where person_id = ? and status = 'ready' and kind = 'follow_up'`).run(now, personId)
      const stage = ['new', 'qualified', 'first_contact'].includes(deal.stage) ? 'discovery' : deal.stage
      db.prepare('update deals set stage = ?, next_action = ?, next_action_due = ?, updated_at = ? where id = ?').run(
        stage,
        status === 'meeting_booked' ? 'Prepare the meeting' : 'Answer the reply',
        todayISO(),
        now,
        deal.id,
      )
    }
  })
  tx()
  return { ok: true }
}

/* ---------- queue ---------- */

export function queue(db: Db, view: string): QueueItem[] {
  const students = getVerifiedStudents(db)
  const today = todayISO()
  const list = rows(
    db,
    `select m.*, p.name as person_name, p.title as person_title, p.linkedin as person_linkedin, p.other_url as person_url,
            p.outreach_status, p.owner as person_owner, p.country as person_country,
            c.name as company_name, c.notes as company_notes,
            d.title as deal_title, d.priority, d.buyer_track, d.stage, d.estimated_value_eur,
            (select count(*) from outreach_messages m2 where m2.person_id = m.person_id) as total_steps,
            (select a.body from activities a where a.deal_id = m.deal_id and a.type = 'note' order by a.created_at limit 1) as context
     from outreach_messages m
     join people p on p.id = m.person_id
     left join companies c on c.id = p.company_id
     left join deals d on d.id = m.deal_id
     where m.status = 'ready'
       and p.outreach_status not in ('opted_out', 'do_not_contact')
       and not exists (select 1 from outreach_messages m4 where m4.person_id = m.person_id and m4.status = 'ready' and m4.step < m.step)`,
  )
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2 }
  const order = { overdue: 0, today: 1, tomorrow: 2, later: 3 }
  return list
    .filter((r) => view === 'both' || r.person_owner === view)
    .map((r): QueueItem => {
      const message = mapMessage(r, students)
      const due = message.due_date
      const bucket: QueueItem['bucket'] = !due ? 'later' : due < today ? 'overdue' : due === today ? 'today' : due <= addDays(today, 1) ? 'tomorrow' : 'later'
      return {
        message,
        person: {
          id: String(r.person_id),
          name: String(r.person_name),
          title: s(r, 'person_title'),
          url: s(r, 'person_linkedin') ?? s(r, 'person_url'),
          owner: String(r.person_owner) as Owner,
          country: s(r, 'person_country'),
        },
        company: s(r, 'company_name'),
        product: s(r, 'company_notes'),
        context: s(r, 'context'),
        deal: r.deal_id
          ? {
              id: String(r.deal_id),
              title: String(r.deal_title),
              priority: (s(r, 'priority') as Priority | null) ?? null,
              track: String(r.buyer_track),
              stage: String(r.stage),
              estimated_value_eur: r.estimated_value_eur == null ? null : Number(r.estimated_value_eur),
            }
          : null,
        total_steps: Number(r.total_steps) || 1,
        bucket,
      }
    })
    .sort(
      (a, b) =>
        order[a.bucket] - order[b.bucket] ||
        (a.message.due_date || '9999').localeCompare(b.message.due_date || '9999') ||
        rank[a.deal?.priority || 'low'] - rank[b.deal?.priority || 'low'] ||
        a.person.name.localeCompare(b.person.name),
    )
}

/* ---------- home ---------- */

export function home(db: Db, view: string): HomeData {
  const today = todayISO()
  const settings = getSettings(db)
  const deals = listDeals(db).filter((d) => view === 'both' || d.owner === view)
  const open = deals.filter((d) => isOpenStage(d.stage))
  const payments = listPayments(db)
  const q = queue(db, view)
  const replies = listPeople(db)
    .filter((p) => p.outreach_status === 'replied' || p.outreach_status === 'meeting_booked')
    .filter((p) => view === 'both' || p.owner === view)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 6)
    .map((p) => ({ id: p.id, name: p.name, company: p.company_name ?? null, status: p.outreach_status, date: p.updated_at.slice(0, 10) }))
  const stages = ['new', 'qualified', 'first_contact', 'discovery', 'sample_offered', 'pilot_running', 'negotiation', 'won'] as const
  const tasks = listTasks(db).filter((t) => !t.done && (view === 'both' || t.owner === view))
  return {
    today,
    queueCounts: {
      overdue: q.filter((i) => i.bucket === 'overdue').length,
      today: q.filter((i) => i.bucket === 'today').length,
      tomorrow: q.filter((i) => i.bucket === 'tomorrow').length,
      later: q.filter((i) => i.bucket === 'later').length,
      sentToday: Number(row(db, `select count(*) as n from outreach_messages where status = 'sent' and sent_at = ?`, today)?.n ?? 0),
    },
    // everything due by tomorrow; if nothing is due, the next 10 so the screen is never empty
    queue: q.some((item) => item.bucket !== 'later') ? q.filter((item) => item.bucket !== 'later') : q.slice(0, 10),
    verifiedStudents: getVerifiedStudents(db),
    arrivals: {
      replies,
      payments: payments.slice(0, 4).map((p) => ({ id: p.id, amount_eur: p.amount_eur, paid_date: p.paid_date, company: p.company_name ?? null })),
    },
    pipeline: stages.map((stage) => ({
      stage,
      data_eval: deals.filter((d) => d.stage === stage && d.buyer_track === 'data_eval').length,
      product_testing: deals.filter((d) => d.stage === stage && d.buyer_track === 'product_testing').length,
    })),
    cash: {
      received: round2(sumPayments(payments)),
      target: settings.cash_gate_target_eur,
      targetDate: settings.cash_gate_date,
      openEstimate: round2(open.reduce((sum, d) => sum + (d.estimated_value_eur ?? 0), 0)),
      contracted: round2(deals.filter((d) => d.stage === 'won').reduce((sum, d) => sum + (d.contracted_value_eur ?? 0), 0)),
    },
    tasksDue: tasks.filter((t) => t.due_date && t.due_date <= addDays(today, 1)).slice(0, 5),
    tasksOpen: tasks.length,
    recent: listActivities(db)
      .filter((a) => view === 'both' || a.created_by === view)
      .slice(0, 6),
  }
}

/* ---------- lead import (research JSON from PALECX/crm-data) ---------- */

type LeadIn = Record<string, unknown>

const SOURCE_MAP: Record<string, string> = {
  linkedin: 'linkedin',
  reddit: 'reddit',
  intro: 'intro',
  email: 'email',
  event: 'event',
  hn: 'hn',
  indie_hackers: 'indie_hackers',
}

const KIND_STEP: Record<string, number> = { public_comment: 1, connection_note: 2, dm: 3, email: 3, follow_up: 4 }

function ownerFor(text: string | null | undefined, fallback: Owner): Owner {
  if (!text) return fallback
  if (/pawel/i.test(text) && !/alexander/i.test(text)) return 'founder_a'
  return fallback
}

export function importLeads(db: Db, payload: unknown) {
  if (!isRecord(payload) || !Array.isArray(payload.leads)) fail(400, 'Expected a research file with a "leads" list.')
  const now = nowIso()
  const today = todayISO()
  const result = { leads: 0, skipped: 0, people: 0, companies: 0, messages: 0, tasks: 0, activities: 0 }
  const refToDeal = new Map<string, string>()
  const companyByName = new Map(rows(db, 'select id, name from companies').map((r) => [String(r.name).toLowerCase(), String(r.id)]))
  const insCompany = db.prepare(
    `insert into companies (id, name, website, country, linkedin_url, buyer_track, company_type, field_tags, notes, source, is_demo, created_at, updated_at)
     values (?, ?, null, ?, ?, ?, ?, '[]', ?, ?, 0, ?, ?)`,
  )
  const insPerson = db.prepare(
    `insert into people (id, name, title, email, linkedin, x_url, other_url, company_id, preferred_channel, outreach_status, gdpr_basis_note, owner, notes, is_demo, created_at, updated_at, language, country)
     values (?, ?, ?, null, ?, null, ?, ?, ?, 'not_contacted', ?, ?, ?, 0, ?, ?, ?, ?)`,
  )
  const insDeal = db.prepare(
    `insert into deals (id, title, company_id, primary_contact_id, buyer_track, stage, source, source_url, owner, estimated_value_eur, contracted_value_eur,
       next_action, next_action_due, pilot_type, sku_or_offer, win_loss_reason, closed_at, is_demo, created_at, updated_at, priority, external_ref)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null, ?, ?, ?, null, null, null, 0, ?, ?, ?, ?)`,
  )
  const insMsg = db.prepare(
    `insert into outreach_messages (id, person_id, deal_id, kind, channel, language, body, step, status, due_date, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?)`,
  )
  const insActivity = db.prepare(
    `insert into activities (id, person_id, deal_id, type, body, occurred_at, created_by, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insTask = db.prepare(
    `insert into tasks (id, title, due_date, done, owner, deal_id, person_id, created_at, updated_at) values (?, ?, ?, 0, ?, ?, null, ?, ?)`,
  )
  const generated = optDate(payload.generated) ?? today

  const tx = db.transaction(() => {
    for (const lead of payload.leads as LeadIn[]) {
      const ref = optStr(lead.ref)
      if (!ref) continue
      const existing = row(db, 'select id from deals where external_ref = ?', ref)
      if (existing) {
        refToDeal.set(ref, String(existing.id))
        result.skipped++
        continue
      }
      const track = lead.track === 'data_eval' ? 'data_eval' : 'product_testing'
      const fit = PRIORITIES.includes(lead.fit as Priority) ? (lead.fit as Priority) : 'medium'
      const owner = ownerFor(optStr(lead.notes), 'founder_b')
      const companyName = optStr(lead.company_name) ?? optStr(lead.person_name) ?? ref
      const profile = optStr(lead.profile_url)
      const isCompanyUrl = !!profile && /linkedin\.com\/company\//.test(profile)
      let companyId = companyByName.get(companyName.toLowerCase())
      if (!companyId) {
        companyId = newId('co')
        insCompany.run(
          companyId,
          companyName,
          optStr(lead.country),
          isCompanyUrl ? profile : null,
          track,
          track === 'data_eval' ? 'ai_lab' : 'startup',
          optStr(lead.product_description),
          String(lead.batch ?? 'research'),
          now,
          now,
        )
        companyByName.set(companyName.toLowerCase(), companyId)
        result.companies++
      }
      const messages = Array.isArray(lead.messages) ? (lead.messages as Record<string, unknown>[]) : []
      let personId: string | null = null
      const personName = optStr(lead.person_name) ?? (messages.length ? `${companyName} team` : null)
      if (personName) {
        personId = newId('pe')
        const src = optStr(lead.source)
        insPerson.run(
          personId,
          personName,
          optStr(lead.person_title),
          profile && !isCompanyUrl && /linkedin\.com/.test(profile) ? profile : null,
          profile && !/linkedin\.com/.test(profile) ? profile : null,
          companyId,
          src === 'linkedin' ? 'linkedin' : src === 'email' ? 'email' : src === 'intro' ? 'intro' : 'other',
          `Public post or listing (found ${generated}). Contact only through public channels.`,
          owner,
          optStr(lead.notes),
          now,
          now,
          optStr(lead.language),
          optStr(lead.country),
        )
        result.people++
      }
      const dealId = newId('de')
      const due = optDate(lead.next_action_due)
      insDeal.run(
        dealId,
        `${companyName} — ${track === 'data_eval' ? 'eval data' : 'tester pilot'}`,
        companyId,
        personId,
        track,
        fit === 'high' ? 'qualified' : 'new',
        SOURCE_MAP[String(lead.source)] ?? 'other',
        optStr(lead.source_url),
        owner,
        optMoney(lead.estimated_value_eur),
        optStr(lead.next_action),
        due,
        track === 'data_eval' ? 'paid_pilot' : 'testing',
        now,
        now,
        fit,
        ref,
      )
      refToDeal.set(ref, dealId)
      result.leads++
      const research = [
        lead.asked_for ? `Asked for: ${lead.asked_for}` : null,
        lead.why_fit ? `Why it fits: ${lead.why_fit}` : null,
        lead.personal_detail ? `Detail to mention: ${lead.personal_detail}` : null,
        lead.notes ? `Notes: ${lead.notes}` : null,
        `Source: ${lead.batch ?? 'research'} (${ref})${lead.post_date ? `, post of ${lead.post_date}` : ''}.`,
      ]
        .filter(Boolean)
        .join('\n')
      insActivity.run(newId('ac'), personId, dealId, 'note', research, generated, owner, now)
      result.activities++
      if (personId) {
        for (const m of messages) {
          const kind = MESSAGE_KINDS.includes(m.kind as MessageKind) ? (m.kind as MessageKind) : 'dm'
          const step = KIND_STEP[kind] ?? 3
          const body = optStr(m.body)
          if (!body) continue
          insMsg.run(newId('msg'), personId, dealId, kind, optStr(m.channel) ?? 'linkedin', optStr(m.language) ?? optStr(lead.language), body, step, step === 1 ? due ?? today : null, now, now)
          result.messages++
        }
      }
    }
    if (Array.isArray(payload.tasks)) {
      for (const t of payload.tasks as Record<string, unknown>[]) {
        const title = optStr(t.title)
        if (!title) continue
        if (row(db, 'select id from tasks where title = ?', title)) continue
        const owner: Owner = /pawel/i.test(String(t.owner)) ? 'founder_a' : 'founder_b'
        const leadRef = optStr(t.lead_ref)
        insTask.run(newId('ta'), title, optDate(t.due_date), owner, leadRef ? refToDeal.get(leadRef) ?? null : null, now, now)
        result.tasks++
      }
    }
    if (Array.isArray(payload.activities_today)) {
      for (const a of payload.activities_today as Record<string, unknown>[]) {
        const text = [optStr(a.title), optStr(a.body)].filter(Boolean).join('\n')
        if (!text) continue
        if (row(db, 'select id from activities where body = ?', text)) continue
        const by: Owner = /pawel/i.test(String(a.created_by)) ? 'founder_a' : 'founder_b'
        insActivity.run(newId('ac'), null, null, 'note', text, generated, by, now)
        result.activities++
      }
    }
  })
  tx()
  return result
}

/** Remove the fictional demo rows that the first launch creates. */
export function clearDemo(db: Db) {
  const tx = db.transaction(() => {
    db.prepare(`delete from activities where deal_id in (select id from deals where is_demo = 1) or person_id in (select id from people where is_demo = 1)`).run()
    db.prepare(`delete from tasks where deal_id in (select id from deals where is_demo = 1) or person_id in (select id from people where is_demo = 1)`).run()
    db.prepare(`delete from documents where deal_id in (select id from deals where is_demo = 1)`).run()
    db.prepare(`delete from deals where is_demo = 1`).run()
    db.prepare(`delete from people where is_demo = 1`).run()
    db.prepare(`delete from companies where is_demo = 1`).run()
  })
  tx()
  return { ok: true }
}
