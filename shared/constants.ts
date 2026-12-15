export const STAGES = [
  'new',
  'qualified',
  'first_contact',
  'discovery',
  'sample_offered',
  'pilot_running',
  'negotiation',
  'won',
  'lost',
  'nurture',
] as const

export const FUNNEL_STAGES = [
  'new',
  'qualified',
  'first_contact',
  'discovery',
  'sample_offered',
  'pilot_running',
  'negotiation',
  'won',
] as const

export const STAGE_LABELS: Record<(typeof STAGES)[number], string> = {
  new: 'New lead',
  qualified: 'Qualified / worth a reply',
  first_contact: 'First contact sent',
  discovery: 'Conversation / discovery',
  sample_offered: 'Sample or free pilot offered',
  pilot_running: 'Pilot running',
  negotiation: 'Negotiation / quote',
  won: 'Won — paid',
  lost: 'Lost / paused',
  nurture: 'Nurture (long-term)',
}

export const COMPANY_TRACKS = ['data_eval', 'product_testing', 'both', 'unknown'] as const
export const DEAL_TRACKS = ['data_eval', 'product_testing'] as const

export const TRACK_LABELS: Record<(typeof COMPANY_TRACKS)[number], string> = {
  data_eval: 'Data / eval',
  product_testing: 'Product-testing',
  both: 'Both',
  unknown: 'Unknown',
}

export const COMPANY_TYPES = ['ai_lab', 'legaltech', 'startup', 'enterprise', 'partner', 'other'] as const
export const COMPANY_TYPE_LABELS: Record<(typeof COMPANY_TYPES)[number], string> = {
  ai_lab: 'AI lab',
  legaltech: 'LegalTech',
  startup: 'Startup',
  enterprise: 'Enterprise',
  partner: 'Partner / intro source',
  other: 'Other',
}

export const CHANNELS = ['email', 'linkedin', 'reddit_dm', 'intro', 'other'] as const
export const CHANNEL_LABELS: Record<(typeof CHANNELS)[number], string> = {
  email: 'Email',
  linkedin: 'LinkedIn',
  reddit_dm: 'Reddit DM',
  intro: 'Intro',
  other: 'Other',
}

export const OUTREACH_STATUSES = [
  'not_contacted',
  'contacted',
  'replied',
  'meeting_booked',
  'opted_out',
  'do_not_contact',
] as const

export const OUTREACH_LABELS: Record<(typeof OUTREACH_STATUSES)[number], string> = {
  not_contacted: 'Not contacted',
  contacted: 'Contacted',
  replied: 'Replied',
  meeting_booked: 'Meeting booked',
  opted_out: 'Opted out',
  do_not_contact: 'Do not contact',
}

export const BLOCKED_OUTREACH = ['opted_out', 'do_not_contact'] as const

export const SOURCES = ['intro', 'linkedin', 'reddit', 'indie_hackers', 'hn', 'email', 'event', 'other'] as const
export const SOURCE_LABELS: Record<(typeof SOURCES)[number], string> = {
  intro: 'Intro',
  linkedin: 'LinkedIn',
  reddit: 'Reddit',
  indie_hackers: 'Indie Hackers',
  hn: 'Hacker News',
  email: 'Email',
  event: 'Event',
  other: 'Other',
}

export const PILOT_TYPES = ['free_learning', 'paid_pilot', 'license', 'subscription', 'testing', 'other'] as const
export const PILOT_LABELS: Record<(typeof PILOT_TYPES)[number], string> = {
  free_learning: 'Free learning pilot',
  paid_pilot: 'Paid pilot',
  license: 'License / pack',
  subscription: 'Subscription',
  testing: 'Testing engagement',
  other: 'Other',
}

export const ACTIVITY_TYPES = [
  'note',
  'email',
  'call',
  'meeting',
  'linkedin',
  'reddit_reply',
  'intro_request',
  'proposal_sent',
  'other',
] as const

export const ACTIVITY_LABELS: Record<(typeof ACTIVITY_TYPES)[number], string> = {
  note: 'Note',
  email: 'Email',
  call: 'Call',
  meeting: 'Meeting',
  linkedin: 'LinkedIn',
  reddit_reply: 'Reddit reply',
  intro_request: 'Intro request',
  proposal_sent: 'Proposal sent',
  other: 'Other',
}

export const OUTREACH_ACTIVITY_TYPES = [
  'email',
  'call',
  'meeting',
  'linkedin',
  'reddit_reply',
  'intro_request',
  'proposal_sent',
  'other',
] as const

export const PAYMENT_KINDS = ['prepaid', 'license', 'subscription', 'other'] as const
export const PAYMENT_KIND_LABELS: Record<(typeof PAYMENT_KINDS)[number], string> = {
  prepaid: 'Prepaid',
  license: 'License',
  subscription: 'Subscription',
  other: 'Other',
}

export const OWNERS = ['founder_a', 'founder_b'] as const

export const DEFAULT_GDPR_BANNER =
  'Store only what the contact made public or gave you. Use public business details, offer an opt-out, and do not send bulk Reddit DMs or guess personal emails.'

export const DEFAULT_CASH_TARGET = 5000

export type Stage = (typeof STAGES)[number]
export type CompanyTrack = (typeof COMPANY_TRACKS)[number]
export type DealTrack = (typeof DEAL_TRACKS)[number]
export type CompanyType = (typeof COMPANY_TYPES)[number]
export type Channel = (typeof CHANNELS)[number]
export type Outreach = (typeof OUTREACH_STATUSES)[number]
export type Source = (typeof SOURCES)[number]
export type PilotType = (typeof PILOT_TYPES)[number]
export type ActivityType = (typeof ACTIVITY_TYPES)[number]
export type PaymentKind = (typeof PAYMENT_KINDS)[number]
export type Owner = (typeof OWNERS)[number]
export type FounderView = Owner | 'both'

export const PRIORITIES = ['high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

export const MESSAGE_KINDS = ['public_comment', 'connection_note', 'dm', 'email', 'follow_up'] as const
export type MessageKind = (typeof MESSAGE_KINDS)[number]
export const MESSAGE_KIND_LABELS: Record<MessageKind, string> = {
  public_comment: 'Public comment',
  connection_note: 'Connection note',
  dm: 'Direct message',
  email: 'Email',
  follow_up: 'Follow-up',
}

/** Must be replaced with the real number before a message can be marked sent. Never invent it. */
export const PLACEHOLDER = '[X verified students signed up]'

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  de: 'German',
  fr: 'French',
  it: 'Italian',
  nl: 'Dutch',
  pl: 'Polish',
  es: 'Spanish',
}
