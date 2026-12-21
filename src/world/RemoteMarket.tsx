import type { KiaContext } from './KiaContext'
import { factor, marketBase, toMinor } from './RemoteMarketHelpers'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, LockKeyhole, RefreshCw, Store } from 'lucide-react'
import { categories, kinds } from './MarketCore'
import { names, slug } from './data'

type Row = Record<string, unknown>
type MarketContext = Pick<KiaContext, 'go' | 'city' | 'lookup' | 'cityNames' | 'setRole'> & {
  session?: { access_token: string; user?: { id: string } } | null
}
type Business = {
  id: string
  name: string
  state: string
  tier: string
  about: string
  used: number
  limit: number
  interest?: string
}
type Space = {
  id: string
  city: string
  state: string
  week: number[]
  mine: boolean
  blocked: string[]
  unavailable: string[]
  priceMinor: number
  currency: string
  unit: string
  features: string[]
  capacity: number
  district: string
  title: string
  business: string
  details: string
  kind: string
  zone: string
}
type Booking = {
  id: string
  title: string
  space: string
  guests: number
  date: string
  status: string
  amountMinor: number
  currency: string
  body: string
  quote?: { amountMinor: number; terms: string }
}
type Match = {
  eventId: string
  title: string
  city: string
  category: string
  minimumMinor: number
  currency: string
  kinds: string[]
  startsAt: string
  invited: boolean
  match: boolean
  capacity: number
}
type MarketEvent = { id: string; title: string; role?: string; currency?: string }
type Proposal = {
  kind: string
  amountMinor: number
  qty: number
  message: string
  ask: string
  due: string | number
  currency: string
}
type Offer = {
  id: string
  brand: string
  event: string
  terms: Proposal
  prior?: Proposal
  expires: number
  status: string
  deal?: {
    snapshot: { brand: string; event: string }
    listed: boolean
    supplied: boolean
    placed: boolean
    hostOK: boolean
    brandOK: boolean
    stars?: number
  }
}
type MarketView = {
  mine: Business[]
  eligible: Business[]
  brand?: Business
  spaces?: Space[]
  requests?: Booking[]
  matches?: Match[]
  watches?: { id: string; city: string; category: string; minimumSize: number }[]
  events?: MarketEvent[]
  owned?: MarketEvent[]
  offers?: Offer[]
  brands?: Pick<Business, 'id' | 'name'>[]
  queue?: Record<string, { id: string; title?: string; name?: string; rules?: Row }[]>
}
type Save = (path: string, body: Row) => void
type Props = { ctx: MarketContext }
const tabs = ['Businesses', 'Spaces', 'Requests', 'Find events', 'Host settings', 'Offers', 'Review']
const route = (resource: string, id: string) => resource + '/' + encodeURIComponent(id)
const info = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
const date = (d: string | number) => new Date(d).toLocaleString()
const base = marketBase(import.meta.env.VITE_EVENTS_API_URL)
const price = (amount: number, code: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(amount / factor(code))
const send =
  (f: (d: Record<string, string>, data: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    f(Object.fromEntries(data) as Record<string, string>, data)
  }
function Amount({
  currency,
  name = 'amount',
  title = 'Total value',
  min = 0,
  value,
}: {
  currency: string
  name?: string
  title?: string
  min?: number
  value?: number
}) {
  const unit = 1 / factor(currency)
  return (
    <label>
      {title} ({currency})
      <input
        name={name}
        type="number"
        required
        step={unit}
        min={min * unit}
        defaultValue={value === undefined ? undefined : value * unit}
      />
    </label>
  )
}
function Action({
  children,
  onClick,
  primary = false,
  disabled = false,
}: {
  children: React.ReactNode
  onClick: () => void
  primary?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={primary ? 'ew-primary' : 'ew-line'}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export default function RemoteMarket({ ctx }: Props) {
  if (!base || !ctx.session?.access_token || !ctx.session.user?.id)
    return (
      <section className="ew-shell ew-pad ew-stack">
        <p className="ew-kicker">
          <LockKeyhole size={16} /> Partner services
        </p>
        <h2>{base ? 'Sign in to manage partnerships.' : 'Partner services are offline.'}</h2>
        <p>
          {base
            ? 'Use your verified account. The service checks access for each page and agreement.'
            : 'Try the browser preview for venue quotes, brand pages and sponsorship offers. No submission leaves this device.'}
        </p>
        <div className="ew-row wrap">
          {base ? (
            <Action primary onClick={() => ctx.go('/signin')}>
              Sign in
            </Action>
          ) : (
            <>
              <Action
                primary
                onClick={() => {
                  ctx.setRole('brand')
                  ctx.go('/world/brands')
                }}
              >
                Explore sponsorships <ArrowRight size={17} />
              </Action>
              <Action onClick={() => ctx.go('/world/venues')}>Explore spaces</Action>
            </>
          )}
          <Action onClick={() => ctx.go('/world/guide')}>Read guide</Action>
        </div>
      </section>
    )
  return <Connected ctx={ctx} key={ctx.session.user.id} />
}
function Connected({ ctx }: Props) {
  const token = ctx.session.access_token
  const [tab, pick] = useState('Businesses'),
    [chosen, choose] = useState(''),
    [version, reload] = useState(0)
  const [view, set] = useState<MarketView>(),
    [error, fail] = useState(''),
    [message, note] = useState(''),
    [busy, wait] = useState(false)
  const sending = useRef(false)
  const api = useCallback(
    async (path: string, body?: Row) => {
      const res = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        mode: 'cors',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + token,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      })
      const data = await res.json().catch((): null => null)
      if (res.status === 401) throw Error('Sign in again with your verified account.')
      if (!res.ok || !data) throw Error(data?.error || 'Partner services are unavailable.')
      return data
    },
    [token],
  )
  useEffect(() => {
    let current = true
    async function load() {
      set(undefined)
      fail('')
      try {
        const mine: Business[] = await api('market/mine')
        const eligible = mine.filter((v) => v.state === 'verified')
        const brand = eligible.find((v) => v.id === chosen) || eligible[0]
        const data: MarketView = { mine, eligible, brand }
        if (['Spaces', 'Requests'].includes(tab)) data.spaces = await api('market/venues')
        if (tab === 'Requests') data.requests = await api('market/requests')
        if (tab === 'Find events' && brand) {
          data.matches = await api(route('market/discovery', brand.id))
          data.watches = await api(route('market/watches', brand.id))
        }
        if (['Host settings', 'Offers'].includes(tab)) {
          const [user, catalog] = await Promise.all([api('me/account'), api('events')])
          data.owned = user.events.filter((e: MarketEvent) => e.role === 'owner')
          data.events = catalog.events
        }
        if (tab === 'Offers') {
          data.offers = await api('market/offers')
          data.brands = await api('market/brands')
        }
        if (tab === 'Review') data.queue = await api('market/queue')
        if (current) set(data)
      } catch (err) {
        if (current) fail(err instanceof TypeError ? 'Unable to reach the server.' : (err as Error).message)
      }
    }
    void load()
    return () => {
      current = false
    }
  }, [api, tab, chosen, version])
  const refresh = () => {
    set(undefined)
    reload((n) => n + 1)
  }
  const save: Save = async (path, body) => {
    if (sending.current) return
    sending.current = true
    wait(true)
    fail('')
    note('')
    try {
      const result = await api('market/' + path, body)
      note(
        result.newInvitations !== undefined
          ? result.newInvitations + ' new invitations recorded.'
          : body.action === 'interest'
            ? 'Plan interest saved. No subscription was started.'
            : 'Saved by the partner service.',
      )
      refresh()
    } catch (err) {
      fail(
        err instanceof TypeError || (err as Error).name === 'TimeoutError'
          ? 'Connection interrupted. Refresh before retrying.'
          : (err as Error).message,
      )
    } finally {
      wait(false)
      sending.current = false
    }
  }
  const action = (resource: string, id: string, name: string, more: Row = {}) =>
    save(route(resource, id), { action: name, ...more })
  return (
    <div className="ew-shell ew-pad ew-stack" style={{ overflowWrap: 'anywhere' }}>
      <div className="ew-row wrap">
        <div>
          <p className="ew-kicker">
            <Store size={16} /> Connected workspace
          </p>
          <h2>Partnerships</h2>
        </div>
        <Action
          disabled={busy}
          onClick={() => {
            note('')
            refresh()
          }}
        >
          <RefreshCw size={15} /> Refresh
        </Action>
      </div>
      <small>
        Changes go to your account. Only approved pages and events can receive offers. Billing is off.
      </small>
      <nav className="ew-row wrap" aria-label="Partner services">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? 'ew-primary' : 'ew-line'}
            aria-pressed={tab === t}
            disabled={busy}
            onClick={() => {
              if (t !== tab) {
                pick(t)
                note('')
                set(undefined)
              }
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {!error && !view && <p>Loading your account…</p>}
      {view && (
        <fieldset
          key={tab + version}
          disabled={busy}
          className="ew-stack"
          style={{ padding: 0, margin: 0, border: 0 }}
        >
          {tab === 'Businesses' && (
            <div className="ew-duo">
              <form
                className="ew-form ew-panel"
                onSubmit={send((d) =>
                  save('brands', { ...d, cities: info(d.cities), products: info(d.products) }),
                )}
              >
                <h3>Brand page</h3>
                <label>
                  Business name
                  <input required name="name" maxLength={64} />
                </label>
                <label>
                  About
                  <textarea required name="about" maxLength={400} />
                </label>
                <label>
                  Category
                  <select name="category">
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Cities, comma separated
                  <input required name="cities" defaultValue={ctx.city} />
                </label>
                <label>
                  Products and services
                  <input name="products" placeholder="Comma separated" />
                </label>
                <label>
                  Website, optional
                  <input type="url" name="link" placeholder="https://" />
                </label>
                <button className="ew-primary">Save private draft</button>
              </form>
              <div className="ew-stack">
                {!view.mine.length && (
                  <p>Save a draft, then request business verification before making offers.</p>
                )}
                {view.mine.map((p) => (
                  <article className="ew-panel ew-stack" key={p.id}>
                    <h3>{p.name}</h3>
                    <b>
                      {p.state} · {p.tier}
                    </b>
                    <p>{p.about}</p>
                    <small>
                      {p.used} of {p.limit} offers this month
                    </small>
                    {['draft', 'rejected'].includes(p.state) && (
                      <Action primary onClick={() => action('brands', p.id, 'submit')}>
                        Submit for review
                      </Action>
                    )}
                    <form
                      className="ew-form"
                      onSubmit={send((d) => action('brands', p.id, 'interest', { tier: d.tier }))}
                    >
                      <label>
                        Plan interest
                        <select name="tier" defaultValue={p.interest || 'none'}>
                          <option value="none">None</option>
                          <option value="partner">Partner</option>
                          <option value="agency">Agency</option>
                        </select>
                      </label>
                      <button className="ew-line">Save interest</button>
                    </form>
                  </article>
                ))}
              </div>
            </div>
          )}
          {tab === 'Spaces' && <Spaces view={view} ctx={ctx} save={save} />}
          {tab === 'Requests' && (
            <div className="ew-stack">
              {!view.requests.length && <p>No quotes yet. Find a venue under Spaces.</p>}
              {view.requests.map((q) => {
                const mine = view.spaces.some((s) => s.id === q.space && s.mine)
                return (
                  <article key={q.id} className="ew-stack ew-panel">
                    <h3>{q.title}</h3>
                    <b>
                      {q.date} · {q.guests} guests · {q.status}
                    </b>
                    <p>{q.body}</p>
                    <p>Estimate {price(q.amountMinor, q.currency)}</p>
                    {q.quote && (
                      <p>
                        Quote {price(q.quote.amountMinor, q.currency)} · {q.quote.terms}
                      </p>
                    )}
                    {mine && q.status === 'requested' && (
                      <form
                        className="ew-form"
                        onSubmit={send((d) =>
                          action('requests', q.id, 'quote', {
                            amountMinor: toMinor(d.amount, q.currency),
                            terms: d.terms,
                          }),
                        )}
                      >
                        <Amount title="Full quote" currency={q.currency} value={q.amountMinor} />
                        <label>
                          Terms
                          <input required maxLength={480} name="terms" />
                        </label>
                        <button className="ew-primary">Send quote</button>
                      </form>
                    )}
                    {!mine && q.status === 'quoted' && (
                      <Action
                        primary
                        onClick={() => {
                          if (confirm('Confirm this quote and reserve the full date?'))
                            action('requests', q.id, 'confirm', { amountMinor: q.quote.amountMinor })
                        }}
                      >
                        Accept quote and reserve date
                      </Action>
                    )}
                    {['requested', 'quoted'].includes(q.status) && (
                      <Action onClick={() => action('requests', q.id, mine ? 'decline' : 'withdraw')}>
                        {mine ? 'Decline' : 'Withdraw'}
                      </Action>
                    )}
                  </article>
                )
              })}
            </div>
          )}
          {tab === 'Find events' &&
            (!view.brand ? (
              <p>Submit a business for verification under Businesses to see eligible events.</p>
            ) : (
              <>
                <label className="ew-form">
                  Representing
                  <select
                    value={view.brand.id}
                    onChange={(e) => {
                      choose(e.target.value)
                      set(undefined)
                      note('')
                    }}
                  >
                    {view.eligible.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Discover view={view} save={save} city={ctx.city} />
              </>
            ))}
          {tab === 'Host settings' && (
            <>
              <p>
                Only public events with an independent adult-audience review qualify. Saving changes sends
                the settings back for review.
              </p>
              <div className="ew-row wrap">
                <Action onClick={() => save('pause', { paused: true })}>Pause new offers</Action>
                <Action onClick={() => save('pause', { paused: false })}>Resume eligible events</Action>
              </div>
              {!view.owned.length && <Action onClick={() => ctx.go('/world/engine')}>Manage events</Action>}
              {view.owned.map((e) => {
                const currency = view.events.find((x) => x.id === e.id)?.currency
                return currency ? (
                  <form
                    key={e.id}
                    className="ew-panel ew-form"
                    onSubmit={send((d, data) => {
                      if (confirm('Replace this event’s sponsor preferences and submit them for review?'))
                        save(route('preferences', e.id), {
                          category: d.category,
                          adultsOnly: !!d.adultsOnly,
                          open: !!d.open,
                          kinds: data.getAll('kind'),
                          blocked: data.getAll('block'),
                          minimumMinor: toMinor(d.amount, currency),
                        })
                    })}
                  >
                    <h3>{e.title}</h3>
                    <label>
                      Event category
                      <input required maxLength={50} name="category" />
                    </label>
                    <Amount currency={currency} title="Minimum value" value={0} />
                    <b>Accept these offers</b>
                    <div className="ew-row wrap">
                      {kinds.map((k) => (
                        <label key={k} className="ew-row">
                          <input type="checkbox" name="kind" value={k} />
                          {k}
                        </label>
                      ))}
                    </div>
                    <b>Block these categories</b>
                    <div className="ew-row wrap">
                      {categories.map((c) => (
                        <label className="ew-row" key={c}>
                          <input type="checkbox" name="block" value={c} />
                          {c}
                        </label>
                      ))}
                    </div>
                    <label className="ew-row">
                      <input type="checkbox" name="adultsOnly" />
                      This event is restricted to adults
                    </label>
                    <label className="ew-row">
                      <input type="checkbox" name="open" />
                      Allow offers from verified brands
                    </label>
                    <button className="ew-primary">Replace preferences</button>
                    <Action onClick={() => save(route('invite', e.id), {})}>Invite eligible brands</Action>
                  </form>
                ) : null
              })}
            </>
          )}
          {tab === 'Offers' && <Offers view={view} save={save} />}
          {tab === 'Review' && (
            <>
              <p>
                Independent reviewers only. Verify identity, authority and age restrictions outside this
                page before approval.
              </p>
              {Object.entries({ brands: 'brands', venues: 'venues', policies: 'preferences' }).map(
                ([list, path]) => (
                  <section className="ew-stack" key={list}>
                    <h3>{list}</h3>
                    {!view.queue[list].length && <p>Nothing waiting.</p>}
                    {view.queue[list].map((v) => (
                      <article className="ew-panel ew-stack" key={v.id}>
                        <b>{v.title || v.name}</b>
                        <small>Review ID · {v.id}</small>
                        {Object.entries(v.rules || v)
                          .filter(([k]) => !['title', 'name', 'id'].includes(k))
                          .map(([k, val]) => (
                            <p key={k}>
                              {k} · {Array.isArray(val) ? val.join(', ') : String(val)}
                            </p>
                          ))}
                        <div className="ew-row wrap">
                          {[true, false].map((approve) => (
                            <Action
                              key={String(approve)}
                              onClick={() => {
                                if (confirm((approve ? 'Approve ' : 'Reject ') + (v.title || v.name) + '?'))
                                  action(path, v.id, 'review', { approve })
                              }}
                            >
                              {approve ? 'Approve' : 'Reject'}
                            </Action>
                          ))}
                        </div>
                      </article>
                    ))}
                  </section>
                ),
              )}
            </>
          )}
        </fieldset>
      )}
    </div>
  )
}
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function Spaces({ view, ctx, save }: { view: MarketView; ctx: MarketContext; save: Save }) {
  const [city, select] = useState<string>((ctx.lookup || slug)(ctx.city)[0])
  const [, , currency, zone] = (ctx.lookup || slug)(city)
  const [area, filter] = useState<string>('')
  const rows = view.spaces.filter((s) => !area || s.city === area)
  return (
    <div className="ew-duo">
      <form
        className="ew-panel ew-form"
        onSubmit={send((d, data) => {
          const week = data.getAll('week').map(Number)
          if (!week.length) {
            alert('Choose at least one day.')
            return
          }
          save('venues', {
            ...d,
            city,
            zone,
            currency,
            priceMinor: toMinor(d.amount, currency),
            capacity: +d.capacity,
            week,
            blocked: info(d.blocked),
            features: info(d.features),
          })
        })}
      >
        <h3>List a space or experience</h3>
        <label>
          Name
          <input name="title" maxLength={128} required />
        </label>
        <label>
          Business
          <input name="business" maxLength={128} required />
        </label>
        <label>
          Type
          <select name="kind">
            <option>Venue</option>
            <option>Experience</option>
          </select>
        </label>
        <label>
          City
          <select value={city} onChange={(e) => select(e.target.value)}>
            {(ctx.cityNames || names).map((n: string) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          District
          <input name="district" maxLength={128} required />
        </label>
        <label>
          Details
          <textarea name="details" required maxLength={500} />
        </label>
        <label>
          Features
          <input name="features" placeholder="Stage, wheelchair access" />
        </label>
        <label>
          Guest capacity
          <input type="number" name="capacity" required min={1} max={1000000} />
        </label>
        <Amount title="Rate" currency={currency} key={currency} />
        <label>
          Per
          <select name="unit">
            {['hour', 'day', 'guest', 'event'].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
        <b>Available days · {zone}</b>
        <div className="ew-row wrap">
          {days.map((n, i) => (
            <label key={n} className="ew-row">
              <input type="checkbox" defaultChecked value={i} name="week" />
              {n}
            </label>
          ))}
        </div>
        <label>
          Closed dates
          <input name="blocked" placeholder="YYYY-MM-DD, YYYY-MM-DD" />
        </label>
        <button className="ew-primary">Save private listing</button>
      </form>
      <section className="ew-stack">
        <h3>Available spaces and my listings</h3>
        <label className="ew-form">
          City
          <select value={area} onChange={(e) => filter(e.target.value)}>
            <option value="">All cities</option>
            {Array.from(new Set<string>(view.spaces.map((s) => s.city))).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {!rows.length && <p>No spaces here yet.</p>}
        {rows.map((s) => {
          const action = (
            { draft: 'submit', rejected: 'submit', published: 'pause', paused: 'resume' } as Record<
              string,
              string
            >
          )[s.state]
          const closed = [...s.blocked, ...s.unavailable]
          return (
            <article className="ew-panel ew-stack" key={s.id}>
              <b>
                {s.kind} · {s.city} · {s.district}
              </b>
              <h3>{s.title}</h3>
              <p>
                {s.business} · {s.details}
              </p>
              <p>
                {price(s.priceMinor, s.currency)} per {s.unit} · Up to {s.capacity} guests
              </p>
              <small>{s.features.join(' · ')}</small>
              <small>{s.week.map((i: number) => days[i]).join(' · ')}</small>
              {!!closed.length && <small>Unavailable on {closed.join(', ')}</small>}
              {s.mine ? (
                <>
                  <b>My listing · {s.state}</b>
                  {action && (
                    <Action onClick={() => save(route('venues', s.id), { action })}>
                      {action === 'submit'
                        ? 'Submit for review'
                        : action === 'pause'
                          ? 'Pause listing'
                          : 'Resume listing'}
                    </Action>
                  )}
                </>
              ) : (
                <form
                  className="ew-form"
                  onSubmit={send((d) =>
                    save('requests', {
                      spaceId: s.id,
                      date: d.date,
                      guests: +d.guests,
                      hours: +d.hours || 1,
                      body: d.body,
                    }),
                  )}
                >
                  <label>
                    Local date · {s.zone}
                    <input type="date" name="date" required />
                  </label>
                  <label>
                    Guests
                    <input type="number" name="guests" required min={1} max={s.capacity} />
                  </label>
                  {s.unit === 'hour' && (
                    <label>
                      Hours
                      <input type="number" required name="hours" min={1} max={24} />
                    </label>
                  )}
                  <label>
                    Event needs
                    <textarea name="body" maxLength={420} required />
                  </label>
                  <small>
                    A quote reserves the date only after you accept it. Each booking holds the whole day.
                  </small>
                  <button className="ew-primary">Request a quote</button>
                </form>
              )}
            </article>
          )
        })}
      </section>
    </div>
  )
}
function Discover({ view, city, save }: { view: MarketView; city: string; save: Save }) {
  const [area, select] = useState<string>(city || '')
  const { brand, matches, watches } = view
  const list = matches.filter((e) => e.city.toLowerCase().includes(area.trim().toLowerCase()))
  const path = route('watches', brand.id)
  return (
    <div className="ew-stack">
      <div className="ew-duo">
        <form
          className="ew-form ew-panel"
          onSubmit={send((d) =>
            save(path, { city: area.trim(), minimumSize: +d.minimumSize || 0, category: d.category }),
          )}
        >
          <h3>Search by city</h3>
          <label>
            City
            <input
              required
              maxLength={80}
              value={area}
              onChange={(e) => select(e.target.value)}
              placeholder="Enter a city"
            />
          </label>
          <Action onClick={() => select('')}>Show all cities</Action>
          <label>
            Watch category, optional
            <input name="category" maxLength={50} />
          </label>
          <label>
            Minimum audience to watch
            <input type="number" min={0} name="minimumSize" />
          </label>
          <button className="ew-primary">Watch this city</button>
        </form>
        <div className="ew-panel ew-stack">
          <h3>Watching</h3>
          <p>New matches appear here when you refresh. Use the full city name when saving.</p>
          {watches.map((w) => (
            <div className="ew-row wrap" key={w.id}>
              {w.city} · {w.category || 'All categories'} · {w.minimumSize}+{' '}
              <Action onClick={() => save(path, { action: 'remove', watch: w.id })}>Remove</Action>
            </div>
          ))}
          <b>
            {brand.used} of {brand.limit} offers used this month
          </b>
          <small>Cash and mixed offers allow discussion only. Funding is off.</small>
        </div>
      </div>
      {!list.length && <p>No eligible events in this area yet.</p>}
      {list.map((e) => (
        <article key={e.eventId} className="ew-stack ew-panel">
          <b>
            {e.invited ? 'Invited · ' : e.match ? 'Watch match · ' : ''}
            {e.city} · {e.category} · {e.capacity} capacity
          </b>
          <h3>{e.title}</h3>
          <p>
            {date(e.startsAt)} · Minimum offer {price(e.minimumMinor, e.currency)}
          </p>
          <details>
            <summary>Propose a partnership</summary>
            <form
              className="ew-form"
              onSubmit={send((d) => {
                const due = new Date(d.due),
                  expires = new Date(d.expiresAt)
                if (+expires <= Date.now() || +expires > +due || +due > Date.parse(e.startsAt)) {
                  alert('Choose a future expiry, then delivery by the event start.')
                  return
                }
                if (confirm('Send this proposal as ' + brand.name + '? This uses one monthly offer.'))
                  save('offers', {
                    brandId: brand.id,
                    eventId: e.eventId,
                    kind: d.kind,
                    qty: +d.qty,
                    amountMinor: toMinor(d.amount, e.currency),
                    ask: d.ask,
                    message: d.message,
                    due: due.toISOString(),
                    expiresAt: expires.toISOString(),
                  })
              })}
            >
              <label>
                Type
                <select name="kind">
                  {e.kinds.map((k: string) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <Terms currency={e.currency} min={Math.max(1, e.minimumMinor)} />
              <small>
                All times here use your device time zone. The offer must expire before delivery.
              </small>
              <label>
                Expires
                <input required name="expiresAt" type="datetime-local" />
              </label>
              <label>
                Deliver by event start
                <input required name="due" type="datetime-local" />
              </label>
              <button disabled={brand.used >= brand.limit} className="ew-primary">
                Send offer
              </button>
            </form>
          </details>
        </article>
      ))}
    </div>
  )
}
function Terms({ currency, min = 1, t = {} }: { currency: string; min?: number; t?: Partial<Proposal> }) {
  return (
    <>
      <Amount currency={currency} min={min} value={t.amountMinor} />
      <label>
        Quantity
        <input name="qty" type="number" required min={1} max={10000000} defaultValue={t.qty || 1} />
      </label>
      <label>
        Brand provides
        <textarea name="message" required maxLength={500} defaultValue={t.message} />
      </label>
      <label>
        Host provides
        <textarea name="ask" required maxLength={240} defaultValue={t.ask} />
      </label>
    </>
  )
}
function Offers({ view, save }: { view: MarketView; save: Save }) {
  return (
    <div className="ew-stack">
      {!view.offers.length && <p>No proposals yet. Open Host settings or Find events to get started.</p>}
      {view.offers.map((o) => {
        const owner = view.owned.find((x) => x.id === o.event),
          event = owner || view.events.find((x) => x.id === o.event)
        const brand = view.brands.find((x) => x.id === o.brand)
        const d = o.deal,
          t = o.terms
        const respond = owner ? o.status === 'sent' : o.status === 'countered'
        const locked = ['Cash', 'Mixed'].includes(t.kind)
        const act = (action: string, fields: Row = {}) => save(route('offers', o.id), { action, ...fields })
        return (
          <article key={o.id} className="ew-panel ew-stack">
            <b>
              {owner ? 'Host' : 'Brand'} · {o.status}
            </b>
            <h3>
              {d?.snapshot.brand || brand?.name || 'Unavailable brand'} ×{' '}
              {d?.snapshot.event || event?.title || o.event}
            </h3>
            <p>
              {t.kind} · {t.qty} units · {price(t.amountMinor, t.currency)} total
            </p>
            <p>Brand provides {t.message}</p>
            <p>Host provides {t.ask}</p>
            <small>
              Due {date(t.due)} · Offer expiry {date(o.expires)}
            </small>
            {o.prior && (
              <details>
                <summary>Original proposal</summary>
                <p>
                  {o.prior.qty} units · {price(o.prior.amountMinor, t.currency)} · {o.prior.message} ·{' '}
                  {o.prior.ask}
                </p>
              </details>
            )}
            {respond && (
              <>
                <div className="ew-row wrap">
                  {locked ? (
                    <small>Funding unavailable. This proposal cannot be accepted.</small>
                  ) : (
                    <Action
                      primary
                      onClick={() => {
                        if (confirm('Accept these terms? They will be frozen in the agreement.'))
                          act('accept')
                      }}
                    >
                      Accept terms
                    </Action>
                  )}
                  <Action
                    onClick={() => {
                      if (confirm('Decline this proposal?')) act('decline')
                    }}
                  >
                    Decline
                  </Action>
                </div>
                {owner && (
                  <details>
                    <summary>Counteroffer</summary>
                    <form
                      className="ew-form"
                      onSubmit={send((x) =>
                        act('counter', {
                          ...t,
                          qty: +x.qty,
                          amountMinor: toMinor(x.amount, t.currency),
                          message: x.message,
                          ask: x.ask,
                        }),
                      )}
                    >
                      <Terms currency={t.currency} t={t} />
                      <small>Expiration and delivery dates stay the same.</small>
                      <button className="ew-primary">Send counteroffer</button>
                    </form>
                  </details>
                )}
              </>
            )}
            {!owner && o.status === 'sent' && (
              <Action
                onClick={() => {
                  if (confirm('Withdraw this proposal?')) act('withdraw')
                }}
              >
                Withdraw
              </Action>
            )}
            {d && (
              <>
                <b>{d.listed ? 'Sponsored · placement enabled' : 'Private agreement'}</b>
                {owner && (
                  <Action
                    onClick={() => {
                      if (d.listed || confirm('Show this brand as Sponsored to eligible attendees?'))
                        act('list', { listed: !d.listed })
                    }}
                  >
                    {d.listed ? 'Hide placement' : 'Approve Sponsored placement'}
                  </Action>
                )}
                <p>
                  Brand {d.supplied ? 'delivered' : 'pending'} · Host {d.placed ? 'delivered' : 'pending'}
                </p>
                {o.status === 'accepted' &&
                  (!(owner ? d.placed : d.supplied) ? (
                    <Action
                      onClick={() => {
                        if (confirm('Have you completed your part of this agreement?')) act('deliver')
                      }}
                    >
                      Mark my work delivered
                    </Action>
                  ) : d.supplied && d.placed && !(owner ? d.hostOK : d.brandOK) ? (
                    <Action
                      onClick={() => {
                        if (confirm('Confirm both parties have fulfilled this agreement?')) act('confirm')
                      }}
                    >
                      Confirm fulfillment after event starts
                    </Action>
                  ) : (
                    <small>Waiting for the other party.</small>
                  ))}
                {d.stars ? (
                  <p>{d.stars} of 5 stars</p>
                ) : (
                  owner &&
                  o.status === 'completed' && (
                    <form className="ew-form" onSubmit={send((x) => act('rate', { stars: +x.stars }))}>
                      <label>
                        Partner rating
                        <select name="stars" required defaultValue="">
                          <option value="">Choose stars</option>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <button className="ew-primary">Save rating</button>
                    </form>
                  )
                )}
              </>
            )}
          </article>
        )
      })}
    </div>
  )
}
