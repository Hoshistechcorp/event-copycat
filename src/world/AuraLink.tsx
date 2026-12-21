import { ArrowUpRight, CalendarDays, LockKeyhole, Globe2, TicketCheck } from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { AURA, handoff, secret, type Card } from './AuraCore'
import { TourButton } from './Tours'
import type { PlanningContext } from './PlanningTypes'
import './aura.css'

type E = PlanningContext['event'] & { private?: boolean }
export function AuraButton(card: Card) {
  const href = handoff(card)
  if (!href) return null
  return (
    <a className="ew-line ia-add" rel="noreferrer" href={href}>
      {secret(card) ? <LockKeyhole size={16} /> : <CalendarDays size={16} />}
      {secret(card) ? 'Save privately on AuraLink' : 'Add to AuraLink'} <ArrowUpRight size={16} />
    </a>
  )
}
export function PublicAura({ event: e, kind }: { event: E; kind: 'hosting' | 'attended' | 'going' }) {
  if (
    !e ||
    e.private ||
    e.cancelled ||
    e.interest ||
    e.testRun ||
    (e.age !== 'adult' && kind !== 'hosting' && kind !== 'going') ||
    (kind !== 'attended' && Date.parse(e.date) <= Date.now())
  )
    return null
  return (
    <AuraButton
      id={e.id}
      title={e.title}
      date={e.date}
      zone={e.zone}
      city={e.city}
      kind={kind}
      free={e.price === 0}
    />
  )
}
export default function AuraLink({ ctx }: { ctx: KiaContext }) {
  const events = ctx.events.filter((e) => !e.private && !e.cancelled && !e.interest && !e.testRun)
  const guests = events.filter((e) =>
    ctx.store.tickets.some(
      (t) =>
        t.eventId === e.id &&
        !t.pending &&
        (t.status === 'used' || (t.status === 'valid' && Date.parse(e.date) > Date.now())),
    ),
  )
  const hosted = events.filter((e) => !e.sample && Date.parse(e.date) > Date.now())
  return (
    <div className="ew-shell ew-pad ew-stack ia">
      <div className="ia-cover">
        <p className="ew-kicker">iBloov Events × AuraLink</p>
        <h1>
          Your social calendar<span>.</span>
        </h1>
        <p>Keep an invite to yourself or put a public event on your page.</p>
        <div className="ew-row wrap">
          <a className="ew-primary gold" href={AURA} rel="noreferrer">
            My AuraLink <ArrowUpRight size={16} />
          </a>
          <TourButton role="aura" />
        </div>
      </div>
      <div className="ia-cards">
        {(
          [
            [
              'Private gatherings',
              'Set a guest limit and make a personal invitation for each friend.',
              'Host privately',
              'private',
              LockKeyhole,
            ],
            [
              'My invitations',
              'Change your reply or see plans you’ve already answered on this device.',
              'See my replies',
              'private?view=invited',
              TicketCheck,
            ],
            [
              'Public events',
              'Set a free RSVP or sell tickets. Add the event to AuraLink from your dashboard.',
              'Create an event',
              'create',
              Globe2,
            ],
          ] as const
        ).map(([title, desc, cta, path, Icon]) => (
          <div key={path} className="ew-panel ew-stack">
            <Icon />
            <h3>{title}</h3>
            <p>{desc}</p>
            <button
              className="ew-line"
              onClick={() => {
                ctx.setRole(path.includes('invited') ? 'guest' : 'host')
                ctx.go('/world/' + path)
              }}
            >
              {cta} <ArrowUpRight size={16} />
            </button>
          </div>
        ))}
      </div>
      <section className="ew-stack">
        <h2>Tickets &amp; RSVPs</h2>
        {[
          ...guests.map((e) => ({
            e,
            kind: ctx.store.tickets.some((t) => t.eventId === e.id && t.status === 'used' && !t.pending)
              ? ('attended' as const)
              : ('going' as const),
          })),
          ...hosted.map((e) => ({ e, kind: 'hosting' as const })),
        ].map(({ e, kind }) => (
          <div className="ew-row wrap ia-item" key={e.id + kind}>
            <div>
              <p className="ew-kicker">
                {kind} · {e.city}
              </p>
              <h3>{e.title}</h3>
            </div>
            <PublicAura event={e} kind={kind} />
          </div>
        ))}
        {!guests.length && !hosted.length && <p>Make a free RSVP or get a ticket, then save it here.</p>}
        <div className="ew-row wrap">
          <button className="ew-primary" onClick={() => ctx.visitPage('discover')}>
            Explore events
          </button>
          <button className="ew-line" onClick={() => ctx.visitPage('tickets')}>
            My tickets
          </button>
        </div>
        <small>
          Browser preview · Review each save on AuraLink. If plans change, update your saved card there too.
        </small>
      </section>
    </div>
  )
}
