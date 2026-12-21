import { createElement, Fragment, useEffect, useState, type FunctionComponent } from 'react'
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom'
import { runAgent } from './AgentCore'
import type { CityLookup, Unit } from './SpaceHelpers'

type Plans = {
  draft_event: { title: string; category: string; capacity: number; budget: number }
  plan_private_event: { guests: number; occasion: string }
  draft_venue: { capacity: number; rate: number; unit: Unit; currency: string }
  draft_sponsor_offer: { audience: number; value: number; kind: string; currency: string }
}
type Name = keyof Plans
type Directory = { cityNames: string[]; lookup: CityLookup }
export type Suggestion<N extends Name> = Plans[N] & { city: string }
type Transfer<N extends Name> = { agent?: Suggestion<N>; error?: string }

export const currencyStep = (currency: string) =>
  10 **
  -(
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ??
    2
  )

// Treat router state as untrusted. Rebuild fields from the tool result, never merge it into a saved record.
export function reviewTransfer<N extends Name>(
  name: N,
  state: unknown,
  pathname: string,
  { cityNames, lookup }: Directory,
): Transfer<N> {
  if (!state || typeof state !== 'object' || !Object.prototype.hasOwnProperty.call(state, 'agentProposal'))
    return {}
  const invalid = {
    error: 'This suggestion could not be applied. Review the fields or start again in the agent guide.',
  }
  try {
    const proposal = Object.getOwnPropertyDescriptor(state, 'agentProposal')?.value
    if (
      !proposal ||
      typeof proposal !== 'object' ||
      Object.getOwnPropertyDescriptor(proposal, 'name')?.value !== name
    )
      return invalid
    const { draft, items } = runAgent(name, Object.getOwnPropertyDescriptor(proposal, 'input')?.value)
    if (!draft || items[0]?.path !== pathname) return invalid
    const city = cityNames.find((n) => n.toLowerCase() === String(draft.city).toLowerCase())
    if (!city || (draft.currency && lookup(city)[2] !== draft.currency)) {
      return {
        error:
          'This suggestion needs a matching city and currency. Check your city settings and try again.',
      }
    }
    const fields: { [K in Name]: () => Plans[K] } = {
      draft_event: () => ({
        title: String(draft.title),
        category: String(draft.category),
        capacity: Number(draft.capacity),
        budget: Number(draft.budget),
      }),
      plan_private_event: () => ({ guests: Number(draft.guests), occasion: String(draft.occasion) }),
      draft_venue: () => ({
        capacity: Number(draft.capacity),
        rate: Number(draft.rate),
        unit: draft.unit as Unit,
        currency: String(draft.currency),
      }),
      draft_sponsor_offer: () => ({
        audience: Number(draft.audience),
        kind: String(draft.kind),
        value: Number(draft.value),
        currency: String(draft.currency),
      }),
    }
    return { agent: { ...fields[name](), city } }
  } catch {
    return invalid
  }
}

export function withAgentTransfer<N extends Name, C extends Directory>(
  name: N,
  Form: FunctionComponent<{ ctx: C; agent?: Suggestion<N> }>,
) {
  function Routed({ ctx }: { ctx: C }) {
    const { state, pathname, search, hash } = useLocation()
    const navigate = useNavigate()
    const [review] = useState(() => reviewTransfer(name, state, pathname + search + hash, ctx))
    useEffect(() => {
      // Clear this entry once accepted so Back or refresh cannot replay an old suggestion.
      if (
        (review.agent || review.error) &&
        state &&
        Object.keys(state).length === 1 &&
        Object.prototype.hasOwnProperty.call(state, 'agentProposal')
      ) {
        navigate({ pathname, search, hash }, { replace: true, state: null, preventScrollReset: true })
      }
    }, [review, state, pathname, search, hash, navigate])
    return createElement(
      Fragment,
      null,
      review.error && createElement('p', { className: 'ew-alert ew-shell', role: 'alert' }, review.error),
      createElement(Form, { ctx, agent: review.agent }),
    )
  }
  return function ReviewForm({ ctx }: { ctx: C }) {
    return useInRouterContext() ? createElement(Routed, { ctx }) : createElement(Form, { ctx })
  }
}
