import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { clearSampleData, seedIfEmpty } from './seed'

export type Db = Database.Database

let singleton: Db | null = null

const SCHEMA = `
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  website TEXT,
  country TEXT,
  linkedin_url TEXT,
  buyer_track TEXT NOT NULL DEFAULT 'unknown',
  company_type TEXT NOT NULL DEFAULT 'other',
  field_tags TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  source TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  title TEXT,
  email TEXT,
  linkedin TEXT,
  x_url TEXT,
  other_url TEXT,
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  preferred_channel TEXT NOT NULL DEFAULT 'other',
  outreach_status TEXT NOT NULL DEFAULT 'not_contacted',
  gdpr_basis_note TEXT,
  owner TEXT NOT NULL,
  notes TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
  primary_contact_id TEXT REFERENCES people(id) ON DELETE SET NULL,
  buyer_track TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'new',
  source TEXT NOT NULL DEFAULT 'other',
  source_url TEXT,
  owner TEXT NOT NULL,
  estimated_value_eur REAL,
  contracted_value_eur REAL,
  next_action TEXT,
  next_action_due TEXT,
  pilot_type TEXT,
  sku_or_offer TEXT,
  win_loss_reason TEXT,
  closed_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  amount_eur REAL NOT NULL CHECK (amount_eur > 0),
  paid_date TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  person_id TEXT REFERENCES people(id) ON DELETE SET NULL,
  deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  body TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  due_date TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  owner TEXT NOT NULL,
  deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL,
  person_id TEXT REFERENCES people(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  url_or_path TEXT NOT NULL,
  deal_id TEXT REFERENCES deals(id) ON DELETE CASCADE,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  track TEXT,
  channel TEXT,
  body TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tracked_pages (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_people_company ON people(company_id);
CREATE INDEX IF NOT EXISTS idx_deals_company ON deals(company_id);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_payments_deal ON payments(deal_id);
CREATE INDEX IF NOT EXISTS idx_activities_person ON activities(person_id);
CREATE INDEX IF NOT EXISTS idx_activities_deal ON activities(deal_id);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date);
`

export function getDb(): Db {
  if (!singleton) {
    const dir = path.join(process.cwd(), 'data')
    fs.mkdirSync(dir, { recursive: true })
    const db = new Database(path.join(dir, 'palecx.db'))
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    db.exec(SCHEMA)
    seedIfEmpty(db)
    clearSampleData(db)
    singleton = db
  }
  return singleton
}

export function initDb(): Db {
  return getDb()
}
