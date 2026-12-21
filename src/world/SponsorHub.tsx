import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CirclePlus,
  MapPin,
  Handshake,
  Users,
  Camera,
  Package,
  Ticket,
  Coins,
  Store,
} from 'lucide-react'
import { creatorProof } from './CreatorCore'
import { localDate, money, uid } from './data'
import type { KiaContext, PreviewEvent } from './KiaContext'
import { currencyStep, withAgentTransfer, type Suggestion } from './AgentTransfer'
import { categories as themes } from './PlanHelpers'
import { initial, categories, prefs, verified } from './MarketCore'
import type { Identity, MarketState, Listing } from './MarketCore'
import {
  profiles,
  profileKey,
  approved,
  formats,
  match,
  eligibleEvent,
  publish,
  sponsors,
  request,
  decide,
  linkOK,
} from './SponsorCore'
import type { Offer, SponsorData, Creator, Decision, Request, Evidence } from './SponsorCore'
import './sponsor.css'

type Fn = (id: string, d: Decision) => void
type Save = (s: SponsorData, notice?: string) => void
const sample = (id: string) => profiles.find((p) => p.id === id)
const person = (m: MarketState, id: string) => sample(id) || m.pages[id]
const getBudget = (e?: PreviewEvent) => (e && 'budget' in e ? Number(e.budget) || 0 : 0)
const formatIcons = { Cash: Coins, Media: Camera, Product: Package, Services: Store, Mixed: Ticket }
function Mark({ p, ok = true }: { p: Identity; ok?: boolean }) {
  const [broken, fail] = useState(false)
  return (
    <span className="sp-mark">
      <span data-brand={p.id}>
        {p.logo && !broken && linkOK(p.logo) ? (
          <img alt="" referrerPolicy="no-referrer" onError={() => fail(true)} src={p.logo} />
        ) : (
          p.name
            .split(/\s+/)
            .slice(0, 2)
            .map((s) => s[0])
            .join('')
        )}
      </span>
      <span>
        <strong>{p.name}</strong>
        <small>
          {ok && <BadgeCheck size={15} />}
          {ok ? 'Verified sample' : p.review ? 'Review pending' : 'Draft'} · {p.category}
        </small>
      </span>
    </span>
  )
}

type PlacementCtx = {
  store: object & { market?: MarketState; sponsorship?: unknown }
  events: (Listing & { interest?: boolean; cancelled?: boolean })[]
}
export function SponsorPlacement({ ctx, eventId }: { ctx: PlacementCtx; eventId: string }) {
  const m = ctx.store.market || initial,
    e = ctx.events.find((s) => s.id === eventId)
  if (!e || !ctx.store.sponsorship || !eligibleEvent(m, e)) return null
  const d = sponsors(ctx.store.sponsorship),
    c = creatorProof(ctx.store)
  const rows = d.requests.filter((r) => {
    const p = person(m, r.profile.id),
      f = prefs(m, e)
    return (
      r.event.id === e.id &&
      r.consent &&
      ['Accepted', 'Delivered'].includes(r.state) &&
      c.verified &&
      c.name === r.creator.name &&
      p &&
      approved(d, p) &&
      profileKey(p) === profileKey(r.profile) &&
      !f.blocked.includes(p.category) &&
      f.kinds.includes(r.offer.kind)
    )
  })
  if (!rows.length) return null
  return (
    <aside className="sp-placement" aria-label="Approved sponsors">
      {rows.map((r) => (
        <section key={r.id}>
          <div className="ew-kicker">Sponsored · Preview</div>
          <Mark p={r.profile} />
          <b>{r.offer.title}</b>
          <p>{r.offer.details}</p>
        </section>
      ))}
    </aside>
  )
}

