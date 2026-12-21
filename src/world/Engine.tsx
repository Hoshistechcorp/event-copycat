import type { KiaContext } from './KiaContext'
import React, { useCallback, useState, useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowRight, ShieldCheck, CalendarDays, Ticket, Camera, Lock, RefreshCw } from 'lucide-react'
import './engine.css'

function apiBase(raw?: string) {
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.search || url.hash || url.username || url.password) return ''
    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
    )
      return ''
    return url.href.replace(/\/$/, '')
  } catch {
    return ''
  }
}
const base = apiBase(import.meta.env.VITE_EVENTS_API_URL)
const format = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(
    amount / (currency === 'JPY' ? 1 : 100),
  )
const date = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
const checkout = (url?: string) => {
  try {
    const dest = new URL(url || '')
    return [
      'https://checkout.paystack.com',
      'https://checkout.stripe.com',
      'https://checkout.flutterwave.com',
    ].includes(dest.origin)
      ? dest.href
      : ''
  } catch {
    return ''
  }
}
type ServiceContext = Pick<KiaContext, 'q' | 'go'> & {
  session?: { access_token: string; user?: { id: string } } | null
}
type Call = <T = unknown>(path: string, data?: unknown, key?: string) => Promise<T>
type Assignment = { id: string; title: string; startsAt: string; role: string; status: string }
type Listing = Pick<Assignment, 'id' | 'title' | 'startsAt'> & {
  city: string
  currency: string
  refundHours: number
  provider: string | null
  tiers: { id: string; name: string; priceMinor: number; remaining: number }[]
}
type Quote = {
  subtotalMinor: number
  discountMinor: number
  taxMinor: number
  totalMinor: number
  currency: string
}
type Receipt = Quote & { id: string; status: string; checkoutUrl?: string; expiresAt?: string }
type Account = {
  isHost: boolean
  paymentMode: string
  events: Assignment[]
  orders: (Pick<Receipt, 'id' | 'status' | 'currency' | 'totalMinor'> & { title: string })[]
}
type ScanResponse = { results: { scanId: string; status: string; replayed?: boolean }[] }

