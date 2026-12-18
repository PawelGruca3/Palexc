import {
  CHANNELS,
  COMPANY_TRACKS,
  COMPANY_TYPES,
  DEAL_TRACKS,
  OUTREACH_STATUSES,
  PILOT_TYPES,
  SOURCES,
  STAGES,
  type Channel,
  type CompanyTrack,
  type CompanyType,
  type DealTrack,
  type Outreach,
  type Owner,
  type Source,
  type Stage,
} from '../shared/constants'
import { buildImportPlan, parseCsv, resolvePreset, suggestMapping, type ImportPlanItem } from '../shared/csv'
import { todayISO } from '../shared/dates'
import type { Db } from './db'
import { fail, isRecord, newId, nowIso, oneOf, optStr } from './validate'

const MAX_CSV_CHARS = 2_000_000

export function previewImport(body: Record<string, unknown>) {
  const planned = interpret(body)
  return {
    delimiter: planned.delimiter,
    headers: planned.headers,
    preset: planned.preset,
    mapping: planned.mapping,
    total: planned.items.length,
    planned: planned.items.filter((item) => !item.skipReason).length,
    skipped: planned.items.filter((item) => item.skipReason).length,
    items: planned.items.slice(0, 40).map((item) => ({
      row: item.row,
      skipReason: item.skipReason,
      companyName: item.companyName,
      personName: item.personName,
      email: item.email,
      dealTitle: item.dealTitle,
      stage: item.stage,
      dealTrack: item.dealTrack,
      source: item.source,
      sourceUrl: item.sourceUrl,
    })),
  }
}

