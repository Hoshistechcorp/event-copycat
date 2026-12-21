import type { KiaContext } from './KiaContext'
import React, { useEffect, useState } from 'react'
import {
  ArrowRight,
  Bell,
  Check,
  Flag,
  Heart,
  LockKeyhole,
  Mail,
  MessageCircle,
  Radio,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import {
  access,
  blank,
  defaults,
  due,
  recipients,
  rejected,
  stage,
  future,
  hasReminder,
  reminderTime,
  scheduleLabel,
} from './ConnectState'
import type { Room, Seat, Person, Note, Update, Thread } from './ConnectState'
import './connect.css'

const nav = [
  ['inbox', 'Inbox', Mail],
  ['room', 'Event room', MessageCircle],
  ['after', 'Afterwards', Sparkles],
  ['preferences', 'Alerts', Bell],
] as const
const id = () => crypto.randomUUID()
const toggle = (xs: string[], v: string) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v])
const first = (t?: Seat) => t?.name?.trim().split(' ')[0] || 'Guest'
const text = (s: string) => s.trim().slice(0, 600)
const via = ['Inbox', 'Email', 'SMS', 'WhatsApp', 'Web push']
type Prefs = ReturnType<typeof defaults>
type Connections = { rooms?: Record<string, Room>; prefs?: Record<string, Prefs> }
const emptyConnections: Connections = {}
type Tools = {
  ctx: KiaContext
  room: Room
  seats: Seat[]
  prefs: Prefs
  host: boolean
  adult: boolean
  stamp: (at: number) => string
  seat?: Seat
  person: Person
  save: (v: Partial<Room>) => void
  member: (v: Person, key?: string) => void
  now: number
  end: number
}

