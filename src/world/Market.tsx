import type { KiaContext } from './KiaContext'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  Search,
  ShieldCheck,
  X,
  Bell,
  ArrowRight,
  Store,
} from 'lucide-react'
import {
  active,
  marketDate,
  blocked,
  categories,
  day,
  eligible,
  finalize,
  funded,
  future,
  initial,
  kinds,
  limit,
  matches,
  prefs,
  status,
  terms,
  used,
  validate,
  verified,
} from './MarketCore'
import type { Identity, Listing, MarketState, Offer, Terms, Filter, Preference } from './MarketCore'
import './market.css'

const demo: Identity[] = [
  {
    id: 'dawn',
    name: 'Dawn Orchard',
    category: 'Food & drink',
    about: 'Fresh juice for early starts and late finishes. Our pop-up bar travels to community events.',
    products: 'Juice bar, fruit boxes, samples',
    cities: 'Global sample team',
    link: '',
  },
  {
    id: 'studio',
    name: 'Studio Ochre',
    category: 'Culture',
    about: 'We bring a portrait booth and a small crew to concerts and festivals.',
    products: 'Film and photography',
    cities: 'Agency portfolio',
    link: '',
    agency: true,
  },
  {
    id: 'pace',
    name: 'Outside Club',
    category: 'Sport',
    about: 'A running label supporting new local crews on their first race day.',
    products: 'Kit and training sessions',
    cities: 'Agency portfolio',
    link: '',
    agency: true,
  },
]
const money = (v: number, c: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency: c || 'USD', maximumFractionDigits: 2 }).format(
    v,
  )
const date = (s: string) =>
  new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
