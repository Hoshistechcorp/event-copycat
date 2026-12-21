import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Copy,
  Link2,
  Megaphone,
  Trophy,
  Users,
} from 'lucide-react'
import type { KiaContext, PreviewEvent } from './KiaContext'
import type { PlanningContext } from './PlanningTypes'
import type { Campaign, PromoLink } from './PromoteCore'
import {
  availableCampaign,
  campaignFor,
  creditsFor,
  handle,
  issueLink,
  launchPromotions,
  promoPath,
  rateFor,
  recordClick,
  rollup,
  scale,
  sourceFor,
  sources,
  validHandle,
} from './PromoteCore'
import { localDate, money } from './data'
import { TribeBridge } from './TribeBridge'
import './promote.css'

const cash = (v: number, currency: string) =>
  new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.log10(scale(currency)),
  }).format(v / scale(currency))
const rateLabel = (v: Campaign, currency: string) =>
  v.type === 'percent' ? v.rate + '%' : money(v.rate, currency)
const base: Campaign = { enabled: false, type: 'percent', rate: 10, cap: 0 }
type Fields = {
  value?: Campaign
  onChange: (v: Campaign) => void
  price: number
  currency: string
  available: boolean
}

export function PromotionFields({ value = base, onChange, price, currency, available }: Fields) {
  const change = (patch: Partial<Campaign>) => onChange({ ...value, ...patch })
  const valid = available && price > 0
  const unit = 1 / scale(currency)
  return (
    <section className="pt-fields ew-form">
      <label className="ew-row">
        <input
          type="checkbox"
          checked={value.enabled}
          disabled={!valid && !value.enabled}
          onChange={(ev) => change({ enabled: ev.target.checked })}
        />
        <b>Enable TribeMint promotion</b>
      </label>
      {!valid ? (
        <small>
          Available for upcoming paid, adult events. {value.enabled ? 'Switch off to continue.' : ''}
        </small>
      ) : value.enabled ? (
        <>
          <div className="ew-pair">
            <label>
              Commission type
              <select
                value={value.type}
                onChange={(ev) =>
                  change(
                    ev.target.value === 'percent'
                      ? { type: 'percent', rate: 10 }
                      : {
                          type: 'flat',
                          rate: Math.max(1, Math.round((price * scale(currency)) / 10)) / scale(currency),
                        },
                  )
                }
              >
                <option value="percent">Percentage</option>
                <option value="flat">Flat per ticket</option>
              </select>
            </label>
            <label>
              {value.type === 'percent' ? 'Rate · 5–20%' : 'Per ticket · ' + currency}
              <input
                type="number"
                required
                value={value.rate || ''}
                min={value.type === 'percent' ? 5 : unit}
                max={value.type === 'percent' ? 20 : price}
                step={value.type === 'percent' ? 1 : unit}
                onChange={(ev) => change({ rate: Number(ev.target.value) })}
              />
            </label>
          </div>
          <label>
            Commission budget · {currency}
            <input
              type="number"
              min={unit}
              step={unit}
              value={value.cap || ''}
              placeholder="Optional · no cap"
              onChange={(ev) => change({ cap: Number(ev.target.value) })}
            />
          </label>
          <small>
            {cash(rateFor(value, price, currency), currency)} per standard ticket.{' '}
            {value.cap > 0 ? 'Only full commissions fit within the cap. ' : ''}Preview only.
          </small>
        </>
      ) : (
        <small>Let creators share a tracked link and earn per paid ticket.</small>
      )}
    </section>
  )
}

export function ReferralNotice({ ctx }: { ctx: PlanningContext }) {
  const { store, event: e, q } = ctx
  const state = store.promotion
  const link = sourceFor(state, e, q)
  const counted = useRef('')
  useEffect(() => {
    if (!state || !link || counted.current === link.code) return
    counted.current = link.code
    ctx.update({ promotion: recordClick(state, link.code) })
  }, [ctx, state, link])
  if (!q.has('ref')) return null
  return (
    <small className="pt-credit">
      <Link2 size={16} />
      {link
        ? 'Shared by @' +
          link.creator +
          ' · ' +
          (availableCampaign(store, e)
            ? 'They may earn a commission at no extra cost.'
            : 'Campaign commission unavailable.')
        : 'This preview link is unavailable in this browser. No referral applied.'}
    </small>
  )
}

