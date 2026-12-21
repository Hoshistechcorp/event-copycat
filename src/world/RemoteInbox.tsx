import type { KiaContext } from './KiaContext'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { future, hasReminder, reminderTime, scheduleLabel } from './ConnectState'
import { ArrowRight, LockKeyhole, RefreshCw, Mail, ShieldCheck } from 'lucide-react'

type InboxContext = Pick<KiaContext, 'go'> & {
  session?: { access_token: string; user?: { id: string } } | null
}
type PageRows = {
  Inbox: Item[]
  Alerts: AlertSettings
  Room: Room
  Broadcasts: Broadcast[]
  Review: Review[]
}
type InboxView = {
  [Page in keyof PageRows]: { scope: string; page: Page; rows: PageRows[Page] }
}[keyof PageRows]
type EventRef = {
  id: string
  title: string
  startsAt: string
  lead: boolean
  chat: boolean
  tiers: { id: string; name: string }[]
}
type Item = {
  id: string
  kind: string
  event: string
  at: number
  body: string
  title: string
  mine: number
  conversation?: string
}
type AlertSettings = { service: string[]; marketing: string[]; activity: string; phoneVerified: boolean }
type Index = { events: EventRef[]; providers: string[]; reviewer: boolean }
type Action = (path: string, body: unknown, done?: () => void) => void
type Post = { id: string; at: number; name?: string; body: string; mine: boolean; host: boolean }
type Room = {
  people: string[]
  words?: string[]
  messages: Post[]
  pin?: string
  readOnly: boolean
  alias: string
  locked: boolean
  slow: boolean
}
type Broadcast = {
  id: string
  target: string
  body: string
  kind: string
  posted?: number
  at: number
  counts: { status: string; channel: string; n: number }[]
}
type Review = { id: string; at: number; reason: string; body: string }
const channelNames: Record<string, string> = {
  email: 'Email',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  inbox: 'Inbox',
}
const date = (n: number) =>
  new Date(n).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const toggle = (xs: string[], v: string) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v])
const base = (() => {
  try {
    const dest = new URL(import.meta.env.VITE_EVENTS_API_URL)
    if (dest.search || dest.hash || dest.username || dest.password) return ''
    if (
      dest.protocol !== 'https:' &&
      !(dest.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(dest.hostname))
    )
      return ''
    return dest.href.replace(/\/$/, '') + '/v1/comms/'
  } catch {
    return ''
  }
})()

export default function RemoteInbox({ ctx }: { ctx: InboxContext }) {
  if (!base || !ctx.session?.access_token || !ctx.session.user?.id)
    return (
      <section className="ew-shell ew-pad ew-stack">
        <span className="ew-kicker">
          <LockKeyhole size={16} /> Private messages
        </span>
        <h1>{base ? 'Sign in to see your updates.' : 'Your inbox is offline.'}</h1>
        <p>
          {base
            ? 'Use the verified account that holds your ticket or manages the event.'
            : 'The ticket server is not connected here. Try the sample inbox in this browser.'}
        </p>
        <div className="ew-row wrap">
          <button className="ew-primary" onClick={() => ctx.go(base ? '/signin' : '/world/inbox')}>
            {base ? 'Sign in' : 'Open sample inbox'} <ArrowRight size={17} />
          </button>
          <button className="ew-line" onClick={() => ctx.go('/world/guide')}>
            View guide
          </button>
        </div>
      </section>
    )
  return <Connected ctx={ctx} key={ctx.session.user.id} />
}

