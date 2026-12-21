// Browser walkthrough only. All live decisions must run against trusted server records.
import { places, uid } from './data'
import { initial, active, prefs, verified, visible } from './MarketCore'
import type { Identity, MarketState, Listing } from './MarketCore'
import type { PreviewEvent } from './KiaContext'

export const formats = ['Cash', 'Product', 'Services', 'Media', 'Mixed'] as const
export type Offer = {
  id: string
  brand: string
  title: string
  kind: (typeof formats)[number]
  value: number
  currency: string
  details: string
  cities: string[]
  categories: string[]
  min: number
  low: number
  high: number
  tasks: string[]
  published: boolean
  created: string
}
export type Creator = {
  verified: boolean
  tier: string
  totalEvents: number
  totalAttendees: number
  name: string
}
export type Evidence = { photo: string; attendance: number; reach: number; note: string }
export type Operator = 'brand' | 'host'
export type Request = {
  id: string
  offer: Offer
  profile: Identity
  creator: Creator
  event: Pick<
    PreviewEvent,
    'id' | 'title' | 'city' | 'venue' | 'date' | 'zone' | 'capacity' | 'category' | 'description'
  >
  audience: number
  budget: number
  kit: string
  note: string
  created: string
  state: 'Pending' | 'Negotiating' | 'Accepted' | 'Declined' | 'Delivered' | 'Withdrawn'
  next: Operator
  consent: boolean
  rehearsal?: boolean
  terms: { by: Operator; message: string; date: string }[]
  tasks: { label: string; proof?: Evidence; confirmed?: boolean; revision?: string }[]
}
export type SponsorData = {
  offers: Offer[]
  requests: Request[]
  approvals: Record<string, string>
  selected?: string
}
export const profiles: Identity[] = [
  {
    id: 'dawn',
    name: 'Dawn Orchard',
    category: 'Food & drink',
    cities: 'Worldwide',
    about: 'Cold-pressed juice and a pop-up bar for music, sport and culture.',
    products: 'Juice bars and samples',
    link: '',
  },
  {
    id: 'studio',
    name: 'Studio Ochre',
    category: 'Culture',
    cities: 'Worldwide',
    about: 'A two-person documentary crew capturing the faces behind local gatherings.',
    products: 'Photography and film',
    link: '',
    agency: true,
  },
  {
    id: 'pace',
    name: 'Outside Club',
    category: 'Sport',
    cities: 'Worldwide',
    about: 'We fund crews that help people move together.',
    products: 'Race kits and venue hire',
    link: '',
    agency: true,
  },
]
export function sponsors(value: unknown): SponsorData {
  if (
    value &&
    typeof value === 'object' &&
    'offers' in value &&
    'requests' in value &&
    'approvals' in value
  )
    return value as SponsorData
  const offers = places.flatMap(([city, film, currency], i) => {
    const value = [550, 500000, 2200, 750, 80000, 2300, 950][i]
    const create = (
      brand: string,
      kind: Offer['kind'],
      title: string,
      details: string,
      tasks: string[],
      min: number,
      categories: string[],
      amount: number,
    ): Offer => ({
      id: brand + '-' + film,
      brand,
      title,
      details,
      kind,
      value: amount,
      currency,
      cities: [city],
      categories,
      min,
      low: 0,
      high: 0,
      tasks,
      published: true,
      created: '',
    })
    return [
      create(
        'dawn',
        'Product',
        'A juice bar for 100 guests',
        'We supply chilled juice, cups and a staffed stand for the first two hours.',
        ['Photograph the welcome bar', 'Share an attendance summary'],
        50,
        [],
        value,
      ),
      create(
        'studio',
        'Media',
        'Your event on film',
        'A photographer and a filmmaker cover two hours and deliver one 45-second highlight film.',
        ['Provide a venue credit and a link to the recap'],
        20,
        [],
        value * 2,
      ),
      create(
        'pace',
        'Cash',
        'Crew launch fund',
        'A contribution to the cost of your first gathering, from equipment to venue hire.',
        ['Share a photo of the crew banner'],
        60,
        ['Sport', 'Social'],
        value,
      ),
      ...(city === 'Lagos'
        ? [
            create(
              'dawn',
              'Mixed',
              'Festival fund + 100 drinks',
              '₦500,000 for the stage and 100 bottles of juice for your guests.',
              ['Stage banner photo', 'Recap and social reach'],
              500,
              ['Music'],
              500000,
            ),
          ]
        : []),
    ]
  })
  return { offers, requests: [], approvals: {} }
}
export function linkOK(s: string) {
  if (!s) return true
  try {
    const url = new URL(s)
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password && s.length <= 500
  } catch {
    return false
  }
}
export const profileKey = (p: Identity) =>
  JSON.stringify([p.name, p.category, p.about, p.products, p.cities, p.link, p.logo])
