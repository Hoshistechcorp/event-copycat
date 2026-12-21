import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, MapPin, Plus, Search, Users, X } from 'lucide-react'
import { places, names, slug, uid, money } from './data'
import './places.css'

const units = ['hour', 'day', 'guest', 'event'] as const
type Unit = (typeof units)[number]
const amenities = [
  'Wheelchair access',
  'Sound system',
  'Catering',
  'Wi-Fi',
  'Covered space',
  'Parking',
  'Staff',
  'Equipment',
]
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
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
type Request = {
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
const daytime = (city: string, d = new Date(), zone?: string) =>
  d.toLocaleDateString('sv-SE', { timeZone: zone || slug(city)[3] })
const fmt = (d: string) =>
  new Date(d + 'T12:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
const blank = (city: string, lookup: any = slug): Space => ({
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
export const getSpaces = (store: any): Space[] =>
  [...(store?.spaces || []), ...catalog].map((s: Space) => ({
    ...s,
    blocked: [
      ...s.blocked,
      ...(store?.requests || [])
        .filter((r: Request) => r.status === 'confirmed' && r.spaceId === s.id)
        .map((r: Request) => r.date),
    ],
  }))
const flip = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])
const per = (u: Unit) =>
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
function SpaceForm({
  p,
  save,
  reserved,
  ctx,
}: {
  ctx: any
  p: Space
  save: (s: Space) => void
  reserved: boolean
}) {
  const lookup = ctx.lookup || slug
  const [d, set] = useState(p),
    [block, pick] = useState('')
  const numeric = (k: 'price' | 'capacity', v: number) => set({ ...d, [k]: v })
  const ready = [d.title, d.details, d.district, d.owner].every((s) => s.trim()) && d.week.length > 0
  return (
    <form
      className="ep-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) save({ ...d, id: d.id || uid(), title: d.title.trim() })
      }}
    >
      <div className="ep-duo">
        <label>
          Listing type
          <select
            value={d.kind}
            disabled={reserved}
            onChange={(e) => set({ ...d, kind: e.target.value as Space['kind'] })}
          >
            <option>Venue</option>
            <option>Experience</option>
          </select>
        </label>
        <label>
          City
          <select
            value={d.city}
            disabled={reserved}
            onChange={(e) => {
              const city = e.target.value
              set({
                ...d,
                city,
                film: lookup(city)[1],
                currency: lookup(city)[2],
                zone: lookup(city)[3],
                price: 0,
                district: '',
              })
            }}
          >
            {(ctx.cityNames || names).map((n: string) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Listing name
        <input
          placeholder="The Garden Studio"
          maxLength={72}
          required
          value={d.title}
          onChange={(e) => set({ ...d, title: e.target.value })}
        />
      </label>
      <div className="ep-duo">
        <label>
          Business name
          <input
            placeholder="Studio team"
            maxLength={64}
            required
            value={d.owner}
            onChange={(e) => set({ ...d, owner: e.target.value })}
          />
        </label>
        <label>
          Neighbourhood
          <input
            maxLength={56}
            required
            value={d.district}
            onChange={(e) => set({ ...d, district: e.target.value })}
          />
        </label>
      </div>
      <label>
        What’s included?
        <textarea
          maxLength={440}
          placeholder="Describe the space, access and what the rate covers."
          value={d.details}
          required
          onChange={(e) => set({ ...d, details: e.target.value })}
        />
      </label>
      <label>
        Maximum guests
        <input
          required
          min="1"
          max="1000000"
          type="number"
          value={d.capacity || ''}
          onChange={(e) => numeric('capacity', +e.target.value)}
        />
      </label>
      <div className="ep-duo">
        <label>
          Rate ({d.currency})
          <input
            type="number"
            min="0"
            max={999999999}
            step={d.currency === 'JPY' ? 1 : 0.01}
            required
            value={d.price}
            onChange={(e) => numeric('price', +e.target.value)}
          />
        </label>
        <label>
          Charge
          <select value={d.unit} onChange={(e) => set({ ...d, unit: e.target.value as Unit })}>
            {units.map((u) => (
              <option key={u} value={u}>
                {per(u)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset>
        <legend>Facilities</legend>
        {amenities.map((v) => (
          <button
            type="button"
            key={v}
            aria-pressed={d.features.includes(v)}
            onClick={() => set({ ...d, features: flip(d.features, v) })}
          >
            {v}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Open days</legend>
        {days.map((v, i) => (
          <button
            type="button"
            key={v}
            aria-pressed={d.week.includes(i)}
            onClick={() => set({ ...d, week: flip(d.week, i) })}
          >
            {v}
          </button>
        ))}
      </fieldset>
      {!d.week.length && (
        <small>Select at least one open day, or pause the listing from your dashboard.</small>
      )}
      <div className="ep-inline">
        <label>
          Blackout date
          <input
            type="date"
            value={block}
            min={daytime(d.city, new Date(), d.zone)}
            onChange={(e) => pick(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!block || block < daytime(d.city, new Date(), d.zone) || d.blocked.includes(block)}
          onClick={() => {
            set({ ...d, blocked: [...d.blocked, block] })
            pick('')
          }}
        >
          Block day
        </button>
      </div>
      <div className="ep-tags">
        {d.blocked.map((b) => (
          <button type="button" onClick={() => set({ ...d, blocked: flip(d.blocked, b) })} key={b}>
            {fmt(b)} <X size={15} />
          </button>
        ))}
      </div>
      <small>
        {reserved
          ? 'City and type are fixed while connected to requests. Agreed quotes keep their original terms. '
          : ''}
        Saved only in this browser. Check rates before sharing.
      </small>
      <button className="ep-main" disabled={!ready}>
        {d.id ? 'Save changes' : 'List in preview'}
      </button>
    </form>
  )
}
function Booking({
  p,
  ctx,
  requests,
  save,
  initial,
}: {
  p: Space
  ctx: any
  requests: Request[]
  save: (r: Request) => void
  initial: { date: string; guests: number; hours: number }
}) {
  const linked =
    ctx.q?.get('draft') && ctx.store.draft?.city === p.city && ctx.store.draft?.draftId
      ? ctx.store.draft
      : null
  const choices = [
    ...(linked
      ? [
          {
            ...linked,
            id: linked.draftId,
            date: initial.date ? initial.date + 'T12:00:00Z' : new Date().toISOString(),
            title: linked.title || 'Current draft',
          },
        ]
      : []),
    ...(ctx.events || []).filter((v: any) => v.city === p.city),
  ]
  const preferred = choices.find(
    (v: any) =>
      v.id === ctx.event?.id && (!v.sample || ctx.q?.get('id') === v.id) && Date.parse(v.date) > Date.now(),
  )
  const [eventId, choose] = useState(linked?.draftId || preferred?.id || '')
  const [guests, count] = useState(initial.guests || preferred?.capacity || Math.min(20, p.capacity)),
    [hours, setHours] = useState(initial.hours || 3)
  const [d, pick] = useState(
      initial.date || (preferred ? daytime(p.city, new Date(preferred.date), p.zone) : ''),
    ),
    [body, type] = useState('')
  const event = choices.find((v: any) => v.id === eventId)
  const amount = spaceEstimate(p, guests, hours)
  const missing = spaceIssue(p, requests, d, guests, hours)
  const dupe = requests.some(
    (r) =>
      r.spaceId === p.id &&
      r.date === d &&
      r.eventId === eventId &&
      ['requested', 'quoted'].includes(r.status),
  )
  return (
    <form
      className="ep-form"
      onSubmit={(a) => {
        a.preventDefault()
        if (!missing && !dupe)
          save({
            id: uid(),
            spaceId: p.id,
            eventId,
            eventTitle: event?.title || 'New event',
            title: p.title,
            owner: p.owner,
            status: 'requested',
            body: body.trim() || 'Please confirm availability and your full quote.',
            amount,
            currency: p.currency,
            date: d,
            guests,
            duration: p.unit === 'hour' ? hours : 1,
            unit: p.unit,
          })
      }}
    >
      <h3>{p.title}</h3>
      <p>{p.details}</p>
      <small>
        {p.district}, {p.city} · up to {p.capacity} · {money(p.price, p.currency)} {per(p.unit)}
      </small>
      <div className="ep-tags">
        {p.features.map((f) => (
          <span key={f}>{f}</span>
        ))}
      </div>
      <p>Open {p.week.length === 7 ? 'daily' : p.week.map((i) => days[i]).join(', ')}</p>
      <label>
        Your event
        <select
          value={eventId}
          onChange={(e) => {
            const id = e.target.value
            choose(id)
            const v = choices.find((x: any) => x.id === id)
            if (v) {
              pick(v.draftId ? linked?.date?.slice(0, 10) || '' : daytime(v.city, new Date(v.date), v.zone))
              count(v.capacity)
            }
          }}
        >
          <option value="">Planning a new event</option>
          {choices.map((e: any) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Local date in {p.city}
        <input
          type="date"
          min={daytime(p.city, new Date(), p.zone)}
          value={d}
          required
          onChange={(e) => pick(e.target.value)}
        />
      </label>
      <div className="ep-duo">
        <label>
          Guest count
          <input
            required
            min={1}
            max={p.capacity}
            type="number"
            value={guests || ''}
            onChange={(e) => count(+e.target.value)}
          />
        </label>
        {p.unit === 'hour' && (
          <label>
            Hours
            <input
              required
              type="number"
              min={1}
              max={24}
              value={hours || ''}
              onChange={(e) => setHours(+e.target.value)}
            />
          </label>
        )}
      </div>
      <label>
        Note to the owner
        <textarea
          placeholder="Start time, setup or access needs"
          maxLength={400}
          value={body}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <div className="ep-total">
        <small>Estimated base rate</small>
        <b>{money(amount, p.currency)}</b>
      </div>
      <small>Ask for a full quote including taxes and extras. No payment or reservation occurs here.</small>
      {missing && d && <p role="alert">{missing}</p>}
      {dupe && <p role="alert">You have an open request for this date.</p>}
      <button className="ep-main" disabled={!!missing || dupe}>
        Request a quote in preview <ArrowRight size={16} />
      </button>
    </form>
  )
}
function RequestRow({
  r,
  owner,
  p,
  requests,
  change,
}: {
  r: Request
  owner: boolean
  p?: Space
  requests: Request[]
  change: (r: Request) => void
}) {
  const [quote, price] = useState(r.amount),
    [reply, type] = useState('')
  const issue = p ? spaceIssue(p, requests, r.date, r.guests, r.duration) : 'Listing missing'
  return (
    <article className="ep-request">
      <div className="ep-split">
        <b>{r.title}</b>
        <small className="ep-chip">{r.status}</small>
      </div>
      <small>
        {r.eventTitle} · {fmt(r.date)} · {r.guests} guests
        {r.unit === 'hour' ? ' · ' + r.duration + ' hours' : ''} · {r.owner}
      </small>
      <p>{r.body}</p>
      <p>
        Estimate &nbsp; <b>{money(r.amount, r.currency)}</b>
      </p>
      {r.quote !== undefined && (
        <p>
          Offer &nbsp; <b>{money(r.quote, r.currency)}</b>
        </p>
      )}
      {r.reply && <p>Owner reply — {r.reply}</p>}
      {['quoted', 'requested'].includes(r.status) && issue && <p role="alert">{issue}</p>}
      {r.status === 'requested' && owner && (
        <form
          className="ep-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!issue) change({ ...r, reply, quote, status: 'quoted' })
          }}
        >
          <label>
            Full quote ({r.currency})
            <input
              type="number"
              required
              min="0"
              step={r.currency === 'JPY' ? 1 : 0.01}
              max={99999999999}
              value={quote}
              onChange={(e) => price(+e.target.value)}
            />
          </label>
          <label>
            Terms or reason
            <input maxLength={320} value={reply} onChange={(e) => type(e.target.value)} />
          </label>
          <div className="ep-inline">
            <button disabled={!!issue} className="ep-main">
              Offer quote
            </button>
            <button type="button" onClick={() => change({ ...r, reply, status: 'declined' })}>
              Decline
            </button>
          </div>
        </form>
      )}
      {!owner && ['requested', 'quoted'].includes(r.status) && (
        <div className="ep-inline">
          {r.status === 'quoted' && (
            <button
              disabled={!!issue}
              className="ep-main"
              onClick={() => change({ ...r, status: 'confirmed' })}
            >
              Accept quote in preview
            </button>
          )}
          <button onClick={() => change({ ...r, status: 'withdrawn' })}>Withdraw</button>
        </div>
      )}
      {r.status === 'confirmed' && (
        <small>Preview booking only. This date is blocked for other demo requests.</small>
      )}
    </article>
  )
}

export function venueBudget(value: unknown) {
  const raw = String(value ?? '').trim()
  if (!/^\d+(?:\.\d{1,3})?$/.test(raw)) return 0
  const n = Number(raw)
  return n > 0 && n <= 1e12 ? n : 0
}
export default function Places({ ctx }: { ctx: any }) {
  const { city, store } = ctx,
    owner = ctx.page === 'list'
  const requests: Request[] = store.requests || [],
    spaces: Space[] = store.spaces || []
  const all = getSpaces(store)
  const [page, open] = useState(ctx.q?.get('requests') ? 'Requests' : owner ? 'Listings' : 'Find a space')
  const [eventOnly, scope] = useState(() => !!ctx.event?.id && ctx.q?.get('id') === ctx.event.id)
  const displayed = eventOnly ? requests.filter((r) => r.eventId === ctx.event?.id) : requests
  const draft = ctx.q?.get('draft') ? store.draft : null
  const maxTotal = venueBudget(draft?.budget ?? ctx.q?.get('budget'))
  const countParam = Number(draft?.capacity ?? ctx.q?.get('size'))
  const [kind, category] = useState('All'),
    [d, pick] = useState<string>(draft?.date?.slice(0, 10) || ''),
    [guests, count] = useState<number>(
      Number.isSafeInteger(countParam) && countParam > 0 && countParam <= 1000000 ? countParam : 0,
    ),
    [hours, duration] = useState<number>(Number(draft?.hours) || 3)
  const [budget, cost] = useState(maxTotal ? String(maxTotal) : ''),
    [term, search] = useState(''),
    [extras, setExtras] = useState<string[]>([])
  const [p, show] = useState<Space | null>(null),
    modal = useRef<HTMLDialogElement>(null)
  const [message, say] = useState('')
  const currency = (ctx.lookup || slug)(city)[2]
  const choose = (tab: string) => {
    open(tab)
    say('')
  }
  const reset = () => {
    search('')
    pick('')
    count(0)
    duration(3)
    cost('')
    category('All')
    setExtras([])
  }
  const filtered = all.filter(
    (s) =>
      !s.paused &&
      s.city === city &&
      (kind === 'All' || s.kind === kind) &&
      s.capacity >= guests &&
      extras.every((v) => s.features.includes(v)) &&
      (budget === '' || spaceEstimate(s, guests || 1, hours) <= Number(budget)) &&
      (!d || !spaceIssue(s, requests, d, guests || 1, hours)) &&
      [s.title, s.details, s.district, s.owner].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
  )
  const plan = (s: Space) => {
    ctx.update({ city: s.city, role: 'host' })
    const params = new URLSearchParams({ space: s.id })
    if (draft?.draftId) params.set('draft', draft.draftId)
    if (guests) params.set('size', String(guests))
    if (venueBudget(budget)) params.set('budget', budget)
    if (hours) params.set('hours', String(hours))
    if (d) params.set('date', d)
    ctx.go('/world/create?' + params.toString())
  }
  const save = (s: Space) => {
    ctx.update({ spaces: [s, ...spaces.filter((x) => x.id !== s.id)] })
    show(null)
    open('Listings')
    say(s.title + ' saved in ' + s.city + '.')
  }
  const change = (r: Request) => {
    const current = store.draft
    const attach =
      current?.draftId &&
      r.eventId === current.draftId &&
      r.status === 'confirmed' &&
      r.date === current.date.slice(0, 10) &&
      r.guests === Number(current.capacity) &&
      all.some((s) => s.id === r.spaceId && s.city === current.city)
    ctx.update({
      requests: [r, ...requests.filter((a) => a.id !== r.id)],
      ...(attach
        ? {
            draft: {
              ...current,
              space: r.spaceId,
              venue: '',
              ...(r.unit === 'hour' ? { hours: r.duration } : {}),
            },
          }
        : {}),
    })
    show(null)
    if (r.eventId !== ctx.event?.id) scope(false)
    open('Requests')
    say(r.title + ' · ' + r.status + ' in this browser.')
  }
  const view = (asOwner: boolean, req = false) => {
    ctx.setRole(asOwner ? 'owner' : 'host')
    ctx.go(
      '/world/' +
        (asOwner ? 'list' : 'venues') +
        (req ? '?requests=1' + (eventOnly ? '&id=' + encodeURIComponent(ctx.event.id) : '') : ''),
    )
  }
  useEffect(() => {
    if (p) modal.current?.showModal()
    else modal.current?.close()
  }, [p])
  const previous = useRef(city)
  useEffect(() => {
    if (previous.current !== city) {
      previous.current = city
      reset()
    }
  }, [city])
  if (owner && ctx.role !== 'owner')
    return (
      <section className="ep-places">
        <h3>Venue owner preview</h3>
        <button className="ep-main" onClick={() => ctx.setRole('owner')}>
          Switch to venue owner
        </button>
      </section>
    )
  if (page === 'Requests' && !owner && ctx.role !== 'host')
    return (
      <section className="ep-places">
        <h3>Creator requests</h3>
        <button className="ep-main" onClick={() => ctx.setRole('host')}>
          Switch to creator
        </button>
      </section>
    )
  const listing = (s: Space) => {
    const base = spaceEstimate(s, guests || 1, hours)
    return (
      <article key={s.id} className="ep-result">
        <div className="ep-photo">
          <img
            alt=""
            src={
              '/world/' +
              (s.unit === 'hour'
                ? 'brunch'
                : s.unit === 'guest'
                  ? ['makers', 'dinner', 'cafe', 'music', 'market', 'music', 'coast'][
                      names.indexOf(s.city)
                    ] || 'flowers'
                  : s.film) +
              '.jpg'
            }
            loading="lazy"
          />
          <small>{s.paused ? 'Paused' : s.kind}</small>
        </div>
        <div className="ep-body">
          <small>
            <MapPin size={15} /> {s.district}, {s.city} &nbsp; <Users size={16} /> {s.capacity} max
          </small>
          <h3>{s.title}</h3>
          <p>{s.details}</p>
          <div className="ep-tags">
            {s.features.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
          <small>{s.week.length === 7 ? 'Open every day' : s.week.map((i) => days[i]).join(' · ')}</small>
        </div>
        <div className="ep-price">
          <b>{money(s.price, s.currency)}</b>
          <small>{per(s.unit)}</small>
          {!owner && (
            <small>
              {money(base, s.currency)} for{' '}
              {s.unit === 'guest'
                ? (guests || 1) + ' guest' + (guests > 1 ? 's' : '')
                : s.unit === 'hour'
                  ? hours + ' h'
                  : '1 ' + s.unit}
            </small>
          )}
          <button
            className="ep-main"
            onClick={() => {
              if (!owner) ctx.setRole('host')
              show(s)
            }}
          >
            {owner ? 'Edit listing' : 'Request quote'}
          </button>
          {owner ? (
            <button onClick={() => save({ ...s, paused: !s.paused })}>
              {s.paused ? 'Resume' : 'Pause'}
            </button>
          ) : (
            <button onClick={() => plan(s)}>
              Plan here <ArrowRight size={16} />
            </button>
          )}
        </div>
      </article>
    )
  }
  return (
    <section className="ep-places">
      <div className="ep-split ep-intro">
        <div>
          <div className="ep-k">{owner ? 'Venue & experience owners' : 'Local venues & experiences'}</div>
          <h1>{owner ? 'Open your doors.' : 'Find your setting.'}</h1>
        </div>
        <button className="ep-main" onClick={() => (owner ? show(blank(city, ctx.lookup)) : view(true))}>
          <Plus size={18} />
          {owner ? 'New listing' : 'List your spot'}
        </button>
      </div>
      <div className="ep-split ep-nav">
        <div>
          {[owner ? 'Listings' : 'Find a space', 'Requests'].map((t) => (
            <button key={t} aria-pressed={page === t} onClick={() => choose(t)}>
              {t}
              {t === 'Requests' && displayed.length ? ' (' + displayed.length + ')' : ''}
            </button>
          ))}
        </div>
        {page === 'Requests' ? (
          <button onClick={() => view(!owner, true)}>
            {owner ? 'View as creator' : 'View as owner'} <ArrowRight size={16} />
          </button>
        ) : owner ? (
          <button
            onClick={() => {
              if (spaces.length) ctx.setCity(spaces[0].city)
              view(false)
            }}
          >
            Browse spaces <ArrowRight size={16} />
          </button>
        ) : null}
      </div>
      {message && (
        <p className="ep-callout" role="status">
          {message}
        </p>
      )}
      {page === 'Find a space' && !owner && (
        <>
          <div className="ep-filter">
            <label>
              City
              <select value={city} onChange={(e) => ctx.setCity(e.target.value)}>
                {(ctx.cityNames || names).map((c: string) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Local date
              <input
                type="date"
                value={d}
                min={daytime(city, new Date(), (ctx.lookup || slug)(city)[3])}
                onChange={(e) => pick(e.target.value)}
              />
            </label>
            <label>
              Guests
              <input
                type="number"
                placeholder="Any"
                min="1"
                value={guests || ''}
                onChange={(e) => count(Math.max(0, Math.floor(+e.target.value)))}
              />
            </label>
            <label>
              Max total ({currency})
              <input
                type="number"
                placeholder="Any"
                min="0"
                step="any"
                value={budget}
                onChange={(e) => cost(e.target.value)}
              />
            </label>
          </div>
          <div className="ep-split">
            <div className="ep-tags">
              {['All', 'Venue', 'Experience'].map((t) => (
                <button key={t} aria-pressed={kind === t} onClick={() => category(t)}>
                  {t === 'All' ? 'All' : t + 's'}
                </button>
              ))}
            </div>
            <button onClick={reset}>Reset</button>
          </div>
          <details className="ep-more">
            <summary>
              <Search size={15} /> Search, facilities and hours <ChevronDown size={15} />
            </summary>
            <div className="ep-duo">
              <label>
                Search
                <input placeholder="Name or area" value={term} onChange={(e) => search(e.target.value)} />
              </label>
              <label>
                Hire hours
                <input
                  min={1}
                  max={24}
                  type="number"
                  value={hours}
                  onChange={(e) => duration(Math.max(1, Math.min(24, Math.floor(+e.target.value))))}
                />
              </label>
            </div>
            <div className="ep-tags">
              {amenities.map((v) => (
                <button
                  key={v}
                  aria-pressed={extras.includes(v)}
                  onClick={() => setExtras(flip(extras, v))}
                >
                  {extras.includes(v) && <Check size={14} />}
                  {v}
                </button>
              ))}
            </div>
          </details>
          <small>
            {filtered.length} matches · City imagery for illustration. Estimates use {guests || 1} guest
            {guests > 1 ? 's' : ''}, {hours} hire hour{hours > 1 ? 's' : ''} or one day, before tax and
            extras.
          </small>
          {filtered.map(listing)}
          {!filtered.length && (
            <div className="ep-empty">
              <h3>No suitable spaces yet.</h3>
              <p>Try a different date, budget or guest count in {city}.</p>
              <button onClick={reset}>Show all in {city}</button>
            </div>
          )}
        </>
      )}
      {page === 'Listings' && owner && (
        <>
          <small>Manage your rates, opening days and availability. City imagery is illustrative.</small>
          {spaces.map(listing)}
          {!spaces.length && (
            <div className="ep-empty">
              <h3>From private dinners to festival grounds.</h3>
              <p>
                Set your guest limit and price per event, day, hour or guest. Creators can request a quote
                for a specific date.
              </p>
              <button onClick={() => show(blank(city, ctx.lookup))}>Create first listing</button>
            </div>
          )}
        </>
      )}
      {page === 'Requests' && (
        <>
          <small>
            {owner
              ? 'Preview owner replies for your listings and the sample venues.'
              : 'Review owner quotes before confirming a date. Switch to the owner preview to try both sides.'}
          </small>
          {ctx.event && (
            <label className="ep-filter-event">
              <input type="checkbox" checked={eventOnly} onChange={(ev) => scope(ev.target.checked)} />
              Only {ctx.event.title}
            </label>
          )}
          {!displayed.length && (
            <div className="ep-empty">
              <h3>No requests yet.</h3>
              <button onClick={() => (owner ? view(false) : choose('Find a space'))}>Find a space</button>
            </div>
          )}
          <div className="ep-duo">
            {displayed.map((r) => (
              <RequestRow
                key={r.id}
                p={all.find((s) => s.id === r.spaceId)}
                requests={requests}
                r={r}
                change={change}
                owner={owner}
              />
            ))}
          </div>
        </>
      )}
      <dialog ref={modal} className="ep-dialog" aria-labelledby="ep-heading" onCancel={() => show(null)}>
        <div className="ep-split">
          <b id="ep-heading">{owner ? (p?.id ? 'Edit listing' : 'New listing') : 'Request a quote'}</b>
          <button aria-label="Close" onClick={() => show(null)}>
            <X size={18} />
          </button>
        </div>
        {p &&
          (owner ? (
            <SpaceForm
              ctx={ctx}
              p={p}
              save={save}
              reserved={requests.some(
                (r) => r.spaceId === p.id && !['declined', 'withdrawn'].includes(r.status),
              )}
            />
          ) : (
            <Booking
              p={p}
              ctx={ctx}
              requests={requests}
              initial={{ guests, hours, date: d }}
              save={change}
            />
          ))}
      </dialog>
    </section>
  )
}