function ProfileForm({ save, city }: { save: (p: Identity) => void; city: string }) {
  const [error, warn] = useState('')
  return (
    <form
      className="ew-panel ew-form"
      onSubmit={(ev) => {
        ev.preventDefault()
        const fd = new FormData(ev.currentTarget)
        const get = (k: string) => String(fd.get(k) || '').trim()
        if (!get('brand') || !get('about') || !get('products') || !linkOK(get('logo'))) {
          warn('Complete the profile and use HTTPS for the logo.')
          return
        }
        save({
          id: uid(),
          name: get('brand'),
          category: get('category'),
          about: get('about'),
          products: get('products'),
          cities: get('cities'),
          link: '',
          logo: get('logo'),
          review: true,
        })
      }}
    >
      <h3>New sponsor profile</h3>
      <div className="ew-pair">
        <label>
          Brand name
          <input required maxLength={60} name="brand" />
        </label>
        <label>
          Industry
          <select name="category">
            {categories.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        About the brand
        <textarea name="about" maxLength={400} required placeholder="Who do you want to reach?" />
      </label>
      <label>
        What you offer
        <input name="products" required maxLength={180} placeholder="Cash, equipment or a crew" />
      </label>
      <div className="ew-pair">
        <label>
          Markets
          <input name="cities" defaultValue={city} required maxLength={160} />
        </label>
        <label>
          Logo URL · optional
          <input name="logo" type="url" maxLength={500} placeholder="https://…" />
        </label>
      </div>
      <small>Use fictional details and public logo links. Review is simulated on this device.</small>
      {error && <p role="alert">{error}</p>}
      <button className="ew-primary">Request profile review</button>
    </form>
  )
}

type OfferSuggestion = Suggestion<'draft_sponsor_offer'>
function NewOffer({ ctx, p, d, save, agent }: { ctx: KiaContext; p: Identity; d: SponsorData; save: Save; agent?: OfferSuggestion }) {
  const [city, pick] = useState(agent?.city || ctx.city),
    [error, warn] = useState('')
  const currency = ctx.lookup(city)[2]
  return (
    <form
      className="ew-panel ew-form"
      onSubmit={(ev) => {
        ev.preventDefault()
        const fd = new FormData(ev.currentTarget)
        const get = (k: string) => String(fd.get(k) || '').trim()
        const o: Offer = {
          id: uid(),
          brand: p.id,
          kind: get('kind') as Offer['kind'],
          title: get('title'),
          value: Number(get('value')),
          currency,
          cities: [city, ...fd.getAll('cities').map(String)],
          details: get('details'),
          categories: fd.getAll('themes').map(String),
          min: Number(get('min')),
          low: Number(get('low')),
          high: Number(get('high')),
          tasks: get('tasks')
            .split(/\n/)
            .map((t) => t.trim())
            .filter(Boolean),
          published: true,
          created: new Date().toISOString(),
        }
        try {
          save(publish(d, p, o), 'Offer published to the local catalogue.')
        } catch (e) {
          warn((e as Error).message)
        }
      }}
    >
      <Mark p={p} />
      <h3>Publish an offer</h3>
      {agent && (
        <p className="ew-alert" role="status">
          Agent suggestion · Check the sponsor profile, city, value and audience. Edit the offer and add your terms before publishing.
        </p>
      )}
      <label>
        Offer title
        <input name="title" required maxLength={75} placeholder="Festival fund + 100 drinks" />
      </label>
      <label>
        What the creator receives
        <textarea
          required
          maxLength={500}
          name="details"
          placeholder="State the value, quantity and any conditions."
        />
      </label>
      <div className="ew-pair">
        <label>
          Offer type
          <select name="kind" defaultValue={agent?.kind}>
            {formats.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          City
          <select name="city" value={city} onChange={(ev) => pick(ev.target.value)}>
            {ctx.cityNames.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      {ctx.cityNames.some((n) => n !== city && ctx.lookup(n)[2] === currency) && (
        <fieldset key={city}>
          <legend>Other cities in {currency}</legend>
          <div className="sp-checks">
            {ctx.cityNames
              .filter((n) => n !== city && ctx.lookup(n)[2] === currency)
              .map((n) => (
                <label key={n} className="ew-row">
                  <input type="checkbox" name="cities" value={n} />
                  {n}
                </label>
              ))}
          </div>
        </fieldset>
      )}
      <div className="ew-pair">
        <label>
          Value · {currency}
          <input
            key={currency}
            type="number"
            required
            name="value"
            defaultValue={agent?.currency === currency ? agent.value : undefined}
            min={currencyStep(currency)}
            step={currencyStep(currency)}
          />
        </label>
        <label>
          Minimum audience
          <input type="number" min={1} defaultValue={agent?.audience ?? 50} max={1000000} required name="min" />
        </label>
      </div>
      <fieldset>
        <legend>Categories · leave blank for all</legend>
        <div className="sp-checks">
          {themes.map((t) => (
            <label key={t} className="ew-row">
              <input name="themes" type="checkbox" value={t} />
              {t}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="ew-pair" key={'budget' + currency}>
        {['low', 'high'].map((n) => (
          <label key={n}>
            {n === 'low' ? 'Min' : 'Max'} event budget · {currency}
            <input type="number" min={0} name={n} placeholder="Open" />
          </label>
        ))}
      </div>
      <label>
        Deliverables · one per line
        <textarea
          required
          name="tasks"
          maxLength={500}
          placeholder={'Venue banner photo\nSocial reach report'}
        />
      </label>
      <small>Only verified preview creators can request an offer. No money moves.</small>
      {error && <p role="alert">{error}</p>}
      <button className="ew-primary">
        Publish preview offer <ArrowRight size={18} />
      </button>
    </form>
  )
}

function EvidenceForm({ r, index, apply }: { r: Request; index: number; apply: Fn }) {
  return (
    <form
      className="ew-form"
      onSubmit={(ev) => {
        ev.preventDefault()
        const fd = new FormData(ev.currentTarget)
        const get = (k: string) => String(fd.get(k) || '').trim()
        const proof: Evidence = {
          note: get('note'),
          photo: get('photo'),
          attendance: Number(get('attendance')),
          reach: Number(get('reach')),
        }
        apply(r.id, { type: 'submit', index, proof })
      }}
    >
      <label>
        Proof summary
        <input required name="note" maxLength={300} placeholder="How was this delivered?" />
      </label>
      <label>
        Photo or report URL · optional
        <input type="url" name="photo" placeholder="https://…" maxLength={500} />
      </label>
      <div className="ew-pair">
        <label>
          Attendance
          <input type="number" min={0} max={r.event.capacity} name="attendance" required />
        </label>
        <label>
          Social reach
          <input type="number" min={0} name="reach" required />
        </label>
      </div>
      <small>Use sample figures and public links. Keep attendee details private.</small>
      <button className="ew-primary">Submit proof</button>
    </form>
  )
}

function Agreement({ r, brand, apply, ctx }: { r: Request; brand: boolean; apply: Fn; ctx: KiaContext }) {
  const [terms, edit] = useState(''),
    o = r.offer,
    e = r.event
  const waiting = ['Pending', 'Negotiating'].includes(r.state),
    active = ['Accepted', 'Delivered'].includes(r.state)
  const turn = r.next === (brand ? 'brand' : 'host')
  const event = ctx.events.find((s) => s.id === e.id)
  const ready = r.rehearsal || (!!event && Date.parse(event.end || event.date) <= Date.now())
  return (
    <article className="sp-deal ew-panel ew-stack">
      <div className="ew-row wrap">
        <Mark p={r.profile} />
        <b className="sp-tag">{r.state}</b>
      </div>
      <h3>{e.title}</h3>
      <p>
        {e.city} · {e.venue} · {localDate(e, true)} · {e.category}
      </p>
      <p>
        <b>{r.audience.toLocaleString()} expected</b> · {e.capacity.toLocaleString()} capacity
        {r.budget > 0 ? ' · ' + money(r.budget, o.currency) + ' budget' : ''}
      </p>
      <div className="sp-slab">
        <b>
          <BadgeCheck size={17} />
          {r.creator.name} · {r.creator.tier} creator
        </b>
        <p>
          {r.creator.totalEvents} past events · {r.creator.totalAttendees.toLocaleString()} check-ins
        </p>
        <p>{e.description}</p>
        <p>“{r.note}”</p>
        {r.kit && (
          <a href={r.kit} target="_blank" rel="noopener noreferrer">
            Open media kit ↗
          </a>
        )}
      </div>
      <div>
        <strong>
          {o.title} · {money(o.value, o.currency)}
        </strong>
        <p>{o.details}</p>
      </div>
      {!active && <p>In return · {o.tasks.join(' · ')}</p>}
      {r.terms.map((t, i) => (
        <p className="sp-note" key={i}>
          <b>{t.by === 'brand' ? 'Sponsor' : 'Creator'}</b> · {t.message}
        </p>
      ))}
      {waiting && (
        <>
          <small>
            {r.consent ? 'Public placement approved on acceptance.' : 'Private agreement only.'}
          </small>
          {turn ? (
            <div className="ew-form">
              <label>
                Propose different terms
                <textarea
                  maxLength={500}
                  value={terms}
                  placeholder="For example, move the booth to the main entrance."
                  onChange={(ev) => edit(ev.target.value)}
                />
              </label>
              <div className="ew-row wrap">
                <button
                  className="ew-primary"
                  disabled={!!terms.trim()}
                  onClick={() => apply(r.id, { type: 'accept' })}
                >
                  Accept terms
                </button>
                <button
                  className="ew-line"
                  disabled={!terms.trim()}
                  onClick={() => apply(r.id, { type: 'counter', message: terms })}
                >
                  Send counter
                </button>
                <button
                  className="ew-line"
                  onClick={() => apply(r.id, { type: 'decline', message: terms })}
                >
                  Decline
                </button>
              </div>
            </div>
          ) : (
            <p>Waiting for the {r.next === 'brand' ? 'sponsor' : 'creator'}.</p>
          )}
          {!brand && (
            <button className="ew-text" onClick={() => apply(r.id, { type: 'withdraw' })}>
              Withdraw request
            </button>
          )}
        </>
      )}
      {active && (
        <>
          <div className="ew-row wrap">
            <button className="ew-line" onClick={() => ctx.selectEvent(e.id)}>
              View event <ArrowUpRight size={16} />
            </button>
            {!brand && (
              <button className="ew-line" onClick={() => apply(r.id, { type: 'toggle' })}>
                {r.consent ? 'Remove public placement' : 'Approve public placement'}
              </button>
            )}
          </div>
          <strong>
            Deliverables · {r.tasks.filter((t) => t.confirmed).length} of {r.tasks.length}
          </strong>
          {!ready && (
            <div>
              <p>Proof opens after the event.</p>
              {!brand && (
                <button className="ew-text" onClick={() => apply(r.id, { type: 'rehearse' })}>
                  Rehearse post-event proof <ArrowRight size={16} />
                </button>
              )}
            </div>
          )}
          {r.rehearsal && <small>Post-event rehearsal · Sample data only</small>}
          {r.tasks.map((t, index) => (
            <details key={index} className="sp-task" open={ready && !t.confirmed}>
              <summary>
                {t.label} · {t.confirmed ? 'Confirmed' : t.proof ? 'Submitted' : 'Pending'}
              </summary>
              {t.proof ? (
                <>
                  <p>{t.proof.note}</p>
                  <p>
                    {t.proof.attendance} attended · {t.proof.reach} reached
                  </p>
                  {t.proof.photo && (
                    <a target="_blank" href={t.proof.photo} rel="noopener noreferrer">
                      View evidence ↗
                    </a>
                  )}
                  {brand && !t.confirmed && (
                    <div className="ew-row wrap">
                      <button
                        className="ew-primary"
                        onClick={() => apply(r.id, { type: 'confirm', index })}
                      >
                        Confirm delivery
                      </button>
                      <button
                        className="ew-line"
                        onClick={() =>
                          apply(r.id, {
                            type: 'revise',
                            index,
                            message: 'Please check your evidence and resubmit.',
                          })
                        }
                      >
                        Request revision
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {t.revision && <p>{t.revision}</p>}
                  {ready && !brand && <EvidenceForm r={r} index={index} apply={apply} />}
                </>
              )}
            </details>
          ))}
          {r.state === 'Delivered' && (
            <div className="sp-slab">
              <b>
                <Check size={18} />
                Delivery confirmed
              </b>
              {['Cash', 'Mixed'].includes(o.kind)
                ? 'Ready for payment review. No funds released in this preview.'
                : 'All commitments confirmed in this preview.'}
            </div>
          )}
        </>
      )}
    </article>
  )
}

function Tile({
  p,
  o,
  studio,
  open,
  select,
  children,
}: {
  p: Identity
  o: Offer
  studio: boolean
  open: () => void
  select: () => void
  children?: React.ReactNode
}) {
  const Icon = formatIcons[o.kind]
  return (
    <article className="sp-card ew-stack">
      <button className="sp-who" onClick={open}>
        <Mark p={p} />
        <ArrowUpRight size={18} />
      </button>
      <div className="sp-token">
        <Icon size={17} />
        {o.kind} · {money(o.value, o.currency)}
        {o.kind !== 'Cash' ? ' value' : ''}
      </div>
      <h3>{o.title}</h3>
      <p>{o.details}</p>
      <div className="sp-meta">
        <span>
          <MapPin size={15} />
          {o.cities.join(', ')}
        </span>
        <span>
          <Users size={15} />
          {o.min}+ expected
        </span>
      </div>
      <small>
        {o.categories.join(' · ') || 'All categories'}
        {o.low || o.high
          ? ' · Budget ' +
            (o.low ? money(o.low, o.currency) : '0') +
            ' – ' +
            (o.high ? money(o.high, o.currency) : 'open')
          : ''}
      </small>
      <details>
        <summary>What the sponsor asks</summary>
        {o.tasks.map((t, i) => (
          <p key={i}>
            {i + 1}. {t}
          </p>
        ))}
      </details>
      <div className="sp-bottom">
        {children || (
          <button className="ew-primary" onClick={select}>
            {studio ? (o.published ? 'Pause offer' : 'Resume offer') : 'Request sponsorship'}
            <ArrowRight size={17} />
          </button>
        )}
      </div>
    </article>
  )
}

const ReviewedSponsorHub = withAgentTransfer('draft_sponsor_offer', SponsorHub)
export default ReviewedSponsorHub
function SponsorHub({ ctx, agent }: { ctx: KiaContext; agent?: OfferSuggestion }) {
  const { store } = ctx,
    m = store.market || initial,
    d = sponsors(store.sponsorship),
    c = creatorProof(store)
  const brand = ctx.page === 'sponsor-studio'
  const people = [...profiles, ...Object.values(m.pages).filter((p) => !verified(p.id))]
  const [activeProfile, setProfile] = useState(ctx.q.get('brand') || '')
  const actor =
    people.find((p) => p.id === activeProfile) || people.find((p) => p.id === d.selected) || people[0]
  const choices = ctx.events.filter((e) => Date.parse(e.date) > Date.now() && eligibleEvent(m, e))
  const e = ctx.q.get('id')
    ? ctx.events.find((x) => x.id === ctx.q.get('id'))
    : choices.find((v) => v.id === ctx.event?.id && v.city === ctx.city) ||
      choices.find((v) => v.city === ctx.city)
  const [pending, setPending] = useState(brand ? agent : undefined)
  const [tab, switchTo] = useState(
    pending && approved(d, actor) ? 'new' : ctx.q.get('view') === 'requests' ? 'requests' : 'catalogue',
  )
  const [filter, setFilter] = useState(''),
    [who, open] = useState(''),
    [oid, choose] = useState('')
  const [estimates, edit] = useState<Record<string, { audience: number; budget: number }>>({})
  const [notice, note] = useState(''),
    [err, warn] = useState('')
  const audience = e ? (estimates[e.id]?.audience ?? e.capacity) : 0,
    budget = e ? (estimates[e.id]?.budget ?? getBudget(e)) : 0
  const focus = person(m, who),
    hasProfile = approved(d, actor)
  const move = () => {
    if (typeof window !== 'undefined') window.scrollTo(0, 0)
  }
  const view = (t: string, msg = '') => {
    switchTo(t)
    open('')
    choose('')
    note(msg)
    warn('')
    move()
  }
  const save: Save = (s, msg = '') => {
    ctx.update({ sponsorship: s })
    view('catalogue', msg)
  }
  const verify = () => {
    if (e) ctx.update({ selected: e.id, city: e.city })
    ctx.go('/world/verification')
  }
  const switchSide = (next: string) => {
    ctx.setRole(brand ? 'host' : 'brand')
    ctx.go('/world/' + (brand ? 'sponsors' : 'sponsor-studio') + '?view=' + next)
  }
  const rows = d.requests.filter((r) => (brand ? r.profile.id === actor.id : r.creator.name === c.name))
  const apply: Fn = (id, action) => {
    try {
      const r = d.requests.find((v) => v.id === id)
      const next = decide(
        d,
        id,
        brand ? 'brand' : 'host',
        actor.id,
        action,
        c,
        ctx.events.find((x) => x.id === r?.event.id),
        m,
        person(m, r?.profile.id || ''),
      )
      ctx.update({ sponsorship: next })
      warn('')
      note('Preview updated.')
    } catch (error) {
      warn((error as Error).message)
      move()
    }
  }
  const all = d.offers.filter((o) =>
    brand ? o.brand === actor.id : e && match(d, m, person(m, o.brand), o, e, audience, budget),
  )
  const visible = all.filter((o) => (!filter || o.kind === filter) && (!focus || o.brand === focus.id))
  const selected = all.find((o) => o.id === oid),
    sponsor = selected && person(m, selected.brand)
  const target = brand ? actor : focus
  const requestForm = !!(selected && sponsor && e && tab === 'request')
  const goInbox = () => switchSide('requests')
  const chooser = (
    <label>
      Sponsor profile
      <select
        value={actor.id}
        onChange={(ev) => {
          setProfile(ev.target.value)
          ctx.update({ sponsorship: { ...d, selected: ev.target.value } })
          open('')
          setFilter('')
          note('')
          warn('')
        }}
      >
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <section className="ew-shell ew-pad sp-hub ew-stack">
      <header
        className="sp-intro"
        style={{
          backgroundImage:
            'linear-gradient(100deg,#090f34 1%,#0d174bd6 44%,#0b276344),url(/world/' +
            ctx.lookup(brand ? ctx.city : e?.city || ctx.city)[1] +
            '.jpg)',
        }}
      >
        <div className="ew-kicker">
          <Handshake size={18} />
          {brand ? 'Sponsor studio' : 'Sponsor marketplace'} · Preview
        </div>
        <h1>
          {brand ? 'Back a local event' : 'Find a sponsor'}
          <em>.</em>
        </h1>
        <p>
          {brand
            ? 'Show creators what you offer. Review who fits.'
            : 'Match your event with support from local brands.'}
        </p>
        <button className="ew-line" onClick={() => switchSide('catalogue')}>
          {brand ? 'Creator view' : 'Sponsor studio'} <ArrowUpRight size={16} />
        </button>
      </header>
      <div className="sp-nav">
        <button
          aria-pressed={tab === 'catalogue'}
          onClick={() => {
            setFilter('')
            view('catalogue')
          }}
        >
          {brand ? 'My offers' : 'Matching offers'}
        </button>
        <button aria-pressed={tab === 'requests'} onClick={() => view('requests')}>
          {brand ? 'Incoming requests' : 'My requests'} ({rows.length})
        </button>
        <button onClick={() => ctx.visitPage(brand ? 'brands' : 'offers')}>
          {brand ? 'Find events' : 'Direct offers'} ↗
        </button>
      </div>
      {notice && (
        <p className="sp-success" role="status">
          {notice}
        </p>
      )}
      {err && <p role="alert">{err}</p>}
      {tab === 'requests' ? (
        <>
          <div className="sp-config ew-panel ew-form">
            {brand && chooser}
            <button className="ew-line" onClick={goInbox}>
              {brand ? 'See creator requests' : 'Review as brand'} <ArrowRight size={17} />
            </button>
          </div>
          {rows.length === 0 ? (
            <div className="ew-panel">
              <h3>No requests yet.</h3>
              <button className="ew-text" onClick={() => view('catalogue')}>
                See offers <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="sp-columns">
              {rows.map((r) => (
                <Agreement
                  key={r.id + '-' + r.state + '-' + r.terms.length}
                  r={r}
                  brand={brand}
                  apply={apply}
                  ctx={ctx}
                />
              ))}
            </div>
          )}
        </>
      ) : brand && tab === 'profile' ? (
        <ProfileForm
          city={ctx.city}
          save={(p) => {
            ctx.update({
              market: { ...m, pages: { ...m.pages, [p.id]: p } },
              sponsorship: { ...d, selected: p.id },
            })
            setProfile(p.id)
            view('catalogue', 'Review requested. Try the sample reviewer below.')
          }}
        />
      ) : brand && tab === 'new' && hasProfile ? (
        <NewOffer ctx={ctx} p={actor} d={d} agent={pending} save={(s, msg) => {
          save(s, msg)
          setPending(undefined)
        }} />
      ) : requestForm && sponsor && selected && e ? (
        <div className="sp-columns">
          <section className="ew-panel ew-stack">
            <div className="ew-kicker">Attached event details</div>
            <h3>{e.title}</h3>
            <p>
              {e.venue} · {e.city} · {localDate(e, true)} · {e.category}
            </p>
            <strong>
              {audience} expected · {budget ? money(budget, e.currency) + ' budget' : 'Budget open'}
            </strong>
            <p>{e.description}</p>
            <div className="sp-slab">
              <b>
                <BadgeCheck size={17} />
                {c.name} · {c.tier}
              </b>
              {c.totalEvents} past events · {c.totalAttendees} check-ins
            </div>
            <small>Only this snapshot and your note are shared. No guest records.</small>
          </section>
          <form
            className="ew-panel ew-form"
            onSubmit={(ev) => {
              ev.preventDefault()
              const fd = new FormData(ev.currentTarget)
              try {
                const result = request(d, m, sponsor, selected, e, c, {
                  audience,
                  budget,
                  note: String(fd.get('note') || '').trim(),
                  kit: String(fd.get('kit') || '').trim(),
                  consent: fd.has('consent'),
                })
                ctx.update({ sponsorship: { ...result, selected: sponsor.id } })
                view('requests', 'Request saved in the preview. Switch to the brand to review it.')
              } catch (error) {
                warn((error as Error).message)
                move()
              }
            }}
          >
            <Mark p={sponsor} />
            <h3>{selected.title}</h3>
            <p>{selected.details}</p>
            <strong>
              {money(selected.value, selected.currency)} · {selected.kind}
            </strong>
            <div>Deliverables · {selected.tasks.join(' · ')}</div>
            <label>
              Message to sponsor
              <textarea
                required
                name="note"
                maxLength={500}
                placeholder="How will you bring this partnership to life?"
              />
            </label>
            <label>
              Media kit URL · optional
              <input type="url" name="kit" placeholder="https://…" maxLength={500} />
            </label>
            <label className="ew-row">
              <input type="checkbox" name="consent" />
              Show this sponsor and offer on the event page if accepted.
            </label>
            <small>Use fictional details. All requests stay on this device.</small>
            {c.verified ? (
              <button className="ew-primary">
                Send preview request <ArrowRight size={18} />
              </button>
            ) : (
              <button type="button" className="ew-primary" onClick={verify}>
                Verify creator
              </button>
            )}
          </form>
        </div>
      ) : (
        <>
          {brand ? (
            <div className="sp-config ew-panel ew-form">
              {chooser}
              {pending && (
                <p className="ew-alert" role="status">
                  Agent suggestion ready. Choose an approved profile to review your offer.
                </p>
              )}
              <button className="ew-line" onClick={() => view('profile')}>
                <CirclePlus size={17} />
                Create sponsor profile
              </button>
              {hasProfile ? (
                <button className="ew-primary" onClick={() => view('new')}>
                  {pending ? 'Review suggested offer' : 'Create offer'} <ArrowRight size={17} />
                </button>
              ) : actor.review ? (
                <button
                  className="ew-primary"
                  onClick={() =>
                    save(
                      { ...d, approvals: { ...d.approvals, [actor.id]: profileKey(actor) } },
                      'Sample reviewer approved this profile on this device only.',
                    )
                  }
                >
                  Simulate profile approval
                </button>
              ) : (
                <button
                  className="ew-primary"
                  onClick={() =>
                    ctx.update({
                      market: { ...m, pages: { ...m.pages, [actor.id]: { ...actor, review: true } } },
                    })
                  }
                >
                  Request review
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="sp-config ew-panel ew-form">
                <label>
                  Your event
                  <select
                    value={e?.id || ''}
                    onChange={(ev) => {
                      ctx.selectEvent(ev.target.value, 'sponsors')
                      open('')
                      setFilter('')
                    }}
                  >
                    {!e && (
                      <option value="" disabled>
                        Choose an event
                      </option>
                    )}
                    {ctx.events
                      .filter((x) => Date.parse(x.date) > Date.now())
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title} · {x.city}
                        </option>
                      ))}
                  </select>
                </label>
                {e && (
                  <>
                    <label>
                      Expected attendance
                      <input
                        value={audience || ''}
                        type="number"
                        min={1}
                        max={e.capacity}
                        onChange={(v) =>
                          edit({ ...estimates, [e.id]: { budget, audience: Number(v.target.value) } })
                        }
                      />
                    </label>
                    <label>
                      Event budget · {e.currency}
                      <input
                        type="number"
                        min={0}
                        value={budget || ''}
                        placeholder="Open"
                        onChange={(v) =>
                          edit({ ...estimates, [e.id]: { audience, budget: Number(v.target.value) } })
                        }
                      />
                    </label>
                  </>
                )}
              </div>
              <div className="sp-split">
                <p>
                  {e
                    ? e.category +
                      ' · ' +
                      e.city +
                      ' · ' +
                      localDate(e, true) +
                      ' · ' +
                      e.capacity +
                      ' capacity'
                    : 'Choose or create a preview event.'}
                </p>
                <button className="ew-text" onClick={verify}>
                  <BadgeCheck size={18} />
                  {c.verified ? 'Verified creator' : 'Verify creator profile'}
                </button>
              </div>
            </>
          )}
          {target && (
            <section className="sp-profile ew-panel ew-stack">
              <Mark p={target} ok={approved(d, target)} />
              <div>
                <p>{target.about}</p>
                <p>
                  <b>{target.products}</b> · {target.cities}
                </p>
              </div>
              {!brand && (
                <button className="ew-line" onClick={() => open('')}>
                  All sponsors
                </button>
              )}
            </section>
          )}
          <div className="sp-split">
            <h3>
              {visible.length} {visible.length === 1 ? 'offer' : 'offers'}
            </h3>
            <label className="sp-filter">
              Type
              <select value={filter} onChange={(ev) => setFilter(ev.target.value)}>
                <option value="">All types</option>
                {formats.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          {!visible.length && (
            <div className="ew-panel ew-stack">
              <p>
                {brand
                  ? hasProfile
                    ? 'Create an offer or check your filters.'
                    : 'Review your sponsor profile before publishing.'
                  : !e
                    ? 'Select a public event.'
                    : !eligibleEvent(m, e)
                      ? 'Choose a public, adults-only event open to sponsorship. Test Runs and all-ages events are excluded.'
                      : audience > e.capacity || audience <= 0
                        ? 'Enter expected attendance within capacity.'
                        : 'Check your location, budget and audience, or try another offer type.'}
              </p>
              {!brand && (
                <div className="ew-row wrap">
                  <button className="ew-line" onClick={() => ctx.visitPage('create')}>
                    Plan an event
                  </button>
                  <button className="ew-line" onClick={() => ctx.visitPage('offers')}>
                    Sponsorship preferences
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="sp-grid">
            {visible.map((o) => {
              const p = person(m, o.brand)
              if (!p) return null
              const openRequest = rows.find(
                (r) =>
                  r.offer.id === o.id &&
                  r.event.id === e?.id &&
                  !['Withdrawn', 'Declined'].includes(r.state),
              )
              return (
                <Tile
                  key={o.id}
                  p={p}
                  o={o}
                  studio={brand}
                  open={() => {
                    open(o.brand)
                    setFilter('')
                    move()
                  }}
                  select={() => {
                    if (brand)
                      save(
                        {
                          ...d,
                          offers: d.offers.map((item) =>
                            item.id === o.id ? { ...item, published: !item.published } : item,
                          ),
                        },
                        o.published ? 'Offer paused.' : 'Offer resumed.',
                      )
                    else {
                      choose(o.id)
                      switchTo('request')
                      note('')
                      warn('')
                      move()
                    }
                  }}
                >
                  {!brand && openRequest ? (
                    <button className="ew-line" onClick={() => view('requests')}>
                      View request · {openRequest.state}
                    </button>
                  ) : !brand && !c.verified ? (
                    <button className="ew-primary" onClick={verify}>
                      Verify to request <ArrowRight size={16} />
                    </button>
                  ) : null}
                </Tile>
              )
            })}
          </div>
        </>
      )}
      <small>Browser rehearsal · No live outreach, verification or payouts.</small>
    </section>
  )
}
