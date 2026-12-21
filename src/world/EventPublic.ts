export type PublicListing = {
  id: string
  title: string
  organizer: string
  status?: string
  visibility?: string
  private?: boolean
  cancelled?: boolean
  testRun?: boolean
  date_iso?: string
  end_date?: string | null
  venue?: string
  location?: string
  event_format?: string
  location_reveal?: string
  currency?: string
  requires_rsvp?: boolean
  tickets?: Array<{ name: string; rawPrice?: number; price: string }>
}
const schema = 'https://schema.org'
const label = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
export const date = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) &&
  Number.isFinite(Date.parse(value))
export function publicEndDate(start?: string, end?: string | null) {
  return date(start) && date(end) && Date.parse(end) > Date.parse(start) ? end : undefined
}
export const origin = () =>
  typeof window === 'undefined' ? 'https://ibloovevent.lovable.app' : window.location.origin

// Always use the public display fields. A host, attendee, or private link may reveal more in the UI.
export function eventSchema(e: PublicListing, routeId: string) {
  if (
    !e ||
    e.id !== routeId ||
    !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(routeId) ||
    e.status !== 'published' ||
    e.visibility !== 'public' ||
    e.private ||
    e.cancelled ||
    e.testRun ||
    !label(e.title) ||
    /^\s*\[test run\]/i.test(e.title) ||
    !date(e.date_iso)
  )
    return null
  const url = origin() + '/events/' + encodeURIComponent(routeId)
  const online = e.event_format === 'online',
    hybrid = e.event_format === 'hybrid'
  const publicPlace = e.location_reveal === 'always' && label(e.venue) && e.venue !== 'Online'
  const offers =
    !e.requires_rsvp && Array.isArray(e.tickets) && /^[A-Z]{3}$/.test(e.currency ?? '')
      ? e.tickets.flatMap((t) => {
          if (
            !t ||
            !label(t.name) ||
            typeof t.rawPrice !== 'number' ||
            !Number.isFinite(t.rawPrice) ||
            t.rawPrice < 0 ||
            (t.rawPrice === 0 ? t.price !== 'Free' : !t.price?.startsWith(e.currency + ' '))
          )
            return []
          // Describes this page's unavailable checkout only. Do not infer live ticket stock.
          return [
            {
              '@type': 'Offer',
              name: t.name,
              price: t.rawPrice,
              priceCurrency: e.currency,
              url,
              availability: schema + '/OutOfStock',
              description: 'Checkout is unavailable in this preview. Prices are shown for information.',
            },
          ]
        })
      : []
  return {
    '@context': schema,
    '@type': 'Event',
    name: e.title,
    url,
    startDate: e.date_iso,
    endDate: publicEndDate(e.date_iso, e.end_date),
    eventAttendanceMode:
      schema + '/' + (online ? 'Online' : hybrid ? 'Mixed' : 'Offline') + 'EventAttendanceMode',
    ...(label(e.organizer) ? { organizer: { '@type': 'Organization', name: e.organizer } } : {}),
    ...(online
      ? { location: { '@type': 'VirtualLocation', name: 'Online event' } }
      : publicPlace
        ? {
            location: {
              '@type': 'Place',
              name: e.venue,
              ...(label(e.location) ? { address: e.location } : {}),
            },
          }
        : {}),
    ...(offers.length ? { offers } : {}),
  }
}
