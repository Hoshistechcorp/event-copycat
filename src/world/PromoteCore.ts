import type { PassRecord } from './PlanningTypes'

export type Campaign = { enabled: boolean; type: 'percent' | 'flat'; rate: number; cap: number }
export type CampaignEvent = {
  id: string
  date: string
  end?: string
  price: number
  currency: string
  age: string
  capacity: number
  sample?: boolean
  cancelled?: boolean
  interest?: boolean
  testRun?: boolean
  private?: boolean
}
export type PromoLink = {
  eventId: string
  creator: string
  source: string
  content: string
  code: string
  clicks: number
  rate: number
  type: Campaign['type']
  retired?: boolean
}
type Credit = { ticketId: string; eventId: string; code: string; fee: number; gross: number }
export type PromotionState = {
  campaigns: Record<string, Campaign>
  links: PromoLink[]
  credits: Credit[]
  creator?: string
}
type Data = { promotion?: PromotionState; tickets: PassRecord[] }
export const empty: PromotionState = { campaigns: {}, links: [], credits: [] }
export const sources = ['Instagram', 'TikTok', 'WhatsApp', 'YouTube', 'X', 'Newsletter', 'Other']
export const handle = (s: string) => s.trim().replace(/^@/, '').toLowerCase()
export const validHandle = (s: string) => /^[a-z0-9_]{3,24}$/.test(handle(s))
export const scale = (code: string) =>
  10 **
  (new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions()
    .maximumFractionDigits ?? 2)
const minor = (v: number, e: CampaignEvent) => Math.round(v * scale(e.currency))
const validValue = (v: number, e: CampaignEvent) =>
  v >= 0 && Number.isSafeInteger(minor(v, e)) && minor(v, e) / scale(e.currency) === v
export const basis = (e: CampaignEvent) =>
  e.age === 'adult' &&
  !e.interest &&
  !e.testRun &&
  !e.cancelled &&
  !e.private &&
  e.price > 0 &&
  validValue(e.price, e)
export const rateFor = (v: Campaign, price: number, currency: string) =>
  v.type === 'flat'
    ? Math.round(v.rate * scale(currency))
    : Math.round((Math.round(price * scale(currency)) * Math.round(v.rate * 100)) / 10000)
