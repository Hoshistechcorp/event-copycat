import { useState } from 'react'
import { useInRouterContext, useLocation } from 'react-router-dom'
import {
  LockKeyhole,
  CalendarDays,
  MapPin,
  ArrowRight,
  ArrowLeft,
  Check,
  MailPlus,
  Copy,
  ChevronRight,
} from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { withAgentTransfer, type Suggestion } from './AgentTransfer'
import { localDate } from './data'
import { TourButton } from './Tours'
import { AuraButton } from './AuraLink'
import {
  privateEvents,
  invitePath,
  ownerPath,
  isOpen,
  tally,
  myInvitations,
  createPrivate,
  fromInvitation,
  addInvite,
  revoke,
  respond,
  cancelPrivate,
} from './PrivateCore'
import type { PrivateEvent, PrivateInvite, Reply } from './PrivateCore'
import './private.css'

type Props = { ctx: KiaContext; agent?: Suggestion<'plan_private_event'> }
type Editor = { event: PrivateEvent; commit: (event: PrivateEvent) => void }
const labels = { yes: 'Going', maybe: 'Maybe', no: 'Declined', pending: 'Awaiting reply' }
const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Please try again.')
function InviteArt({ event }: { event?: PrivateEvent }) {
  return (
    <header className="pv-art">
      <p className="ew-kicker">
        <LockKeyhole size={15} />
        Invite only · Preview
      </p>
      <h1>
        {event?.title || (
          <>
            Keep it <br />
            between us.
          </>
        )}
      </h1>
      {event ? (
        <div className="pv-meet">
          <span>
            <CalendarDays size={18} />
            <time dateTime={event.date}>{localDate(event, true)}</time>
          </span>
          <span>
            <MapPin size={18} />
            {event.venue} · {event.city}
          </span>
        </div>
      ) : (
        <p>Set the table. Give each guest a personal invitation and see who’s coming.</p>
      )}
    </header>
  )
}
function Home({ ctx, agent }: Props) {
  const [city, setCity] = useState(agent?.city || ctx.city),
    [error, warn] = useState('')
  const zone = ctx.lookup(city)[3],
    events = privateEvents(ctx.store)
  return (
    <section className="ew-shell ew-pad pv-layout">
      <div className="ew-stack">
        <InviteArt />
        <div className="pv-choices">
          <button className="ew-line" onClick={() => ctx.go('/world/private?view=invited')}>
            My invitations <ArrowRight size={16} />
          </button>
          <TourButton role="aura" />
        </div>
        {events.length > 0 && (
          <div className="ew-stack pv-list">
            <h3>Your private events</h3>
            {events.map((e) => (
              <button key={e.id} onClick={() => ctx.go(ownerPath(e.id))}>
                <span>
                  <b>{e.title}</b>
                  <small>
                    {localDate(e, true)} ·{' '}
                    {e.cancelled ? 'Cancelled' : isOpen(e) ? tally(e).yes + ' going' : 'Closed'}
                  </small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
        )}
      </div>
      <form
        className="ew-form ew-panel pv-create"
        autoComplete="off"
        onSubmit={(ev) => {
          ev.preventDefault()
          const fields = new FormData(ev.currentTarget),
            field = (key: string) => String(fields.get(key) || '')
          try {
            const e = createPrivate({
              title: field('title'),
              date: field('date'),
              city,
              zone,
              venue: field('venue'),
              capacity: Number(field('capacity')),
              note: field('note'),
            })
            ctx.update({ privateEvents: [e, ...events] })
            ctx.go(ownerPath(e.id))
          } catch (err) {
            warn(errorText(err))
          }
        }}
      >
        <h3>Host a private event</h3>
        {agent && <p className="ew-alert" role="status">Agent suggestion · Edit the name and guest limit, then add a time and place. No invitations sent.</p>}
        <p className="pv-help">
          Use sample details only. Invitations and replies stay in this browser, off Discover and public
          profiles.
        </p>
        <label>
          Event name
          <input name="title" required maxLength={88} placeholder="Sunday supper"
            defaultValue={agent?.occasion === 'Other' ? 'Private gathering' : agent?.occasion} />
        </label>
        <div className="ew-pair">
          <label>
            City
            <select value={city} onChange={(ev) => setCity(ev.target.value)}>
              {ctx.cityNames.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Guest limit
            <input name="capacity" type="number" defaultValue={agent?.guests ?? 8} min={1} max={1000} required />
          </label>
        </div>
        <label>
          Start time · {zone}
          <input name="date" type="datetime-local" required />
        </label>
        <label>
          Meeting place
          <input name="venue" required maxLength={120} placeholder="The courtyard table" />
        </label>
        <label>
          Note for guests · optional
          <textarea name="note" rows={2} maxLength={300} placeholder="We’ll serve dinner at seven." />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="ew-primary" type="submit">
          Create private event <ArrowRight size={18} />
        </button>
      </form>
    </section>
  )
}
function Guest({ event: e, guest, commit }: Editor & { guest: PrivateInvite }) {
  const [msg, say] = useState(''),
    [error, warn] = useState('')
  const full = tally(e).yes >= e.capacity && guest.reply !== 'yes'
  function choose(reply: Reply) {
    try {
      commit(respond(e, guest.token, reply))
      say('RSVP saved.')
      warn('')
    } catch (err) {
      warn(errorText(err))
    }
  }
  return (
    <section className="ew-shell ew-pad pv-layout">
      <InviteArt event={e} />
      <div className="ew-panel ew-stack pv-guest">
        <p className="ew-kicker">A seat for {guest.alias}</p>
        <h2>Can you make it?</h2>
        {e.note && <p className="pv-note">{e.note}</p>}
        <div className="pv-choices" role="group" aria-label="Your RSVP">
          {(['yes', 'maybe', 'no'] as const).map((r) => (
            <button
              key={r}
              className="ew-line"
              disabled={r === 'yes' && full}
              aria-pressed={guest.reply === r}
              onClick={() => choose(r)}
            >
              {guest.reply === r && <Check size={16} />}
              {r === 'no' ? 'Decline' : labels[r]}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status">
          {msg} {labels[guest.reply]}
          {full ? ' · All seats are taken.' : ''}
        </p>
        <small className="pv-help">
          Your reply is visible to the host. Only Going reserves a seat. Change your reply until the event
          starts.
        </small>
        {(guest.reply === 'yes' || guest.reply === 'maybe') && e.guestBookmark && (
          <AuraButton kind="invited" id={e.guestBookmark} title={e.title} />
        )}
        <small className="pv-help">
          Guest preview · This link works in this browser only. Go back to check the host view.
        </small>
      </div>
    </section>
  )
}
function InviteRow({ event: e, guest, commit }: Editor & { guest: PrivateInvite }) {
  const [confirm, ask] = useState(false),
    [copy, state] = useState('')
  const link = invitePath(guest.token)
  const url = (typeof window === 'undefined' ? '' : window.location.origin) + link
  return (
    <li className="pv-row">
      <div>
        <b>{guest.alias}</b>
        <small>{labels[guest.reply]}</small>
      </div>
      <div className="pv-choices">
        {confirm ? (
          <>
            <button className="ew-line" onClick={() => ask(false)}>
              Keep link
            </button>
            <button className="ew-line pv-danger" onClick={() => commit(revoke(e, guest.token))}>
              Remove guest &amp; revoke link
            </button>
          </>
        ) : (
          <>
            <a href={link} className="ew-line" referrerPolicy="no-referrer">
              Guest view <ArrowRight size={16} />
            </a>
            <button
              className="ew-line"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url)
                  state('Copied')
                } catch {
                  state('Select link')
                }
              }}
            >
              <Copy size={15} />
              {copy || 'Copy link'}
            </button>
            <button className="ew-text pv-danger" onClick={() => ask(true)}>
              Revoke
            </button>
          </>
        )}
      </div>
      {copy === 'Select link' && (
        <label>
          Local preview link
          <input value={url} readOnly onFocus={(ev) => ev.target.select()} />
        </label>
      )}
    </li>
  )
}
function Host({ event: e, ctx, commit }: Props & Editor) {
  const [alias, rename] = useState(''),
    [error, warn] = useState(''),
    [confirm, ask] = useState(false)
  const counts = tally(e),
    active = isOpen(e)
  return (
    <section className="ew-shell ew-pad ew-stack">
      <button className="ew-text" onClick={() => ctx.go('/world/private')}>
        <ArrowLeft size={17} />
        Private events
      </button>
      <div className="pv-layout">
        <div className="ew-stack">
          <InviteArt event={e} />
          {e.note && <p className="pv-note">{e.note}</p>}
          {active && (
            <div className="ew-stack pv-aura">
              <h3>Keep it on AuraLink</h3>
              <small>Save a private shortcut for yourself. The event stays off your public page.</small>
              <AuraButton kind="private" id={e.id} title={e.title} />
            </div>
          )}
        </div>
        <div className="ew-stack">
          <div className="ew-panel ew-stack">
            <p className="ew-kicker">Host view · RSVPs</p>
            <h3>
              {e.cancelled
                ? 'Event cancelled'
                : active
                  ? counts.yes + ' of ' + e.capacity + ' going'
                  : 'RSVPs closed'}
            </h3>
            {!e.cancelled && (
              <>
                <progress max={e.capacity} value={counts.yes} aria-label="Confirmed seats" />
                <p className="pv-help">
                  {counts.maybe} maybe · {counts.no} declined · {counts.pending} awaiting reply
                </p>
              </>
            )}
            {active && (
              <form
                className="ew-form pv-add"
                onSubmit={(ev) => {
                  ev.preventDefault()
                  try {
                    commit(addInvite(e, alias))
                    rename('')
                    warn('')
                  } catch (err) {
                    warn(errorText(err))
                  }
                }}
              >
                <label>
                  Guest nickname
                  <input
                    required
                    value={alias}
                    maxLength={36}
                    autoComplete="off"
                    onChange={(ev) => rename(ev.target.value)}
                    placeholder="Sample guest"
                  />
                </label>
                <button type="submit" className="ew-primary">
                  <MailPlus size={17} />
                  Create invite link
                </button>
                {error && <p role="alert">{error}</p>}
                <small className="pv-help">
                  One link per guest. Use sample names and try Guest view in this browser. No invitations
                  are sent.
                </small>
              </form>
            )}
            {!active && <p className="pv-help">Invite links are closed.</p>}
          </div>
          {active && e.invites.length > 0 && (
            <ul className="ew-form pv-invites" aria-label="Guest list">
              {e.invites.map((guest) => (
                <InviteRow key={guest.token} guest={guest} event={e} commit={commit} />
              ))}
            </ul>
          )}
          {active &&
            (confirm ? (
              <div className="ew-panel ew-stack">
                <p>This removes all replies and closes every invitation.</p>
                <div className="pv-choices">
                  <button className="ew-line" onClick={() => ask(false)}>
                    Keep event
                  </button>
                  <button className="ew-line pv-danger" onClick={() => commit(cancelPrivate(e))}>
                    Confirm cancellation
                  </button>
                </div>
              </div>
            ) : (
              <button className="ew-text pv-danger" onClick={() => ask(true)}>
                Cancel private event
              </button>
            ))}
        </div>
      </div>
    </section>
  )
}

function Inbox({ ctx }: Props) {
  const matches = myInvitations(ctx.store)
  return (
    <section className="ew-shell ew-pad ew-stack pv-inbox">
      <p className="ew-kicker">
        <LockKeyhole size={16} />
        Private · Guest preview
      </p>
      <div className="ew-row wrap">
        <h2>My invitations</h2>
        <button className="ew-line" onClick={() => ctx.go('/world/aura')}>
          Events &amp; RSVPs
        </button>
      </div>
      <p>
        {matches.length
          ? 'Your latest reply to each active invitation in this browser.'
          : 'Open a personal invitation and reply to keep it here. Only active invitations appear.'}
      </p>
      <div className="ew-stack pv-list">
        {matches.map(({ guest, event: e }) => (
          <button key={e.id} onClick={() => ctx.go(invitePath(guest.token))}>
            <span>
              <b>{e.title}</b>
              <small>
                {localDate(e, true)} · {labels[guest.reply]}
              </small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
    </section>
  )
}
function PrivatePage({ ctx, hash, agent }: Props & { hash: string }) {
  const list = privateEvents(ctx.store)
  const commit = (e: PrivateEvent) => {
    const replies = { ...((ctx.store.privateReplies as Record<string, string>) || {}) }
    if (!e.invites.some((i) => i.token === replies[e.id])) delete replies[e.id]
    ctx.update({ privateEvents: list.map((row) => (row.id === e.id ? e : row)), privateReplies: replies })
  }
  const unavailable = (
    <section className="ew-shell ew-pad ew-stack">
      <h2>Invitation unavailable</h2>
      <p>This preview requires an active link in the browser that created the event.</p>
      <button className="ew-line" onClick={() => ctx.go('/world/private?view=invited')}>
        My invitations
      </button>
    </section>
  )
  if (hash || ctx.q.has('invite')) {
    const match = ctx.q.size === 0 ? fromInvitation(list, hash) : null
    return match ? (
      <Guest
        key={match.guest.token}
        {...match}
        commit={(event) => {
          ctx.update({
            privateEvents: list.map((row) => (row.id === event.id ? event : row)),
            privateReplies: {
              ...((ctx.store.privateReplies as Record<string, string>) || {}),
              [event.id]: match.guest.token,
            },
          })
        }}
      />
    ) : (
      unavailable
    )
  }
  if (ctx.q.has('view')) return ctx.q.get('view') === 'invited' ? <Inbox ctx={ctx} /> : unavailable
  if (!ctx.q.has('id')) return <Home ctx={ctx} agent={agent} />
  const event = list.find((e) => e.id === ctx.q.get('id'))
  return event ? <Host key={event.id} ctx={ctx} event={event} commit={commit} /> : unavailable
}
function Routed(props: Props) {
  const { hash } = useLocation()
  return <PrivatePage {...props} hash={hash} />
}
const ReviewedPrivateEvents = withAgentTransfer('plan_private_event', PrivateEvents)
export default ReviewedPrivateEvents
function PrivateEvents(props: Props) {
  const routed = useInRouterContext()
  return routed ? (
    <Routed {...props} />
  ) : (
    <PrivatePage {...props} hash={typeof window === 'undefined' ? '' : window.location.hash} />
  )
}