type Admission = {
  id: string
  eventId: string
  orderId: string
  title: string
  token?: string
  status: string
  tierName: string
  startsAt: string
}
type Task = (fn: () => Promise<void>) => void
type Scan = { scanId: string; tokenHash: string }
const secureID = () => crypto.randomUUID()
const digest = async (v: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')

export default function Engine({ ctx }: { ctx: ServiceContext }) {
  if (!base || !ctx.session?.access_token || !ctx.session.user?.id)
    return (
      <section className="ew-shell ee-body">
        <div className="ee-welcome">
          <p className="ew-kicker">
            <ShieldCheck size={17} /> Ticket service
          </p>
          <h1>{base ? 'Your tickets, together.' : 'A separate place for real tickets.'}</h1>
          <p>
            {base
              ? 'Sign in with your verified email to open your orders and claimed tickets.'
              : 'This preview is disconnected from the ticket server. Payments, admissions and host payouts are off. You can still try the booking journey with sample events.'}
          </p>
          <div className="ew-row wrap">
            {base ? (
              <button className="ew-primary" onClick={() => ctx.go('/signin')}>
                Sign in <ArrowRight size={17} />
              </button>
            ) : (
              <button className="ew-primary" onClick={() => ctx.go('/world/discover')}>
                Browse sample events <ArrowRight size={17} />
              </button>
            )}
            <button className="ew-line" onClick={() => ctx.go('/world/guide')}>
              Read the guide
            </button>
          </div>
        </div>
        <div className="ee-note">
          <Lock size={19} />{' '}
          {base
            ? 'Preview bookings stay in the preview. Reopen your claim link after signing in.'
            : 'Only the ticket server can issue valid admission codes. Preview bookings stay in this browser.'}
        </div>
      </section>
    )
  return <Service key={ctx.session.user.id} ctx={ctx} />
}

function Service({ ctx }: { ctx: ServiceContext }) {
  const [events, setEvents] = useState<Listing[]>([])
  const [account, setAccount] = useState<Account | null>(null)
  const [tickets, setTickets] = useState<Admission[]>([])
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [note, setNote] = useState('')
  const [selected, select] = useState(''),
    [tier, setTier] = useState(''),
    [quantity, setQty] = useState(1),
    [promo, setPromo] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null),
    [receipt, setReceipt] = useState<Receipt | null>(null)
  const [token, setToken] = useState(() => new URLSearchParams(location.hash.slice(1)).get('claim') || '')
  const [section, show] = useState(token ? 'Tickets' : ctx.q.get('orderId') ? 'Orders' : 'Book')
  const running = useRef(false)
  const ev = events.find((e) => e.id === selected) || events[0],
    option = ev?.tiers.find((t) => t.id === tier) || ev?.tiers[0]
  const id = ctx.session.user.id
  const tokenForSession = ctx.session.access_token
  const orderId = ctx.q.get('orderId')
  const api = useCallback<Call>(
    async (path, data, key) => {
      const response = await fetch(base + '/v1/' + path, {
        method: data ? 'POST' : 'GET',
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + tokenForSession,
          ...(data ? { 'Content-Type': 'application/json' } : {}),
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
        signal: AbortSignal.timeout(18000),
      })
      const value = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(value.error || 'The ticket service is unavailable.')
      return value
    },
    [tokenForSession],
  )
  const run = useCallback<Task>(async (fn) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setNote('')
    try {
      await fn()
    } catch (e) {
      setError(
        e instanceof TypeError
          ? 'Unable to reach the ticket service. Check your connection and retry.'
          : (e as Error).message,
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])
  const sync = useCallback(async () => {
    const [list, person, admissions] = await Promise.all([
      api<{ events: Listing[] }>('events'),
      api<Account>('me/account'),
      api<{ tickets: Admission[] }>('me/tickets'),
    ])
    if (!Array.isArray(list.events) || !Array.isArray(person.orders) || !Array.isArray(admissions.tickets))
      throw Error('The server returned an unexpected response.')
    setEvents(list.events)
    setAccount(person)
    setTickets(admissions.tickets)
  }, [api])
  useEffect(() => {
    run(async () => {
      await sync()
      const order = orderId
      if (order && /^[a-f\d-]{36}$/i.test(order)) setReceipt(await api<Receipt>('orders/' + order))
    })
  }, [run, sync, api, orderId])
  const pending = receipt?.status === 'pending'
  useEffect(() => {
    if (!pending || section !== 'Orders') return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible')
        run(async () => {
          const fresh = await api<Receipt>('orders/' + receipt.id)
          setReceipt(fresh)
          if (fresh.status !== 'pending') await sync()
        })
    }, 8000)
    return () => clearInterval(timer)
  }, [receipt?.id, pending, section, api, run, sync])
  const payload = { eventId: ev?.id, tierId: option?.id, quantity, promoCode: promo.trim() }
  const booking = async () => {
    const k = 'orders.' + id + '.' + (await digest(JSON.stringify(payload)))
    const key = sessionStorage.getItem(k) || secureID()
    sessionStorage.setItem(k, key)
    const order = await api<Receipt>('orders', payload, key)
    if (!order.id) throw Error('Order unavailable. Refresh before trying again.')
    sessionStorage.removeItem(k)
    setReceipt(order)
    setQuote(null)
    show('Orders')
    await sync()
  }
  const payUrl = checkout(receipt?.checkoutUrl)
  return (
    <section className="ew-shell ee-body">
      <div className="ew-row wrap">
        <p className="ew-kicker">
          <ShieldCheck size={16} /> Ticket service
        </p>
        <button
          disabled={busy}
          className="ew-line"
          onClick={() =>
            run(async () => {
              setQuote(null)
              await sync()
              if (receipt) setReceipt(await api<Receipt>('orders/' + receipt.id))
            })
          }
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      <h1>Your event pass.</h1>
      <div className="ee-note" role="status">
        {!account
          ? 'Waiting for the server.'
          : account.paymentMode === 'live'
            ? 'Live payment service. Hosted checkout may charge your card.'
            : account.paymentMode === 'sandbox'
              ? 'Provider test mode. Use test payment details only.'
              : 'Free reservations only. Paid checkout is off.'}{' '}
        {busy && 'Working…'}
      </div>
      {account && (
        <nav aria-label="Ticket service" className="ee-tabs">
          {[
            'Book',
            'Tickets',
            'Orders',
            ...(account.isHost ? ['Host'] : []),
            ...(account.events.length ? ['Door'] : []),
          ].map((n) => (
            <button
              disabled={busy}
              key={n}
              aria-pressed={section === n}
              onClick={() => {
                show(n)
                setNote('')
                setError('')
              }}
            >
              {n}
            </button>
          ))}
        </nav>
      )}
      <div aria-live="polite">
        {error && (
          <div className="ee-note ee-error" role="alert">
            {error}
          </div>
        )}
        {note && <p className="ee-note">{note}</p>}
      </div>
      {section === 'Book' &&
        account &&
        (ev ? (
          <div className="ee-columns">
            <div className="ee-card">
              <label>
                Choose an event
                <select
                  disabled={busy}
                  value={ev.id}
                  onChange={(e) => {
                    select(e.target.value)
                    setTier('')
                    setPromo('')
                    setQty(1)
                    setQuote(null)
                  }}
                >
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title} · {e.city}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                <CalendarDays size={16} /> {date(ev.startsAt)}
              </p>
              <label>
                Ticket type
                <select
                  disabled={busy}
                  value={option.id}
                  onChange={(e) => {
                    setTier(e.target.value)
                    setQty(1)
                    setQuote(null)
                  }}
                >
                  {ev.tiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {format(t.priceMinor, ev.currency)} · {t.remaining} left
                    </option>
                  ))}
                </select>
              </label>
              {option.remaining === 0 ? (
                <button
                  className="ew-primary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api('waitlist', payload)
                      setNote('On the waitlist. A place has not been reserved.')
                    })
                  }
                >
                  Join waitlist
                </button>
              ) : (
                <>
                  <label>
                    Guests
                    <select
                      disabled={busy}
                      value={quantity}
                      onChange={(e) => {
                        setQty(Number(e.target.value))
                        setQuote(null)
                      }}
                    >
                      {Array.from({ length: Math.min(option.remaining, 10) }, (_, i) => (
                        <option key={i}>{i + 1}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Promo code, if any
                    <input
                      disabled={busy}
                      maxLength={48}
                      value={promo}
                      onChange={(e) => {
                        setPromo(e.target.value)
                        setQuote(null)
                      }}
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="ew-primary"
                    onClick={() => run(async () => setQuote(await api<Quote>('quote', payload)))}
                  >
                    Check total
                  </button>
                </>
              )}
            </div>
            <div className="ee-card">
              <h2>Order summary</h2>
              {quote ? (
                <>
                  {(
                    [
                      ['Tickets', quote.subtotalMinor],
                      ['Discount', -quote.discountMinor],
                      ['Tax', quote.taxMinor],
                      ['Total', quote.totalMinor],
                    ] as const
                  ).map(([term, x]) => (
                    <div className="ew-row" key={term}>
                      <span>{term}</span>
                      <b>{format(x, quote.currency)}</b>
                    </div>
                  ))}
                  <p>Cancel unused, untransferred tickets up to {ev.refundHours} hours before the event.</p>
                  {quote.totalMinor > 0 && !ev.provider ? (
                    <div className="ee-note">Paid checkout is unavailable for this currency.</div>
                  ) : (
                    <button className="ew-primary" disabled={busy} onClick={() => run(booking)}>
                      {quote.totalMinor ? 'Reserve and review payment' : 'Confirm free booking'}
                    </button>
                  )}
                </>
              ) : (
                <p>Choose a ticket to check availability and the full price before you book.</p>
              )}
            </div>
          </div>
        ) : (
          <p className="ee-note">No upcoming events are selling through this ticket service yet.</p>
        ))}
      {account && section === 'Tickets' && (
        <>
          <form
            className="ee-card"
            onSubmit={(e) => {
              e.preventDefault()
              run(async () => {
                await api('claims', { claimToken: token.trim() })
                setNote('Place claimed. Your new ticket is below.')
                setToken('')
                if (location.hash)
                  history.replaceState(history.state, '', location.pathname + location.search)
                await sync()
              })
            }}
          >
            <label>
              Claim a seat with the invited email
              <input
                required
                readOnly={busy}
                maxLength={120}
                value={token}
                placeholder="Paste your claim code"
                onChange={(e) => setToken(e.target.value)}
              />
            </label>
            <button className="ew-line" disabled={busy || !token.trim()}>
              Claim ticket
            </button>
          </form>
          {tickets.length === 0 && <p className="ee-note">No confirmed tickets on this account yet.</p>}
          <div className="ee-columns">
            {tickets.map((t) => (
              <Pass key={t.id} t={t} api={api} busy={busy} run={run} />
            ))}
          </div>
        </>
      )}
      {account && section === 'Orders' && (
        <div className="ee-columns">
          <div className="ee-card">
            <h2>Recent orders</h2>
            {!account.orders.length && <p>No orders yet.</p>}
            {account.orders.map((o) => (
              <button
                disabled={busy}
                className="ew-line"
                key={o.id}
                onClick={() => run(async () => setReceipt(await api<Receipt>('orders/' + o.id)))}
              >
                {o.title} · {format(o.totalMinor, o.currency)} · {o.status.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          {receipt && (
            <div className="ee-card">
              <p className="ew-kicker">Receipt · {receipt.id.slice(0, 8)}</p>
              <h2>{format(receipt.totalMinor, receipt.currency)}</h2>
              <b>{receipt.status.replace(/_/g, ' ')}</b>
              {pending && (
                <>
                  <p>
                    Awaiting provider confirmation. Hold ends {date(receipt.expiresAt)}. Refresh after
                    payment to check your status.
                  </p>
                  {payUrl && (
                    <a className="ew-primary" rel="noreferrer" href={payUrl}>
                      Continue to hosted checkout ↗
                    </a>
                  )}
                </>
              )}
              {receipt.status === 'confirmed' && (
                <>
                  <button className="ew-primary" onClick={() => show('Tickets')}>
                    <Ticket size={17} /> Show my tickets
                  </button>
                  <button
                    className="ew-line"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          'Cancel this entire order? All tickets will become invalid. Paid refunds require provider confirmation.',
                        )
                      )
                        run(async () => {
                          setReceipt(await api<Receipt>('orders/' + receipt.id + '/refund', {}))
                          await sync()
                        })
                    }}
                  >
                    Cancel order and request refund
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {account && section === 'Door' && <Door id={id} api={api} events={account.events} />}
      {account?.isHost && section === 'Host' && (
        <Hosting api={api} events={account.events} run={run} busy={busy} sync={sync} note={setNote} />
      )}
    </section>
  )
}

function Pass({ t, run, api, busy }: { t: Admission; run: Task; api: Call; busy: boolean }) {
  const [code, setCode] = useState(''),
    [email, setEmail] = useState('')
  return (
    <article className="ee-card">
      <p className="ew-kicker">
        {t.tierName} · {t.status}
      </p>
      <h2>{t.title}</h2>
      <p>{date(t.startsAt)}</p>
      {t.token && (
        <>
          <QRCodeSVG value={t.token} title="Admission code" size={180} marginSize={4} />
          <small>One admission. Keep this code private.</small>
          <details>
            <summary>Show manual code</summary>
            <code>{t.token}</code>
          </details>
          <details>
            <summary>Transfer this ticket</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                run(async () =>
                  setCode(
                    (await api<{ claimToken: string }>('admissions/' + t.id + '/transfer', { email }))
                      .claimToken,
                  ),
                )
              }}
            >
              <label>
                Recipient email
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setCode('')
                  }}
                />
              </label>
              <button disabled={busy} className="ew-line">
                Create claim link
              </button>
              {code && (
                <>
                  <label>
                    Send this privately to the recipient
                    <input
                      readOnly
                      value={location.origin + '/world/engine#claim=' + code}
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                  <p>
                    Share it yourself. The old code stops working when the recipient claims this seat. A new
                    link replaces the previous invitation.
                  </p>
                </>
              )}
            </form>
          </details>
        </>
      )}
    </article>
  )
}