export const approved = (d: SponsorData, p: Identity) =>
  verified(p.id) || d.approvals[p.id] === profileKey(p)
export function eligibleEvent(
  m: MarketState = initial,
  e: Listing & { cancelled?: boolean; interest?: boolean },
) {
  return (
    !!e &&
    visible(e) &&
    !e.cancelled &&
    !e.interest &&
    !e.testRun &&
    e.age === 'adult' &&
    !m.paused &&
    prefs(m, e).enabled
  )
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 1000000
const moneyOK = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1e12
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}
export function publish(d: SponsorData, p: Identity, o: Offer): SponsorData {
  check(p && approved(d, p) && o.brand === p.id, 'Choose an approved sponsor profile.')
  check(!d.offers.some((s) => s.id === o.id), 'Offer already saved.')
  check(
    o.title.trim() &&
      o.details.trim() &&
      o.cities.length &&
      /^[A-Z]{3}$/.test(o.currency) &&
      formats.includes(o.kind),
    'Add a title, city and offer details.',
  )
  check(
    positive(o.min) &&
      moneyOK(o.value) &&
      o.value > 0 &&
      moneyOK(o.low) &&
      moneyOK(o.high) &&
      (!o.high || o.low <= o.high),
    'Check the audience, offer value and budget range.',
  )
  check(
    o.tasks.length >= 1 && o.tasks.length <= 6 && o.tasks.every((s) => s.trim()),
    'Add one to six deliverables, one per line.',
  )
  return { ...d, offers: [{ ...o, published: true }, ...d.offers] }
}
export function match(
  d: SponsorData,
  m: MarketState,
  p: Identity | undefined,
  o: Offer,
  e: PreviewEvent,
  audience: number,
  budget: number,
) {
  if (
    !o.published ||
    !p ||
    o.brand !== p.id ||
    !approved(d, p) ||
    !eligibleEvent(m, e) ||
    !(Date.parse(e.date) > Date.now())
  )
    return false
  const f = prefs(m, e)
  return (
    positive(audience) &&
    audience <= e.capacity &&
    audience >= o.min &&
    moneyOK(budget) &&
    (!o.low || budget >= o.low) &&
    (!o.high || (budget > 0 && budget <= o.high)) &&
    o.currency === e.currency &&
    o.cities.includes(e.city) &&
    (!o.categories.length || o.categories.includes(e.category)) &&
    f.kinds.includes(o.kind) &&
    !f.blocked.includes(p.category) &&
    o.value >= f.minimum
  )
}
export function request(
  d: SponsorData,
  m: MarketState,
  p: Identity,
  o: Offer,
  e: PreviewEvent,
  c: Creator,
  values: { audience: number; budget: number; kit: string; note: string; consent: boolean },
): SponsorData {
  const { audience, budget, kit, note, consent } = values
  check(c.verified, 'Verify your creator profile first.')
  const live = d.offers.find((v) => v.id === o.id)
  check(
    live && match(d, m, p, live, e, audience, budget),
    'Offer no longer matches. Check your event and budget.',
  )
  check(
    !d.requests.some(
      (r) => r.offer.id === o.id && r.event.id === e.id && !['Withdrawn', 'Declined'].includes(r.state),
    ),
    'There is already a request for this event.',
  )
  check(note.trim() && linkOK(kit), 'Include a note and use HTTPS for your optional kit.')
  const { id, title, city, date, zone, venue, capacity, category, description } = e
  const next: Request = {
    id: uid(),
    profile: { ...p },
    offer: { ...live },
    creator: {
      name: c.name,
      verified: true,
      tier: c.tier,
      totalEvents: c.totalEvents,
      totalAttendees: c.totalAttendees,
    },
    event: { id, title, city, date, zone, venue, capacity, category, description },
    kit,
    note,
    budget,
    audience,
    consent,
    created: new Date().toISOString(),
    next: 'brand',
    state: 'Pending',
    terms: [],
    tasks: live.tasks.map((label) => ({ label })),
  }
  return { ...d, requests: [next, ...d.requests] }
}
export type Decision =
  | { type: 'accept' | 'counter' | 'decline' | 'withdraw' | 'toggle' | 'rehearse'; message?: string }
  | { type: 'submit' | 'confirm' | 'revise'; index: number; proof?: Evidence; message?: string }
