export function todayISO(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function daysUntil(target: string, today: string): number {
  const a = Date.parse(`${target.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${today.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.round((a - b) / 86_400_000)
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

/** Accepts YYYY-MM-DD and European D.M.YYYY / D/M/YYYY. Returns fallback when the value is blank or invalid. */
export function parseLooseDate(value: string | undefined | null, fallback: string | null): string | null {
  const v = (value || '').trim()
  if (!v) return fallback
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) {
    const month = Number(iso[2])
    const day = Number(iso[3])
    if (month < 1 || month > 12 || day < 1 || day > 31) return fallback
    return `${iso[1]}-${iso[2]}-${iso[3]}`
  }
  const euro = v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)
  if (euro) {
    const day = Number(euro[1])
    const month = Number(euro[2])
    if (month < 1 || month > 12 || day < 1 || day > 31) return fallback
    return `${euro[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
  return fallback
}
