// Preview policy only. Production must evaluate all rules and membership on the server.
export type Listing = {
  id: string
  title: string
  city: string
  date: string
  category: string
  currency: string
  price: number
  capacity: number
  offers: boolean
  venue: string
  age: string
  film?: string
  visibility?: string
  status?: string
  testRun?: boolean
  private?: boolean
}
export type Identity = {
  id: string
  name: string
  about: string
  category: string
  products: string
  link: string
  cities: string
  review?: boolean
  agency?: boolean
  logo?: string
}
export type Preference = { enabled: boolean; minimum: number; blocked: string[]; kinds: string[] }
export type Filter = {
  city: string
  category: string
  size: number
  until: string
  from: string
  search: string
  price: string
}
export type Watch = Filter & { brandId: string; id: string; cadence: string; channel: string }
export type Terms = {
  kind: string
  qty: number
  amount: number
  ask: string
  message: string
  due: string
  expires: string
}
export type Offer = Terms & {
  id: string
  eventId: string
  eventTitle: string
  brandName: string
  profile: Identity
  currency: string
  created: string
  status: 'sent' | 'countered' | 'declined' | 'accepted' | 'completed' | 'withdrawn'
  previous?: Terms
  acceptedOn?: string
  listed?: boolean
  delivered?: boolean
  placed?: boolean
  hostOK?: boolean
  brandOK?: boolean
  stars?: number
  completedOn?: string
}
export type MarketState = {
  offers: Offer[]
  pages: Record<string, Identity>
  preferences: Record<string, Preference>
  watches: Watch[]
  plans: Record<string, string>
  paused: boolean
  invites: string[]
}
export const initial: MarketState = {
  offers: [],
  pages: {},
  preferences: {},
  watches: [],
  plans: {},
  paused: false,
  invites: [],
}
export const kinds = [
  'Product',
  'Food & drink',
  'Gift cards',
  'Prizes',
  'Media',
  'Services',
  'TribeMint campaign',
  'Cash',
  'Mixed',
]
export const categories = ['Food & drink', 'Travel', 'Sport', 'Culture', 'Technology', 'Other']
export const day = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10)
export const visible = (e: Listing) =>
  !!e &&
  !e.private &&
  (e.visibility == null || e.visibility === 'public') &&
  !['draft', 'private', 'cancelled', 'canceled', 'archived', 'unlisted'].includes(
    String(e.status).toLowerCase(),
  )
export const future = (e: Listing) => visible(e) && e.date.slice(0, 10) >= day()
export const prefs = (m: MarketState, e: Listing): Preference =>
  m.preferences[e.id] || { enabled: e.offers === true, minimum: 0, blocked: [], kinds }
export const active = (o: Offer) => o.status === 'completed' || o.status === 'accepted'
export const status = (o: Offer) =>
  ['sent', 'countered'].includes(o.status) && o.expires < day() ? 'expired' : o.status
export const verified = (brandId: string) => ['dawn', 'studio', 'pace'].includes(brandId)
export const funded = (o: Terms) => o.kind !== 'Cash' && o.kind !== 'Mixed'
export const limit = (id: string) => (id === 'studio' || id === 'pace' ? 15 : 3)
export const used = (m: MarketState, id: string) =>
  m.offers.filter((o) => o.profile.id === id && o.created.slice(0, 7) === day().slice(0, 7)).length
export const matches = (e: Listing, f: Filter) =>
  future(e) &&
  (!f.city || f.city === e.city) &&
  (!f.category || e.category === f.category) &&
  e.capacity >= f.size &&
  (!f.from || e.date.slice(0, 10) >= f.from) &&
  (!f.until || e.date.slice(0, 10) <= f.until) &&
  (!f.price || (f.price === 'Free' ? e.price === 0 : e.price > 0)) &&
  [e.title, e.venue, e.city, e.category].join(' ').toLowerCase().includes(f.search.trim().toLowerCase())
export function eligible(m: MarketState, e: Listing, b: Identity) {
  const p = prefs(m, e)
  if (e.age !== 'adult') return 'All-ages review needed'
  if (!future(e) || m.paused || !p.enabled || p.blocked.includes(b.category) || !p.kinds.length)
    return 'Closed to offers'
  if (!verified(b.id)) return 'Verification needed'
  return ''
}
export function blocked(m: MarketState, e: Listing, b: Identity) {
  const reason = eligible(m, e, b)
  if (reason) return reason
  if (
    m.offers.some(
      (o) =>
        o.eventId === e.id &&
        o.profile.id === b.id &&
        ['sent', 'countered', 'accepted', 'completed'].includes(status(o)),
    )
  )
    return 'Already proposed'
  if (used(m, b.id) >= limit(b.id)) return 'Monthly cap reached'
  return ''
}
export const terms = ({ kind, qty, amount, ask, message, due, expires }: Terms): Terms => ({
  kind,
  qty,
  amount,
  ask,
  message,
  due,
  expires,
})
export function validate(m: MarketState, e: Listing, b: Identity, t: Terms, existing?: Offer) {
  const reason = existing ? eligible(m, e, b) : blocked(m, e, b)
  if (reason) return reason
  const p = prefs(m, e)
  if (
    existing &&
    (!['countered', 'sent'].includes(status(existing)) ||
      existing.eventId !== e.id ||
      existing.profile.id !== b.id ||
      existing.expires !== t.expires)
  )
    return 'That offer has changed. Refresh the inbox.'
  if (!p.kinds.includes(t.kind) || !kinds.includes(t.kind)) return 'Choose a permitted offer type.'
  if (
    !Number.isFinite(t.amount) ||
    t.amount <= 0 ||
    t.amount < p.minimum ||
    !Number.isSafeInteger(t.qty) ||
    t.qty < 1
  )
    return 'Check the value and quantity.'
  if (!t.ask.trim() || !t.message.trim()) return 'Include a message and what you need in return.'
  if (!t.expires || !t.due || t.expires < day() || t.due < t.expires || t.due > e.date.slice(0, 10))
    return 'Offer must expire before or on the delivery date and delivery must be by the event.'
  return ''
}
export function finalize(o: Offer, host: boolean): Offer {
  if (o.status !== 'accepted' || !o.delivered || !o.placed || !funded(o)) return o
  const next = host ? { ...o, hostOK: true } : { ...o, brandOK: true }
  if (next.hostOK && next.brandOK) return { ...next, status: 'completed', completedOn: day() }
  return next
}

export const marketDate = (e: Listing & { zone?: string }, full = false) =>
  new Date(e.date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(full ? { year: 'numeric' } : {}),
    timeZone: e.zone || 'UTC',
  })
