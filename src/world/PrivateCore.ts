import { atLocation, uid } from './data'

// Deliberately disjoint from discovery, tickets, sponsor matching and promotion.
// This preview models a single device. Live authorization belongs to the server.
export type Reply = 'yes' | 'maybe' | 'no'
export type PrivateInvite = { token: string; alias: string; reply: Reply | 'pending' }
type Details = {
  title: string
  date: string
  city: string
  zone: string
  venue: string
  note: string
  capacity: number
}
export type PrivateEvent = Details & {
  id: string
  guestBookmark: string
  cancelled: boolean
  invites: PrivateInvite[]
}
const ticket = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export function privateEvents(store: object): PrivateEvent[] {
  const list = (store as { privateEvents?: PrivateEvent[] }).privateEvents
  return Array.isArray(list)
    ? list.filter(
        (e) => e && ticket.test(e.id) && Array.isArray(e.invites) && Number.isFinite(Date.parse(e.date)),
      )
    : []
}
export const ownerPath = (id: string) => '/world/private?id=' + encodeURIComponent(id)
export const invitePath = (token: string) => '/world/private#invite=' + encodeURIComponent(token)
export function isOpen(e: PrivateEvent, now = Date.now()) {
  return !e.cancelled && Date.parse(e.date) > now
}
export function tally(e: PrivateEvent) {
  const counts = { yes: 0, maybe: 0, no: 0, pending: 0 }
  for (const row of e.invites) counts[row.reply]++
  return counts
}
export function createPrivate(fields: Details, now = Date.now()): PrivateEvent {
  const title = fields.title.trim(),
    venue = fields.venue.trim(),
    note = fields.note.trim(),
    city = fields.city.trim(),
    { zone, capacity } = fields
  if (!title || title.length > 88 || !venue || venue.length > 120 || !city || note.length > 300)
    throw Error('Check the name, city, meeting place and note.')
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000)
    throw Error('Choose a guest limit from 1 to 1,000.')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fields.date)) throw Error('Choose a local date and time.')
  const date = atLocation(fields.date, zone)
  if (!(Date.parse(date) > now)) throw Error('Choose a future time in ' + city + '.')
  return {
    id: uid(),
    guestBookmark: uid(),
    title,
    city,
    venue,
    zone,
    note,
    date,
    capacity,
    invites: [],
    cancelled: false,
  }
}
function requireOpen(e: PrivateEvent) {
  if (!isOpen(e)) throw Error('Invitations are closed.')
}
export function addInvite(e: PrivateEvent, label: string): PrivateEvent {
  requireOpen(e)
  const alias = label.trim()
  if (!alias || alias.length > 36 || /[@:/]|\d[\s()+.\-\d]{5,}\d/u.test(alias))
    throw Error('Use a sample nickname without contact details.')
  if (e.invites.some((i) => i.alias.toLowerCase() === alias.toLowerCase()))
    throw Error('Choose a different nickname for this link.')
  return { ...e, invites: [{ token: uid(), alias, reply: 'pending' }, ...e.invites] }
}
export function revoke(e: PrivateEvent, token: string): PrivateEvent {
  return { ...e, invites: e.invites.filter((i) => i.token !== token) }
}
export function cancelPrivate(e: PrivateEvent): PrivateEvent {
  return { ...e, cancelled: true, invites: [] }
}
export function fromInvitation(list: PrivateEvent[], hash: string) {
  if (!hash.startsWith('#invite=')) return null
  const token = hash.slice(8)
  if (!ticket.test(token)) return null
  for (const event of list) {
    const guest = event.invites.find((i) => i.token === token)
    if (guest && isOpen(event)) return { event, guest }
  }
  return null
}
export function respond(e: PrivateEvent, token: string, reply: Reply): PrivateEvent {
  requireOpen(e)
  const row = e.invites.find((i) => i.token === token)
  if (!row || !ticket.test(token) || !['yes', 'no', 'maybe'].includes(reply))
    throw Error('This invitation is unavailable.')
  if (reply === 'yes' && row.reply !== 'yes' && tally(e).yes >= e.capacity)
    throw Error('All seats are taken. Try Maybe or Decline.')
  return { ...e, invites: e.invites.map((i) => (i === row ? { ...i, reply } : i)) }
}

// One active response per event and preview device. Do not infer a guest's identity from a host roster.
export function myInvitations(store: object) {
  const mine = (store as { privateReplies?: Record<string, string> }).privateReplies
  if (!mine || typeof mine !== 'object') return []
  return privateEvents(store).flatMap((event) => {
    const guest = event.invites.find((i) => i.token === mine[event.id] && i.reply !== 'pending')
    return guest && isOpen(event) ? [{ event, guest }] : []
  })
}
