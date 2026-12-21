import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowRight, CalendarDays, MapPin, ScanLine, Ticket, Users, Camera } from 'lucide-react'
import { uid, money, localDate, calendar } from './data'
import { Sponsored } from './Market'
function Pass({ ctx, t }: any) {
  const [show, toggle] = useState(false),
    [to, send] = useState('')
  const { store, update, selectEvent, all } = ctx,
    e = all.find((s: any) => s.id === t.eventId)
  if (!e) return null
  const change = (v: any) =>
    update({ tickets: store.tickets.map((o: any) => (o.id === t.id ? { ...t, ...v } : o)) })
  return (
    <article className="ew-panel ew-stack">
      <p className="ew-kicker">
        <Ticket size={16} />
        {t.status} · {t.tier}
      </p>
      <h3>{e.title}</h3>
      <p>
        {localDate(e, true)} · {e.venue}
      </p>
      <div className="ew-row">
        <strong>{t.name}</strong>
        <button className="ew-line" onClick={() => toggle(!show)}>
          {show ? 'Close pass' : 'View pass'}
        </button>
      </div>
      {show && (
        <>
          {t.status === 'valid' && (
            <>
              <div className="ew-qr">
                <QRCodeSVG value={t.code} size={150} />
                <strong>Preview only</strong>
                <code>{t.code}</code>
              </div>
              <details>
                <summary>Assign or transfer this place</summary>
                <form
                  className="ew-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!to.trim()) return
                    change({ status: 'transferred', to: to.trim(), code: '' })
                  }}
                >
                  <label>
                    Guest display name
                    <input required maxLength={48} value={to} onChange={(e) => send(e.target.value)} />
                  </label>
                  <small>Practice on this device. Transferring retires this code.</small>
                  <button className="ew-primary">Start preview transfer</button>
                </form>
              </details>
            </>
          )}
          {t.status === 'transferred' && (
            <button
              className="ew-line"
              onClick={() => change({ status: 'valid', name: t.to, code: newCode() })}
            >
              Simulate claim by {t.to}
            </button>
          )}
          <button className="ew-line" onClick={() => calendar(e)}>
            Add to calendar
          </button>
          <button className="ew-line" onClick={() => selectEvent(e.id, 'inbox')}>
            Private question
          </button>
          <button
            className="ew-primary"
            onClick={() => selectEvent(e.id, t.status === 'used' ? 'after' : 'room')}
          >
            {t.status === 'used' ? 'After the event' : 'Event room'} <ArrowRight size={17} />
          </button>
        </>
      )}
    </article>
  )
}
const newCode = () => 'DEMO-' + uid().slice(0, 13).toUpperCase()
function Door({ ctx }: any) {
  const { store, event: e, update, role } = ctx
  const [value, set] = useState(''),
    [offline, off] = useState(!navigator.onLine),
    [msg, say] = useState(''),
    [camera, toggle] = useState(false)
  const t = store.tickets.filter((t: any) => t.eventId === e.id),
    used = t.filter((t: any) => t.status === 'used')
  const pending = used.filter((t: any) => t.pending)
  const verify = (v: string) => {
    const seat = t.find((a: any) => a.code && a.code === v.trim().toUpperCase())
    if (!seat || !['valid', 'used'].includes(seat.status)) {
      say('Unknown or inactive pass for this event.')
      return
    }
    if (seat.status === 'used') {
      say('Already scanned · ' + seat.name)
      return
    }
    update({
      tickets: store.tickets.map((a: any) =>
        a.id === seat.id ? { ...a, status: 'used', pending: offline || !navigator.onLine } : a,
      ),
    })
    say((offline || !navigator.onLine ? 'Provisional entry · ' : 'Checked in · ') + seat.name)
    set('')
  }
  const scan = useRef(verify)
  scan.current = verify
  useEffect(() => {
    if (!camera) return
    let dead = false,
      reader: any
    import('html5-qrcode')
      .then(async ({ Html5Qrcode }) => {
        if (dead) return
        reader = new Html5Qrcode('ew-viewfinder')
        await reader.start(
          { facingMode: 'environment' },
          { fps: 8 },
          (v) => {
            if (!dead) {
              scan.current(v)
              toggle(false)
            }
          },
          () => {},
        )
        if (dead && reader.isScanning) await reader.stop()
      })
      .catch(() => {
        if (!dead) {
          say('Camera unavailable. Enter a ticket code instead.')
          toggle(false)
        }
      })
    return () => {
      dead = true
      if (reader?.isScanning) void reader.stop().catch(() => {})
    }
  }, [camera])
  useEffect(() => {
    toggle(false)
    say('')
    set('')
  }, [role, e.id])
  return (
    <div className="ew-shell ew-pad ew-stack">
      <p className="ew-kicker">
        <ScanLine />
        Door preview · {e.city}
      </p>
      <h2>{e.title}</h2>
      {!['door', 'host'].includes(role) ? (
        <button className="ew-primary" onClick={() => ctx.setRole('door')}>
          Try door staff view
        </button>
      ) : (
        <div className="ew-duo">
          <div className="ew-panel ew-stack">
            <h3>
              {used.length} / {t.filter((a: any) => ['used', 'valid'].includes(a.status)).length} admitted
            </h3>
            <form
              className="ew-form"
              onSubmit={(ev) => {
                ev.preventDefault()
                verify(value)
              }}
            >
              <label>
                Preview ticket code
                <input required value={value} onChange={(e) => set(e.target.value)} placeholder="DEMO-…" />
              </label>
              <button className="ew-primary">Check code</button>
            </form>
            <button className="ew-line" onClick={() => toggle(!camera)}>
              <Camera size={17} /> {camera ? 'Stop camera' : 'Scan a QR code'}
            </button>
            <div id="ew-viewfinder" />
            <p className="ew-alert" role="status">
              {msg || 'One code per person.'}
            </p>
          </div>
          <div className="ew-panel ew-stack">
            <label>
              <input type="checkbox" checked={offline} onChange={(e) => off(e.target.checked)} /> Practice
              offline entry
            </label>
            <p>Offline scans are provisional. This preview detects duplicates on this device only.</p>
            {pending.length > 0 && (
              <button
                className="ew-line"
                disabled={offline}
                onClick={() => {
                  update({
                    tickets: store.tickets.map((a: any) =>
                      a.eventId === e.id ? { ...a, pending: false } : a,
                    ),
                  })
                  say('Reconciled with the local preview only.')
                }}
              >
                Reconcile {pending.length} locally
              </button>
            )}
            <h3>Try a practice scan</h3>
            {!t.length && (
              <button className="ew-line" onClick={() => ctx.selectEvent(e.id)}>
                Get a sample pass
              </button>
            )}
            {t
              .filter((a: any) => a.code && a.status !== 'cancelled')
              .map((s: any) => (
                <button className="ew-line" key={s.id} onClick={() => verify(s.code)}>
                  {s.name} · {s.status === 'used' ? 'Scan again' : 'Scan'}
                </button>
              ))}
            <button
              className="ew-primary"
              onClick={() => {
                ctx.setRole('guest')
                ctx.go('/world/after')
              }}
            >
              See guest follow-up
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
export default function Book({ ctx }: any) {
  const { event: e, store, go, update, selectEvent } = ctx
  const [qty, n] = useState(1),
    [name, who] = useState(''),
    [tier, choice] = useState('General')
  const seats = store.tickets.filter((o: any) => o.eventId === e.id && o.status !== 'cancelled')
  const left = Math.max(0, e.capacity - seats.length)
  const current = store.interest || [],
    waiting = current.includes(e.id)
  if (ctx.page === 'door') return <Door ctx={ctx} />
  if (ctx.page === 'tickets')
    return (
      <div className="ew-shell ew-pad ew-stack">
        <p className="ew-kicker">Personal · Browser preview</p>
        <div className="ew-row wrap">
          <h2>My tickets</h2>
          <button className="ew-line" onClick={() => go('/my-tickets')}>
            Account tickets ↗
          </button>
        </div>
        {!store.tickets.length ? (
          <div className="ew-panel ew-stack">
            <h3>Your first night out starts here.</h3>
            <button className="ew-primary" onClick={() => go('/world/discover')}>
              Browse events
            </button>
          </div>
        ) : (
          <div className="ew-grid">
            {store.tickets.map((t: any) => (
              <Pass key={t.id} t={t} ctx={ctx} />
            ))}
          </div>
        )}
        {ctx.all
          .filter((a: any) => current.includes(a.id))
          .map((a: any) => (
            <button className="ew-line" key={a.id} onClick={() => selectEvent(a.id)}>
              {a.interest ? 'Following' : 'Waitlist'} · {a.title}
            </button>
          ))}
        <button className="ew-line" onClick={() => go('/world/engine')}>
          Verified ticket service
        </button>
      </div>
    )
  if (ctx.q.get('id') && ctx.q.get('id') !== e.id)
    return (
      <div className="ew-shell ew-pad">
        <h2>Event unavailable</h2>
      </div>
    )
  const scale =
    10 **
    (new Intl.NumberFormat('en', { style: 'currency', currency: e.currency }).resolvedOptions()
      .maximumFractionDigits ?? 2)
  const price = tier === 'Plus' ? Math.round(e.price * 1.5 * scale) / scale : e.price
  return (
    <div className="ew-shell ew-pad ew-duo">
      <div className="ew-stack">
        <button className="ew-text" onClick={() => go('/world/discover')}>
          ← All events
        </button>
        <div className="ew-photo large">
          <video
            key={e.film}
            muted
            loop
            autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
            playsInline
            controls
            poster={'/world/' + e.film + '.jpg'}
            src={'/world/' + e.film + '.mp4'}
          />
        </div>
        <p className="ew-kicker">
          {e.category} · {e.age === 'adult' ? '18+' : 'All ages'} · {e.city}
        </p>
        <h2>{e.title}</h2>
        <p>{e.description}</p>
        <p className="ew-row">
          <CalendarDays size={19} />
          {localDate(e, true)}
        </p>
        <p className="ew-row">
          <MapPin size={19} />
          {e.venue}, {e.city}
        </p>
        <Sponsored ctx={ctx} eventId={e.id} />
      </div>
      <div className="ew-panel ew-stack">
        <p className="ew-kicker">
          <Ticket size={19} /> Preview only · No payment
        </p>
        {e.cancelled ? (
          <h3>Event cancelled</h3>
        ) : Date.parse(e.date) <= Date.now() ? (
          <h3>Registration closed</h3>
        ) : e.interest || !left ? (
          <>
            <h3>{e.interest ? 'Test Run · Interest only' : 'Sold out'}</h3>
            <p>No charge or reservation. Your choice stays in this browser.</p>
            <button
              className="ew-primary"
              onClick={() =>
                update({
                  interest: waiting ? current.filter((x: string) => x !== e.id) : [...current, e.id],
                })
              }
            >
              {waiting ? 'Withdraw interest' : e.interest ? 'I’m interested' : 'Join waitlist'}
            </button>
          </>
        ) : (
          <form
            className="ew-form"
            onSubmit={(ev) => {
              ev.preventDefault()
              if (!name.trim() || qty > left) return
              const order = uid(),
                items = Array.from({ length: qty }, (_, i) => ({
                  id: uid(),
                  eventId: e.id,
                  order,
                  name: i ? 'Guest ' + (i + 1) : name.trim(),
                  tier,
                  status: 'valid',
                  code: newCode(),
                }))
              update({ role: 'guest', selected: e.id, tickets: [...items, ...store.tickets] })
              go('/world/tickets')
            }}
          >
            <h3>{e.price ? 'Choose your tickets' : 'Reserve a place'}</h3>
            <label>
              Display name
              <input
                required
                value={name}
                maxLength={48}
                placeholder="First name"
                onChange={(ev) => who(ev.target.value)}
              />
            </label>
            {e.price > 0 && (
              <label>
                Ticket type
                <select value={tier} onChange={(ev) => choice(ev.target.value)}>
                  <option>General</option>
                  <option value="Plus">Plus · Priority entry</option>
                </select>
              </label>
            )}
            <label>
              Guests including you
              <select value={qty} onChange={(ev) => n(+ev.target.value)}>
                {Array.from({ length: Math.min(left, 10) }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </label>
            <strong>
              {qty} × {money(price, e.currency)} · {money(price * qty, e.currency)}
            </strong>
            <button className="ew-primary">
              Get {qty} preview {qty === 1 ? 'pass' : 'passes'} <ArrowRight size={18} />
            </button>
          </form>
        )}
        {seats.length > 0 && (
          <button className="ew-line" onClick={() => go('/world/room')}>
            <Users size={18} />
            Enter event room
          </button>
        )}
        <button className="ew-text" onClick={() => calendar(e)}>
          Add to calendar ↓
        </button>
        <small>Sample listings and passes are for testing here. No admission at a real venue.</small>
      </div>
    </div>
  )
}
