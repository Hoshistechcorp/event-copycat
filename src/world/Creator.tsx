import { useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Fingerprint,
  Landmark,
  ScanLine,
  ShieldCheck,
  Undo2,
} from 'lucide-react'
import { creatorProof, reviewRecord, transition, changeCheck } from './CreatorCore'
import type { KiaContext } from './KiaContext'
import './growth.css'

export function CreatorBadge({
  store,
  go,
  publicView = false,
}: {
  store: object
  go?: (p: string) => void
  publicView?: boolean
}) {
  const author = creatorProof(store)
  if (publicView && !author.verified) return null
  const label = author.verified ? 'Verified creator' : 'Verify creator profile'
  if (publicView)
    return (
      <div className="ig-author">
        <BadgeCheck size={19} />
        <strong>{author.name}</strong>
        <span>{label} · Preview</span>
      </div>
    )
  return (
    <button className="ig-badge" onClick={() => go?.('/world/verification')}>
      <BadgeCheck size={18} />
      {label}
      <ChevronRight size={16} />
    </button>
  )
}
export default function Creator({ ctx }: { ctx: KiaContext }) {
  const { store, go, update } = ctx
  const { v, qualifies, best, ready } = reviewRecord(store)
  const p = creatorProof(store),
    [reason, setReason] = useState(''),
    [review, setReview] = useState(false)
  const pending = v.status === 'pending',
    locked = pending || v.status === 'approved'
  const back = () => {
    ctx.setRole('host')
    go('/world/sponsors' + (store.selected ? '?id=' + encodeURIComponent(store.selected) : ''))
  }
  const checks = [
    {
      key: 'identity' as const,
      title: 'Identity',
      sub: 'Sample ID check · No uploads',
      done: v.identity,
      icon: Fingerprint,
      add: 'Use sample ID',
    },
    {
      key: 'bank' as const,
      title: 'Payout account',
      sub: 'Sample bank confirmation',
      done: v.bank,
      icon: Landmark,
      add: 'Use sample bank',
    },
    {
      key: 'attendance' as const,
      title: '50+ check-ins at one event',
      sub: best
        ? best.title + ' · ' + best.count + ' check-ins'
        : 'Completed events only. Ticket sales do not count.',
      done: qualifies,
      icon: ScanLine,
      add: 'Use sample event',
    },
  ]
  return (
    <div className="ew-shell ew-pad ew-stack ig-verification">
      <button className="ew-text" onClick={back}>
        ← Sponsor marketplace
      </button>
      <div className="ig-profile">
        <div className="ig-bands" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <p>
          <ShieldCheck size={16} /> Creator profile · Preview
        </p>
        <h1>
          {p.name}
          {p.verified && <BadgeCheck size={34} aria-label="Verified creator" />}
        </h1>
        <div className="ig-summary">
          <strong>
            {p.verified
              ? 'Verified creator'
              : pending
                ? 'Review pending'
                : v.status === 'declined'
                  ? 'Changes requested'
                  : v.status === 'revoked'
                    ? 'Badge removed'
                    : 'Unverified'}
          </strong>
          <span>
            {p.totalEvents} completed {p.totalEvents === 1 ? 'event' : 'events'}
          </span>
          <span>{p.totalAttendees} check-ins</span>
        </div>
      </div>
      <div className="ig-checks">
        <div>
          <p className="ew-kicker">01 / Creator</p>
          <h2>{p.verified ? 'You’re ready.' : 'Get verified.'}</h2>
          <p>
            {p.verified
              ? 'Your badge is visible on preview event pages. You can request offers from brands.'
              : 'Use sample records to try the review. This preview accepts no personal documents or banking details.'}
          </p>
          <div className="ig-evidence">
            {checks.map(({ key, title, sub, done, icon: Icon, add }) => (
              <div className="ig-step" key={key}>
                <span>
                  <Icon size={22} />
                </span>
                <div>
                  <b>{title}</b>
                  <small>{sub}</small>
                </div>
                {done ? (
                  <div className="ig-done">
                    <Check size={18} />
                    Matched
                    {!locked && v[key] && (
                      <button
                        aria-label={'Remove ' + title}
                        onClick={() => update({ verification: changeCheck(store, key) })}
                      >
                        <Undo2 size={15} />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    className="ig-use"
                    disabled={locked}
                    onClick={() => update({ verification: changeCheck(store, key) })}
                  >
                    {add}
                  </button>
                )}
              </div>
            ))}
          </div>
          {v.reason && <p role="status">Reviewer note · {v.reason}</p>}
          {p.verified ? (
            <button className="ew-primary" onClick={back}>
              Browse offers <ArrowRight size={17} />
            </button>
          ) : pending ? (
            <button
              className="ew-line"
              onClick={() => {
                update({ verification: transition(store, 'withdraw') })
                setReview(false)
              }}
            >
              Withdraw application
            </button>
          ) : (
            <button
              className="ew-primary"
              disabled={!ready}
              onClick={() => update({ verification: transition(store, 'apply') })}
            >
              Submit for review <ArrowRight size={17} />
            </button>
          )}
        </div>
        <aside className="ew-panel ew-stack">
          <p className="ew-kicker">02 / iBloov review</p>
          <h3>
            {pending ? 'Application received' : p.verified ? 'Review complete' : 'Independent review'}
          </h3>
          <p>
            {pending
              ? 'An iBloov reviewer checks identity, bank confirmation and attendance before issuing a badge.'
              : p.verified
                ? 'Approved by the sample reviewer. No live verification has been issued.'
                : 'The reviewer sees the verification results. Sponsors see a badge and aggregate attendance only.'}
          </p>
          {locked && (
            <button className="ew-line" onClick={() => setReview(!review)} aria-expanded={review}>
              {review ? 'Close reviewer demo' : 'Open reviewer demo'}
              <ChevronRight size={17} />
            </button>
          )}
          {review && locked && (
            <div className="ig-review ew-stack">
              <b>Reviewer simulation</b>
              <p>Only a separate iBloov team account can approve live applications.</p>
              <div>
                {checks.map((c) => (
                  <div className="ig-proof" key={c.key}>
                    {c.title}
                    <b>{c.done ? 'Passed' : 'Missing'}</b>
                  </div>
                ))}
              </div>
              {pending && (
                <button
                  className="ew-primary"
                  disabled={!ready}
                  onClick={() => {
                    update({ verification: transition(store, 'approve') })
                    setReview(false)
                  }}
                >
                  Approve demo creator
                </button>
              )}
              <select
                aria-label="Reason for decision"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                <option value="">Choose a reason to {pending ? 'decline' : 'revoke'}</option>
                <option>Recheck identity</option>
                <option>Bank confirmation expired</option>
                <option>Attendance needs review</option>
              </select>
              <button
                className="ew-line"
                disabled={!reason}
                onClick={() => {
                  update({ verification: transition(store, pending ? 'decline' : 'revoke', reason) })
                  setReview(false)
                  setReason('')
                }}
              >
                {pending ? 'Request changes' : 'Revoke demo badge'}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
