import { ArrowUpRight } from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { availableCampaign, campaignFor } from './PromoteCore'
import { shareCard } from './TribeCards'
import './growth.css'
export function TribeBridge({ ctx, eventId }: { ctx: KiaContext; eventId?: string }) {
  const e = eventId ? ctx.events.find((item) => item.id === eventId) : undefined
  const base = 'https://id-preview--10a95297-e322-4d66-b81d-08ead35a3bf3.lovable.app/events-to-promote'
  if (eventId && (!e || !availableCampaign(ctx.store, e))) return null
  const card = e ? shareCard(e, campaignFor(ctx.store.promotion, e)) : null
  return (
    <aside className="ig-bridge">
      <div>
        <strong>TribeMint</strong>
        <small>
          {card
            ? 'Preview the public listing and commission in TribeMint. No guest data.'
            : 'Discover ticket campaigns in the TribeMint preview.'}
        </small>
      </div>
      <a
        href={base + (card ? '#listing=' + encodeURIComponent(JSON.stringify(card)) : '')}
        rel="noreferrer noopener"
        target="_blank"
      >
        {card ? 'View in TribeMint' : 'Open TribeMint'}
        <ArrowUpRight size={17} />
      </a>
    </aside>
  )
}