function Metrics({ ctx, e, alias }: { ctx: KiaContext; e: PreviewEvent; alias?: string }) {
  const m = rollup(ctx.store, e, alias)
  const ended = (e.end ? Date.parse(e.end) : Date.parse(e.date) + 3 * 3600000) <= Date.now()
  const ranking = new Map<string, number>()
  for (const row of rollup(ctx.store, e).lines)
    if (row.paid > 0) ranking.set(row.creator, (ranking.get(row.creator) || 0) + row.paid * 10)
  const top = [...ranking].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10)
  return (
    <section className="ew-stack pt-metrics">
      <div className="pt-numbers">
        <div>
          <small>Link visits</small>
          <b>{m.clicks}</b>
        </div>
        <div>
          <small>Tickets</small>
          <b>{m.sales}</b>
        </div>
        <div>
          <small>Ticket value</small>
          <b>{cash(m.gross, e.currency)}</b>
        </div>
        <div>
          <small>{ended ? 'For review' : 'Pending commission'}</small>
          <b>{cash(m.fee, e.currency)}</b>
        </div>
      </div>
      <h3>{alias ? 'Your posts' : 'Visits and sales by post'}</h3>
      {m.lines.length ? (
        <div>
          {m.lines.map((l) => (
            <div className="pt-line" key={l.code}>
              <div>
                <b>@{l.creator}</b>
                <small>
                  {l.source} · {l.content} {l.retired ? '· Retired' : ''}
                </small>
              </div>
              <div>
                <b>{cash(l.fee, e.currency)}</b>
                <small>
                  {l.clicks} visits · {l.sales} tickets
                </small>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p>No links yet. Your first tracked post will appear here.</p>
      )}
      {m.sales > m.paid && <small>{m.sales - m.paid} ticket(s) were outside the budget.</small>}
      {top.length > 0 && (
        <details className="pt-ranks">
          <summary>Campaign leaderboard · {top.length}</summary>
          {top.map(([name, points], i) => (
            <div className="pt-line" key={name}>
              <b>
                {i + 1}. @{name}
              </b>
              <span>{points} TMP</span>
            </div>
          ))}
        </details>
      )}
      <small>
        Preview activity in this browser. Flex-it or bank payouts would follow post-event review. No real
        payouts.
      </small>
    </section>
  )
}
function Settings({ ctx, e }: { ctx: KiaContext; e: PreviewEvent }) {
  const prev = ctx.store.promotion,
    start = campaignFor(prev, e)
  const [v, set] = useState(start),
    [error, warn] = useState(''),
    [msg, say] = useState('')
  const active = availableCampaign(ctx.store, e)
  const spent = creditsFor(ctx.store, e).reduce((a, c) => a + c.fee, 0)
  const changed = prev?.links.some(
    (l) => !l.retired && l.eventId === e.id && (l.type !== v.type || l.rate !== v.rate),
  )
  return (
    <div className="ew-duo pt-columns">
      <div className="ew-stack">
        <form
          className="ew-form ew-panel"
          onSubmit={(ev) => {
            ev.preventDefault()
            warn('')
            say('')
            try {
              if (v.enabled && v.cap > 0 && Math.round(v.cap * scale(e.currency)) < spent)
                throw Error('The budget must cover commissions already earned.')
              const promotion = launchPromotions(prev, [e], v)
              ctx.update({ promotion })
              say(v.enabled ? 'Campaign saved in this browser.' : 'Promotion paused.')
            } catch (err) {
              warn(err instanceof Error ? err.message : 'Check the campaign settings.')
            }
          }}
        >
          <div className="ew-row">
            <img className="pt-thumb" alt="" src={'/world/' + (e.cover || e.film) + '.jpg'} />
            <div>
              <b>{e.title}</b>
              <p>
                {e.city} · {money(e.price, e.currency)}
              </p>
            </div>
          </div>
          <PromotionFields
            value={v}
            currency={e.currency}
            price={e.price}
            available={
              !e.cancelled &&
              !e.interest &&
              !e.testRun &&
              e.age === 'adult' &&
              Date.parse(e.date) > Date.now()
            }
            onChange={(x) => {
              set(x)
              say('')
              warn('')
            }}
          />
          {changed && (
            <small>
              Changing commission terms retires existing links. Previous sales keep their original rate.
            </small>
          )}
          {error && <p role="alert">{error}</p>}
          {msg && <p role="status">{msg}</p>}
          <button className="ew-primary">
            Save campaign <Check size={16} />
          </button>
        </form>
        <div className="ew-row wrap">
          {active && (
            <button
              className="ew-line"
              onClick={() => {
                ctx.setRole('promoter')
                ctx.selectEvent(e.id, 'promote')
              }}
            >
              See creator view <ArrowUpRight size={16} />
            </button>
          )}
          {active && <TribeBridge ctx={ctx} eventId={e.id} />}
        </div>
      </div>
      <div className="ew-stack">
        <div className="pt-banner">
          <Megaphone size={19} />
          {active
            ? 'Open for promotion'
            : start.enabled
              ? 'Unavailable or budget reached'
              : 'Promotion off'}
          {start.enabled && start.cap > 0 && (
            <small>
              {cash(spent, e.currency)} of {money(start.cap, e.currency)}
            </small>
          )}
        </div>
        <Metrics ctx={ctx} e={e} />
      </div>
    </div>
  )
}

function LinkCard({ ctx, link }: { ctx: KiaContext; link: PromoLink }) {
  const [notice, say] = useState('')
  const href = location.origin + promoPath(link)
  const target = useRef<HTMLInputElement>(null)
  return (
    <section className="ew-form pt-fields">
      <label>
        Tracking link · @{link.creator}
        <input ref={target} readOnly value={href} onFocus={(ev) => ev.currentTarget.select()} />
      </label>
      <div className="ew-row wrap">
        <button
          className="ew-primary"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(href)
              say('Link copied.')
            } catch {
              target.current?.focus()
              target.current?.select()
              say('Copy the selected address.')
            }
          }}
        >
          <Copy size={16} /> Copy link
        </button>
        <button
          className="ew-line"
          type="button"
          onClick={() => {
            ctx.setRole('guest')
            ctx.go(promoPath(link))
          }}
        >
          Test referral <ArrowRight size={15} />
        </button>
      </div>
      {notice && <small role="status">{notice}</small>}
      <small>Test in this browser. Share a commission disclosure with every sponsored post.</small>
    </section>
  )
}

