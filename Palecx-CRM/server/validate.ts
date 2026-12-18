import { HTTPException } from 'hono/http-exception'

export function fail(status: 400 | 404 | 413, message: string): never {
  throw new HTTPException(status, { message })
}

export function optStr(value: unknown): string | null {
  if (value == null) return null
  const text = String(value).trim()
  return text.length ? text : null
}

export function reqStr(value: unknown, label: string): string {
  const text = optStr(value)
  if (!text) fail(400, `${label} is required.`)
  return text
}

export function optDate(value: unknown): string | null {
  if (value == null || value === '') return null
  const text = String(value).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) fail(400, 'Use a YYYY-MM-DD date.')
  const month = Number(text.slice(5, 7))
  const day = Number(text.slice(8, 10))
  if (month < 1 || month > 12 || day < 1 || day > 31) fail(400, 'Use a real calendar date.')
  return text
}

export function optMoney(value: unknown): number | null {
  if (value == null || value === '') return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < 0 || number > 1_000_000_000) {
    fail(400, 'Amount must be a number from 0 up to a billion.')
  }
  return Math.round(number * 100) / 100
}

export function reqMoney(value: unknown, label: string): number {
  const number = optMoney(value)
  if (number == null || number <= 0) fail(400, `${label} must be greater than zero.`)
  return number
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as T
  fail(400, `${label} is not a valid choice.`)
}

export function tagsOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((tag) => String(tag).trim()).filter(Boolean)
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
  }
  return []
}

export function asBool(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || value === 'true') return true
  if (value === 0 || value === '0' || value === 'false') return false
  return fallback
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export async function readBody(request: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> {
  try {
    const value = await request.json()
    if (!isRecord(value)) fail(400, 'Expected a JSON object.')
    return value
  } catch (error) {
    if (error instanceof HTTPException) throw error
    fail(400, 'Expected JSON.')
  }
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}