export function decide(
  d: SponsorData,
  id: string,
  by: Operator,
  brandId: string,
  decision: Decision,
  c: Creator,
  e: PreviewEvent | undefined,
  m: MarketState,
  profile?: Identity,
): SponsorData {
  const old = d.requests.find((item) => item.id === id)
  check(
    old && (by === 'brand' ? old.profile.id === brandId : old.creator.name === c.name),
    'Choose the matching profile.',
  )
  const r = { ...old }
  const { type } = decision
  const waiting = ['Pending', 'Negotiating'].includes(r.state)
  const message = decision.message?.trim() || ''
  if (type === 'toggle') {
    check(
      by === 'host' && ['Accepted', 'Delivered'].includes(r.state),
      'Only the host can change public placement.',
    )
    if (!r.consent)
      check(c.verified && e && eligibleEvent(m, e), 'Verify this creator and check event permissions.')
    r.consent = !r.consent
  } else if (type === 'withdraw') {
    check(by === 'host' && waiting, 'Only a pending request can be withdrawn.')
    r.state = 'Withdrawn'
  } else if (type === 'decline' || type === 'counter' || type === 'accept') {
    check(waiting && by === r.next, 'The other party needs to respond.')
    if (type !== 'decline') {
      const live = d.offers.find((o) => o.id === r.offer.id)
      check(c.verified && c.name === r.creator.name, 'Creator verification is required.')
      check(
        profile &&
          live &&
          e &&
          e.id === r.event.id &&
          match(d, m, profile, live, e, r.audience, r.budget) &&
          profileKey(profile) === profileKey(r.profile) &&
          e.date === r.event.date &&
          e.title === r.event.title &&
          e.category === r.event.category &&
          e.venue === r.event.venue &&
          e.city === r.event.city &&
          e.description === r.event.description,
        'Details or permissions changed. Withdraw and send a fresh request.',
      )
      check(
        !m.offers.some((o) => o.eventId === e.id && o.profile.id === r.profile.id && active(o)) &&
          !d.requests.some(
            (o) =>
              o.event.id === e.id &&
              o.profile.id === r.profile.id &&
              ['Accepted', 'Delivered'].includes(o.state),
          ),
        'An agreement already exists with this sponsor.',
      )
    }
    if (type === 'counter') check(message, 'Enter the terms you propose.')
    r.terms = [
      ...r.terms,
      {
        by,
        message: message || (type === 'decline' ? 'Declined' : 'Agreed to the terms shown.'),
        date: new Date().toISOString(),
      },
    ]
    r.state = type === 'accept' ? 'Accepted' : type === 'decline' ? 'Declined' : 'Negotiating'
    r.next = by === 'brand' ? 'host' : 'brand'
  } else {
    check(
      r.state === 'Accepted' && e && e.id === r.event.id && !e.cancelled,
      'This agreement is not active.',
    )
    if (type === 'rehearse') {
      check(by === 'host', 'Only the host can rehearse proof.')
      r.rehearsal = true
    } else if ('index' in decision) {
      const task = r.tasks[decision.index]
      check(
        task && !task.confirmed && (r.rehearsal || Date.parse(e.end || e.date) <= Date.now()),
        'Proof opens after the event.',
      )
      const tasks = r.tasks.slice()
      if (type === 'submit') {
        const proof = decision.proof
        check(
          by === 'host' &&
            !task.proof &&
            proof &&
            linkOK(proof.photo) &&
            (proof.note.trim() || proof.photo) &&
            Number.isSafeInteger(proof.attendance) &&
            proof.attendance >= 0 &&
            proof.attendance <= r.event.capacity &&
            Number.isSafeInteger(proof.reach) &&
            proof.reach >= 0,
          'Check proof links and attendance totals.',
        )
        tasks[decision.index] = { label: task.label, proof }
      } else {
        check(by === 'brand' && task.proof, 'The sponsor confirms submitted proof.')
        if (type === 'revise') check(message, 'Tell the creator what to change.')
        tasks[decision.index] =
          type === 'confirm' ? { ...task, confirmed: true } : { label: task.label, revision: message }
      }
      r.tasks = tasks
      if (tasks.every((v) => v.confirmed)) r.state = 'Delivered'
    }
  }
  return { ...d, requests: d.requests.map((item) => (item.id === id ? r : item)) }
}