const dateOptions = (s: string) => s?.slice(0, 10) || day()
const key = () => crypto.randomUUID()
const toggle = (a: string[], s: string) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s])
const fresh = (city = ''): Filter => ({
  city,
  category: '',
  size: 0,
  until: '',
  from: '',
  search: '',
  price: '',
})
const newBrand = (city: string, agency: boolean): Identity => ({
  id: key(),
  name: '',
  cities: city,
  link: '',
  about: '',
  category: 'Other',
  products: '',
  agency,
})
const emptyTerms = (e: Listing, p: Preference): Terms => ({
  kind: p.kinds[0] || 'Product',
  amount: Math.max(p.minimum, 0),
  qty: 1,
  message: '',
  ask: '',
  expires: [day(Date.now() + 7 * 86400000), dateOptions(e.date)].sort()[0],
  due: dateOptions(e.date),
})
const validUrl = (s: string) => /^https:\/\/[^\s/]+/i.test(s)
function Mark({ p }: { p: Identity }) {
  return (
    <div className="em-row">
      <span className="em-mark">
        {p.logo && validUrl(p.logo) ? (
          <img alt="" referrerPolicy="no-referrer" src={p.logo} />
        ) : (
          p.name.slice(0, 1)
        )}
      </span>
      <span>
        <b>{p.name}</b>
        <small>
          {verified(p.id) ? (
            <>
              <ShieldCheck size={14} /> Verified sample
            </>
          ) : p.review ? (
            'Review request saved locally'
          ) : (
            'Draft page'
          )}
        </small>
      </span>
    </div>
  )
}
function Proof({ p, m }: { p: Identity; m: MarketState }) {
  const completed = m.offers.filter((o) => o.profile.id === p.id && o.status === 'completed')
  const rated = completed.filter((o) => o.stars)
  return (
    <div className="em-proof">
      <Mark p={p} />
      <p>{p.about}</p>
      <p>
        {p.category} · {p.cities}
      </p>
      <b>{p.products}</b>
      {validUrl(p.link) && (
        <a target="_blank" href={p.link} rel="noreferrer">
          Website <ArrowUpRight size={14} />
        </a>
      )}
      <div className="em-line">
        {completed.length} completed {completed.length === 1 ? 'partnership' : 'partnerships'} ·{' '}
        {rated.length
          ? (rated.reduce((n, o) => n + Number(o.stars), 0) / rated.length).toFixed(1) + ' / 5'
          : 'No ratings yet'}
      </div>
      {completed.map((o) => (
        <small key={o.id}>
          {o.eventTitle} · {o.kind}
        </small>
      ))}
    </div>
  )
}
export function Sponsored({ ctx, eventId }: { ctx: { store: { market?: MarketState } }; eventId: string }) {
  const approved: Offer[] = (ctx.store?.market?.offers || []).filter(
    (o: Offer) => o.eventId === eventId && o.listed && active(o) && verified(o.profile.id) && funded(o),
  )
  return approved.length ? (
    <aside className="em-sponsored" aria-label="Sponsored partners">
      {approved.map((o) => (
        <div key={o.id}>
          <strong>Sponsored</strong> {o.brandName} · {o.kind}
        </div>
      ))}
    </aside>
  ) : null
}
function Rules({ e, m, onSave }: { e: Listing; m: MarketState; onSave: (p: Preference) => void }) {
  const [p, set] = useState<Preference>(prefs(m, e))
  return (
    <form
      className="em-form"
      onSubmit={(a) => {
        a.preventDefault()
        onSave(p)
      }}
    >
      <h3>{e.title}</h3>
      <label className="em-check">
        <input
          type="checkbox"
          checked={p.enabled}
          onChange={(a) => set({ ...p, enabled: a.target.checked })}
        />
        Accept offers for this event
      </label>
      <label>
        Minimum value ({e.currency})
        <input
          type="number"
          min={0}
          step=".01"
          required
          value={p.minimum}
          onChange={(a) => set({ ...p, minimum: a.target.valueAsNumber || 0 })}
        />
      </label>
      <fieldset>
        <legend>Accepted offers</legend>
        {kinds.map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={p.kinds.includes(k)}
            onClick={() => set({ ...p, kinds: toggle(p.kinds, k) })}
          >
            {k}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Blocked brand categories</legend>
        {categories.map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={p.blocked.includes(k)}
            onClick={() => set({ ...p, blocked: toggle(p.blocked, k) })}
          >
            {k}
          </button>
        ))}
      </fieldset>
      <small>Pausing stops new offers and negotiations. Existing accepted terms stay in place.</small>
      <button className="em-primary">Save preferences</button>
    </form>
  )
}
function Builder({
  e,
  p,
  m,
  existing,
  onSave,
}: {
  e: Listing
  p: Identity
  m: MarketState
  existing?: Offer
  onSave: (t: Terms) => void
}) {
  const r = prefs(m, e),
    [t, set] = useState<Terms>(existing ? terms(existing) : emptyTerms(e, r)),
    [error, warn] = useState('')
  const val = (k: keyof Terms, v: string | number) => {
    set({ ...t, [k]: v })
    warn('')
  }
  return (
    <form
      className="em-form"
      onSubmit={(a) => {
        a.preventDefault()
        const problem = validate(m, e, p, t, existing)
        if (problem) warn(problem)
        else onSave(t)
      }}
    >
      <h3>{e.title}</h3>
      <small>
        {e.city} · {marketDate(e, true)} · {e.capacity} capacity
      </small>
      <label>
        Offer type
        <select value={t.kind} disabled={!!existing} onChange={(a) => val('kind', a.target.value)}>
          {r.kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <div className="em-fields">
        <label>
          Full value ({e.currency})
          <input
            required
            value={t.amount || ''}
            min={Math.max(0.01, r.minimum)}
            max={99999999999}
            step=".01"
            type="number"
            onChange={(a) => val('amount', +a.target.value)}
          />
        </label>
        <label>
          Quantity
          <input
            required
            type="number"
            value={t.qty || ''}
            min={1}
            max={100000000}
            onChange={(a) => val('qty', +a.target.value)}
          />
        </label>
      </div>
      {r.minimum > 0 && <small>Host minimum {money(r.minimum, e.currency)}</small>}
      <label>
        {existing ? 'Terms for the brand' : 'What you’ll provide'}
        <textarea
          placeholder="100 cold-pressed juices at the finish line"
          required
          maxLength={420}
          value={t.message}
          onChange={(a) => val('message', a.target.value)}
        />
      </label>
      <label>
        What the host provides
        <input
          placeholder="A booth and a credit on the flyer"
          value={t.ask}
          required
          maxLength={180}
          onChange={(a) => val('ask', a.target.value)}
        />
      </label>
      <div className="em-fields">
        <label>
          Expires (UTC)
          <input
            type="date"
            required
            min={day()}
            max={dateOptions(e.date)}
            disabled={!!existing}
            value={t.expires}
            onChange={(a) => val('expires', a.target.value)}
          />
        </label>
        <label>
          Delivery by
          <input
            type="date"
            required
            min={t.expires}
            max={dateOptions(e.date)}
            value={t.due}
            onChange={(a) => val('due', a.target.value)}
          />
        </label>
      </div>
      {!funded(t) && (
        <p>
          Cash and mixed proposals can be discussed. Acceptance needs a connected payment service and agreed
          fees.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="em-primary">
        {existing ? 'Send counter in preview' : 'Send preview offer'} <ArrowRight size={17} />
      </button>
    </form>
  )
}
function Editor({ p, save }: { p: Identity; save: (b: Identity) => void }) {
  const [d, set] = useState(p)
  return (
    <form
      className="em-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (d.name.trim() && d.about.trim() && d.cities.trim()) save({ ...d, name: d.name.trim() })
      }}
    >
      <p>
        This page belongs to your {p.agency ? 'client' : 'business'}. Preview it here before requesting a
        review.
      </p>
      <label>
        Business name
        <input
          required
          maxLength={60}
          pattern=".*\S.*"
          value={d.name}
          onChange={(e) => set({ ...d, name: e.target.value })}
        />
      </label>
      <label>
        Category
        <select value={d.category} onChange={(e) => set({ ...d, category: e.target.value })}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        About
        <textarea
          required
          maxLength={340}
          value={d.about}
          onChange={(e) => set({ ...d, about: e.target.value })}
        />
      </label>
      <label>
        Products or services
        <input
          required
          maxLength={140}
          value={d.products}
          onChange={(e) => set({ ...d, products: e.target.value })}
        />
      </label>
      <label>
        Cities served
        <input
          required
          maxLength={128}
          value={d.cities}
          onChange={(e) => set({ ...d, cities: e.target.value })}
        />
      </label>
      <label>
        Website, optional
        <input
          type="url"
          pattern="https://.+"
          placeholder="https://"
          maxLength={250}
          value={d.link}
          onChange={(e) => set({ ...d, link: e.target.value })}
        />
      </label>
      <label>
        Logo URL, optional
        <input
          type="url"
          pattern="https://.+"
          placeholder="https://"
          maxLength={250}
          value={d.logo || ''}
          onChange={(e) => set({ ...d, logo: e.target.value })}
        />
      </label>
      <button className="em-primary" disabled={!d.about.trim() || !d.cities.trim() || !d.name.trim()}>
        Save preview page
      </button>
    </form>
  )
}

function Details({
  o,
  host,
  revise,
  view,
  counter,
}: {
  o: Offer
  host: boolean
  revise: (v: Offer) => void
  view: () => void
  counter: () => void
}) {
  const s = status(o)
  const mayAnswer = (host && s === 'sent') || (!host && s === 'countered')
  return (
    <article className="em-deal">
      <div className="em-split">
        <button className="em-inline" onClick={view}>
          {o.brandName} <ArrowUpRight size={15} />
        </button>
        <small className="em-tag">{s}</small>
      </div>
      <h3>{o.eventTitle}</h3>
      <b>
        {money(o.amount, o.currency)} · {o.qty} × {o.kind}
      </b>
      <p>{o.message}</p>
      <p>
        <b>In return</b> &nbsp;{o.ask}
      </p>
      {o.previous && (
        <details>
          <summary>Original proposal</summary>
          <p>
            {money(o.previous.amount, o.currency)} · {o.previous.qty} × {o.previous.kind} ·{' '}
            {o.previous.message} · {o.previous.ask}
          </p>
        </details>
      )}
      <small>
        {active(o) ? 'Agreed ' + date(o.acceptedOn!) : 'Expiry ' + date(o.expires) + ' UTC'} · Due{' '}
        {date(o.due)}
      </small>
      {mayAnswer && (
        <div className="em-actions">
          <button
            className="em-primary"
            disabled={!funded(o)}
            onClick={() => revise({ ...o, status: 'accepted', acceptedOn: day() })}
          >
            {host ? 'Accept' : 'Accept counter'}
          </button>
          {host && <button onClick={counter}>Counter</button>}
          <button onClick={() => revise({ ...o, status: 'declined' })}>Decline</button>
        </div>
      )}
      {!funded(o) && mayAnswer && <small>Acceptance paused until cash funding is connected.</small>}
      {!host && s === 'sent' && (
        <button onClick={() => revise({ ...o, status: 'withdrawn' })}>Withdraw offer</button>
      )}
      {active(o) && (
        <div className="em-line">
          <strong>Agreed terms locked</strong>
          <label className="em-check">
            <input
              type="checkbox"
              disabled={host || !!o.delivered}
              checked={!!o.delivered}
              onChange={() => revise({ ...o, delivered: true })}
            />
            Brand supplied the offer
          </label>
          <label className="em-check">
            <input
              type="checkbox"
              disabled={!host || !!o.placed}
              checked={!!o.placed}
              onChange={() => revise({ ...o, placed: true })}
            />
            Host provided the agreed benefit
          </label>
          {host && (
            <label className="em-check">
              <input
                type="checkbox"
                checked={!!o.listed}
                onChange={() => revise({ ...o, listed: !o.listed })}
              />
              Show on event as “Sponsored”
            </label>
          )}
          {s === 'accepted' && (
            <>
              <small>
                {o.brandOK ? 'Brand confirmed. ' : ''}
                {o.hostOK ? 'Host confirmed. ' : ''}Both sides must confirm delivery.
              </small>
              <button
                className="em-primary"
                disabled={!o.delivered || !o.placed || (host ? o.hostOK : o.brandOK)}
                onClick={() => revise(finalize(o, host))}
              >
                Confirm as {host ? 'host' : 'brand'}
              </button>
            </>
          )}
          {s === 'completed' &&
            (o.stars ? (
              <p>Host rating {o.stars} / 5</p>
            ) : (
              host && (
                <div className="em-actions">
                  <b>Rate delivery</b>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-label={'Rate ' + n + ' out of 5'}
                      onClick={() => revise({ ...o, stars: n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )
            ))}
        </div>
      )}
    </article>
  )
}

export default function Market({ ctx }: { ctx: KiaContext }) {
  const host = ctx.page === 'offers',
    agency = ctx.page === 'agency'
  const m: MarketState = { ...initial, ...ctx.store.market }
  const all: Listing[] = ctx.events.filter(
    (e: Listing) => future(e) && !e.testRun && Date.parse(e.date) > Date.now(),
  )
  const [tab, choose] = useState(host ? 'Offers' : 'Discover')
  const [scope, filterOnly] = useState(() => host && !!ctx.event?.id && ctx.q?.get('id') === ctx.event.id)
  const [actor, take] = useState(agency ? 'studio' : 'dawn')
  const [f, setF] = useState(fresh(ctx.city))
  const [note, say] = useState('')
  const [modal, show] = useState<{ type: string; e?: Listing; o?: Offer; p?: Identity } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const pages = [...demo, ...Object.values(m.pages)].filter((b) => !!b.agency === agency)
  const p = pages.find((b) => b.id === actor) || pages[0]
  const offers = host
    ? scope
      ? m.offers.filter((o) => o.eventId === ctx.event.id)
      : m.offers
    : m.offers.filter((o) => o.profile.id === p.id)
  const alerts = m.watches.filter((a) => a.brandId === p.id)
  const wanted = (e: Listing) =>
    m.watches.filter((a) => matches(e, a) && demo.some((d) => d.id === a.brandId && !eligible(m, e, d)))
  const found = all
    .filter((e) => matches(e, f))
    .sort((a, b) => Number(!!blocked(m, a, p)) - Number(!!blocked(m, b, p)) || a.date.localeCompare(b.date))
  const [cadence, setCadence] = useState('On publication')
  const [channel, setChannel] = useState('Inbox')
  const tabs = host ? ['Offers', 'Preferences'] : ['Discover', 'Offers', 'Alerts', 'Brand page']
  const update = (diff: Partial<MarketState>, msg = '') => {
    ctx.update({ market: { ...m, ...diff } })
    say(msg)
    show(null)
  }
  const to = (v: string) => {
    choose(v)
    say('')
  }
  useEffect(() => {
    choose(host ? 'Offers' : 'Discover')
    take(agency ? 'studio' : 'dawn')
    show(null)
    say('')
  }, [host, agency, ctx.key])
  useEffect(() => {
    setF(fresh(ctx.city))
  }, [ctx.city])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  const change = (q: Partial<Filter>) => setF({ ...f, ...q })
  function saveOffer(o: Offer) {
    const e = all.find((x) => x.id === o.eventId)
    if (o.status === 'accepted' && !o.acceptedOn) return
    const old = m.offers.find((a) => a.id === o.id)
    if (old && !active(old) && !['declined', 'withdrawn'].includes(o.status)) {
      const issue = e ? validate(m, e, o.profile, o, old) : 'Event no longer available.'
      if (issue) {
        say(issue)
        show(null)
        return
      }
    }
    update(
      { offers: old ? m.offers.map((a) => (a.id === o.id ? o : a)) : [o, ...m.offers] },
      old ? 'Partnership updated.' : 'Preview offer added to the host’s inbox.',
    )
    choose('Offers')
  }
  const chosen = modal?.e
  const focal = (!host && all.find((e) => e.city === (f.city || ctx.city))) || ctx.event
  const invited = (e: Listing, id: string) => m.invites.includes(e.id + ':' + id)
  const cityOptions = Array.from(
    new Set<string>([ctx.city, ...(ctx.cityNames || []), ...all.map((e) => e.city)]),
  )
    .filter(Boolean)
    .sort()
  const isPaid = limit(p.id) > 3
  const role = host ? 'host' : agency ? 'agency' : 'brand'
  if (ctx.role !== role)
    return (
      <div className="em-market">
        <div className="em-empty">
          <h3>Partnerships</h3>
          <p>Choose the correct workspace to continue.</p>
          <button onClick={() => ctx.setRole(role)}>Try {role} view</button>
        </div>
      </div>
    )
  return (
    <div className="em-market">
      <section
        className="em-banner"
        style={{
          backgroundImage:
            'linear-gradient(95deg,#090f34ed,#11193d8c 67%,#1321551a),url(/world/' +
            (focal?.film || 'london') +
            '.jpg)',
        }}
      >
        <div className="em-k">
          {host ? 'Host partnerships' : agency ? 'Agency studio' : 'Brand partnerships'}
        </div>
        <h1>
          {host ? 'Your event. Your terms.' : agency ? 'Represent your clients.' : 'Meet your next crowd.'}
        </h1>
        <p>
          {host
            ? 'Review proposals and choose what appears at your event.'
            : agency
              ? 'Switch clients to keep offers, alerts and deals separate.'
              : 'Find local events and offer something guests will remember.'}
        </p>
      </section>
      <div className="ig-actions ig-side">
        {host ? (
          <>
            <button className="ew-primary" onClick={() => ctx.selectEvent(ctx.event.id, 'sponsors')}>
              Browse sponsor offers <ArrowUpRight size={16} />
            </button>
            <button className="ew-line" onClick={() => ctx.go('/world/verification')}>
              Creator verification
            </button>
          </>
        ) : (
          <>
            <button
              className="ew-primary"
              onClick={() => ctx.go('/world/sponsor-studio?brand=' + encodeURIComponent(p.id))}
            >
              Publish an offer <ArrowUpRight size={16} />
            </button>
            <button
              className="ew-line"
              onClick={() =>
                ctx.go('/world/sponsor-studio?view=requests&brand=' + encodeURIComponent(p.id))
              }
            >
              Creator requests
            </button>
          </>
        )}
      </div>
      <div className="em-split em-tools">
        {host ? (
          <div>
            <b>{offers.filter((o) => status(o) === 'sent').length} incoming offers</b>
            <small>Each placement needs your approval.</small>
          </div>
        ) : (
          <div className="em-choose">
            <Mark p={p} />
            <select
              aria-label={agency ? 'Select client' : 'Select brand'}
              value={p.id}
              onChange={(e) => {
                take(e.target.value)
                to('Discover')
              }}
            >
              {pages.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {host ? (
          <button
            onClick={() => {
              ctx.setRole('brand')
              ctx.go('/world/brands')
            }}
          >
            Brand view <ArrowUpRight size={15} />
          </button>
        ) : (
          <div className="em-row">
            <small>
              {verified(p.id)
                ? limit(p.id) - used(m, p.id) + ' of ' + limit(p.id) + ' offers left this month'
                : 'Verification required'}
            </small>
            <button onClick={() => show({ type: 'Page editor', p: newBrand(ctx.city, agency) })}>
              + {agency ? 'Add client' : 'Create page'}
            </button>
          </div>
        )}
      </div>
      <nav aria-label="Partnerships">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => to(t)}>
            {t}
            {t === 'Offers' && offers.length ? ' (' + offers.length + ')' : ''}
          </button>
        ))}
      </nav>
      {note && (
        <p role="status" className="em-note">
          {note}
        </p>
      )}
      {tab === 'Discover' && !host && (
        <>
          <div className="em-find">
            <label>
              <Search size={17} />
              <input
                aria-label="Search events"
                placeholder="Event or venue"
                value={f.search}
                onChange={(e) => change({ search: e.target.value })}
              />
            </label>
            <label>
              <MapPin size={17} />
              <select aria-label="City" value={f.city} onChange={(e) => change({ city: e.target.value })}>
                <option value="">All cities</option>
                {cityOptions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <select
              aria-label="Category"
              value={f.category}
              onChange={(e) => change({ category: e.target.value })}
            >
              <option value="">All categories</option>
              {Array.from(new Set(all.map((e) => e.category))).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button onClick={() => show({ type: 'Save search' })}>
              <Bell size={16} />
              Save search
            </button>
          </div>
          <details>
            <summary>
              Dates, capacity and tickets <ChevronDown size={16} />
            </summary>
            <div className="em-fields">
              <label>
                From
                <input type="date" value={f.from} onChange={(e) => change({ from: e.target.value })} />
              </label>
              <label>
                Until
                <input type="date" value={f.until} onChange={(e) => change({ until: e.target.value })} />
              </label>
              <label>
                Minimum capacity
                <input
                  type="number"
                  min={0}
                  value={f.size || ''}
                  placeholder="Any"
                  onChange={(e) => change({ size: Math.max(0, +e.target.value) })}
                />
              </label>
              <label>
                Tickets
                <select value={f.price} onChange={(e) => change({ price: e.target.value })}>
                  <option value="">All prices</option>
                  <option>Free</option>
                  <option>Paid</option>
                </select>
              </label>
            </div>
          </details>
          <div className="em-split">
            <small>
              {found.length} public events · Capacity is an upper limit. Guest identities stay private.
            </small>
            <button className="em-inline" onClick={() => setF(fresh())}>
              Clear filters
            </button>
          </div>
          {!found.length && (
            <p className="em-note">Try all cities or save this search for future matches.</p>
          )}
          {found.map((e) => (
            <div className="em-result" key={e.id}>
              <div className="em-date">{marketDate(e)}</div>
              <div>
                <small>
                  {e.city} · {e.category} · {e.capacity} places ·{' '}
                  {e.price ? money(e.price, e.currency) : 'Free'}
                </small>
                <h3>{e.title}</h3>
                <small>
                  {invited(e, p.id) ? 'Invited by host · ' : ''}
                  {!eligible(m, e, p) ? 'Accepts ' + prefs(m, e).kinds.join(', ') : e.venue}
                </small>
              </div>
              <button
                className="em-primary"
                disabled={!!blocked(m, e, p)}
                onClick={() => show({ type: 'Make an offer', e })}
              >
                {blocked(m, e, p) || 'Make an offer'} <ArrowUpRight size={16} />
              </button>
            </div>
          ))}
        </>
      )}
      {tab === 'Offers' && (
        <>
          {host && (
            <label className="em-check">
              <input type="checkbox" checked={scope} onChange={(e) => filterOnly(e.target.checked)} />
              Only {ctx.event.title}
            </label>
          )}
          <div className="em-split em-tools">
            <small>
              {offers.length} proposals · {offers.filter((o) => o.status === 'completed').length} fulfilled
              · {offers.filter((o) => o.listed).length} sponsored placements
            </small>
            {host ? (
              <button onClick={() => to('Preferences')}>Invite brands</button>
            ) : (
              <button
                onClick={() => {
                  ctx.setRole('host')
                  ctx.go('/world/offers')
                }}
              >
                Host view <ArrowUpRight size={16} />
              </button>
            )}
          </div>
          {!offers.length && (
            <div className="em-empty">
              <Store size={28} />
              <h3>{host ? 'Ready for partners?' : 'Make your first offer'}</h3>
              <p>
                {host
                  ? 'Choose eligible events, set minimums and invite brands with matching saved searches.'
                  : 'Choose a public event that welcomes partners.'}
              </p>
              <button onClick={() => to(host ? 'Preferences' : 'Discover')}>
                {host ? 'Set preferences' : 'Find events'}
              </button>
            </div>
          )}
          <div className="em-grid">
            {offers.map((o) => (
              <Details
                key={o.id}
                host={host}
                o={o}
                revise={saveOffer}
                view={() => show({ type: 'Brand profile', p: o.profile })}
                counter={() => {
                  const e = all.find((x) => x.id === o.eventId)
                  if (e) show({ type: 'Counter offer', o, e })
                  else say('Event unavailable.')
                }}
              />
            ))}
          </div>
        </>
      )}
      {host && tab === 'Preferences' && (
        <>
          <label className="em-check">
            <input type="checkbox" checked={m.paused} onChange={() => update({ paused: !m.paused })} />
            Pause all new offers
          </label>
          <small>
            Preview controls apply to sample events only. All-ages events require a separate sponsorship
            review.
          </small>
          {[...all]
            .sort((a, b) => Number(b.id === ctx.event?.id) - Number(a.id === ctx.event?.id))
            .map((e) => {
              const ids = Array.from(new Set(wanted(e).map((a) => a.brandId)))
              const todo = ids.filter((id) => !invited(e, id))
              return (
                <div className="em-result" key={e.id}>
                  <div className="em-date">{marketDate(e)}</div>
                  <div>
                    <small>
                      {e.city} ·{' '}
                      {e.age !== 'adult'
                        ? 'Restricted'
                        : prefs(m, e).enabled && !m.paused
                          ? 'Open'
                          : 'Closed'}
                    </small>
                    <h3>{e.title}</h3>
                    <small>{ids.length} matching brands</small>
                  </div>
                  <div className="em-actions">
                    <button onClick={() => show({ type: 'Offer preferences', e })}>Manage</button>
                    <button
                      disabled={!todo.length}
                      onClick={() =>
                        update(
                          { invites: [...m.invites, ...todo.map((id) => e.id + ':' + id)] },
                          'Invitations added to matching brand alerts in this preview.',
                        )
                      }
                    >
                      {!todo.length && ids.length ? 'Invited' : 'Invite brands'}
                    </button>
                  </div>
                </div>
              )
            })}
        </>
      )}
      {tab === 'Alerts' && !host && (
        <>
          <div className="em-tools em-split">
            <small>Matches refresh in this browser. External delivery is off.</small>
            <button onClick={() => to('Discover')}>New search</button>
          </div>
          {!alerts.length && (
            <p className="em-note">Save a discovery search to see new matches and host invitations here.</p>
          )}
          {alerts.map((a) => {
            const hits = all.filter((e) => matches(e, a) && !eligible(m, e, p))
            return (
              <article key={a.id} className="em-line">
                <div className="em-split">
                  <h3>
                    {a.city || 'Worldwide'} · {a.category || 'Any category'}
                  </h3>
                  <button onClick={() => update({ watches: m.watches.filter((w) => w.id !== a.id) })}>
                    Remove
                  </button>
                </div>
                <small>
                  {a.cadence} · {a.channel} · {a.size || 0}+ capacity · {hits.length} eligible
                </small>
                {hits.map((e) => (
                  <div className="em-result" key={e.id}>
                    <b>{e.city}</b>
                    <div>
                      {e.title}
                      <small>{invited(e, p.id) ? 'Host invitation' : 'Search match'}</small>
                    </div>
                    <button
                      disabled={!!blocked(m, e, p)}
                      onClick={() => show({ type: 'Make an offer', e })}
                    >
                      {blocked(m, e, p) || 'Make an offer'}
                    </button>
                  </div>
                ))}
              </article>
            )
          })}
        </>
      )}
      {tab === 'Brand page' && !host && (
        <div className="em-grid">
          <article className="em-deal">
            <Proof p={p} m={m} />
            {!verified(p.id) && (
              <div className="em-actions">
                <button onClick={() => show({ type: 'Page editor', p })}>Edit page</button>
                <button
                  disabled={!!p.review}
                  onClick={() =>
                    update(
                      { pages: { ...m.pages, [p.id]: { ...p, review: true } } },
                      'Request recorded locally. Live review needs iBloov approval.',
                    )
                  }
                >
                  Request review
                </button>
              </div>
            )}
            <small>Only iBloov can verify a business. A plan upgrade never grants verification.</small>
          </article>
          <article className="em-deal">
            <div className="em-k">Plan preview</div>
            <h3>{isPaid ? 'Agency · Paid sample' : 'Free · 3 offers a month'}</h3>
            <p>
              {isPaid
                ? 'Switch between clients with separate allowances. The sample cap is 15 offers per client per month.'
                : 'Build your page and save searches. Send proposals after verification.'}
            </p>
            <details>
              <summary>
                Paid partner page <ChevronDown size={16} />
              </summary>
              <p>City alerts, featured placement and a larger offer allowance.</p>
            </details>
            <details>
              <summary>
                Agency workspace <ChevronDown size={16} />
              </summary>
              <p>Multiple clients, team access and separate campaign reporting.</p>
            </details>
            {m.plans[p.id] ? (
              <>
                <p>Interest saved for {m.plans[p.id]}.</p>
                <button onClick={() => update({ plans: { ...m.plans, [p.id]: '' } })}>
                  Cancel request
                </button>
              </>
            ) : (
              <div className="em-actions">
                {(agency ? ['Agency'] : ['Partner', 'Agency']).map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      update({ plans: { ...m.plans, [p.id]: t } }, 'Saved locally. Billing is off.')
                    }
                  >
                    Request {t}
                  </button>
                ))}
              </div>
            )}
            <small>Pricing is pending. Requests stay in this browser and create no subscription.</small>
          </article>
        </div>
      )}
      <dialog className="em-dialog" aria-labelledby="em-label" ref={dialog} onCancel={() => show(null)}>
        <div className="em-split">
          <b className="em-k" id="em-label">
            {modal?.type}
          </b>
          <button type="button" aria-label="Close" onClick={() => show(null)}>
            <X size={18} />
          </button>
        </div>
        {modal?.type === 'Brand profile' && modal.p && <Proof p={modal.p} m={m} />}
        {modal?.type === 'Page editor' && modal.p && (
          <Editor
            p={modal.p}
            save={(b) => {
              take(b.id)
              choose('Brand page')
              update(
                { pages: { ...m.pages, [b.id]: { ...b, review: false } } },
                'Preview saved. Request verification before sending offers.',
              )
            }}
          />
        )}
        {modal?.type === 'Offer preferences' && chosen && (
          <Rules
            e={chosen}
            m={m}
            onSave={(rules) =>
              update({ preferences: { ...m.preferences, [chosen.id]: rules } }, 'Event preferences saved.')
            }
          />
        )}
        {modal?.type === 'Save search' && (
          <div className="em-form">
            <h3>
              {f.city || 'All cities'} · {f.category || 'All categories'}
            </h3>
            <small>{found.length} results. Only matching events open to your brand appear in alerts.</small>
            <label>
              Frequency
              <select value={cadence} onChange={(e) => setCadence(e.target.value)}>
                <option>On publication</option>
                <option>Weekly digest</option>
              </select>
            </label>
            <label>
              Preferred channel
              <select
                value={isPaid ? channel : 'Inbox'}
                onChange={(e) => setChannel(e.target.value)}
                disabled={!isPaid}
              >
                <option>Inbox</option>
                <option>Email</option>
                <option>WhatsApp</option>
                <option>Web push</option>
              </select>
            </label>
            <small>
              {isPaid
                ? 'External delivery requires consent and provider setup.'
                : 'External alerts are a paid feature. Saved matches are available here.'}
            </small>
            <button
              className="em-primary"
              onClick={() => {
                update(
                  {
                    watches: [
                      ...m.watches,
                      { ...f, brandId: p.id, id: key(), cadence, channel: isPaid ? channel : 'Inbox' },
                    ],
                  },
                  'Search saved. Matching offers stay in your workspace.',
                )
                choose('Alerts')
              }}
            >
              Save search
            </button>
          </div>
        )}
        {(modal?.type === 'Make an offer' || modal?.type === 'Counter offer') && chosen && (
          <Builder
            e={chosen}
            m={m}
            p={modal.o?.profile || p}
            existing={modal.o}
            onSave={(t) =>
              saveOffer(
                modal.o
                  ? { ...modal.o, ...t, status: 'countered', previous: terms(modal.o) }
                  : {
                      ...t,
                      id: key(),
                      eventId: chosen.id,
                      eventTitle: chosen.title,
                      profile: p,
                      brandName: p.name,
                      created: day(),
                      currency: chosen.currency,
                      status: 'sent',
                    },
              )
            }
          />
        )}
      </dialog>
    </div>
  )
}