export function validateCampaign(c: Campaign, e: CampaignEvent) {
  if (!c.enabled) return ''
  if (!basis(e) || !(Date.parse(e.date) > Date.now()))
    return 'Choose a future public, adult event with a paid ticket.'
  if (c.type === 'percent') {
    if (c.rate < 5 || c.rate > 20 || !Number.isInteger(c.rate)) return 'Choose a percentage from 5 to 20.'
  } else if (c.type !== 'flat' || !validValue(c.rate, e) || c.rate <= 0 || c.rate > e.price)
    return 'Enter a flat fee up to the ticket price.'
  const min = rateFor(c, e.price, e.currency)
  if (!(min > 0)) return 'The commission rounds to zero. Try a flat fee.'
  if (!validValue(c.cap, e) || (c.cap > 0 && minor(c.cap, e) < min))
    return 'Leave the budget open or cover at least one commission.'
  return ''
}
export function campaignFor(state: PromotionState | undefined, e: CampaignEvent): Campaign {
  const c = state?.campaigns?.[e.id]
  if (c && typeof c.enabled === 'boolean') return c
  return { enabled: !!e.sample && basis(e), type: 'percent', rate: e.id.endsWith('1') ? 15 : 10, cap: 0 }
}
export function launchPromotions(
  state: PromotionState | undefined,
  events: CampaignEvent[],
  value?: Campaign,
): PromotionState {
  const prev = state || empty
  if (!value) return prev
  const campaigns = { ...prev.campaigns }
  let links = prev.links
  for (const e of events) {
    const error = validateCampaign(value, e)
    if (error) throw new Error(error)
    campaigns[e.id] = { ...value }
    links = links.map((l) =>
      l.eventId === e.id && (l.type !== value.type || l.rate !== value.rate) ? { ...l, retired: true } : l,
    )
  }
  return { ...prev, campaigns, links }
}
export function creditsFor(data: Data, e: CampaignEvent) {
  if (e.cancelled) return []
  const kept = new Set(
    data.tickets
      .filter((t) => t.eventId === e.id && ['valid', 'transferred', 'used'].includes(t.status))
      .map((t) => t.id),
  )
  return (data.promotion?.credits || []).filter((c) => c.eventId === e.id && kept.has(c.ticketId))
}
export const spent = (data: Data, e: CampaignEvent) => creditsFor(data, e).reduce((n, s) => n + s.fee, 0)
export function availableCampaign(data: Data, e: CampaignEvent) {
  const c = campaignFor(data.promotion, e)
  return (
    c.enabled &&
    !validateCampaign(c, e) &&
    (!c.cap || minor(c.cap, e) - spent(data, e) >= rateFor(c, e.price, e.currency)) &&
    data.tickets.filter((t) => t.eventId === e.id && t.status !== 'cancelled').length < e.capacity
  )
}
export function issueLink(data: Data, e: CampaignEvent, alias: string, channel: string, post: string) {
  if (!availableCampaign(data, e)) throw Error('This campaign is unavailable.')
  const c = campaignFor(data.promotion, e),
    creator = handle(alias),
    source = channel.toLowerCase()
  const content = post.trim().toLowerCase().replace(/\s+/g, '-')
  if (!validHandle(creator)) throw Error('Use a public handle with 3–24 letters, numbers or underscores.')
  if (!sources.some((s) => s.toLowerCase() === source) || !/^[\p{L}\d_-]{1,48}$/u.test(content))
    throw Error('Choose a channel and give the post a short name. Use letters, numbers or spaces.')
  const prev = data.promotion || empty
  const link = prev.links.find(
    (l) =>
      !l.retired &&
      l.eventId === e.id &&
      l.creator === creator &&
      l.source === source &&
      l.content === content,
  )
  const entry = link || {
    eventId: e.id,
    creator,
    source,
    content,
    code: 'tm_' + crypto.randomUUID(),
    clicks: 0,
    type: c.type,
    rate: c.rate,
  }
  return { entry, promotion: { ...prev, creator, links: link ? prev.links : [entry, ...prev.links] } }
}
export function promoPath(l: PromoLink) {
  const q = new URLSearchParams({
    id: l.eventId,
    ref: l.code,
    utm_source: l.source,
    utm_medium: 'tribemint',
    utm_campaign: l.eventId,
    utm_content: l.content,
  })
  return '/world/event?' + q
}
export function sourceFor(state: PromotionState | undefined, e: CampaignEvent, q: URLSearchParams) {
  const c = campaignFor(state, e)
  if (
    !c.enabled ||
    validateCampaign(c, e) ||
    q.get('id') !== e.id ||
    q.getAll('id').length !== 1 ||
    q.getAll('ref').length !== 1
  )
    return
  const link = state?.links.find(
    (l) =>
      l.eventId === e.id && l.code === q.get('ref') && !l.retired && c.type === l.type && c.rate === l.rate,
  )
  // The locally issued code sets the creator and post. Query fields cannot redirect credit.
  return link
}
export function recordClick(prev: PromotionState, code: string) {
  return {
    ...prev,
    links: prev.links.map((l) => (l.code === code && !l.retired ? { ...l, clicks: l.clicks + 1 } : l)),
  }
}
export function attributeSale(
  data: Data,
  e: CampaignEvent,
  q: URLSearchParams,
  passes: PassRecord[],
  price: number,
) {
  const prev = data.promotion || empty
  const link = sourceFor(prev, e, q),
    c = campaignFor(prev, e)
  const prior = new Set(data.tickets.map((t) => t.id))
  if (
    passes.some((t) => prior.has(t.id) || t.eventId !== e.id || t.status !== 'valid') ||
    new Set(passes.map((t) => t.id)).size !== passes.length
  )
    return { tickets: data.tickets, promotion: prev }
  const fallback = { tickets: [...passes, ...data.tickets], promotion: prev }
  if (
    !link ||
    !validValue(price, e) ||
    price <= 0 ||
    passes.some(
      (t) =>
        !['General', 'Plus'].includes(t.tier) ||
        minor(price, e) !== Math.round(e.price * (t.tier === 'Plus' ? 1.5 : 1) * scale(e.currency)),
    )
  )
    return fallback
  let room = c.cap ? minor(c.cap, e) - spent(data, e) : Infinity
  const fee = rateFor(c, price, e.currency)
  const credits = [...prev.credits]
  const tickets = passes.map((t) => {
    const paid = room >= fee ? fee : 0
    room -= paid
    credits.push({ ticketId: t.id, eventId: e.id, code: link.code, fee: paid, gross: minor(price, e) })
    return {
      ...t,
      referrer_id: link.creator,
      referral_code: link.code,
      utm_source: link.source,
      utm_content: link.content,
    }
  })
  return { tickets: [...tickets, ...data.tickets], promotion: { ...prev, credits } }
}
export function rollup(data: Data, e: CampaignEvent, creator?: string) {
  const credits = creditsFor(data, e)
  const lines = (data.promotion?.links || [])
    .filter((l) => l.eventId === e.id && (!creator || l.creator === creator))
    .map((l) => {
      const sales = credits.filter((c) => c.code === l.code)
      return {
        ...l,
        sales: sales.length,
        paid: sales.filter((c) => c.fee > 0).length,
        fee: sales.reduce((n, c) => n + c.fee, 0),
        gross: sales.reduce((n, c) => n + c.gross, 0),
      }
    })
  const sums = { clicks: 0, sales: 0, fee: 0, gross: 0, paid: 0 }
  for (const l of lines) for (const k of Object.keys(sums) as (keyof typeof sums)[]) sums[k] += l[k]
  return { ...sums, lines }
}
