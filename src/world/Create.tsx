import { PublicAura } from './AuraLink'
import { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, CalendarCheck, Sparkles } from 'lucide-react'
import { uid, atLocation, money, localDate } from './data'
import { getSpaces, venueBudget } from './SpaceHelpers'
import { proposedPlan, quantity, categories } from './PlanHelpers'
import { withAgentTransfer, type Suggestion } from './AgentTransfer'
import type { Draft, PlanningContext } from './PlanningTypes'

import { PromotionFields } from './Promote'
import { launchPromotions } from './PromoteCore'
import { CreatorBadge } from './Creator'
const steps = ['The idea', 'Place & price', 'Review']
const links = [
  ['Before', 'Booking requests', 'venues'],
  ['Before', 'Sponsor marketplace', 'sponsors'],
  ['Before', 'Sponsor inbox', 'offers'],
  ['Before', 'Promoter performance', 'performance'],
  ['Before', 'Guest updates', 'inbox'],
  ['During', 'Door check-in', 'door'],
  ['During', 'Event room', 'room'],
  ['After', 'Reviews & next event', 'after'],
]
const ReviewedCreate = withAgentTransfer('draft_event', Create)
export default ReviewedCreate
function Create({ ctx, agent }: { ctx: PlanningContext; agent?: Suggestion<'draft_event'> }) {
  const { event: e, all, store, go, city, update, selectEvent } = ctx
  const proposalId = ctx.page === 'create' ? ctx.q.get('proposal') : null
  const [proposal] = useState(() => agent || proposedPlan(store.kiaDraft, proposalId, ctx.cityNames))
  const [step, next] = useState(0),
    [warning, warn] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const fromVenue = ctx.page === 'create' && !!ctx.q.get('space')
  const newPlan =
    !!proposal || (fromVenue && (!ctx.q.get('draft') || ctx.q.get('draft') !== store.draft?.draftId))
  const [savedId] = useState(() => (newPlan ? undefined : store.draft?.draftId))
  const dateParam = ctx.q.get('date') || ''
  const hoursParam = quantity(ctx.q.get('hours'), 0)
  const budgetParam = venueBudget(ctx.q.get('budget'))
  const spaces = getSpaces({
    ...store,
    requests: (store.requests || []).filter((r) => !savedId || r.eventId !== savedId),
  })
  const selected = proposal ? undefined : spaces.find((s) => s.id === ctx.q.get('space'))
  const initialFields: Partial<Draft> = proposal || (!newPlan && store.draft) || {}
  const [d, set] = useState<Draft>(() => ({
    city: selected?.city || city,
    title: '',
    category: 'Music',
    age: 'adult',
    date: '',
    capacity: Math.min(selected?.capacity || 100, 50),
    space: '',
    venue: '',
    price: 0,
    budget: 0,
    hours: 3,
    description: '',
    offers: false,
    mode: 'Event',
    repeat: 1,
    ...initialFields,
    ...(selected
      ? {
          city: selected.city,
          space: selected.id,
          venue: '',
          ...(!newPlan && store.draft && selected.city !== store.draft.city
            ? { budget: 0, price: 0, date: '', campaign: undefined }
            : {}),
          ...(budgetParam ? { budget: budgetParam } : {}),
          ...(hoursParam && hoursParam <= 24 ? { hours: hoursParam } : {}),
          ...(/^\d{4}-\d{2}-\d{2}$/.test(dateParam) && Number.isFinite(Date.parse(dateParam))
            ? { date: dateParam + 'T' + ((!newPlan && store.draft?.date?.slice(11, 16)) || '18:00') }
            : {}),
        }
      : {}),
    ...(!proposal && quantity(ctx.q.get('size'), 0) ? { capacity: quantity(ctx.q.get('size'), 50) } : {}),
  }))
  if (proposalId && !proposal)
    return (
      <div className="ew-shell ew-pad ew-stack">
        <h2>Plan unavailable</h2>
        <p role="alert">
          That suggestion has expired or its city is missing. Choose a city and ask Kia for a fresh plan.
        </p>
        <button className="ew-line" onClick={() => go('/world/create')}>
          {store.draft ? 'Resume saved draft' : 'Open event studio'}
        </button>
      </div>
    )
  const differentDraft = !!store.draft && (newPlan || savedId !== store.draft.draftId)
  const consume = !agent && proposal && proposalId === store.kiaDraft?.proposalId ? { kiaDraft: null } : {}
  const saveDraft = (browse: boolean) => {
    if (
      differentDraft &&
      !confirm(
        'Replace your saved draft “' +
          (store.draft?.title || 'Untitled') +
          '” with this plan? Cancel to keep your saved draft.',
      )
    )
      return
    update({ ...consume, draft: { ...d, draftId: d.draftId || uid() }, city: d.city, role: 'host' })
    go(browse ? '/world/venues?draft=1' : '/world/host')
  }
  const switchStep = (index: number) => {
    next(index)
    warn('')
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  const edit = (patch: Partial<Draft>) => {
    set({ ...d, ...patch })
    warn('')
  }
  const space = spaces.find((s) => s.id === d.space),
    [, film, currency, zone] = ctx.lookup(d.city)
  const quote = (store.requests || []).find(
    (r) =>
      d.draftId &&
      r.eventId === d.draftId &&
      r.spaceId === d.space &&
      r.status === 'confirmed' &&
      r.date === d.date.slice(0, 10) &&
      r.guests === +d.capacity &&
      (r.unit !== 'hour' || r.duration === +d.hours),
  )
  const cost = quote
    ? (quote.quote ?? 0)
    : space
      ? space.price * (space.unit === 'guest' ? +d.capacity : space.unit === 'hour' ? +d.hours : 1)
      : 0
  const eligible = spaces.filter(
    (s) =>
      !s.paused &&
      s.city === d.city &&
      s.capacity >= +d.capacity &&
      (!d.date ||
        (!s.blocked.includes(d.date.slice(0, 10)) &&
          s.week.includes(new Date(d.date.slice(0, 10) + 'T12:00Z').getUTCDay()))),
  )
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ??
    2
  const increment = 10 ** -digits
  if (ctx.page === 'host') {
    const mine = all.filter((o) => !o.sample),
      tickets = store.tickets.filter((t) => t.eventId === e.id && ['valid', 'used'].includes(t.status))
    const phase = store.plan || {},
      progress = phase[e.id] || {}
    const jobs = [
      'Confirm venue and accessible entry',
      'Assign door staff and brief the team',
      'Check pricing and registration limits',
      'Send arrival instructions',
      'Reconcile scans and incidents',
      'Thank guests and review feedback',
    ]
    return (
      <div className="ew-shell ew-pad ew-stack">
        <p className="ew-kicker">Host · Preview workspace</p>
        <div className="ew-row wrap">
          <h2>Run the show.</h2>
          <button
            className="ew-primary"
            onClick={() => {
              ctx.setRole('host')
              go('/world/create')
            }}
          >
            {store.draft ? 'Resume draft' : 'Create event'} <ArrowRight size={18} />
          </button>
        </div>
        <div className="ig-actions">
          <button className="ew-line" onClick={() => go('/world/private')}>
            Host privately <ArrowUpRight size={16} />
          </button>
          <CreatorBadge store={store} go={go} />
          <button className="ew-line" onClick={() => selectEvent(e.id, 'sponsors')}>
            Find sponsors <ArrowUpRight size={17} />
          </button>
          <button className="ew-line" onClick={() => selectEvent(e.id, 'performance')}>
            TribeMint promotion <ArrowUpRight size={17} />
          </button>
        </div>
        <div className="ew-duo">
          <div className="ew-panel ew-stack">
            <div className="ew-kicker">Selected event</div>
            <select
              aria-label="Choose host event"
              value={e.id}
              onChange={(ev) => selectEvent(ev.target.value, 'host')}
            >
              {all.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} · {localDate(s)}
                </option>
              ))}
            </select>
            <h3>{e.title}</h3>
            <PublicAura event={e} kind="hosting" />
            <p>
              {e.city} · {localDate(e, true)}
            </p>
            <strong>
              {e.cancelled
                ? 'Cancelled'
                : e.interest
                  ? 'Test Run · Interest only'
                  : tickets.length +
                    ' passes · ' +
                    tickets.filter((t) => t.status === 'used').length +
                    ' checked in'}
            </strong>
            {links.map(([when, label, p]) => (
              <button
                className="ew-task"
                key={p}
                onClick={() => {
                  ctx.setRole(p === 'door' ? 'door' : 'host')
                  if (p === 'venues') go('/world/venues?requests=1&id=' + encodeURIComponent(e.id))
                  else selectEvent(e.id, p)
                }}
              >
                <small>{when}</small>
                {label}
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
          <div className="ew-stack">
            <div className="ew-panel ew-stack">
              <p className="ew-kicker">
                <CalendarCheck size={17} /> Your checklist
              </p>
              <h3>
                {jobs.filter((j) => progress[j]).length} of {jobs.length} complete
              </h3>
              {jobs.map((j) => (
                <label key={j} className="ew-row">
                  <input
                    type="checkbox"
                    checked={!!progress[j]}
                    onChange={() =>
                      update({ plan: { ...phase, [e.id]: { ...progress, [j]: !progress[j] } } })
                    }
                  />
                  {j}
                </label>
              ))}
              <button
                className="ew-line"
                onClick={() => {
                  ctx.setRole('guest')
                  selectEvent(e.id)
                }}
              >
                Guest view
              </button>
              {!e.sample && !e.cancelled && (
                <details>
                  <summary>Manage this preview</summary>
                  {e.interest && (
                    <button
                      className="ew-line"
                      onClick={() =>
                        update({
                          events: mine.map((x) =>
                            x.id === e.id ? { ...x, interest: false, testRun: false } : x,
                          ),
                        })
                      }
                    >
                      Open preview registration
                    </button>
                  )}
                  <button
                    className="ew-line"
                    onClick={() => {
                      if (confirm('Cancel this preview and void its practice passes?'))
                        update({
                          events: mine.map((x) => (x.id === e.id ? { ...x, cancelled: true } : x)),
                          tickets: store.tickets.map((t) =>
                            t.eventId === e.id ? { ...t, status: 'cancelled' } : t,
                          ),
                        })
                    }}
                  >
                    Cancel preview
                  </button>
                </details>
              )}
            </div>
            <div className="ew-panel ew-stack">
              <h3>More planning tools</h3>
              <button className="ew-text" onClick={() => go('/bloov-service')}>
                Find a vendor ↗
              </button>
              <button className="ew-text" onClick={() => go('/event-planner')}>
                Open original planner ↗
              </button>
              <button className="ew-text" onClick={() => go('/dashboard')}>
                Account dashboard ↗
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }
  const start = () => {
    try {
      const dates = Array.from({ length: Number(d.repeat) }, (_, i) => {
        const date = new Date(d.date + 'Z')
        date.setUTCDate(date.getUTCDate() + i * 7)
        return atLocation(date.toISOString().slice(0, 16), zone)
      })
      if (Date.parse(dates[0]) < Date.now()) throw Error('Choose a future date and time.')
      if (!d.title.trim() || (!d.space && !d.venue.trim())) throw Error('Add a name and a meeting place.')
      if (
        d.space &&
        (!space ||
          dates.some((t) => {
            const day = new Date(t).toLocaleDateString('sv-SE', { timeZone: zone })
            return (
              space.blocked.includes(day) || !space.week.includes(new Date(day + 'T12:00Z').getUTCDay())
            )
          }) ||
          !eligible.some((x) => x.id === d.space))
      )
        throw Error('The space cannot accommodate every date and guest. Change the place or the dates.')
      const series = uid(),
        items = dates.map((date) => ({
          ...d,
          end: new Date(Date.parse(date) + Number(d.hours) * 3600000).toISOString(),
          capacity: Number(d.capacity),
          price: Number(d.price),
          venue: space?.title || d.venue,
          date,
          id: uid(),
          series,
          film,
          zone,
          currency,
          interest: d.mode === 'Test Run',
          testRun: d.mode === 'Test Run',
          offers: d.age === 'adult' && d.offers,
        }))
      const promotion = launchPromotions(store.promotion, items, d.campaign)
      update({
        promotion,
        ...consume,
        ...(!differentDraft ? { draft: null } : {}),
        requests: store.requests.map((r) =>
          d.draftId && d.draftId === r.eventId ? { ...r, eventId: items[0].id, eventTitle: d.title } : r,
        ),
        city: d.city,
        role: 'host',
        selected: items[0].id,
        events: [...items, ...store.events],
      })
      go('/world/host?id=' + items[0].id)
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <div className="ew-shell ew-pad ew-stack">
      {step === 0 && (
        <div className="ia-host-rail">
          <strong>Public event</strong>
          <button type="button" onClick={() => go('/world/private?new=1')}>
            Prefer invite only? Host privately <ArrowUpRight size={16} />
          </button>
        </div>
      )}
      <p className="ew-kicker">Event studio · Step {step + 1} / 3</p>
      <h2 tabIndex={-1} ref={heading} aria-live="polite">
        {steps[step]}
      </h2>
      {proposal && (
        <div className="ew-alert ew-stack" role="status">
          <strong className="ew-row">
            <Sparkles size={18} aria-hidden />
            {agent ? 'Agent suggestion · Edit before saving' : 'Kia’s suggested plan'}
          </strong>
          <p>
            {d.city} · {d.capacity} guests ·{' '}
            {+d.budget > 0 ? money(+d.budget, currency) + ' budget' : 'Budget open'}. Review every detail
            before creating your preview.
          </p>
          {differentDraft && (
            <p>
              Your draft “{store.draft?.title || 'Untitled'}” stays saved. Saving this plan instead needs
              your confirmation.
            </p>
          )}
        </div>
      )}
      {differentDraft && !proposal && (
        <p className="ew-alert" role="status">
          Your draft “{store.draft?.title || 'Untitled'}” stays saved. Saving this plan instead needs your
          confirmation.
        </p>
      )}
      <div className="ew-duo">
        <form
          className="ew-form ew-panel"
          onSubmit={(ev) => {
            ev.preventDefault()
            if (step === 0) {
              try {
                if (!d.title.trim() || Date.parse(atLocation(d.date, zone)) <= Date.now())
                  throw Error('Enter an event name and a future time.')
              } catch (er) {
                warn(er instanceof Error ? er.message : String(er))
                return
              }
            }
            if (step === 1 && d.space && !eligible.some((s) => s.id === d.space)) {
              warn('Pick another space for this date or group size.')
              return
            }
            if (step < 2) {
              switchStep(step + 1)
            } else start()
          }}
        >
          {step === 0 ? (
            <>
              <label>
                Event name
                <input
                  required
                  maxLength={88}
                  placeholder="Name your gathering"
                  value={d.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
              </label>
              <div className="ew-pair">
                <label>
                  City
                  <select
                    value={d.city}
                    onChange={(e) =>
                      edit({
                        city: e.target.value,
                        space: '',
                        price: 0,
                        budget: 0,
                        venue: '',
                        campaign: undefined,
                      })
                    }
                  >
                    {ctx.cityNames.map((n: string) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Category
                  <select value={d.category} onChange={(e) => edit({ category: e.target.value })}>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Local start · {zone}
                <input
                  required
                  type="datetime-local"
                  value={d.date}
                  onChange={(e) => edit({ date: e.target.value })}
                />
              </label>
              <div className="ew-pair">
                <label>
                  Audience
                  <select value={d.age} onChange={(e) => edit({ age: e.target.value, offers: false })}>
                    <option value="adult">Adults 18+</option>
                    <option value="family">All ages</option>
                  </select>
                </label>
                <label>
                  Series
                  <select value={d.repeat} onChange={(e) => edit({ repeat: +e.target.value })}>
                    <option value={1}>Once</option>
                    <option value={2}>Two weeks</option>
                    <option value={4}>Four weeks</option>
                  </select>
                </label>
              </div>
              <label>
                What should guests expect?
                <textarea
                  value={d.description}
                  maxLength={800}
                  onChange={(e) => edit({ description: e.target.value })}
                />
              </label>
            </>
          ) : step === 1 ? (
            <>
              {d.space && !eligible.some((s) => s.id === d.space) && (
                <p role="alert">
                  That space is unavailable. Choose another or enter your own meeting place.
                </p>
              )}
              <div className="ew-pair">
                <label>
                  Guests
                  <input
                    required
                    type="number"
                    min="1"
                    max="1000000"
                    value={d.capacity}
                    onChange={(e) => edit({ capacity: e.target.value })}
                  />
                </label>
                <label>
                  Budget · {currency}
                  <input
                    type="number"
                    min="0"
                    step={increment}
                    value={d.budget}
                    onChange={(e) => edit({ budget: e.target.value })}
                  />
                </label>
              </div>
              <label>
                Matching spaces
                <select value={d.space} onChange={(e) => edit({ space: e.target.value })}>
                  <option value="">My own venue</option>
                  {d.space && !eligible.some((s) => s.id === d.space) && (
                    <option disabled value={d.space}>
                      Unavailable
                    </option>
                  )}
                  {eligible.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} · {money(s.price, currency)} / {s.unit}
                    </option>
                  ))}
                </select>
              </label>
              {!space && (
                <label>
                  Meeting place
                  <input
                    required
                    maxLength={120}
                    value={d.venue}
                    onChange={(e) => edit({ venue: e.target.value })}
                  />
                </label>
              )}
              {
                <label>
                  Event duration in hours
                  <input
                    type="number"
                    required
                    min={1}
                    max={24}
                    value={d.hours}
                    onChange={(e) => edit({ hours: e.target.value })}
                  />
                </label>
              }
              <label>
                Registration
                <select value={d.mode} onChange={(e) => edit({ mode: e.target.value })}>
                  <option>Event</option>
                  <option>Test Run</option>
                </select>
              </label>
              <label>
                Ticket price · {currency} (0 for free)
                <input
                  required
                  type="number"
                  min="0"
                  step={increment}
                  max="100000000"
                  value={d.price}
                  onChange={(e) => edit({ price: e.target.value })}
                />
              </label>
              <PromotionFields
                value={d.campaign}
                onChange={(campaign) => edit({ campaign })}
                price={Number(d.price)}
                currency={currency}
                available={d.age === 'adult' && d.mode !== 'Test Run'}
              />
              {d.age === 'adult' ? (
                <label className="ew-row">
                  <input
                    type="checkbox"
                    checked={d.offers}
                    onChange={(e) => edit({ offers: e.target.checked })}
                  />{' '}
                  Receive sponsor offers for review
                </label>
              ) : (
                <small>All ages · Announcements only. Brand matching off.</small>
              )}
            </>
          ) : (
            <>
              <h3>{d.title}</h3>
              <p>
                {d.date.replace('T', ' · ')} · {zone}
              </p>
              <p>
                {space?.title || d.venue} · {d.city} · {d.capacity} guests
              </p>
              <p>
                {d.age === 'adult' ? 'Adults 18+' : 'All ages'} · {d.hours}{' '}
                {Number(d.hours) === 1 ? 'hour' : 'hours'}
              </p>
              <p>
                {d.mode} · {d.repeat} {d.repeat === 1 ? 'session' : 'sessions'} ·{' '}
                {money(+d.price, currency)} per guest
              </p>
              {d.campaign?.enabled && (
                <p>
                  TribeMint ·{' '}
                  {d.campaign.type === 'percent' ? d.campaign.rate + '%' : money(d.campaign.rate, currency)}{' '}
                  per ticket ·{' '}
                  {d.campaign.cap ? money(d.campaign.cap, currency) + ' cap per date' : 'No cap'}
                </p>
              )}
              <p>{d.offers ? 'Hosts decide which offers appear.' : 'Sponsor offers off.'}</p>
              <p>
                This creates a local event.{' '}
                {quote
                  ? 'Booking confirmed for ' + quote.date + ' in preview.'
                  : space
                    ? 'Confirm the space with its owner.'
                    : 'Confirm the meeting place with your guests.'}
                {d.repeat > 1 ? ' Check every date separately.' : ''}
              </p>
            </>
          )}
          {warning && <p role="alert">{warning}</p>}
          <div className="ew-row">
            {step > 0 && (
              <button type="button" className="ew-line" onClick={() => switchStep(step - 1)}>
                Back
              </button>
            )}
            <button className="ew-primary">
              {step === 2 ? 'Create preview' : 'Continue'}
              <ArrowRight size={16} />
            </button>
          </div>
          <button className="ew-text" type="button" onClick={() => saveDraft(false)}>
            Save draft and exit
          </button>
        </form>
        <aside className="ew-stack">
          <div className="ew-photo">
            <img src={'/world/' + film + '.jpg'} alt="" />
          </div>
          <h3>
            {d.title || 'Your event'} · {d.city}
          </h3>
          <p>
            {d.date?.replace('T', ' · ')} · {d.capacity} guests
          </p>
          {space && (
            <>
              <b>
                {space.title} · {money(cost, currency)} per session
              </b>
              <p>
                {+d.budget > 0
                  ? cost > +d.budget
                    ? money(cost - +d.budget, currency) + ' over budget'
                    : cost === Number(d.budget)
                      ? 'This uses the full session budget.'
                      : money(+d.budget - cost, currency) + ' left in this session’s budget'
                  : quote
                    ? 'Confirmed in preview for ' + quote.date
                    : 'Venue estimate only. Confirm dates with the owner.'}
              </p>
            </>
          )}
          <button className="ew-line" onClick={() => saveDraft(true)}>
            Save and browse spaces
          </button>
          <button className="ew-text" onClick={() => go('/create-event')}>
            Original event editor · private invites and tiers ↗
          </button>
        </aside>
      </div>
    </div>
  )
}
