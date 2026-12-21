import { uid } from './data'
import type { PassRecord, PlanningContext } from './PlanningTypes'

// Keep preview links scoped to the chosen event and individual group member.
export function visitPass(ctx: Pick<PlanningContext, 'store' | 'all' | 'update' | 'go'>, eventId: string, passId: string, path: 'after' | 'inbox' | 'room') {
  const ticket = ctx.store.tickets.find((t) => t.id === passId && t.eventId === eventId)
  const event = ctx.all.find((e) => e.id === eventId)
  if (!event || event.cancelled || !ticket || !['used', 'valid'].includes(ticket.status)) return
  if (path === 'after' && (ticket.status !== 'used' || ticket.pending)) return
  ctx.update({ role: 'guest', selected: eventId, city: event.city })
  ctx.go('/world/' + path + '?' + new URLSearchParams({ id: eventId, pass: passId }).toString())
}

export const newCode = () => 'DEMO-' + uid().slice(0, 13).toUpperCase()
// A transfer starts a new identity so private replies and visibility choices stay with the original holder.
export function claimTransfer(t: Pick<PassRecord, 'status' | 'to'>): Partial<PassRecord> {
  if (t.status !== 'transferred' || !t.to?.trim()) throw Error('No pending transfer.')
  return { id: uid(), status: 'valid', name: t.to.trim(), to: undefined, code: newCode() }
}