export default function Connect({ ctx }: { ctx: KiaContext }) {
  const { event: e, role, page, key, store, go } = ctx
  const root = (store.connect as Connections | undefined) || emptyConnections,
    prefs: Prefs = root.prefs?.[key] || defaults()
  const current: Room = root.rooms?.[e?.id] || blank()
  const [at, setAt] = useState(Date.now)
  const [who, choose] = useState<string>(() => ctx.q?.get('pass') || '')
  useEffect(() => {
    const n = setInterval(() => setAt(Date.now()), 10000)
    return () => clearInterval(n)
  }, [])
  const now = Math.max(at, Date.now())
  const seats = access(store.tickets || [], e?.id)
  const room = due(current, seats, now, prefs.marketing.includes('Inbox'))
  const save = (v: Partial<Room>) =>
    ctx.update({ connect: { ...root, rooms: { ...root.rooms, [e.id]: { ...room, ...v } } } })
  useEffect(() => {
    if (room !== current) ctx.update({ connect: { ...root, rooms: { ...root.rooms, [e.id]: room } } })
  }, [room, current, ctx, e, root])
  const setPrefs = (v: Partial<Prefs>) =>
    ctx.update({ connect: { ...root, prefs: { ...root.prefs, [key]: { ...prefs, ...v } } } })
  const host = role === 'host',
    guest = role === 'guest',
    adult = e?.age === 'adult'
  const seat = guest ? (who ? seats.find((t) => t.id === who) : seats[0]) : undefined
  const visit = (path: string) => {
    const params = new URLSearchParams()
    if (e?.id) params.set('id', e.id)
    if (seat) params.set('pass', seat.id)
    go('/world/' + path + (params.size ? '?' + params.toString() : ''))
  }
  const person: Person = seat ? room.people[seat.id] || {} : {}
  const member = (changes: Person, k = seat?.id) => {
    if (k) save({ people: { ...room.people, [k]: { ...room.people[k], ...changes } } })
  }
  const end = new Date(e?.end || e?.date).getTime() + (e?.end ? 0 : 10800000)
  const stamp = (n: number) =>
    new Date(n).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: e?.zone,
    })
  const tools = { ctx, room, seats, prefs, host, adult, stamp, seat, person, save, member, now, end }
  const special =
    role === 'door'
      ? ['door', 'Open scanner']
      : role === 'owner'
        ? ['venues', 'View spaces']
        : ['brands', 'View campaigns']
  const selected =
    page === 'preferences'
      ? 'Your alerts'
      : page === 'room'
        ? 'Event room'
        : page === 'after'
          ? 'After the event'
          : host
            ? 'Host inbox'
            : 'Your inbox'
  return (
    <section className="ec-main">
      <header className="ec-head">
        <div>
          <p className="ec-tag">
            {page === 'preferences' ? 'Your profile' : e?.title || 'Select an event'}
          </p>
          <h1>{selected}</h1>
        </div>
        {page !== 'preferences' && e && (
          <button className="ec-link" onClick={() => visit('event')}>
            Event details <ArrowRight size={16} />
          </button>
        )}
      </header>
      <nav aria-label="Communication" className="ec-tabs">
        {nav.map(([path, title, Icon]) => (
          <button
            key={path}
            className={page === path ? 'ec-on' : ''}
            aria-current={page === path ? 'page' : undefined}
            onClick={() => visit(path)}
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
      </nav>
      {guest && seat && seats.length > 1 && page !== 'preferences' && (
        <label className="ec-person">
          Ticket in this preview
          <select value={seat?.id} onChange={(ev) => choose(ev.target.value)}>
            {seats.map((s, i) => (
              <option value={s.id} key={s.id}>
                {i + 1} · {s.name} · {s.status === 'used' ? 'Checked in' : s.tier}
              </option>
            ))}
          </select>
        </label>
      )}
      <div key={[page, role, seat?.id, e?.id, key].join(':')}>
        {page === 'preferences' ? (
          <Settings prefs={prefs} apply={setPrefs} />
        ) : e?.cancelled ? (
          <div className="ec-box">
            <h2>Event cancelled</h2>
            <p>Guest access has closed.</p>
            <button className="ec-primary" onClick={() => go('/world/tickets')}>
              My tickets
            </button>
          </div>
        ) : guest && who && !seat ? (
          <div className="ec-box">
            <h2>This pass is inactive.</h2>
            <button className="ec-primary" onClick={() => go('/world/tickets')}>
              My tickets
            </button>
          </div>
        ) : !e || (!host && !seat) ? (
          <div className="ec-box">
            <LockKeyhole />
            <h2>{guest ? 'Your ticket opens this space.' : 'This space is private.'}</h2>
            <p>
              {guest
                ? 'Reserve your place to see updates for this event.'
                : 'Only attending guests and their host can open this event space.'}
            </p>
            <button
              className="ec-primary"
              onClick={() => (guest ? visit('event') : go('/world/' + special[0]))}
            >
              {guest ? 'Find a place' : special[1]} <ArrowRight size={17} />
            </button>
          </div>
        ) : page === 'room' ? (
          <Discussion {...tools} />
        ) : page === 'after' ? (
          <After {...tools} />
        ) : (
          <div className="ec-grid">
            <Updates {...tools} />
            <Inbox {...tools} />
          </div>
        )}
      </div>
    </section>
  )
}

function Channels({
  selected,
  change,
  required = false,
}: {
  selected: string[]
  change: (v: string[]) => void
  required?: boolean
}) {
  return (
    <div className="ec-chips">
      {via.map((v) => (
        <button
          key={v}
          type="button"
          disabled={required && v === 'Inbox'}
          aria-pressed={selected.includes(v)}
          onClick={() => change(toggle(selected, v))}
        >
          {selected.includes(v) && <Check size={13} />}
          {v}
        </button>
      ))}
    </div>
  )
}
function Settings({ prefs: p, apply }: { prefs: Prefs; apply: (v: Partial<Prefs>) => void }) {
  return (
    <div className="ec-grid">
      <div className="ec-box">
        <h2>Tickets &amp; changes</h2>
        <p>Receipts, reminders, venue changes and cancellations stay in your inbox.</p>
        <Channels selected={p.event} change={(event) => apply({ event })} required />
        <hr />
        <h2>Invites &amp; offers</h2>
        <p>Choose where to hear about the next event or a partner offer. Each channel is optional.</p>
        <Channels selected={p.marketing} change={(marketing) => apply({ marketing })} />
        <button className="ec-link" disabled={!p.marketing.length} onClick={() => apply({ marketing: [] })}>
          Unsubscribe from all offers
        </button>
      </div>
      <div className="ec-box ec-tint">
        <Bell />
        <h2>Room activity</h2>
        <label>
          Notification frequency
          <select value={p.room} onChange={(e) => apply({ room: e.target.value })}>
            {['All messages', 'Mentions only', 'Off'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <p>
          Choices save in this browser. External delivery and background notifications are off in preview.
        </p>
      </div>
    </div>
  )
}

function Updates({ ctx, room: r, save, seats, host, seat, stamp, prefs, now }: Tools) {
  const [body, write] = useState(''),
    [target, pick] = useState('All guests'),
    [when, time] = useState(''),
    [channels, setChannels] = useState(['Inbox', 'Email']),
    [preview, show] = useState(false)
  const [hours, preset] = useState(0)
  const start = ctx.event.date,
    scheduled = !!(hours || when)
  const at = hours ? reminderTime(start, hours) : when ? new Date(when).getTime() : now
  const duplicate = scheduled && hasReminder(r.updates, at, target)
  const label = scheduled ? scheduleLabel(at, ctx.event.zone) : 'Now'
  function chooseHours(h: number) {
    preset(h)
    time('')
    if (!body.trim()) write('See you at ' + ctx.event.title + '. Have your ticket ready at the door.')
  }
  const contacts = recipients(seats, target, r.people, false)
  const targets = [
    'All guests',
    'Checked in',
    'Not checked in',
    ...Array.from(new Set(seats.map((s) => 'Tier · ' + s.tier))),
  ]
  const allowed =
    text(body) && (contacts.length > 0 || scheduled) && !duplicate && (!scheduled || future(at, now))
  const list = r.updates.filter(
    (n) =>
      host ||
      (n.posted && n.contacts?.includes(seat!.id) && (!n.marketing || prefs.marketing.includes('Inbox'))),
  )
  const send = () => {
    if (!allowed || (scheduled && !future(at, Date.now()))) return
    const item: Update = {
      id: id(),
      body: text(body),
      target,
      at,
      via: channels,
      kind: hours ? 'reminder' : 'update',
    }
    const next = due({ ...r, updates: [item, ...r.updates] }, seats, now, false)
    save({ updates: next.updates })
    write('')
    show(false)
    time('')
    preset(0)
  }
  return (
    <div className="ec-stack">
      {host && (
        <div className="ec-box">
          <p className="ec-tag">
            <Radio size={16} /> Host announcement
          </p>
          <h2>{preview ? 'Guest preview' : 'Share an update'}</h2>
          {scheduled && (
            <small role="status">
              {hours ? hours + 'h before · ' : ''}
              {label}
            </small>
          )}
          {scheduled && !future(at, now) && <small role="alert">Choose a future time.</small>}
          {duplicate && <small role="alert">A reminder already covers this audience at that time.</small>}
          {!preview ? (
            <>
              <label>
                Audience
                <select value={target} onChange={(e) => pick(e.target.value)}>
                  {targets.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Event update
                <textarea
                  rows={3}
                  value={body}
                  onChange={(e) => write(e.target.value)}
                  placeholder="The doors open at 7. Bring your ticket."
                  maxLength={600}
                />
              </label>
              <strong>Remind guests</strong>
              <div className="ec-chips">
                {[24, 2].map((h) => (
                  <button
                    key={h}
                    aria-pressed={hours === h}
                    disabled={!future(reminderTime(start, h), now)}
                    onClick={() => chooseHours(h)}
                  >
                    {h}h before
                  </button>
                ))}
                {scheduled && (
                  <button
                    onClick={() => {
                      preset(0)
                      time('')
                    }}
                  >
                    Clear time
                  </button>
                )}
              </div>
              <details>
                <summary>Schedule &amp; channels</summary>
                <label>
                  Optional time · your device time zone
                  <input
                    type="datetime-local"
                    value={when}
                    onChange={(e) => {
                      preset(0)
                      time(e.target.value)
                    }}
                  />
                </label>
                <Channels selected={channels} change={setChannels} required />
                <small>
                  Only the local inbox works here. Scheduled updates run when this event space is open.
                </small>
              </details>
              <button className="ec-primary" disabled={!allowed} onClick={() => show(true)}>
                {scheduled
                  ? 'Review schedule'
                  : 'Preview for ' + contacts.length + (contacts.length === 1 ? ' place' : ' places')}{' '}
                <ArrowRight size={17} />
              </button>
              {!contacts.length && (
                <small>No eligible tickets here yet. Scheduled updates check again at delivery.</small>
              )}
            </>
          ) : (
            <>
              <div className="ec-item">
                <strong>From your host</strong>
                <p>{text(body)}</p>
                <small>
                  {target} · {contacts.length} places now · {channels.join(' · ')}
                </small>
              </div>
              <small>Local preview only. No external messages will be sent.</small>
              <div className="ec-actions">
                <button className="ec-primary" disabled={!allowed} onClick={send}>
                  {scheduled ? 'Confirm local schedule' : 'Post to inbox'}
                </button>
                <button className="ec-link" onClick={() => show(false)}>
                  Edit
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <div className="ec-box ec-tint">
        <h2>{host ? 'Activity' : 'Host updates'}</h2>
        {!list.length && (
          <p>
            {host
              ? 'Scheduled and posted updates will appear here.'
              : 'You’re on the list. Watch for event updates here.'}
          </p>
        )}
        {list.map((n) => (
          <article key={n.id} className="ec-item">
            <small>
              {n.posted ? 'Posted' : 'Scheduled'} ·{' '}
              {n.posted ? stamp(n.at) : scheduleLabel(n.at, ctx.event.zone)}
            </small>
            <p>{n.body}</p>
            {host ? (
              <>
                <small>
                  {n.target} ·{' '}
                  {n.posted
                    ? n.contacts?.length + ' inbox copies · ' + (n.ack?.length || 0) + ' confirmed'
                    : 'Waiting'}
                </small>
                {n.via.length > 1 && (
                  <small>{n.via.filter((c) => c !== 'Inbox').join(', ')} · external delivery off</small>
                )}
                {!n.posted && (
                  <button
                    className="ec-link"
                    onClick={() => save({ updates: r.updates.filter((m) => m.id !== n.id) })}
                  >
                    Cancel schedule
                  </button>
                )}
              </>
            ) : (
              <button
                className="ec-link"
                disabled={n.ack?.includes(seat!.id)}
                onClick={() =>
                  save({
                    updates: r.updates.map((m) =>
                      m.id === n.id ? { ...m, ack: [...(m.ack || []), seat!.id] } : m,
                    ),
                  })
                }
              >
                {n.ack?.includes(seat!.id) ? 'Acknowledged' : 'Got it'} <Check size={15} />
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}

function Inbox({ ctx, host, adult, seat, seats, room: r, save, stamp, now }: Tools) {
  const [q, query] = useState(''),
    [draft, write] = useState(''),
    [selected, select] = useState('')
  const active = host ? selected : seat?.id
  const matches = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase())
  const recent = r.threads.filter((t) => t.ticket === active)
  const people = seats.filter((t) =>
    r.threads.some((m) => m.ticket === t.id && matches(m.text + ' ' + t.name)),
  )
  const market = (ctx.store.market?.offers || []).filter(
    (o) => o.eventId === ctx.event.id && matches(o.brandName + ' ' + o.message),
  )
  const requests = (ctx.store.requests || []).filter(
    (o) => o.eventId === ctx.event.id && matches(o.title + ' ' + o.body),
  )
  const open = (ticket: string) => {
    select(ticket)
    write('')
    save({ threads: r.threads.map((m) => (m.ticket === ticket ? { ...m, read: true } : m)) })
  }
  const send = () => {
    if (!active || !text(draft) || !adult || !seats.some((s) => s.id === active)) return
    const n: Thread = {
      id: id(),
      ticket: active,
      at: now,
      text: text(draft),
      from: host ? 'host' : active,
      read: host,
    }
    save({ threads: [...r.threads, n] })
    write('')
  }
  const contact = seats.find((t) => t.id === active)
  return (
    <div className="ec-box">
      <p className="ec-tag">
        <LockKeyhole size={14} /> Private
      </p>
      <h2>{host ? 'Conversations' : adult ? 'Ask your host' : 'Family event'}</h2>
      {host && !active && (
        <>
          <input
            aria-label="Search conversations"
            type="search"
            value={q}
            placeholder="Search this event"
            onChange={(e) => query(e.target.value)}
          />
          {!people.length && !market.length && !requests.length && (
            <p>No matching questions, offers or requests yet.</p>
          )}
          {adult &&
            people.map((s) => (
              <button key={s.id} className="ec-row" onClick={() => open(s.id)}>
                <span>
                  <strong>{s.name}</strong>
                  <small>{r.threads.filter((m) => m.ticket === s.id && !m.read).length} unread</small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
          {market.map((o) => (
            <button
              key={o.id}
              className="ec-row"
              onClick={() => ctx.go('/world/offers?id=' + encodeURIComponent(ctx.event.id))}
            >
              <span>
                <strong>{o.brandName}</strong>
                <small>
                  {o.kind} ·{' '}
                  {['sent', 'countered'].includes(o.status) &&
                  o.expires < new Date().toISOString().slice(0, 10)
                    ? 'expired'
                    : o.status}
                </small>
                {o.message}
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
          {requests.map((o) => (
            <button
              key={o.id}
              className="ec-row"
              onClick={() => ctx.go('/world/venues?requests=1&id=' + encodeURIComponent(ctx.event.id))}
            >
              <span>
                <strong>{o.title}</strong>
                <small>Venue · {o.status}</small>
                {o.body}
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </>
      )}
      {!adult && (
        <p>
          Guest chat and private replies are disabled at all-ages events. Host updates remain available.
        </p>
      )}
      {adult && active && contact && (
        <>
          {host && (
            <button className="ec-link" onClick={() => open('')}>
              ← All conversations
            </button>
          )}
          <p>Only {host ? contact.name : 'the host'} can see your reply.</p>
          {recent.map((m) => (
            <div className="ec-item" key={m.id}>
              <small>
                {m.from === 'host' ? 'Host' : first(contact)} · {stamp(m.at)}
              </small>
              <p>{m.text}</p>
            </div>
          ))}
          <label>
            {host ? 'Reply to guest' : 'Your question'}
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => write(e.target.value)}
              placeholder={host ? 'Thanks for asking…' : 'Is there step-free access?'}
              maxLength={600}
            />
          </label>
          {host && (
            <button
              className="ec-link"
              onClick={() => write('Thanks for asking. I’ll check with our team and update you here.')}
            >
              Use quick reply
            </button>
          )}
          <button disabled={!text(draft)} className="ec-primary" onClick={send}>
            {host ? 'Post reply' : 'Ask privately'} <ArrowRight size={16} />
          </button>
        </>
      )}
    </div>
  )
}

function Discussion({
  room: r,
  seats,
  seat,
  person: p,
  save,
  host,
  adult,
  member,
  now,
  stamp,
  end,
  ctx,
}: Tools) {
  const [draft, write] = useState(''),
    [warn, error] = useState(''),
    [report, select] = useState(''),
    [filter, edit] = useState(r.filter || '')
  const state = stage(end, now)
  const me = host ? 'host' : seat!.id
  const label = (from: string) =>
    from === 'host' ? 'Host' : r.people[from]?.listed ? first(seats.find((s) => s.id === from)) : 'Guest'
  const pinned = r.messages.find((n) => n.id === r.pin && !n.hidden && !p.blocked?.includes(n.from))
  const visible = r.messages.filter((n) => !n.hidden && n.id !== pinned?.id && !p.blocked?.includes(n.from))
  const limited = p.muted || r.locked
  const canPost = adult && state === 'Open' && (host || !limited)
  const latest = r.updates.find((m) => m.posted && !m.marketing && (host || m.contacts?.includes(me)))
  const moderate = (n: Note, action: string) => {
    const removal = action === 'Remove member'
    if (!host) return
    const log = [action + ' · ' + label(n.from) + ' · ' + stamp(now), ...r.log]
    if (action === 'Delete post')
      save({ messages: r.messages.map((m) => (m.id === n.id ? { ...m, hidden: true } : m)), log })
    else if (action === 'Pin' || action === 'Unpin') save({ pin: action === 'Pin' ? n.id : '', log })
    else if (n.from !== 'host')
      save({
        people: {
          ...r.people,
          [n.from]: {
            ...r.people[n.from],
            ...(removal ? { removed: true, listed: false } : { muted: action === 'Mute' }),
          },
        },
        log,
      })
  }
  const send = () => {
    if (!canPost || !text(draft)) return
    const reason = rejected(r.messages, me, Date.now(), text(draft), r.filter || '', !!r.slow && !host)
    if (reason) {
      error(reason)
      return
    }
    save({ messages: [...r.messages, { id: id(), at: Date.now(), from: me, text: text(draft) }] })
    write('')
    error('')
  }
  const alerts = r.reports.filter((item) => !item.reviewed)
  const list = seats.filter(
    (s) =>
      r.people[s.id]?.listed &&
      !r.people[s.id]?.removed &&
      !r.people[s.id]?.left &&
      !p.blocked?.includes(s.id),
  )
  const post = (n: Note) => (
    <article className={'ec-item ' + (pinned === n ? 'ec-pinned' : '')} key={n.id}>
      <small>
        {pinned === n ? 'Pinned · ' : ''}
        {label(n.from)} · {stamp(n.at)}
      </small>
      <p>{n.text}</p>
      {state === 'Open' && (
        <div className="ec-actions">
          <button
            className="ec-link"
            aria-label="Appreciate post"
            aria-pressed={!!n.likes?.includes(me)}
            onClick={() =>
              save({
                messages: r.messages.map((m) =>
                  m.id === n.id ? { ...m, likes: toggle(m.likes || [], me) } : m,
                ),
              })
            }
          >
            <Heart size={16} fill={n.likes?.includes(me) ? 'currentColor' : 'none'} />{' '}
            {n.likes?.length || 0}
          </button>
          {host ? (
            <>
              <button className="ec-link" onClick={() => moderate(n, pinned === n ? 'Unpin' : 'Pin')}>
                {pinned === n ? 'Unpin' : 'Pin'}
              </button>
              <button className="ec-link" onClick={() => moderate(n, 'Delete post')}>
                Delete post
              </button>
              {n.from !== me && (
                <>
                  <button
                    className="ec-link"
                    onClick={() => moderate(n, r.people[n.from]?.muted ? 'Unmute' : 'Mute')}
                  >
                    {r.people[n.from]?.muted ? 'Unmute' : 'Mute'}
                  </button>
                  {!r.people[n.from]?.removed && (
                    <button className="ec-link" onClick={() => moderate(n, 'Remove member')}>
                      Remove member
                    </button>
                  )}
                </>
              )}
            </>
          ) : n.from !== me ? (
            <>
              <button className="ec-link" onClick={() => select(report === n.id ? '' : n.id)}>
                <Flag size={14} /> Report
              </button>
              {n.from !== 'host' && (
                <button
                  className="ec-link"
                  onClick={() => member({ blocked: toggle(p.blocked || [], n.from) })}
                >
                  Block
                </button>
              )}
            </>
          ) : (
            <button
              className="ec-link"
              onClick={() =>
                save({
                  messages: r.messages.map((m) => (m.id === n.id ? { ...m, hidden: true } : m)),
                  log: ['Author removed a post · ' + stamp(now), ...r.log],
                })
              }
            >
              Delete my post
            </button>
          )}
        </div>
      )}
      {report === n.id && (
        <div className="ec-chips">
          {['Spam', 'Harassment', 'Safety'].map((reason) => (
            <button
              key={reason}
              onClick={() => {
                save({ reports: [{ id: id(), about: n.id, by: me, reason }, ...r.reports] })
                select('')
              }}
            >
              {reason}
            </button>
          ))}
        </div>
      )}
      {r.reports.some((f) => f.by === me && f.about === n.id) && (
        <small>Saved in the local review queue.</small>
      )}
    </article>
  )
  if (!adult || state === 'Archived' || p.left || p.removed)
    return (
      <div className="ec-box">
        <LockKeyhole />
        <h2>
          {!adult
            ? 'Announcements only'
            : state === 'Archived'
              ? 'Room archived'
              : 'You’re outside the room.'}
        </h2>
        <p>
          {!adult
            ? 'At all-ages events the guest list stays hidden and group chat is off.'
            : state === 'Archived'
              ? 'This conversation closed 30 days after the event.'
              : 'Your ticket and important host updates stay available.'}
        </p>
        {p.left && !p.removed && adult && state === 'Open' && (
          <button className="ec-primary" onClick={() => member({ left: false })}>
            Rejoin room
          </button>
        )}
        <button className="ec-link" onClick={() => ctx.go('/world/inbox')}>
          Open inbox <ArrowRight size={16} />
        </button>
      </div>
    )
  return (
    <div className="ec-grid">
      <div className="ec-box">
        <p className="ec-tag">
          <LockKeyhole size={14} /> {state} · Attendees &amp; host
        </p>
        {latest && (
          <article className="ec-item ec-pinned">
            <small>Host update</small>
            <p>{latest.body}</p>
          </article>
        )}
        {pinned && post(pinned)}
        {!pinned && !visible.length && (
          <>
            <h2>Meet before you arrive.</h2>
            <p>Ask where to meet or welcome a first-timer. Keep names and contact details private.</p>
          </>
        )}
        {visible.map(post)}
        {canPost ? (
          <>
            <label>
              Message the room
              <textarea
                value={draft}
                onChange={(e) => {
                  write(e.target.value)
                  error('')
                }}
                maxLength={600}
                rows={2}
                placeholder="Anyone meeting by the entrance?"
              />
            </label>
            <small>
              {r.slow ? 'One post every 30 seconds. ' : ''}Posting as {label(me)} · No guest DMs
            </small>
            {warn && <p role="alert">{warn}</p>}
            <button className="ec-primary" disabled={!text(draft)} onClick={send}>
              Post message <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <p>
            {state !== 'Open'
              ? 'Posting ended seven days after the event.'
              : p.muted
                ? 'The host has muted posting for your ticket.'
                : 'Only the host can post right now.'}
          </p>
        )}
      </div>
      <aside className="ec-stack">
        {host && (
          <div className="ec-box ec-tint">
            <h2>Host controls</h2>
            <label className="ec-check">
              <input type="checkbox" checked={!!r.locked} onChange={() => save({ locked: !r.locked })} />
              Announcements only
            </label>
            <label className="ec-check">
              <input type="checkbox" checked={!!r.slow} onChange={() => save({ slow: !r.slow })} />
              Slow mode
            </label>
            <details>
              <summary>Word filter</summary>
              <input
                aria-label="Filtered words"
                value={filter}
                placeholder="Separate words with commas"
                onChange={(e) => edit(e.target.value)}
                maxLength={200}
              />
              <button
                className="ec-link"
                disabled={filter === (r.filter || '')}
                onClick={() => save({ filter })}
              >
                Save filter
              </button>
            </details>
            <details>
              <summary>Review queue ({alerts.length})</summary>
              {alerts.map((a) => (
                <div className="ec-item" key={a.id}>
                  <strong>{a.reason}</strong>
                  <p>{r.messages.find((m) => m.id === a.about)?.text}</p>
                  <button
                    className="ec-link"
                    onClick={() =>
                      save({
                        reports: r.reports.map((m) => (m.id === a.id ? { ...m, reviewed: true } : m)),
                        log: ['Reviewed ' + a.reason + ' · ' + stamp(now), ...r.log],
                      })
                    }
                  >
                    Mark reviewed
                  </button>
                </div>
              ))}
              <small>Host preview only. No report leaves this device.</small>
            </details>
            <details>
              <summary>Activity log ({r.log.length})</summary>
              {r.log.map((s, i) => (
                <small key={i}>{s}</small>
              ))}
            </details>
          </div>
        )}
        <div className="ec-box">
          <Users />
          <h2>Who’s going</h2>
          {!host && (
            <label className="ec-check">
              <input type="checkbox" checked={!!p.listed} onChange={() => member({ listed: !p.listed })} />
              Show my first name here
            </label>
          )}
          <p>
            {list.length ? list.map((s) => first(s)).join(' · ') : 'Names are hidden unless guests opt in.'}
          </p>
          {!host && !!p.blocked?.length && (
            <button className="ec-link" onClick={() => member({ blocked: [] })}>
              Unblock all ({p.blocked.length})
            </button>
          )}
          {!host && (
            <button className="ec-link" onClick={() => member({ left: true, listed: false })}>
              Leave room <X size={14} />
            </button>
          )}
          <small>Read only after 7 days. Archived after 30 days.</small>
        </div>
      </aside>
    </div>
  )
}

function After({ ctx, seat, seats, room: r, save, member, person: p, host, prefs, now, adult }: Tools) {
  const [next, write] = useState(r.next || ''),
    [message, note] = useState(p.review || ''),
    [score, rate] = useState(p.rating || 0)
  const [options, setOptions] = useState(r.choices || ['Saturday morning', 'Sunday afternoon'])
  const checked = seats.filter((s) => s.status === 'used' && !(s as Seat & { pending?: boolean }).pending),
    members = checked.filter((s) => r.people[s.id]?.circle)
  const ratings = checked.map((s) => r.people[s.id]?.rating).filter((n): n is number => !!n)
  const topics = r.choices || options,
    votes = topics.map((_, i) => members.filter((s) => r.people[s.id]?.vote === i).length)
  const target = recipients(seats, 'Circle members', r.people, prefs.marketing.includes('Inbox'))
  const news = r.updates.find((n) => n.marketing)
  const [saved, confirm] = useState(false)
  if (!host && (seat as Seat & { pending?: boolean })?.pending)
    return (
      <div className="ec-box">
        <h2>Entry still provisional</h2>
        <p>Door staff need to reconcile this pass before you can leave feedback.</p>
      </div>
    )
  if (!host && seat?.status !== 'used')
    return (
      <div className="ec-box">
        <LockKeyhole />
        <h2>Check in first.</h2>
        <p>Only guests who entered can review this event or record attendance.</p>
        <button className="ec-primary" onClick={() => ctx.go('/world/tickets')}>
          Find my ticket <ArrowRight size={17} />
        </button>
      </div>
    )
  return (
    <div className="ec-grid">
      {host ? (
        <div className="ec-box">
          <p className="ec-tag">Verified visits</p>
          <h2>{checked.length} checked in</h2>
          <p>
            {ratings.length
              ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) +
                ' / 5 from ' +
                ratings.length +
                ' reviews'
              : 'No ratings yet.'}
          </p>
          {checked.map(
            (s) =>
              r.people[s.id]?.review && (
                <div key={s.id} className="ec-item">
                  <small>Private feedback</small>
                  <p>{r.people[s.id].review}</p>
                </div>
              ),
          )}
          {adult && (
            <>
              <hr />
              <h2>Run it back</h2>
              <label>
                Next invitation
                <input
                  value={next}
                  onChange={(e) => write(e.target.value)}
                  maxLength={150}
                  placeholder="A sunset session next Saturday?"
                />
              </label>
              <small>{target.length} eligible · Checked in, joined and opted into invitations.</small>
              <button
                className="ec-primary"
                disabled={!text(next) || !target.length || news?.body === text(next)}
                onClick={() =>
                  save({
                    next: text(next),
                    updates: [
                      {
                        id: id(),
                        target: 'Circle members',
                        body: text(next),
                        at: now,
                        posted: now,
                        contacts: target,
                        via: ['Inbox'],
                        marketing: true,
                      },
                      ...r.updates,
                    ],
                  })
                }
              >
                Invite in preview
              </button>
              {news && <p role="status">Last invitation · {news.contacts?.length} inbox copies</p>}
            </>
          )}
        </div>
      ) : (
        <div className="ec-box">
          <p className="ec-tag">Checked in</p>
          <h2>How was it?</h2>
          <div className="ec-chips">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={n + ' of 5'}
                aria-pressed={score === n}
                onClick={() => {
                  rate(n)
                  confirm(false)
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <label>
            Private feedback for the host
            <textarea
              value={message}
              rows={3}
              maxLength={600}
              onChange={(e) => {
                note(e.target.value)
                confirm(false)
              }}
              placeholder="What should they keep or change?"
            />
          </label>
          <button
            className="ec-primary"
            disabled={!score}
            onClick={() => {
              member({ rating: score, review: text(message) })
              confirm(true)
            }}
          >
            {saved ? 'Feedback saved' : p.rating ? 'Update feedback' : 'Save feedback'}
          </button>
          {adult && (
            <>
              <hr />
              <label className="ec-check">
                <input type="checkbox" checked={!!p.share} onChange={() => member({ share: !p.share })} />
                Include this visit on AuraLink
              </label>
              <small>Preference only. AuraLink sync is off in this preview.</small>
            </>
          )}
        </div>
      )}
      <div className="ec-box ec-tint">
        <Sparkles />
        <h2>{adult ? 'Your event Circle' : 'Thank you for coming.'}</h2>
        {!adult ? (
          <p>Social features stay off at family events.</p>
        ) : host ? (
          <>
            <p>{members.length} members · Choose two times for the next meetup.</p>
            {options.map((o, i) => (
              <label key={i}>
                Option {i + 1} · {votes[i]} votes
                <input
                  value={o}
                  disabled={!!r.choices || votes.some(Boolean)}
                  maxLength={65}
                  onChange={(e) => setOptions(options.map((x, j) => (i === j ? e.target.value : x)))}
                />
              </label>
            ))}
            {!r.choices && !votes.some(Boolean) && (
              <button
                className="ec-primary"
                disabled={options.some((o) => !o.trim()) || options[0].trim() === options[1].trim()}
                onClick={() => save({ choices: options.map(text) })}
              >
                Save poll
              </button>
            )}
          </>
        ) : !p.circle ? (
          <>
            <p>Choose the next meetup with other guests. Invitations need separate permission.</p>
            <button className="ec-primary" onClick={() => member({ circle: true })}>
              Join the Circle
            </button>
          </>
        ) : (
          <>
            <p>Which works for you? Vote once, change it anytime.</p>
            {topics.map((o, i) => (
              <button
                className="ec-row"
                key={i}
                aria-pressed={p.vote === i}
                onClick={() => member({ vote: i })}
              >
                <span>{o}</span>
                {p.vote === i && <Check size={15} />}
                <b>{votes[i]}</b>
              </button>
            ))}
            <small>
              {prefs.marketing.includes('Inbox')
                ? 'You opted in to inbox invitations.'
                : 'Inbox invitations are off.'}
            </small>
            <button className="ec-link" onClick={() => ctx.go('/world/preferences')}>
              Manage alerts <ArrowRight size={15} />
            </button>
            <button className="ec-link" onClick={() => member({ circle: false, vote: undefined })}>
              Leave Circle
            </button>
          </>
        )}
      </div>
    </div>
  )
}
