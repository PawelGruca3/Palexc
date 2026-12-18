import { describe, expect, it } from 'vitest'
import { buildImportPlan, detectDelimiter, parseCsv, suggestMapping } from '../shared/csv'
import { daysUntil, parseLooseDate } from '../shared/dates'
import {
  activityBlockReason,
  canDeletePayment,
  funnelReached,
  gatePercent,
  isDueSoon,
  isOverdue,
  outstanding,
  stageFromLeadQuality,
  sumPayments,
  validateWonTransition,
} from '../shared/rules'

const redditCsv = `date,subreddit,post_title,product_or_startup_name,what_product_is,platform,ai_related,reddit_username,post_url,public_contact,website_url,lead_quality,status
2026-12-01,alphatesting,"Looking for testers, please",QuillExample,"A tool that rewrites emails, for students",web,yes,quill_example,https://example.com/post,hello@quill.example,https://quill.example,high,new
15.12.2026,SideProject,Need feedback,Northstar Example,Habit tracker,ios,no,northstar_dev,https://example.com/post-2,,https://northstar.example,low,new
`

describe('csv import mapping', () => {
  it('parses quoted commas and maps a Reddit tester sheet', () => {
    const parsed = parseCsv(redditCsv)
    expect(parsed.headers).toContain('post_url')
    expect(parsed.rows).toHaveLength(2)
    expect(parsed.rows[0].what_product_is).toBe('A tool that rewrites emails, for students')
    const mapping = suggestMapping(parsed.headers, 'reddit')
    expect(mapping.post_url).toBe('source_url')
    expect(mapping.product_or_startup_name).toBe('company_name')
    expect(mapping.reddit_username).toBe('person_name')
    expect(mapping.lead_quality).toBe('lead_quality')
    const plan = buildImportPlan(parsed.rows, mapping, {
      preset: 'reddit',
      defaultOwner: 'founder_b',
      defaultTrack: 'product_testing',
      today: '2026-12-15',
    })
    expect(plan[0].skipReason).toBeNull()
    expect(plan[0].companyName).toBe('QuillExample')
    expect(plan[0].personName).toBe('u/quill_example')
    expect(plan[0].email).toBe('hello@quill.example')
    expect(plan[0].preferredChannel).toBe('email')
    expect(plan[0].stage).toBe('qualified')
    expect(plan[0].dealTrack).toBe('product_testing')
    expect(plan[0].source).toBe('reddit')
    expect(plan[0].sourceUrl).toBe('https://example.com/post')
    expect(plan[0].gdpr).toContain('r/alphatesting')
    expect(plan[0].activityBody).toContain('rewrites emails, for students')
    expect(plan[0].owner).toBe('founder_b')
    expect(plan[1].stage).toBe('new')
    expect(plan[1].email).toBeNull()
    expect(plan[1].preferredChannel).toBe('reddit_dm')
    expect(plan[1].activityDate).toBe('2026-12-15')
  })

  it('does not invent a deal for a generic contact row', () => {
    const parsed = parseCsv('name,company,email\nAda Example,Example Labs,ada@example.com\n')
    const plan = buildImportPlan(parsed.rows, suggestMapping(parsed.headers, 'contacts'), {
      preset: 'contacts',
      defaultOwner: 'founder_a',
      defaultTrack: 'data_eval',
      today: '2026-12-15',
    })
    expect(plan[0].personName).toBe('Ada Example')
    expect(plan[0].companyName).toBe('Example Labs')
    expect(plan[0].dealTitle).toBeNull()
  })

  it('detects semicolon spreadsheets and a byte-order mark', () => {
    expect(detectDelimiter('name;company\nAda;Labs\n')).toBe(';')
    const parsed = parseCsv('\uFEFFname;company\n"Ada; Example";Labs\n')
    expect(parsed.delimiter).toBe(';')
    expect(parsed.rows[0].name).toBe('Ada; Example')
    expect(parsed.rows[0].company).toBe('Labs')
  })
})

describe('stage and money rules', () => {
  it('requires a contract and a real payment before Won', () => {
    expect(validateWonTransition({ contractedValueEur: 4800, paymentAmountEur: null, paidDate: '2026-12-01' }).ok).toBe(false)
    expect(validateWonTransition({ contractedValueEur: 0, paymentAmountEur: 1600, paidDate: '2026-12-01' }).ok).toBe(false)
    expect(validateWonTransition({ contractedValueEur: 4800, paymentAmountEur: 1600, paidDate: null }).ok).toBe(false)
    expect(validateWonTransition({ contractedValueEur: 4800, paymentAmountEur: 1600, paidDate: '2026-12-01' }).ok).toBe(true)
  })

  it('sums cash received and ignores the contracted amount', () => {
    expect(sumPayments([{ amount_eur: 1600 }, { amount_eur: 400 }])).toBe(2000)
    expect(gatePercent(1600, 5000)).toBe(32)
    expect(outstanding(4800, 1600)).toBe(3200)
    expect(outstanding(100, 150)).toBe(0)
  })

  it('keeps the last payment on a won deal and blocks outreach after opt-out', () => {
    expect(canDeletePayment('won', 1)).toBe(false)
    expect(canDeletePayment('won', 2)).toBe(true)
    expect(canDeletePayment('lost', 1)).toBe(true)
    expect(activityBlockReason('opted_out', 'note')).toBeNull()
    expect(activityBlockReason('opted_out', 'email')).toMatch(/opted out/i)
    expect(activityBlockReason('do_not_contact', 'reddit_reply')).toMatch(/do not contact/i)
    expect(activityBlockReason('replied', 'email')).toBeNull()
  })

  it('flags overdue next actions and counts funnel progress', () => {
    expect(isOverdue('2026-01-01', 'won', '2026-12-15')).toBe(false)
    expect(isOverdue('2026-01-01', 'pilot_running', '2026-12-15')).toBe(true)
    expect(isDueSoon('2026-12-20', 'new', '2026-12-15')).toBe(true)
    expect(isDueSoon('2026-12-30', 'new', '2026-12-15')).toBe(false)
    expect(funnelReached(['new', 'won', 'lost', 'nurture'], 'new')).toBe(2)
    expect(funnelReached(['new', 'won', 'lost'], 'won')).toBe(1)
    expect(stageFromLeadQuality('worth a reply')).toBe('qualified')
    expect(stageFromLeadQuality('low')).toBe('new')
    expect(daysUntil('2026-12-20', '2026-12-15')).toBe(5)
    expect(parseLooseDate('15.12.2026', null)).toBe('2026-12-15')
    expect(parseLooseDate('15.13.2026', '2026-01-01')).toBe('2026-01-01')
  })
})