export function commitImport(db: Db, body: Record<string, unknown>) {
  const planned = interpret(body)
  const created = { companies: 0, people: 0, deals: 0, activities: 0 }
  const skipped: string[] = []
  const warnings: string[] = []
  const stamp = nowIso()

  const tx = db.transaction(() => {
    for (const item of planned.items) {
      if (item.skipReason) {
        skipped.push(`Row ${item.row}: ${item.skipReason}`)
        continue
      }
      if (item.sourceUrl) {
        const duplicate = db.prepare('select id from deals where source_url = ?').get(item.sourceUrl)
        if (duplicate) {
          skipped.push(`Row ${item.row}: already imported (${item.sourceUrl}).`)
          continue
        }
      }

      let companyId: string | null = null
      if (item.companyName) {
        const existing = db
          .prepare('select id, website from companies where lower(trim(name)) = lower(trim(?))')
          .get(item.companyName) as { id: string; website: string | null } | undefined
        if (existing) {
          companyId = existing.id
          if (!existing.website && item.website) {
            db.prepare('update companies set website = ?, updated_at = ? where id = ?').run(item.website, stamp, existing.id)
          }
        } else {
          companyId = newId('co')
          db.prepare(
            `insert into companies (id, name, website, country, linkedin_url, buyer_track, company_type, field_tags, notes, source, is_demo, created_at, updated_at)
             values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          ).run(
            companyId,
            item.companyName,
            item.website,
            item.country,
            item.companyLinkedin,
            member(item.companyTrack, COMPANY_TRACKS, 'unknown' as CompanyTrack),
            member(item.companyType, COMPANY_TYPES, 'other' as CompanyType),
            JSON.stringify(item.fieldTags),
            item.companyNotes,
            item.companySource,
            stamp,
            stamp,
          )
          created.companies += 1
        }
      }

      let personId: string | null = null
      if (item.personName) {
        const existing = db
          .prepare(`select id from people where lower(trim(name)) = lower(trim(?)) and ifnull(company_id, '') = ifnull(?, '')`)
          .get(item.personName, companyId) as { id: string } | undefined
        if (existing) {
          personId = existing.id
        } else {
          personId = newId('pe')
          db.prepare(
            `insert into people (
              id, name, title, email, linkedin, x_url, other_url, company_id, preferred_channel, outreach_status,
              gdpr_basis_note, owner, notes, is_demo, created_at, updated_at
            ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          ).run(
            personId,
            item.personName,
            item.title,
            item.email,
            item.linkedin,
            item.xUrl,
            item.otherUrl,
            companyId,
            member(item.preferredChannel, CHANNELS, 'other' as Channel),
            member(item.outreachStatus, OUTREACH_STATUSES, 'not_contacted' as Outreach),
            item.gdpr,
            item.owner,
            item.personNotes,
            stamp,
            stamp,
          )
          created.people += 1
        }
      }

      if (!item.dealTitle) continue
      let stage = member(item.stage, STAGES, 'new' as Stage)
      if (stage === 'won') {
        stage = 'negotiation'
        warnings.push(`Row ${item.row}: left as Negotiation / quote. Mark it Won in the pipeline and record the payment.`)
      }
      const dealId = newId('de')
      db.prepare(
        `insert into deals (
          id, title, company_id, primary_contact_id, buyer_track, stage, source, source_url, owner,
          estimated_value_eur, contracted_value_eur, next_action, next_action_due, pilot_type, sku_or_offer,
          win_loss_reason, closed_at, is_demo, created_at, updated_at
        ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, null, ?, ?, ?, ?, null, null, 0, ?, ?)`,
      ).run(
        dealId,
        item.dealTitle,
        companyId,
        personId,
        member(item.dealTrack, DEAL_TRACKS, planned.defaultTrack),
        stage,
        member(item.source, SOURCES, 'other' as Source),
        item.sourceUrl,
        item.owner,
        item.estimated,
        item.nextAction,
        item.nextActionDue,
        item.pilotType && (PILOT_TYPES as readonly string[]).includes(item.pilotType) ? item.pilotType : null,
        item.sku,
        stamp,
        stamp,
      )
      created.deals += 1
      if (item.activityBody) {
        db.prepare(
          `insert into activities (id, person_id, deal_id, type, body, occurred_at, created_by, created_at)
           values (?, ?, ?, 'note', ?, ?, ?, ?)`,
        ).run(newId('ac'), personId, dealId, item.activityBody, item.activityDate ?? planned.today, item.owner, stamp)
        created.activities += 1
      }
    }
  })
  tx()
  return { created, skipped, warnings }
}

function interpret(body: Record<string, unknown>) {
  const csv = typeof body.csv === 'string' ? body.csv : ''
  if (!csv.trim()) fail(400, 'Paste or upload a CSV first.')
  if (csv.length > MAX_CSV_CHARS) fail(413, 'This CSV is too large for the local importer.')
  const parsed = parseCsv(csv)
  if (parsed.headers.length === 0) fail(400, 'The CSV needs a header row.')
  const preset = resolvePreset(parsed.headers, optStr(body.preset))
  const mapping = mappingFrom(body.mapping, parsed.headers, preset)
  const defaultOwner = body.defaultOwner == null || body.defaultOwner === '' ? 'founder_a' : oneOf(body.defaultOwner, ['founder_a', 'founder_b'] as const, 'Owner')
  const fallbackTrack: DealTrack = preset === 'reddit' ? 'product_testing' : 'data_eval'
  const defaultTrack = body.defaultTrack == null || body.defaultTrack === '' ? fallbackTrack : oneOf(body.defaultTrack, DEAL_TRACKS, 'Buyer track')
  const today = todayISO()
  const items: ImportPlanItem[] = buildImportPlan(parsed.rows, mapping, { preset, defaultOwner: defaultOwner as Owner, defaultTrack, today })
  return { delimiter: parsed.delimiter, headers: parsed.headers, preset, mapping, items, defaultTrack, today }
}

function mappingFrom(value: unknown, headers: string[], preset: ReturnType<typeof resolvePreset>): Record<string, string> {
  if (!isRecord(value) || Object.keys(value).length === 0) return suggestMapping(headers, preset)
  const mapping: Record<string, string> = {}
  for (const header of headers) {
    const field = value[header]
    mapping[header] = typeof field === 'string' && field ? field : 'ignore'
  }
  return mapping
}

function member<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  if (value && (allowed as readonly string[]).includes(value)) return value as T
  return fallback
}
