import type { PlanningContext } from './PlanningTypes'
import type { Listing, MarketState } from './MarketCore'
export type CityData = { name: string; currency: string; zone: string }
export type PreviewEvent = Listing &
  PlanningContext['event'] & {
    interest?: boolean
    cover?: string
    end?: string
    cancelled?: boolean
    zone?: string
    sample?: boolean
  }
export type Proposal = {
  title: string
  city: string
  category: string
  capacity: number
  budget: number
  currency: string
}
export type PreviewStore = Omit<PlanningContext['store'], 'events' | 'kiaDraft'> & {
  city: string
  epoch: number
  role: string
  events: PreviewEvent[]
  cities?: CityData[]
  selected?: string
  saved: string[]
  market?: MarketState
  toursSeen?: string[]
  seen?: number[]
  kiaChecks?: number[]
  kiaDraft?: (Proposal & { proposalId: string }) | null
  [key: string]: unknown
}
export type KiaContext = {
  event: PreviewEvent
  key: string
  q: URLSearchParams
  city: string
  role: string
  page: string
  cityNames: string[]
  store: PreviewStore
  events: PreviewEvent[]
  lookup: (name: string) => readonly [string, string, string, string, string, ...unknown[]]
  session?: { access_token: string } | null
  update: (patch: Partial<PreviewStore>) => void
  setRole: (value: string) => void
  setCity: (value: string) => void
  openKia: (tab?: string) => void
  go: (path: string) => void
  selectEvent: (id: string, page?: string) => void
  visitPage: (page: string) => void
  obstructed?: boolean
}
