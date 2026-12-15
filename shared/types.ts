import type {
  ActivityType,
  Channel,
  CompanyTrack,
  CompanyType,
  DealTrack,
  Outreach,
  Owner,
  PaymentKind,
  PilotType,
  Source,
  Stage,
} from './constants'

export interface Settings {
  founder_a_name: string
  founder_b_name: string
  cash_gate_target_eur: number
  cash_gate_date: string
  gdpr_banner: string
  stage_labels: Record<string, string>
}

export interface Company {
  id: string
  name: string
  website: string | null
  country: string | null
  linkedin_url: string | null
  buyer_track: CompanyTrack
  company_type: CompanyType
  field_tags: string[]
  notes: string | null
  source: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
  people_count?: number
  deals_count?: number
}

export interface Person {
  id: string
  name: string
  title: string | null
  email: string | null
  linkedin: string | null
  x_url: string | null
  other_url: string | null
  company_id: string | null
  company_name?: string | null
  preferred_channel: Channel
  outreach_status: Outreach
  gdpr_basis_note: string | null
  owner: Owner
  notes: string | null
  language?: string | null
  country?: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface Deal {
  id: string
  title: string
  company_id: string | null
  company_name?: string | null
  primary_contact_id: string | null
  contact_name?: string | null
  contact_outreach_status?: Outreach | null
  buyer_track: DealTrack
  stage: Stage
  source: Source
  source_url: string | null
  owner: Owner
  estimated_value_eur: number | null
  contracted_value_eur: number | null
  next_action: string | null
  next_action_due: string | null
  pilot_type: PilotType | null
  sku_or_offer: string | null
  win_loss_reason: string | null
  closed_at: string | null
  priority?: import('./constants').Priority | null
  external_ref?: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
  payment_total: number
  overdue: boolean
  due_soon: boolean
}

export interface Payment {
  id: string
  deal_id: string
  amount_eur: number
  paid_date: string
  kind: PaymentKind
  note: string | null
  created_at: string
  deal_title?: string
  deal_stage?: Stage
  company_name?: string | null
  buyer_track?: DealTrack
  can_delete?: boolean
}

export interface Activity {
  id: string
  person_id: string | null
  deal_id: string | null
  person_name?: string | null
  deal_title?: string | null
  type: ActivityType
  body: string
  occurred_at: string
  created_by: Owner
  created_at: string
}

export interface Task {
  id: string
  title: string
  due_date: string | null
  done: boolean
  owner: Owner
  deal_id: string | null
  person_id: string | null
  deal_title?: string | null
  person_name?: string | null
  created_at: string
  updated_at: string
  overdue: boolean
}

export interface DocumentRef {
  id: string
  label: string
  url_or_path: string
  deal_id: string | null
  deal_title?: string | null
  notes: string | null
  created_at: string
}

export interface Template {
  id: string
  name: string
  track: string | null
  channel: string | null
  body: string
  sort_order: number
}

export interface CashGate {
  targetEur: number
  targetDate: string
  receivedEur: number
  daysRemaining: number
}

export interface DashboardData {
  openByTrack: { data_eval: number; product_testing: number }
  dueTodayTasks: number
  overdueTasks: number
  dealsWithoutNextAction: number
  optOuts: number
  cashGate: CashGate
  pipelineValueEur: number
  contractedWonEur: number
  myTasks: Task[]
  myDeals: Deal[]
  recentActivities: Activity[]
  hasDemo: boolean
  totalDeals: number
}

export interface RevenueData {
  receivedAllTime: number
  receivedThisMonth: number
  byTrack: { data_eval: number; product_testing: number }
  byKind: Record<string, number>
  contractedWonEur: number
  outstandingOnWonEur: number
  pipelineValueEur: number
  cashGate: CashGate
  payments: Payment[]
  wonDeals: { id: string; title: string; company_name: string | null }[]
}

export interface ReportsData {
  byStage: { stage: string; count: number; estimated: number }[]
  funnel: { stage: string; inStage: number; reached: number }[]
  lost: number
  nurture: number
  bySource: { source: string; count: number; estimated: number }[]
  byTrack: {
    track: string
    openCount: number
    openEstimated: number
    contractedWon: number
    received: number
  }[]
  response: { contacted: number; replied: number; rate: number | null }
  pipelineValueEur: number
  contractedWonEur: number
  cashByMonth: { month: string; amount: number }[]
}

export interface Bootstrap {
  settings: Settings
  alerts: { dueToday: number; overdueTasks: number; overdueDeals: number }
  profiles: Record<Owner, FounderProfile>
  outreachReady: number
}

export interface FounderProfile {
  name: string
  short_name: string
  role: string | null
  city: string | null
  school: string | null
  focus: string | null
  email: string | null
  linkedin: string | null
  signature: string | null
}

export interface OutreachMessage {
  id: string
  person_id: string
  deal_id: string | null
  kind: import('./constants').MessageKind
  channel: string
  language: string | null
  body: string
  /** body with the verified-student number filled in, when it is set */
  rendered: string
  needs_number: boolean
  step: number
  status: 'ready' | 'sent' | 'skipped'
  due_date: string | null
  sent_at: string | null
  sent_by: Owner | null
  created_at: string
  updated_at: string
}

export interface QueueItem {
  message: OutreachMessage
  person: { id: string; name: string; title: string | null; url: string | null; owner: Owner; country: string | null }
  company: string | null
  product: string | null
  /** research note: what they asked for, why it fits, the detail to mention */
  context: string | null
  deal: {
    id: string
    title: string
    priority: import('./constants').Priority | null
    track: string
    stage: string
    estimated_value_eur: number | null
  } | null
  total_steps: number
  bucket: 'overdue' | 'today' | 'tomorrow' | 'later'
}

export interface HomeData {
  today: string
  queueCounts: { overdue: number; today: number; tomorrow: number; later: number; sentToday: number }
  queue: QueueItem[]
  verifiedStudents: number | null
  arrivals: {
    replies: { id: string; name: string; company: string | null; status: string; date: string }[]
    payments: { id: string; amount_eur: number; paid_date: string; company: string | null }[]
  }
  pipeline: { stage: string; data_eval: number; product_testing: number }[]
  cash: { received: number; target: number; targetDate: string; openEstimate: number; contracted: number }
  tasksDue: Task[]
  tasksOpen: number
  recent: Activity[]
}
