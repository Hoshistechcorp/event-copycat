import { places } from './data'
import type { PlanningContext } from './PlanningTypes'

import { date, origin, eventSchema, type PublicListing } from './EventPublic'

// Script content must remain inert, even if a public title contains HTML or closing tags.
const json = (record: object) =>
  JSON.stringify(record).replace(
    /[<>&\u2028\u2029]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )

export function EventSchema({ event, id }: { event: PublicListing; id: string }) {
  const record = eventSchema(event, id)
  return record ? (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(record) }} />
  ) : null
}

// Browser previews are fictional. Offer agents a labelled data block, never searchable live Event markup.
export function PreviewEventData({
  event: e,
  id,
}: {
  event: PlanningContext['event'] & { private?: boolean; visibility?: string; status?: string }
  id: string | null
}) {
  if (
    !e.sample ||
    e.id !== id ||
    e.private ||
    e.interest ||
    e.testRun ||
    e.cancelled ||
    (e.visibility !== undefined && e.visibility !== 'public') ||
    (e.status !== undefined && e.status !== 'published') ||
    !date(e.date) ||
    !places.some(([city, film]) => e.city === city && [0, 1, 2].some((i) => e.id === film + i))
  )
    return null
  const record = {
    preview: true,
    notice: 'Fictional event. No real ticket, payment or inventory.',
    name: e.title,
    startDate: e.date,
    city: e.city,
    venue: e.venue,
    price: e.price,
    priceCurrency: e.currency,
    url: origin() + '/world/event?id=' + encodeURIComponent(e.id),
  }
  return (
    <script
      type="application/json"
      data-ibloov-event-preview=""
      dangerouslySetInnerHTML={{ __html: json(record) }}
    />
  )
}
