import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  ACTIVITY_LABELS,
  CHANNEL_LABELS,
  COMPANY_TYPE_LABELS,
  OUTREACH_LABELS,
  PAYMENT_KIND_LABELS,
  PILOT_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
  TRACK_LABELS,
  type FounderView,
  type Stage,
} from '../shared/constants'
import type { Bootstrap, FounderProfile, Settings } from '../shared/types'
import type { Owner } from '../shared/constants'
import { api, messageOf } from './api'

const VIEW_KEY = 'palecx.founderView'

type AppContextValue = {
  settings: Settings | null
  profiles: Record<Owner, FounderProfile> | null
  outreachReady: number
  alerts: Bootstrap['alerts']
  error: string | null
  reload: () => Promise<void>
  view: FounderView
  setView: (view: FounderView) => void
  gdprVisible: boolean
  dismissGdpr: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

function storedView(): FounderView {
  const value = localStorage.getItem(VIEW_KEY)
  return value === 'founder_a' || value === 'founder_b' ? value : 'both'
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [profiles, setProfiles] = useState<Record<Owner, FounderProfile> | null>(null)
  const [outreachReady, setOutreachReady] = useState(0)
  const [alerts, setAlerts] = useState<Bootstrap['alerts']>({ dueToday: 0, overdueTasks: 0, overdueDeals: 0 })
  const [error, setError] = useState<string | null>(null)
  const [view, setViewState] = useState<FounderView>(storedView)
  const [gdprVisible, setGdprVisible] = useState(() => sessionStorage.getItem('palecx.gdpr') !== 'off')

  const reload = useCallback(async () => {
    const next = await api<Bootstrap>('/api/bootstrap')
    setSettings(next.settings)
    setProfiles(next.profiles)
    setOutreachReady(next.outreachReady)
    setAlerts(next.alerts)
    setError(null)
  }, [])

  useEffect(() => {
    reload().catch((err: unknown) => setError(messageOf(err)))
  }, [reload])

  const value: AppContextValue = {
    settings,
    profiles,
    outreachReady,
    alerts,
    error,
    reload,
    view,
    setView: (next) => {
      localStorage.setItem(VIEW_KEY, next)
      setViewState(next)
    },
    gdprVisible,
    dismissGdpr: () => {
      sessionStorage.setItem('palecx.gdpr', 'off')
      setGdprVisible(false)
    },
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside AppProvider')
  return value
}

export function useSettings(): Settings {
  const { settings } = useApp()
  if (!settings) throw new Error('Settings are not loaded.')
  return settings
}

export function useLabels() {
  const settings = useSettings()
  return {
    stage: (key: string) => settings.stage_labels[key] || STAGE_LABELS[key as Stage] || key,
    track: (key: string) => TRACK_LABELS[key as keyof typeof TRACK_LABELS] || key,
    type: (key: string) => COMPANY_TYPE_LABELS[key as keyof typeof COMPANY_TYPE_LABELS] || key,
    channel: (key: string) => CHANNEL_LABELS[key as keyof typeof CHANNEL_LABELS] || key,
    outreach: (key: string) => OUTREACH_LABELS[key as keyof typeof OUTREACH_LABELS] || key,
    source: (key: string) => SOURCE_LABELS[key as keyof typeof SOURCE_LABELS] || key,
    pilot: (key: string) => PILOT_LABELS[key as keyof typeof PILOT_LABELS] || key,
    activity: (key: string) => ACTIVITY_LABELS[key as keyof typeof ACTIVITY_LABELS] || key,
    kind: (key: string) => PAYMENT_KIND_LABELS[key as keyof typeof PAYMENT_KIND_LABELS] || key,
    owner: (key: string) => (key === 'founder_a' ? settings.founder_a_name : key === 'founder_b' ? settings.founder_b_name : key),
  }
}