function CreatorOffer({ ctx, e, creator }: { ctx: KiaContext; e: PreviewEvent; creator: string }) {
  const [alias, setAlias] = useState(creator),
    [source, setSource] = useState(sources[0]),
    [content, setContent] = useState('launch')
  const [link, setLink] = useState<PromoLink | null>(null),
    [err, warn] = useState('')
  const c = campaignFor(ctx.store.promotion, e)
  const active = availableCampaign(ctx.store, e)
  const myLinks = (ctx.store.promotion?.links || []).filter(
    (l) => l.eventId === e.id && l.creator === creator && !l.retired,
  )
  return (
    <div className="ew-duo pt-columns">
      <div className="ew-stack">
        <button className="ew-text" onClick={() => ctx.go('/world/promote')}>
          ← Events to promote
        </button>
        <div className="ew-photo large">
          <img alt="" src={'/world/' + (e.cover || e.film) + '.jpg'} />
          <b>
            {e.city} · {e.category}
          </b>
        </div>
        <h2>{e.title}</h2>
        <p>
          {localDate(e, true)} · {e.venue}
        </p>
        <div className="ew-row wrap">
          <button
            className="ew-line"
            onClick={() => {
              ctx.setRole('guest')
              ctx.selectEvent(e.id)
            }}
          >
            View event
          </button>
          {active && <TribeBridge ctx={ctx} eventId={e.id} />}
        </div>
      </div>
      <div className="ew-stack">
        {active ? (
          <form
            className="ew-form ew-panel"
            onChange={() => {
              setLink(null)
              warn('')
            }}
            onSubmit={(ev) => {
              ev.preventDefault()
              try {
                const result = issueLink(ctx.store, e, alias, source, content)
                ctx.update({ promotion: result.promotion })
                setLink(result.entry)
              } catch (error) {
                warn(error instanceof Error ? error.message : 'Check your post details.')
              }
            }}
          >
            <p className="ew-kicker">
              <Megaphone size={17} /> TribeMint · Preview
            </p>
            <h3>Earn {rateLabel(c, e.currency)} per ticket.</h3>
            <small>
              Standard ticket · {cash(rateFor(c, e.price, e.currency), e.currency)} commission
              {c.cap ? ' · ' + money(c.cap, e.currency) + ' campaign cap' : ''}. Rates apply while the
              budget lasts.
            </small>
            <label>
              Public creator handle
              <input
                required
                maxLength={25}
                value={alias}
                onChange={(ev) => setAlias(ev.target.value)}
                placeholder="Your public handle"
              />
            </label>
            <div className="ew-pair">
              <label>
                Channel
                <select value={source} onChange={(ev) => setSource(ev.target.value)}>
                  {sources.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Post name
                <input
                  required
                  maxLength={48}
                  value={content}
                  onChange={(ev) => setContent(ev.target.value)}
                />
              </label>
            </div>
            {err && <p role="alert">{err}</p>}
            <button className="ew-primary">
              <Link2 size={17} /> Get tracking link
            </button>
            <small>Use a sample handle. Preview links work in this browser only.</small>
          </form>
        ) : (
          <p className="ew-alert">This event is closed for promotion.</p>
        )}
        {active && link && !ctx.store.promotion?.links.find((l) => l.code === link.code)?.retired && (
          <LinkCard ctx={ctx} link={link} key={link.code} />
        )}
        {active && !link && myLinks.length > 0 && (
          <details className="pt-ranks">
            <summary>My saved links · {myLinks.length}</summary>
            {myLinks.map((l) => (
              <button
                type="button"
                key={l.code}
                className="pt-line"
                onClick={() => {
                  setAlias(l.creator)
                  setSource(sources.find((s) => s.toLowerCase() === l.source) || sources[0])
                  setContent(l.content)
                  setLink(l)
                  warn('')
                }}
              >
                <span>
                  {l.source} · {l.content}
                </span>
                <Link2 size={17} />
              </button>
            ))}
          </details>
        )}
        <Metrics ctx={ctx} e={e} alias={link?.creator || creator} />
        <button
          className="ew-text"
          onClick={() => {
            ctx.setRole('host')
            ctx.selectEvent(e.id, 'performance')
          }}
        >
          View host performance <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}

function Catalogue({ ctx, creator }: { ctx: KiaContext; creator: string }) {
  const [city, choose] = useState(ctx.city),
    [category, filter] = useState(''),
    [rate, limit] = useState('')
  useEffect(() => choose(ctx.city), [ctx.city])
  const all = ctx.events.filter((e) => availableCampaign(ctx.store, e))
  const matches = all.filter((e) => {
    const c = campaignFor(ctx.store.promotion, e)
    return (
      (!city || e.city === city) &&
      (!category || e.category === category) &&
      (!rate || (rate === 'flat' ? c.type === 'flat' : c.type === 'percent' && c.rate >= Number(rate)))
    )
  })
  const ledger = ctx.events
    .map((e) => ({ event: e, stats: rollup(ctx.store, e, creator) }))
    .filter((x) => x.stats.lines.length)
  const total = ledger.reduce((n, x) => n + x.stats.paid, 0)
  const reset = () => {
    choose('')
    limit('')
    filter('')
  }
  const open = (id: string) => ctx.go('/world/promote?' + new URLSearchParams({ id, creator }).toString())
  return (
    <>
      <div className="pt-intro">
        <div>
          <p className="ew-kicker">
            <Megaphone size={17} /> TribeMint · Creator preview
          </p>
          <h2>Events to promote.</h2>
          <p>Pick your event and track sales from each post in this browser.</p>
        </div>
        <div className="pt-badge">
          <Trophy size={20} />
          <div>
            <b>{total * 10} TMP</b>
            <small>
              @{creator} · {total >= 10 ? 'Headliner' : total ? 'First sale' : 'Starter'}
            </small>
          </div>
        </div>
      </div>
      <div className="ew-row wrap pt-toolbar">
        <div className="ew-form pt-selects">
          <label>
            Location
            <select onChange={(ev) => choose(ev.target.value)} value={city}>
              <option value="">All cities</option>
              {ctx.cityNames.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select onChange={(ev) => filter(ev.target.value)} value={category}>
              <option value="">All categories</option>
              {[...new Set(all.map((e) => e.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Commission
            <select onChange={(ev) => limit(ev.target.value)} value={rate}>
              <option value="">Any rate</option>
              {[5, 10, 15, 20].map((x) => (
                <option value={x} key={x}>
                  {x}% or higher
                </option>
              ))}
              <option value="flat">Flat fee</option>
            </select>
          </label>
        </div>
        <TribeBridge ctx={ctx} />
      </div>
      <div className="ew-grid">
        {matches.map((e) => {
          const c = campaignFor(ctx.store.promotion, e)
          return (
            <article key={e.id} className="pt-tile">
              <div className="ew-photo">
                <img alt="" src={'/world/' + (e.cover || e.film) + '.jpg'} />
                <b>{rateLabel(c, e.currency)} per ticket</b>
              </div>
              <div className="pt-cardbody">
                <small>
                  {e.city} · {e.category} · {localDate(e)}
                </small>
                <h3>{e.title}</h3>
                <p>{cash(rateFor(c, e.price, e.currency), e.currency)} per standard ticket</p>
                <button className="ew-primary" onClick={() => open(e.id)}>
                  Promote this event <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!matches.length && (
        <p className="ew-alert">
          No matching campaigns here.{' '}
          <button className="ew-text" onClick={reset}>
            Explore all cities
          </button>
        </p>
      )}
      {ledger.length > 0 && (
        <section className="ew-stack">
          <h3>Your campaigns</h3>
          {ledger.map(({ event: e, stats }) => (
            <button key={e.id} className="pt-line" onClick={() => open(e.id)}>
              <b>{e.title}</b>
              <span>
                {stats.sales} tickets · {cash(stats.fee, e.currency)} <ArrowUpRight size={15} />
              </span>
            </button>
          ))}
        </section>
      )}
      <small className="pt-soft">
        <BadgeCheck size={16} /> Ten preview points per commissioned ticket. No cash value.
      </small>
    </>
  )
}
export default function Promote({ ctx }: { ctx: KiaContext }) {
  const host = ctx.page === 'performance'
  const requested = ctx.q.get('id'),
    hint = ctx.q.get('creator') || ''
  const creator = validHandle(hint) ? handle(hint) : ctx.store.promotion?.creator || 'nova'
  const event = requested
    ? ctx.events.find((e) => e.id === requested)
    : ctx.events.find((e) => e.id === ctx.event?.id) || ctx.events[0]
  return (
    <section className="ew-shell ew-pad ew-stack pt-page">
      {host && (
        <>
          <div>
            <p className="ew-kicker">
              <Users size={17} /> TribeMint · Host preview
            </p>
            <h2>Promoter performance.</h2>
          </div>
          <div className="pt-toolbar ew-row wrap">
            <label className="ew-form">
              Event
              <select
                aria-label="Campaign event"
                value={event?.id || ''}
                onChange={(ev) => ctx.selectEvent(ev.target.value, 'performance')}
              >
                {!event && <option value="">Choose event</option>}
                {ctx.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} · {e.city}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="ew-line"
              onClick={() => {
                ctx.setRole('promoter')
                ctx.go('/world/promote')
              }}
            >
              Browse campaigns <ArrowUpRight size={16} />
            </button>
          </div>
        </>
      )}
      {requested && !event ? (
        <p className="ew-alert">
          This event isn’t available here.{' '}
          <button
            className="ew-text"
            onClick={() => {
              ctx.setRole('promoter')
              ctx.go('/world/promote')
            }}
          >
            See active campaigns
          </button>
        </p>
      ) : host ? (
        event ? (
          <Settings key={event.id} ctx={ctx} e={event} />
        ) : (
          <p>Create an event to start.</p>
        )
      ) : requested && event ? (
        <CreatorOffer key={event.id + hint} ctx={ctx} e={event} creator={creator} />
      ) : (
        <Catalogue ctx={ctx} creator={creator} />
      )}
    </section>
  )
}