function Door({ events, api, id }: { events: Assignment[]; api: Call; id: string }) {
  const [eid, select] = useState(events[0]?.id || '')
  return (
    <div className="ee-card">
      <label>
        Door assignment
        <select value={eid} onChange={(e) => select(e.target.value)}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {date(e.startsAt)} · {e.role}
            </option>
          ))}
        </select>
      </label>
      {eid && <ScanDesk key={eid} eid={eid} api={api} uid={id} />}
    </div>
  )
}
function ScanDesk({ eid, uid, api }: { eid: string; uid: string; api: Call }) {
  const key = 'ibloov.door.' + uid + '.' + eid
  const load = (): Scan[] => JSON.parse(localStorage.getItem(key) || '[]')
  const [queue, setQueue] = useState<Scan[]>(() => {
    try {
      return load()
    } catch {
      return []
    }
  })
  const [manual, type] = useState(''),
    [msg, notify] = useState(''),
    [pending, wait] = useState(false)
  const [camera, open] = useState(false)
  const scanner = useRef<import('html5-qrcode').Html5Qrcode | null>(null),
    mounted = useRef(true),
    locked = useRef(false)
  const stop = async () => {
    const reader = scanner.current
    scanner.current = null
    if (reader)
      try {
        if (reader.isScanning) await reader.stop()
        reader.clear()
      } catch {
        /* The camera may already have stopped. */
      }
    if (mounted.current) open(false)
  }
  useEffect(() => {
    mounted.current = true
    const hide = () => {
      if (document.hidden) void stop()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      mounted.current = false
      document.removeEventListener('visibilitychange', hide)
      void stop()
    }
  }, [])
  async function scan(raw?: string) {
    if (locked.current) return
    locked.current = true
    wait(true)
    notify('Checking…')
    type('')
    await stop()
    try {
      let batch = load()
      if (raw) {
        if (!/^[A-Za-z0-9_-]{43}$/.test(raw.trim())) throw Error('This is not a ticket service code.')
        const tokenHash = await digest(raw.trim())
        if (batch.some((s) => s.tokenHash === tokenHash))
          throw Error('Already waiting for verification. Sync the queue.')
        if (batch.length >= 100) throw Error('Sync queued codes before scanning more.')
        batch = [...batch, { scanId: secureID(), tokenHash }]
        localStorage.setItem(key, JSON.stringify(batch))
        setQueue(batch)
      }
      if (!batch.length) return
      if (!navigator.onLine) throw Error('Offline. Verification pending. Hold entry until sync.')
      const result = await api<ScanResponse>('events/' + eid + '/scans', { scans: batch })
      if (
        !Array.isArray(result.results) ||
        result.results.length !== batch.length ||
        !result.results.every(
          (r, i: number) =>
            r.scanId === batch[i].scanId && ['accepted', 'duplicate', 'invalid'].includes(r.status),
        )
      )
        throw Error('Incomplete reply. Sync again.')
      const synced = new Set(batch.map((s) => s.scanId)),
        left = load().filter((s) => !synced.has(s.scanId))
      localStorage.setItem(key, JSON.stringify(left))
      setQueue(left)
      notify(
        result.results
          .map(
            (r, i: number) =>
              (batch.length > 1 ? i + 1 + '. ' : '') +
              (r.replayed ? 'Prior result · ' : '') +
              (r.status === 'accepted'
                ? 'Checked in'
                : r.status === 'duplicate'
                  ? 'Already used'
                  : 'Invalid ticket'),
          )
          .join(' / '),
      )
    } catch (err) {
      notify(
        err instanceof TypeError
          ? 'Offline or unreachable. Hold entry until sync.'
          : (err as Error).message,
      )
    } finally {
      locked.current = false
      wait(false)
    }
  }
  async function start() {
    if (camera || locked.current) return
    open(true)
    notify('Allow camera access, then centre one ticket.')
    try {
      const { Html5Qrcode } = await import('html5-qrcode')
      if (!mounted.current) return
      const reader = new Html5Qrcode('ee-scanner')
      scanner.current = reader
      await reader.start(
        { facingMode: 'environment' },
        { fps: 8 },
        (value) => {
          if (mounted.current && scanner.current === reader) void scan(value)
        },
        () => {},
      )
      if ((!mounted.current || scanner.current !== reader) && reader.isScanning) await reader.stop()
    } catch {
      await stop()
      notify('Camera unavailable. Paste the admission code below.')
    }
  }
  return (
    <>
      <div id="ee-scanner" />
      <div className="ew-row wrap">
        <button
          className="ew-primary"
          disabled={pending}
          onClick={() => (camera ? void stop() : void start())}
        >
          <Camera size={16} />
          {camera ? 'Close camera' : 'Scan ticket'}
        </button>
        <button className="ew-line" disabled={pending || !queue.length} onClick={() => scan()}>
          Sync queued ({queue.length})
        </button>
      </div>
      <p role="status" className="ee-note">
        {msg ||
          'Keep this page open. If you lose signal, codes are queued locally for verification. Only a fresh confirmation grants entry.'}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void scan(manual)
        }}
      >
        <label>
          Manual code
          <input
            required
            autoComplete="off"
            maxLength={90}
            value={manual}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button className="ew-line" disabled={pending || !manual.trim()}>
          Verify code
        </button>
      </form>
    </>
  )
}
function Hosting({
  events,
  busy,
  api,
  run,
  sync,
  note,
}: {
  events: Assignment[]
  busy: boolean
  api: Call
  run: Task
  sync: () => Promise<void>
  note: (text: string) => void
}) {
  const mine = events.filter((e) => e.role === 'owner' && e.status === 'published')
  const [current, set] = useState(mine[0]?.id || '')
  const eid = mine.find((e) => e.id === current)?.id || mine[0]?.id
  const [curr, currency] = useState('NGN')
  const publish = (form: HTMLFormElement) =>
    run(async () => {
      const data = new FormData(form),
        price = String(data.get('price'))
      if (!/^\d+(\.\d{1,2})?$/.test(price) || (curr === 'JPY' && price.includes('.')))
        throw Error('Enter a valid ticket price.')
      const priceMinor = Math.round(Number(price) * (curr === 'JPY' ? 1 : 100))
      const event = await api<Listing>('events', {
        city: data.get('city'),
        title: data.get('title'),
        currency: curr,
        startsAt: new Date(String(data.get('date'))).toISOString(),
        refundHours: Number(data.get('hours')),
        tiers: [{ name: data.get('tier'), capacity: Number(data.get('capacity')), priceMinor }],
      })
      form.reset()
      set(event.id)
      note('Public ticket listing created.')
      await sync()
    })
  return (
    <div className="ee-columns">
      <form
        className="ee-card"
        onSubmit={(e) => {
          e.preventDefault()
          if (confirm('Publish this public event to the ticket service?')) publish(e.currentTarget)
        }}
      >
        <h2>Public ticket listing</h2>
        <p>
          Public details only. Do not include a private address. The start time uses your device time zone.
        </p>
        <label>
          Title
          <input required name="title" maxLength={155} />
        </label>
        <label>
          City
          <input required name="city" maxLength={75} />
        </label>
        <label>
          Starts ({Intl.DateTimeFormat().resolvedOptions().timeZone})
          <input required name="date" type="datetime-local" />
        </label>
        <label>
          Ticket type
          <input required name="tier" maxLength={63} defaultValue="General" />
        </label>
        <label>
          Number of seats
          <input required name="capacity" min={1} max={1000000} type="number" />
        </label>
        <label>
          Currency
          <select value={curr} onChange={(e) => currency(e.target.value)}>
            {['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'AED', 'GHS', 'KES', 'ZAR'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Price per seat before tax, 0 for free
          <input required name="price" inputMode="decimal" defaultValue="0" />
        </label>
        <label>
          Refund cutoff in hours before start
          <input required type="number" name="hours" min={0} max={8760} defaultValue="24" />
        </label>
        <button className="ew-primary" disabled={busy}>
          Publish listing
        </button>
      </form>
      {mine.length > 0 && (
        <div className="ee-card">
          <h2>Manage entry</h2>
          <label>
            Event
            <select value={eid} onChange={(e) => set(e.target.value)}>
              {mine.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          {eid && (
            <>
              <form
                key={'s' + eid}
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  run(async () => {
                    await api('events/' + eid + '/staff', {
                      userId: data.get('uid'),
                      role: data.get('role'),
                    })
                    note('Door permissions updated.')
                  })
                }}
              >
                <label>
                  Verified staff account ID
                  <input required name="uid" maxLength={160} />
                </label>
                <label>
                  Access
                  <select name="role">
                    <option value="door">Entry only</option>
                    <option value="cohost">Co-host</option>
                    <option value="remove">Remove access</option>
                  </select>
                </label>
                <button className="ew-line" disabled={busy}>
                  Update access
                </button>
              </form>
              <form
                key={'p' + eid}
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  run(async () => {
                    await api('events/' + eid + '/promos', {
                      code: data.get('promo'),
                      discountBps: Number(data.get('percent')) * 100,
                      maxUses: Number(data.get('uses')),
                      expiresAt: new Date(String(data.get('expires'))).toISOString(),
                    })
                    note('Promo added.')
                  })
                }}
              >
                <label>
                  Promo code
                  <input required name="promo" maxLength={48} />
                </label>
                <label>
                  Percent off
                  <input name="percent" required type="number" min={1} max={100} />
                </label>
                <label>
                  Order limit
                  <input name="uses" required min={1} max={1000000} type="number" />
                </label>
                <label>
                  Expires in your device time zone
                  <input name="expires" required type="datetime-local" />
                </label>
                <button className="ew-line" disabled={busy}>
                  Add promo
                </button>
              </form>
              <button
                className="ew-line"
                disabled={busy}
                onClick={() => {
                  if (confirm('Cancel the event for everyone and queue full refunds for paid orders?'))
                    run(async () => {
                      await api('events/' + eid + '/cancel', {})
                      note('Event cancelled. Paid refunds require provider confirmation.')
                      set('')
                      await sync()
                    })
                }}
              >
                Cancel event
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
