import { runAgent, specs, type AgentResult } from './AgentCore'
import { currencies } from './CityData'

const searchBase = import.meta.env?.VITE_EVENTS_API_URL
const unavailable = 'Connected event search is unavailable. Please try again later.'
type SearchInput = { city: string; query?: string; seats?: number; freeOnly?: boolean }
const object = (item: unknown): item is Record<string, unknown> =>
  !!item && typeof item === 'object' && !Array.isArray(item)
const label = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value.trim() &&
  value.length <= 160 &&
  !/[\p{Cc}\p{Cf}<>@]|:\/\/|www\./iu.test(value)
const amount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

// Use local text for recognized public responses. Never forward raw server messages.
const searchOutcomes = [
  [404, 'NO_MATCH', 'No matching events', 'Try fewer keywords or turn off the free events filter.'],
  [404, 'MARKET_UNAVAILABLE', 'No upcoming events here', 'Try a nearby city with public listings.'],
  [409, 'SOLD_OUT', 'Not enough tickets together', 'Try fewer tickets or choose another event.'],
  [409, 'PAYMENTS_DISABLED', 'Paid tickets unavailable', 'Try free events or choose another city.'],
  [429, 'RATE_LIMIT', 'Too many searches', 'Wait one minute before searching again.'],
] as const

// Only describe eligible public inventory. Never surface arbitrary API fields, links or errors.
function inventory(payload: unknown, city: string, quantity: number, freeOnly: boolean): AgentResult {
  if (
    !object(payload) ||
    payload.ok !== true ||
    !object(payload.data) ||
    !Array.isArray(payload.data.events)
  ) {
    throw new Error(unavailable)
  }
  const items: AgentResult['items'] = []
  for (const e of payload.data.events) {
    if (
      !object(e) ||
      !label(e.title) ||
      !label(e.city) ||
      !label(e.id) ||
      !Array.isArray(e.tiers) ||
      typeof e.startsAt !== 'string' ||
      !Number.isFinite(Date.parse(e.startsAt))
    )
      throw new Error(unavailable)
    if (
      e.private ||
      e.unlisted ||
      e.cancelled ||
      e.testRun ||
      e.childFocused ||
      (e.visibility !== undefined && e.visibility !== 'public') ||
      e.city.toLowerCase() !== city.toLowerCase() ||
      Date.parse(e.startsAt) <= Date.now()
    )
      continue
    let best: { name: string; currency: string; totalMinor: number; remaining: number } | undefined
    for (const tier of e.tiers) {
      if (
        !object(tier) ||
        !label(tier.name) ||
        typeof tier.currency !== 'string' ||
        !currencies.includes(tier.currency) ||
        !amount(tier.remaining) ||
        !amount(tier.totalMinor)
      )
        throw new Error(unavailable)
      if (tier.remaining < quantity || (freeOnly && tier.totalMinor !== 0)) continue
      if (!best || (best.currency === tier.currency && tier.totalMinor < best.totalMinor)) {
        best = {
          name: tier.name,
          currency: tier.currency,
          totalMinor: tier.totalMinor,
          remaining: tier.remaining,
        }
      }
    }
    if (!best) continue
    const money = new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: best.currency,
      currencyDisplay: 'code',
    })
    const price =
      best.totalMinor === 0
        ? 'Free'
        : money.format(best.totalMinor / 10 ** (money.resolvedOptions().maximumFractionDigits ?? 2))
    const time = new Date(e.startsAt).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    })
    items.push({
      title: e.title,
      detail: [
        e.city,
        time,
        best.name,
        price + ' total for ' + quantity,
        best.remaining + ' remaining',
      ].join(' · '),
      path: '/world/engine',
    })
    if (items.length === 5) break
  }
  return {
    title: items.length ? 'Upcoming events in ' + city : 'No matching events',
    notice: 'Connected inventory. Prices and places can change. No tickets reserved.',
    items,
  }
}

export async function connectedSearch(input: unknown): Promise<AgentResult | null> {
  if (!searchBase) return null
  // Reuse the shared search validator. Forward only the four explicitly allowed fields.
  runAgent('find_events', input)
  const { city: rawCity, query: rawQuery, seats: quantity = 1, freeOnly = false } = input as SearchInput
  const city = rawCity.normalize('NFC').trim().replace(/ +/g, ' ')
  const query = rawQuery?.normalize('NFC').trim()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const base = new URL(searchBase)
    const local = base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
    if (
      (base.protocol !== 'https:' && !local) ||
      base.username ||
      base.password ||
      base.search ||
      base.hash
    )
      throw new Error(unavailable)
    const response = await fetch(base.href.replace(/\/$/, '') + '/v1/agent/search_events', {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ input: { city, ...(query ? { query } : {}), quantity, freeOnly } }),
    })
    const payload: unknown = await response.json()
    if (!response.ok) {
      const outcome =
        object(payload) &&
        payload.ok === false &&
        searchOutcomes.find(([status, code]) => response.status === status && payload.code === code)
      if (!outcome) throw new Error(unavailable)
      const [, code, title, notice] = outcome
      const result = { code, title, notice, items: [], ...(code === 'RATE_LIMIT' ? { error: true } : {}) }
      return result
    }
    return inventory(payload, city, quantity, freeOnly)
  } catch {
    throw new Error(unavailable)
  } finally {
    clearTimeout(timer)
  }
}

