import { places, slug } from './data'

export type CityLookup = (city: string) => readonly [string, string, string, string, ...unknown[]]

export const units = ['hour', 'day', 'guest', 'event'] as const
export type Unit = (typeof units)[number]
export const amenities = [
  'Wheelchair access',
  'Sound system',
  'Catering',
  'Wi-Fi',
  'Covered space',
  'Parking',
  'Staff',
  'Equipment',
]
export const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export type Space = {
  id: string
  title: string
  city: string
  zone?: string
  currency: string
  price: number
  unit: Unit
  capacity: number
  owner: string
  film: string
  kind: 'Venue' | 'Experience'
  details: string
  district: string
  features: string[]
  week: number[]
  blocked: string[]
  paused?: boolean
  sample?: boolean
}
export type Request = {
  id: string
  spaceId: string
  eventId: string
  eventTitle: string
  title: string
  owner: string
  body: string
  reply?: string
  status: 'requested' | 'quoted' | 'declined' | 'confirmed' | 'withdrawn'
  amount: number
  currency: string
  date: string
  guests: number
  duration: number
  unit: Unit
  quote?: number
}
const allWeek = [0, 1, 2, 3, 4, 5, 6]
export const daytime = (city: string, d = new Date(), zone?: string) =>
  d.toLocaleDateString('sv-SE', { timeZone: zone || slug(city)[3] })
export const fmt = (d: string) =>
  new Date(d + 'T12:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
export const blank = (city: string, lookup: CityLookup = slug): Space => ({
  id: '',
  title: '',
  city,
  zone: lookup(city)[3],
  currency: lookup(city)[2],
  price: 0,
  unit: 'event',
  capacity: 30,
  owner: '',
  film: lookup(city)[1],
  kind: 'Venue',
  details: '',
  district: '',
  features: [],
  week: allWeek,
  blocked: [],
})
const catalog = places.flatMap(([city, film, currency, , district], i) => {
  const base = [95, 95000, 420, 135, 15000, 320, 155][i]
  const labels = [
    ['Southbank Hall', 'Riverfront Print Club', 'Waterloo Studio'],
    ['Atlantic Pavilion', 'Island Supper Club', 'Oniru Loft'],
    ['Harbour Gallery', 'Marina Coffee Lab', 'Pier Studio'],
    ['Brooklyn Works', 'Vinyl Listening Table', 'Bridge Loft'],
    ['Kiyosumi Hall', 'Tea & Textiles', 'Paper Studio'],
    ['Urca Pavilion', 'Samba Workshop', 'Recanto Terrace'],
    ['Quay Warehouse', 'Harbour Run & Brunch', 'Quay Studio'],
  ][i]
  return labels.map(
    (title, j): Space => ({
      ...blank(city),
      sample: true,
      id: film + '-space-' + j,
      title,
      district,
      owner: title + ' team',
      currency,
      film,
      kind: j === 1 ? 'Experience' : 'Venue',
      capacity: [1500, 40, 180][j],
      price: [base * 42, Math.ceil(base * 0.28), base][j],
      unit: j === 0 ? 'day' : j === 1 ? 'guest' : 'hour',
      week: j === 1 ? [4, 5, 6, 0] : allWeek,
      features:
        j === 0
          ? amenities.slice(0, 6)
          : j === 1
            ? ['Staff', 'Equipment']
            : ['Wi-Fi', 'Covered space', 'Sound system'],
      details:
        j === 0
          ? 'A flexible event hall with a stage and a separate welcome area. Ask about seating layouts and load-in times.'
          : j === 1
            ? 'A guided two-hour session for your group. The facilitator and materials are included in the per-person rate.'
            : 'A light-filled room for launches, workshops and private dinners. Allow setup and cleanup time in the hire period.',
    }),
  )
})
export const getSpaces = (store: { spaces?: Space[]; requests?: Request[] }): Space[] =>
  [...(store?.spaces || []), ...catalog].map((s: Space) => ({
    ...s,
    blocked: [
      ...s.blocked,
      ...(store?.requests || [])
        .filter((r: Request) => r.status === 'confirmed' && r.spaceId === s.id)
        .map((r: Request) => r.date),
    ],
  }))
export const flip = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])
export const per = (u: Unit) =>
  u === 'guest' ? 'per guest' : u === 'event' ? 'per event' : u === 'day' ? 'per day' : 'per hour'
export function spaceEstimate(p: Space, guests: number, hours: number) {
  return Math.round(p.price * (p.unit === 'guest' ? guests : p.unit === 'hour' ? hours : 1) * 100) / 100
}
export function spaceIssue(s: Space, requests: Request[], d: string, count: number, hours: number) {
  if (s.paused) return 'Listing paused'
  if (!Number.isSafeInteger(count) || count < 1 || count > s.capacity) return 'Check guest count'
  if (s.unit === 'hour' && (!Number.isInteger(hours) || hours < 1 || hours > 24)) return 'Choose 1–24 hours'
  if (!d || d < daytime(s.city, new Date(), s.zone)) return 'Choose an upcoming date'
  if (!s.week.includes(new Date(d + 'T12:00Z').getUTCDay()) || s.blocked.includes(d))
    return 'Unavailable on this date'
  if (requests.some((r) => r.status === 'confirmed' && r.date === d && r.spaceId === s.id))
    return 'Already booked for the day'
  return ''
}
export function venueBudget(value: unknown) {
  const raw = String(value ?? '').trim()
  if (!/^\d+(?:\.\d{1,3})?$/.test(raw)) return 0
  const n = Number(raw)
  return n > 0 && n <= 1e12 ? n : 0
}