function Connected({ ctx }: { ctx: InboxContext }) {
  const [index, setIndex] = useState<Index>(),
    [choice, choose] = useState(''),
    [page, show] = useState<keyof PageRows>('Inbox')
  const [data, setData] = useState<InboxView>(),
    [busy, work] = useState(false),
    [note, notify] = useState(''),
    [error, fail] = useState('')
  const [refresh, trigger] = useState(0)
  const running = useRef(false)
  const token = ctx.session.access_token
  const ev = index?.events.find((e) => e.id === choice) || index?.events[0]
  const scope = [page, ev?.id].join('/')
  const route =
    page === 'Alerts'
      ? 'preferences'
      : page === 'Room'
        ? ev?.id + '/room'
        : page === 'Broadcasts'
          ? ev?.id + '/broadcasts'
          : page === 'Review'
            ? 'review'
            : 'inbox'
  const view = data?.scope === scope ? data : undefined
  const tabs = [
    'Inbox',
    ...(ev?.chat ? ['Room'] : []),
    ...(ev?.lead ? ['Broadcasts'] : []),
    'Alerts',
    ...(index?.reviewer ? ['Review'] : []),
  ] as (keyof PageRows)[]
  const api = useCallback(
    async (path: string, body?: unknown) => {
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
      const result = await res.json().catch((): null => null)
      if (res.status === 401) throw new Error('Sign in again with a verified email.')
      if (!res.ok || !result)
        throw new Error(
          res.status === 404
            ? 'Messaging is unavailable on this server.'
            : result?.error || 'Unable to load messages.',
        )
      return result
    },
    [token],
  )
  const reload = () => trigger((n) => n + 1)
  useEffect(() => {
    let live = true,
      pending = false
    const load = async () => {
      if (pending || running.current) return
      pending = true
      try {
        const list: Index = await api('events')
        if (!live) return
        setIndex(list)
        const permitted = list.events.find((e) => e.id === ev?.id)
        if (
          (page === 'Review' && !list.reviewer) ||
          (page === 'Room' && !permitted?.chat) ||
          (page === 'Broadcasts' && !permitted?.lead)
        ) {
          show('Inbox')
          setData(undefined)
          return
        }
        const rows = await api(route)
        if (live) {
          setData({ scope, page, rows } as InboxView)
          fail('')
        }
      } catch (e) {
        if (live) {
          setData(undefined)
          fail(
            e instanceof TypeError
              ? 'Cannot reach the server. Check your connection.'
              : (e as Error).message,
          )
        }
      } finally {
        pending = false
      }
    }
    void load()
    const n = setInterval(
      () => {
        if (!document.hidden && page !== 'Alerts') void load()
      },
      page === 'Room' ? 6500 : 20000,
    )
    return () => {
      live = false
      clearInterval(n)
    }
  }, [scope, refresh, api, ev?.id, page, route])
  const act: Action = async (path, body, done) => {
    if (running.current) return
    running.current = true
    work(true)
    fail('')
    notify('')
    try {
      const draft = body as { kind?: string; target?: string; at?: number }
      if (path.endsWith('/broadcasts') && draft.kind === 'reminder') {
        const latest: Broadcast[] = await api(path)
        if (draft.at !== undefined && !future(draft.at, Date.now()))
          throw new Error('Choose a future time.')
        if (hasReminder(latest, draft.at ?? Date.now(), draft.target || 'all')) {
          reload()
          throw new Error('A reminder already covers this audience at that time.')
        }
      }
      const response = await api(path, body)
      if (path === 'preferences') setData({ scope, page: 'Alerts', rows: response })
      done?.()
      notify(
        path.endsWith('/broadcasts')
          ? 'Broadcast schedule updated. Check delivery counts below.'
          : 'Saved to your account.',
      )
      reload()
    } catch (e) {
      fail(
        e instanceof TypeError
          ? 'Check your connection and refresh before retrying.'
          : (e as Error).message,
      )
    } finally {
      running.current = false
      work(false)
    }
  }
  const change = (next: keyof PageRows) => {
    show(next)
    setData(undefined)
    notify('')
    fail('')
  }
  const routeEvent = ev?.id || ''
  return (
    <section className="ew-shell ew-pad ew-stack" style={{ overflowWrap: 'anywhere' }}>
      <div className="ew-row wrap">
        <div>
          <p className="ew-kicker">
            <Mail size={16} /> Ticket service
          </p>
          <h1>Messages</h1>
        </div>
        <button
          disabled={busy}
          className="ew-line"
          onClick={() => {
            reload()
            notify('')
          }}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      {index && (
        <>
          <nav className="ew-row wrap" aria-label="Server messages">
            {tabs.map((p) => (
              <button
                key={p}
                disabled={busy}
                aria-pressed={page === p}
                className={page === p ? 'ew-primary' : 'ew-line'}
                onClick={() => {
                  if (page !== p) change(p)
                }}
              >
                {p}
              </button>
            ))}
          </nav>
          {ev && !['Alerts', 'Review'].includes(page) && (
            <label className="ew-form">
              Your event
              <select
                value={ev.id}
                disabled={busy}
                onChange={(e) => {
                  choose(e.target.value)
                  change('Inbox')
                }}
              >
                {index.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} · {e.lead ? 'Host' : 'Guest'} · {new Date(e.startsAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {note && <p role="status">{note}</p>}
      {!view && !error && <p role="status">Opening your messages…</p>}
      {error && page === 'Room' && !ev?.lead && (
        <button className="ew-line" onClick={() => act(routeEvent + '/membership', { leave: false })}>
          Request re-entry
        </button>
      )}
      <fieldset disabled={busy} key={scope} style={{ padding: 0, border: 0, margin: 0, minWidth: 0 }}>
        {view?.page === 'Inbox' && <Messages ctx={ctx} rows={view.rows} ev={ev} act={act} />}
        {view?.page === 'Alerts' && (
          <Alerts saved={view.rows} act={act} providers={index?.providers || []} />
        )}
        {view?.page === 'Room' && ev && <RoomView room={view.rows} event={ev} act={act} />}
        {view?.page === 'Broadcasts' && ev?.lead && (
          <Composer ev={ev} rows={view.rows} act={act} providers={index?.providers || []} />
        )}
        {view?.page === 'Review' && (
          <div className="ew-stack">
            <h2>Safety reports</h2>
            {!view.rows.length && <p>No pending reports.</p>}
            {view.rows.map((item: Review) => (
              <article key={item.id} className="ew-panel ew-stack">
                <b>{item.reason}</b>
                <p>{item.body}</p>
                <div className="ew-row wrap">
                  <button
                    className="ew-line"
                    onClick={() => act('review', { report: item.id, remove: true })}
                  >
                    Remove post
                  </button>
                  <button
                    className="ew-line"
                    onClick={() => act('review', { report: item.id, remove: false })}
                  >
                    Dismiss report
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </fieldset>
    </section>
  )
}

function Messages({ ctx, ev, rows, act }: { ctx: InboxContext; ev?: EventRef; rows: Item[]; act: Action }) {
  const [search, find] = useState(''),
    [reply, select] = useState<Item>(),
    [draft, write] = useState('')
  const shown = rows.filter(
    (m) =>
      (m.event === ev?.id || m.kind === 'cancellation') &&
      (m.title + ' ' + m.body).toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <div className="ew-duo">
      <div className="ew-stack ew-form">
        <label>
          Search updates
          <input
            value={search}
            type="search"
            placeholder="Search messages"
            onChange={(e) => find(e.target.value)}
          />
        </label>
        {!shown.length && <p>No messages here yet.</p>}
        {shown.map((m) => (
          <article key={m.id} className="ew-panel ew-stack">
            <small>
              {m.title} · {date(m.at)}
            </small>
            <b>
              {m.kind === 'reply'
                ? m.mine
                  ? 'You'
                  : 'Private reply'
                : m.kind[0].toUpperCase() + m.kind.slice(1)}
            </b>
            <p style={{ whiteSpace: 'pre-line' }}>{m.body}</p>
            {ev?.lead && ev.chat && m.kind === 'reply' && !m.mine && (
              <button
                className="ew-text"
                onClick={() => {
                  select(m)
                  write('')
                }}
              >
                Reply privately →
              </button>
            )}
          </article>
        ))}
      </div>
      <div className="ew-stack">
        <div className="ew-panel ew-stack">
          <ShieldCheck />
          <h2>{ev?.lead ? 'Event team' : 'Your tickets'}</h2>
          <p>
            {ev?.chat
              ? 'Only the host and the guest can see private questions.'
              : 'Chat requires an eligible adult-only event and verified adult account.'}
          </p>
          <button className="ew-line" onClick={() => ctx.go('/world/engine')}>
            Open ticket service
          </button>
        </div>
        {ev?.chat && (!ev.lead || reply) && (
          <div className="ew-panel ew-form ew-stack">
            {reply && (
              <>
                <b>Private conversation</b>
                {rows
                  .filter((m) => m.conversation === reply.conversation)
                  .reverse()
                  .map((m) => (
                    <p key={m.id}>
                      {m.mine ? 'You' : 'Guest'} · {m.body}
                    </p>
                  ))}
              </>
            )}
            <label>
              {ev.lead ? 'Reply to this guest' : 'Ask the host'}
              <textarea maxLength={800} value={draft} rows={3} onChange={(e) => write(e.target.value)} />
            </label>
            <button
              className="ew-primary"
              disabled={!draft.trim()}
              onClick={() =>
                act(ev.id + '/reply', { body: draft.trim(), inReplyTo: reply?.id }, () => {
                  write('')
                  select(undefined)
                })
              }
            >
              Send privately
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Alerts({ saved: s, act, providers }: { saved: AlertSettings; act: Action; providers: string[] }) {
  const [p, edit] = useState(s)
  return (
    <div className="ew-panel ew-form ew-stack">
      <h2>Where to reach you</h2>
      <p>Your inbox keeps booking notices. Select extra channels below.</p>
      {(['service', 'marketing'] as const).map((group) => (
        <div key={group} className="ew-stack">
          <b>{group === 'service' ? 'Tickets and changes' : 'Future invitations'}</b>
          <div className="ew-row wrap">
            {(group === 'service' ? ['email', 'sms', 'whatsapp'] : ['inbox', 'email']).map((ch) => (
              <button
                key={ch}
                disabled={['sms', 'whatsapp'].includes(ch) && !p.phoneVerified && !p[group].includes(ch)}
                aria-pressed={p[group].includes(ch)}
                className={p[group].includes(ch) ? 'ew-primary' : 'ew-line'}
                onClick={() => edit({ ...p, [group]: toggle(p[group], ch) })}
              >
                {channelNames[ch]} {p[group].includes(ch) ? '✓' : ''}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!p.phoneVerified && <small>SMS and WhatsApp need a verified phone.</small>}
      <small>
        {providers.length
          ? 'Configured channels include ' + providers.map((c) => channelNames[c]).join(', ') + '.'
          : 'External delivery is off. Preferences can still be saved.'}
      </small>
      <div className="ew-row wrap">
        <button className="ew-primary" onClick={() => act('preferences', p)}>
          Save choices
        </button>
        <button
          className="ew-line"
          onClick={() => act('preferences', { ...s, marketing: [] }, () => edit({ ...s, marketing: [] }))}
        >
          Unsubscribe from invites
        </button>
      </div>
    </div>
  )
}

function RoomView({ room: r, event: e, act }: { room: Room; event: EventRef; act: Action }) {
  const [draft, write] = useState(''),
    [alias, name] = useState(r.alias),
    [report, flag] = useState('')
  const [settings, set] = useState({ locked: r.locked, slow: r.slow, words: r.words?.join(', ') || '' })
  const cmd = (op: string, body: unknown, done?: () => void) => act(e.id + '/' + op, body, done)
  const messages = [...r.messages].sort(
    (a, b) => Number(b.id === r.pin) - Number(a.id === r.pin) || b.at - a.at,
  )
  return (
    <div className="ew-duo">
      <div className="ew-stack ew-form">
        {!r.readOnly ? (
          <div className="ew-panel ew-stack">
            <label>
              Message the room
              <textarea
                rows={3}
                maxLength={800}
                value={draft}
                onChange={(ev) => write(ev.target.value)}
                placeholder="Where shall we meet?"
              />
            </label>
            <small>
              Keep personal details out of posts.
              {r.slow ? ' Slow mode limits posts to one per 30 seconds.' : ''}
            </small>
            <button
              className="ew-primary"
              disabled={!draft.trim()}
              onClick={() => cmd('room', { body: draft }, () => write(''))}
            >
              Post to attendees
            </button>
          </div>
        ) : (
          <p>Read only · Host updates remain in your inbox.</p>
        )}
        {!messages.length && <p>No posts yet.</p>}
        {messages.map((m) => (
          <article className="ew-panel ew-stack" key={m.id}>
            <small>
              {m.id === r.pin ? 'Pinned · ' : ''}
              {m.mine ? 'You' : m.host ? 'Host' : m.name || 'Guest'} · {date(m.at)}
            </small>
            <p>{m.body}</p>
            <div className="ew-row wrap">
              {e.lead &&
                ['pin', 'delete', ...(m.host ? [] : ['mute', 'unmute', 'remove'])].map((action) => (
                  <button
                    className="ew-text"
                    key={action}
                    onClick={() => {
                      if (
                        !['delete', 'remove'].includes(action) ||
                        window.confirm(
                          action === 'remove'
                            ? 'Remove this guest from the room? Their ticket stays valid.'
                            : 'Remove this post?',
                        )
                      )
                        cmd('moderate', { action, message: m.id })
                    }}
                  >
                    {action === 'remove' ? 'Remove member' : action[0].toUpperCase() + action.slice(1)}
                  </button>
                ))}
              {!m.mine && (
                <>
                  <button className="ew-text" onClick={() => flag(report === m.id ? '' : m.id)}>
                    Report
                  </button>
                  {!m.host && (
                    <button className="ew-text" onClick={() => cmd('block', { message: m.id })}>
                      Block author
                    </button>
                  )}
                </>
              )}
            </div>
            {report === m.id && (
              <div className="ew-row wrap">
                {['Harassment', 'Spam', 'Safety'].map((reason) => (
                  <button
                    className="ew-line"
                    key={reason}
                    onClick={() => cmd('report', { message: m.id, reason }, () => flag(''))}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
      <div className="ew-stack">
        {e.lead && (
          <div className="ew-form ew-panel ew-stack">
            <h2>Host controls</h2>
            <div className="ew-row wrap">
              <button
                className={settings.locked ? 'ew-primary' : 'ew-line'}
                aria-pressed={settings.locked}
                onClick={() => set({ ...settings, locked: !settings.locked })}
              >
                Host only
              </button>
              <button
                className={settings.slow ? 'ew-primary' : 'ew-line'}
                aria-pressed={settings.slow}
                onClick={() => set({ ...settings, slow: !settings.slow })}
              >
                Slow mode
              </button>
            </div>
            <label>
              Blocked words
              <input
                maxLength={360}
                placeholder="Separate with commas"
                value={settings.words}
                onChange={(ev) => set({ ...settings, words: ev.target.value })}
              />
            </label>
            <button
              className="ew-primary"
              onClick={() =>
                cmd('moderate', {
                  action: 'settings',
                  ...settings,
                  words: settings.words
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            >
              Apply settings
            </button>
          </div>
        )}
        <div className="ew-panel ew-stack ew-form">
          <h2>Who’s going</h2>
          <p>{r.people.join(' · ') || 'Only guests who opt in appear here.'}</p>
          {!e.lead && (
            <>
              <label>
                Display first name
                <input maxLength={35} value={alias} onChange={(ev) => name(ev.target.value)} />
              </label>
              <div className="ew-row wrap">
                <button
                  className="ew-line"
                  disabled={!alias.trim()}
                  onClick={() => cmd('membership', { alias })}
                >
                  Show my name
                </button>
                <button
                  className="ew-text"
                  onClick={() => cmd('membership', { alias: '' }, () => name(''))}
                >
                  Hide me
                </button>
              </div>
              <button className="ew-text" onClick={() => cmd('membership', { leave: true })}>
                Leave room · keep ticket
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Composer({
  ev,
  rows,
  providers,
  act,
}: {
  ev: EventRef
  rows: Broadcast[]
  providers: string[]
  act: Action
}) {
  const [kind, setKind] = useState('update'),
    [target, choose] = useState('all'),
    [body, write] = useState(''),
    [when, schedule] = useState(''),
    [preview, setPreview] = useState(false)
  const [via, setVia] = useState<string[]>(providers.includes('email') ? ['email'] : [])
  const [hours, preset] = useState(0)
  const time = hours ? reminderTime(ev.startsAt, hours) : when ? new Date(when).getTime() : undefined
  const now = Date.now(),
    reminder = kind === 'reminder'
  const duplicate = reminder && hasReminder(rows, time ?? now, target)
  const invalid =
    time !== undefined && !future(time, now)
      ? 'Choose a future time.'
      : reminder && !((time ?? now) < Date.parse(ev.startsAt))
        ? 'Reminders must go out before the event starts.'
        : time !== undefined && time > now + 365 * 86400000
          ? 'Schedule up to one year ahead.'
          : duplicate
            ? 'A reminder already covers this audience at that time.'
            : ''
  const good = body.trim() && !invalid
  const path = ev.id + '/broadcasts'
  const audience = [
    ['all', 'Everyone attending'],
    ['checked', 'Checked in'],
    ['waiting', 'Yet to check in'],
    ...ev.tiers.map((t) => [t.id, t.name]),
  ]
  function remind(hours: number) {
    preset(hours)
    schedule('')
    if (!body.trim()) write('See you at ' + ev.title + '. Have your ticket ready at the door.')
  }
  return (
    <div className="ew-duo">
      <div className="ew-form ew-panel ew-stack">
        <h2>{preview ? 'Check your message' : 'Reach your guests'}</h2>
        {time !== undefined && (
          <small role="status">
            {hours ? hours + 'h before · ' : ''}
            {scheduleLabel(time)}
          </small>
        )}
        {invalid && <small role="alert">{invalid}</small>}
        {preview ? (
          <>
            <p>
              {kind === 'invite' ? 'Opted-in guests · ' : ''}
              {audience.find((v) => v[0] === target)?.[1]} · {time !== undefined ? 'Scheduled' : 'Now'}
            </p>
            <p>{body}</p>
            <small>
              Inbox{via.map((c) => ' · ' + channelNames[c])} · Final recipients depend on consent and
              eligibility at posting.
            </small>
            <button
              className="ew-primary"
              disabled={!good}
              onClick={() =>
                act(path, { kind, body, target, via, at: time }, () => {
                  write('')
                  schedule('')
                  preset(0)
                  setPreview(false)
                })
              }
            >
              {time ? (reminder ? 'Confirm reminder' : 'Confirm schedule') : 'Send announcement now'}
            </button>
            <button className="ew-line" onClick={() => setPreview(false)}>
              Edit
            </button>
          </>
        ) : (
          <>
            <label>
              Purpose
              <select
                value={kind}
                onChange={(ev) => {
                  setKind(ev.target.value)
                  preset(0)
                  if (ev.target.value === 'invite') setVia((v) => v.filter((c) => c === 'email'))
                }}
              >
                <option value="update">Event change</option>
                <option value="reminder">Reminder</option>
                <option value="invite">Next event · opted in only</option>
              </select>
            </label>
            <label>
              Audience
              <select value={target} onChange={(ev) => choose(ev.target.value)}>
                {audience.map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Message
              <textarea maxLength={800} value={body} onChange={(ev) => write(ev.target.value)} rows={3} />
            </label>
            <label>
              Optional delivery time · local
              <input
                type="datetime-local"
                value={when}
                onChange={(ev) => {
                  preset(0)
                  schedule(ev.target.value)
                }}
              />
            </label>
            {reminder && (
              <div className="ew-row wrap">
                {[24, 2].map((h) => (
                  <button
                    key={h}
                    className={hours === h ? 'ew-primary' : 'ew-line'}
                    aria-pressed={hours === h}
                    disabled={!future(reminderTime(ev.startsAt, h), now)}
                    onClick={() => remind(h)}
                  >
                    {h}h before
                  </button>
                ))}
                {hours > 0 && (
                  <button className="ew-line" onClick={() => preset(0)}>
                    Clear time
                  </button>
                )}
              </div>
            )}
            <div className="ew-row wrap">
              <strong>Inbox</strong>
              {providers
                .filter((c) => kind !== 'invite' || c === 'email')
                .map((ch) => (
                  <button
                    key={ch}
                    className={via.includes(ch) ? 'ew-primary' : 'ew-line'}
                    aria-pressed={via.includes(ch)}
                    onClick={() => setVia(toggle(via, ch))}
                  >
                    {channelNames[ch]}
                  </button>
                ))}
            </div>
            <small>Use invitations for promotions. Only configured channels are shown.</small>
            <button className="ew-primary" disabled={!good} onClick={() => setPreview(true)}>
              Preview <ArrowRight size={16} />
            </button>
          </>
        )}
      </div>
      <div className="ew-stack">
        <h2>Delivery</h2>
        {!rows.length && <p>Scheduled messages and delivery counts appear here.</p>}
        {rows.map((r) => (
          <article key={r.id} className="ew-panel ew-stack">
            <small>
              {r.posted ? 'Processed' : 'Scheduled'} · {scheduleLabel(r.at)} ·{' '}
              {audience.find((a) => a[0] === r.target)?.[1] || 'Ticket tier'}
            </small>
            <p>{r.body}</p>
            {r.counts.map((c) => (
              <small key={c.channel + c.status}>
                {channelNames[c.channel]} · {c.status} · {c.n}
              </small>
            ))}
            {!r.posted ? (
              <button className="ew-line" onClick={() => act(path, { cancel: r.id })}>
                Cancel schedule
              </button>
            ) : !r.counts.length ? (
              <small>No eligible recipients</small>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  )
}
