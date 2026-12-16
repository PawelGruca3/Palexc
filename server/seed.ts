import { DEFAULT_CASH_TARGET, DEFAULT_GDPR_BANNER, STAGE_LABELS } from '../shared/constants'
import { addDays, todayISO } from '../shared/dates'
import type { Db } from './db'

export function seedIfEmpty(db: Db): void {
  const existing = db.prepare('select value from settings where key = ?').get('seeded') as { value: string } | undefined
  if (existing) return
  const today = todayISO()
  const settings: Record<string, string> = {
    founder_a_name: 'Pawel',
    founder_b_name: 'Co-founder',
    cash_gate_target_eur: String(DEFAULT_CASH_TARGET),
    cash_gate_date: addDays(today, 90),
    gdpr_banner: DEFAULT_GDPR_BANNER,
    stage_labels: JSON.stringify(STAGE_LABELS),
    seeded: '1',
    blank_slate: '1',
  }
  const insert = db.prepare('insert into settings (key, value) values (?, ?)')
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(settings)) insert.run(key, value)
  })
  tx()
}

/** One-time removal of the original sample records. Real data added after this stays. */
export function clearSampleData(db: Db): void {
  const flag = db.prepare('select value from settings where key = ?').get('blank_slate') as { value: string } | undefined
  if (flag) return
  const tx = db.transaction(() => {
    for (const table of ['payments', 'activities', 'tasks', 'documents', 'deals', 'people', 'companies', 'templates']) {
      db.prepare(`delete from ${table}`).run()
    }
    db.prepare(
      `insert into settings (key, value) values ('blank_slate', '1')
       on conflict(key) do update set value = excluded.value`,
    ).run()
  })
  tx()
}
