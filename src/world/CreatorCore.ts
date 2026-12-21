// This device-local rehearsal never handles identity documents, account numbers or real credentials.
type Gate = 'identity' | 'bank' | 'attendance'
export type Checks = {
  identity?: boolean
  bank?: boolean
  attendance?: boolean
  status?: 'pending' | 'approved' | 'declined' | 'revoked'
  submitted?: string
  decision?: string
  reason?: string
  reviewer?: string
}
type Event = {
  id: string
  title: string
  date: string
  end?: string
  cancelled?: boolean
  testRun?: boolean
  interest?: boolean
}
type Pass = { eventId: string; id: string; status: string; pending?: boolean }
type Evidence = { verification?: Checks; events?: Event[]; tickets?: Pass[] }
export function reviewRecord(input: object, now = Date.now()) {
  const { events = [], tickets = [], verification: v = {} } = input as Evidence
  const finished = events.filter(
    (e) =>
      !e.cancelled &&
      !e.interest &&
      !e.testRun &&
      (e.end ? Date.parse(e.end) : Date.parse(e.date) + 10800000) < now,
  )
  const rows = finished.map((e) => ({
    id: e.id,
    title: e.title,
    count: new Set(
      tickets
        .filter((t) => t.eventId === e.id && t.status === 'used' && !t.pending && t.id)
        .map((t) => t.id),
    ).size,
  }))
  // Pre-recorded counterexample and qualifying example for a reviewer rehearsal.
  if (v.attendance) rows.push({ id: 'gallery-preview', title: 'Gallery Late · Sample event', count: 64 })
  rows.sort((a, b) => b.count - a.count)
  const best = rows[0],
    qualifies = (best?.count || 0) >= 50
  return {
    v,
    rows,
    best,
    qualifies,
    ready: !!(v.identity && v.bank && qualifies),
    total: rows.reduce((a, e) => a + e.count, 0),
  }
}
export function creatorProof(input: object) {
  const { ready, rows, total, v } = reviewRecord(input)
  const verified =
    ready && v.status === 'approved' && !!v.submitted && !!v.decision && v.reviewer === 'preview-reviewer'
  return {
    verified,
    tier: verified ? 'Verified' : 'Unverified',
    totalEvents: rows.length,
    totalAttendees: total,
    name: 'Open House Collective',
  }
}
export function changeCheck(input: object, gate: Gate): Checks {
  const { v } = reviewRecord(input)
  if (v.status === 'pending' || v.status === 'approved') return v
  return { identity: v.identity, bank: v.bank, attendance: v.attendance, [gate]: !v[gate] }
}
export function transition(
  input: object,
  action: 'apply' | 'decline' | 'approve' | 'withdraw' | 'revoke',
  reason = '',
  at = new Date().toISOString(),
): Checks {
  const { v, ready } = reviewRecord(input)
  const evidence = { identity: v.identity, bank: v.bank, attendance: v.attendance }
  if (action === 'apply' && ready && v.status !== 'pending' && v.status !== 'approved')
    return { ...evidence, status: 'pending', submitted: at }
  if (action === 'withdraw' && v.status === 'pending') return evidence
  if (action === 'approve' && ready && v.submitted && v.status === 'pending')
    return { ...v, status: 'approved', reviewer: 'preview-reviewer', decision: at }
  if (
    ((action === 'decline' && v.status === 'pending') ||
      (action === 'revoke' && v.status === 'approved')) &&
    reason.trim()
  )
    return {
      ...v,
      status: action === 'revoke' ? 'revoked' : 'declined',
      reason: reason.slice(0, 150),
      reviewer: 'preview-reviewer',
      decision: at,
    }
  return v
}