export const draftTools = ['draft_event', 'draft_venue', 'draft_sponsor_offer', 'plan_private_event']
export function parseReview(hash: string) {
  if (!hash.startsWith('#review=') || hash.length > 2500) return null
  try {
    const proposal = JSON.parse(decodeURIComponent(hash.slice(8)))
    if (
      !proposal ||
      typeof proposal !== 'object' ||
      Object.keys(proposal).length !== 2 ||
      !draftTools.includes(proposal.name)
    )
      return null
    const result = runAgent(proposal.name, proposal.input)
    return result.draft ? { name: proposal.name as string, draft: result.draft, result } : null
  } catch {
    return null
  }
}
export const outputSchema = {
  type: 'object',
  required: ['title', 'notice', 'items'],
  properties: {
    title: { type: 'string' },
    notice: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, detail: { type: 'string' }, url: { type: 'string' } },
        required: ['title', 'detail'],
      },
    },
    reviewUrl: {
      type: 'string',
      description: 'Review the proposed settings with the user. Never submit or publish.',
    },
    error: { type: 'boolean' },
    code: { type: 'string', enum: searchOutcomes.map(([, code]) => code) },
  },
}
// Keep account, route, referrer, stored data, and free-form text out of agent links.
export function agentReply(origin: string, name: string, input: unknown) {
  try {
    const { title, notice, items, draft } = runAgent(name, input)
    if (!draft)
      return {
        title,
        notice,
        items: items.map(({ title, detail, path }) => ({
          title,
          detail,
          ...(path ? { url: origin + path } : {}),
        })),
      }
    const safe = name === 'draft_event' ? { ...draft, title: draft.category + ' event' } : draft
    const reviewUrl =
      origin + '/world/agents#review=' + encodeURIComponent(JSON.stringify({ name, input: safe }))
    return {
      title: name === 'draft_event' ? 'Public event proposal' : title,
      notice: notice + (name === 'draft_event' ? ' Add the final title in the editor.' : ''),
      items: items.map(({ title, detail }) => ({ title, detail, url: reviewUrl })),
      reviewUrl,
    }
  } catch {
    return {
      error: true,
      title: 'Check the request',
      notice:
        'Follow this tool’s field names, limits and local currency. Do not include private information.',
      items: [],
    }
  }
}
type Registry = {
  registerTool: (tool: Record<string, unknown>, options: { signal: AbortSignal }) => unknown
  unregisterTool?: (name: string) => void
}
type Browser = {
  toolManager?: Registry
  navigator?: { modelContext?: Registry; userAgent?: string }
  location: { origin: string }
}
export function registerAgentTools(host: Browser) {
  const abort = new AbortController()
  const modern = !!host.toolManager?.registerTool
  const registry = modern ? host.toolManager : host.navigator?.modelContext
  const registered: string[] = []
  const ready = Promise.all(
    specs.map(async (spec) => {
      if (!registry?.registerTool || abort.signal.aborted) return
      const { name, description, inputSchema } = spec
      const connected = name === 'find_events' && !!searchBase
      const fields = inputSchema.properties as Record<string, Record<string, unknown>>
      const props = {
        description:
          'iBloov Events · ' +
          (connected
            ? 'Search connected public inventory by city and optional keywords. Shows totals for the requested quantity. No reservations.'
            : description),
        inputSchema: connected
          ? {
              ...inputSchema,
              properties: {
                ...fields,
                city: {
                  ...fields.city,
                  description: 'City name for the public event search. No address or contact details.',
                },
              },
            }
          : inputSchema,
        outputSchema,
        annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true },
      }
      const execute = async (input: unknown) => {
        let result
        try {
          const live = connected ? await connectedSearch(input) : null
          result = live
            ? {
                ...live,
                items: live.items.map(({ title, detail, path }) => ({
                  title,
                  detail,
                  url: host.location.origin + path,
                })),
              }
            : agentReply(host.location.origin, name, input)
        } catch {
          result = {
            error: true,
            title: 'Search unavailable',
            notice: 'Check your city, keywords and ticket count or try again later.',
            items: [],
          }
        }
        if (modern) return result
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
          ...('error' in result ? { isError: true } : {}),
        }
      }
      try {
        await registry.registerTool(
          modern ? { name, naturalLanguageProperties: props, execute } : { name, ...props, execute },
          { signal: abort.signal },
        )
        if (!abort.signal.aborted) registered.push(name)
      } catch {
        /* Manual workflow remains available if registration is refused. */
      }
    }),
  ).then(() => registered.length)
  return {
    ready,
    dispose: () => {
      if (abort.signal.aborted) return
      abort.abort()
      if (!modern)
        for (const name of registered) {
          try {
            registry?.unregisterTool?.(name)
          } catch {
            /* Already removed by the browser. */
          }
        }
    },
  }
}
