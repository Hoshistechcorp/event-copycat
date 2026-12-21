import type { Campaign, PromotionState } from './PromoteCore'
import type { SponsorData } from './SponsorCore'
import type { Checks } from './CreatorCore'
import type { MarketState } from './MarketCore'
import type { CityLookup, Request, Space } from './SpaceHelpers'

export type PassRecord = {
  id: string
  eventId: string
  order?: string
  referrer_id?: string
  referral_code?: string
  utm_source?: string
  utm_content?: string
  tier: string
  code: string
  status: 'used' | 'transferred' | 'valid' | 'cancelled'
  name: string
  to?: string
  pending?: boolean
}

export type Draft = {
  draftId?: string
  campaign?: Campaign
  city: string
  title: string
  category: string
  age: string
  date: string
  capacity: number | string
  space: string
  venue: string
  price: number | string
  budget: number | string
  hours: number | string
  description: string
  offers: boolean
  mode: string
  repeat: number
}

type Listing = Pick<
  Draft,
  'city' | 'title' | 'category' | 'age' | 'date' | 'venue' | 'description' | 'offers'
> & {
  id: string
  zone: string
  film: string
  currency: string
  price: number
  capacity: number
  sample?: boolean
  cancelled?: boolean
  interest?: boolean
  testRun?: boolean
}

type PlanningStore = {
  market?: MarketState
  sponsorship?: SponsorData
  verification?: Checks
  promotion?: PromotionState
  tickets: PassRecord[]
  events: Listing[]
  spaces: Space[]
  requests: Request[]
  interest?: string[]
  draft?: Draft | null
  kiaDraft?: { proposalId?: string } | null
  plan?: Record<string, Record<string, boolean>>
  selected?: string
  role: string
  city: string
}

export type PlanningContext = {
  city: string
  cityNames: string[]
  lookup: CityLookup
  q: URLSearchParams
  page: string
  role: string
  store: PlanningStore
  all: Listing[]
  events: Listing[]
  event: Listing
  go: (url: string) => void
  selectEvent: (id: string, page?: string) => void
  // The studio can consume an accepted proposal. Only Kia can propose a new one.
  update: (patch: Partial<Omit<PlanningStore, 'kiaDraft'>> & { kiaDraft?: null }) => void
  setRole: (role: string) => void
  setCity: (city: string) => void
}
