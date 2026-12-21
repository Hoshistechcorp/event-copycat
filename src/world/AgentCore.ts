// Shared by the in-app guide and browser agents. Only use public fixtures here.
// Do not pass browser storage, account state or an authenticated client to this module.
import { currencies } from './CityData'
import { localDate, places, samples } from './data'
import { categories } from './PlanHelpers'

type Item = { title: string; detail: string; path?: string }
export type AgentResult = {
  notice: string
  title: string
  items: Item[]
  draft?: Record<string, string | number>
}
type Field = {
  type: 'string' | 'integer' | 'boolean' | 'number'
  description: string
  enum?: string[]
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  default?: number | boolean | string
}
type Tool = {
  name: string
  description: string
  inputSchema: {
    type: 'object'
    properties: Record<string, Field>
    required: string[]
    additionalProperties: false
  }
}
function tool(name: string, description: string, properties: Record<string, Field>): Tool {
  return {
    name,
    description,
    inputSchema: {
      type: 'object',
      properties,
      required: Object.keys(properties).filter((k) => properties[k].default === undefined),
      additionalProperties: false,
    },
  }
}
const count = (description: string, maximum: number): Field => ({
  type: 'integer',
  description,
  minimum: 1,
  maximum,
})
const choice = (description: string, values: string[]): Field => ({
  type: 'string',
  description,
  enum: values,
})
const city: Field = {
  type: 'string',
  minLength: 1,
  maxLength: 80,
  description: 'City name only. Do not include an address, contact or invite.',
}
const capacity = count('Maximum guests.', 1_000_000)
const currency: Field = {
  type: 'string',
  minLength: 3,
  maxLength: 3,
  description: 'Three-letter ISO currency for this city. Never convert prices.',
}
const catalogue = places.map((p) => p[0]).join(', ')
const headcount = (number: string | number, label = 'guest') =>
  number + ' ' + label + (number === 1 ? '' : 's')
const definitions = [
  tool(
    'find_events',
    'Find upcoming public samples by city and optional title or category. Availability is illustrative. No reservations.',
    {
      city: { ...city, description: 'Choose one city from ' + catalogue + '.' },
      query: {
        type: 'string',
        description: 'Title or category keywords only.',
        maxLength: 80,
        default: '',
      },
      seats: { ...count('Minimum seats requested together.', 10), default: 1 },
      freeOnly: {
        type: 'boolean',
        description: 'Only include events with free admission.',
        default: false,
      },
    },
  ),
  tool(
    'draft_event',
    'Prepare a public event proposal for review. No saving, invitations or publication.',
    {
      title: {
        type: 'string',
        description: 'Short public title without personal names or contact details.',
        minLength: 1,
        maxLength: 88,
      },
      city,
      capacity,
      budget: {
        type: 'number',
        description: 'Total in major units. Zero means unspecified.',
        minimum: 0,
        maximum: 1_000_000_000,
        default: 0,
      },
      currency,
      category: choice('Event type.', categories),
    },
  ),
  tool(
    'agent_paths',
    'Suggest where to start in iBloov Events. Returns links only and does not access accounts.',
    { audience: choice('Choose the person or business journey.', ['personal', 'business']) },
  ),
  tool(
    'plan_private_event',
    'Plan an invitation-only gathering. Never provide names, contacts, private venues or guest lists. No invitations are created.',
    {
      city,
      guests: count('Expected guests.', 1000),
      occasion: choice('Occasion type.', ['Birthday', 'Dinner', 'Meetup', 'Other']),
    },
  ),
  tool(
    'draft_venue',
    'Prepare a venue or experience listing for owner review. No publication or booking.',
    {
      city,
      capacity,
      rate: {
        type: 'number',
        description: 'Rate for one unit in major currency units.',
        minimum: 0,
        maximum: 999_999_999,
      },
      currency,
      unit: choice('Rate basis.', ['hour', 'day', 'guest']),
    },
  ),
  tool(
    'draft_sponsor_offer',
    'Prepare a sponsorship proposal for brand review. No outreach, agreements, payments or audience data.',
    {
      city,
      kind: choice('Support offered.', ['Cash', 'Product', 'Services', 'Media', 'Mixed']),
      audience: count('Minimum intended attendance.', 1_000_000),
      value: {
        type: 'number',
        description: 'Positive total offer value in major currency units.',
        exclusiveMinimum: 0,
        maximum: 10_000_000_000,
      },
      currency,
    },
  ),
]
// Browser integrations can decorate the advertised schemas without altering validation.
export const specs: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }> =
  JSON.parse(JSON.stringify(definitions))

const paths: Record<string, Item[]> = {
  personal: [
    { title: 'Find an event', detail: 'Explore events by city.', path: '/events' },
    { title: 'My tickets', detail: 'Open your own passes.', path: '/my-tickets' },
    { title: 'Host privately', detail: 'Plan a gathering by invitation.', path: '/world/private' },
    { title: 'AuraLink', detail: 'Choose which events to share on your profile.', path: '/world/aura' },
    { title: 'Plan an event', detail: 'Build an event proposal.', path: '/world/create' },
  ],
  business: [
    { title: 'Organizer dashboard', detail: 'Manage your events.', path: '/dashboard' },
    { title: 'Create an event', detail: 'Set admission, dates and ticket types.', path: '/create-event' },
    { title: 'List a venue', detail: 'Set guest limits and rates.', path: '/world/list' },
    {
      title: 'Sponsor an event',
      detail: 'Prepare an offer and review requests.',
      path: '/world/sponsor-studio',
    },
    { title: 'Agency workspace', detail: 'Coordinate client campaigns.', path: '/world/agency' },
    { title: 'Promote with TribeMint', detail: 'Review promotion opportunities.', path: '/world/promote' },
  ],
}

const unsafe =
  /[\p{Cc}\p{Cf}\p{Cs}<>@]|(?:\b(?:sk|whsec)[_-]|\bBearer\b|\b(?:passcode|password|pin|cvv|otp|api[ _-]?key|secret|token)\s*(?:is\b|[:=]|\d{3,})|(?:\d[ .()-]*){8,}|\b[a-z0-9_-]{32,}\b|:\/\/|www\.|\bDEMO-[a-z0-9-]+)/iu
function field(key: string, rule: Field, value: unknown) {
  const invalid = () => new Error('Check the ' + key + ' field.')
  if (rule.type === 'boolean') {
    if (typeof value !== 'boolean') throw invalid()
    return value
  }
  if (rule.type === 'string') {
    if (
      typeof value !== 'string' ||
      value.length > (rule.maxLength ?? 80) ||
      unsafe.test(value.normalize('NFKC'))
    )
      throw invalid()
    const text = value.normalize('NFC').trim().replace(/ +/g, ' ')
    if (
      text.length < (rule.minLength ?? 0) ||
      text.length > (rule.maxLength ?? 80) ||
      (rule.enum && !rule.enum.includes(text))
    )
      throw invalid()
    if (key === 'city') {
      if (!/^[\p{L}\p{M}][\p{L}\p{M} .’'(),-]*$/u.test(text)) throw new Error('Enter only a city name.')
      return places.find((p) => p[0].toLowerCase() === text.toLowerCase())?.[0] ?? text
    }
    if (key === 'currency') {
      if (!/^[a-z]{3}$/i.test(text) || !currencies.includes(text.toUpperCase()))
        throw new Error('Choose a supported currency code.')
      return text.toUpperCase()
    }
    return text
  }
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    (rule.type === 'integer' && !Number.isSafeInteger(value)) ||
    (rule.minimum !== undefined && value < rule.minimum) ||
    (rule.maximum !== undefined && value > rule.maximum) ||
    (rule.exclusiveMinimum !== undefined && value <= rule.exclusiveMinimum)
  )
    throw invalid()
  return value
}
function validate(name: string, input: unknown) {
  const tool = definitions.find((t) => t.name === name)
  if (!tool) throw new Error('Choose an available iBloov Events tool.')
  const invalid = new Error('Supply only the fields listed for this tool.')
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    throw invalid
  const rules = tool.inputSchema.properties
  if (Reflect.ownKeys(input).some((k) => !Object.prototype.hasOwnProperty.call(rules, k))) throw invalid
  const result: Record<string, string | number | boolean> = {}
  for (const [key, rule] of Object.entries(rules)) {
    const own = Object.getOwnPropertyDescriptor(input, key)
    if (own && (!('value' in own) || !own.enumerable)) throw invalid
    result[key] = field(key, rule, own ? own.value : rule.default)
  }
  return result
}

function search(args: Record<string, string | number | boolean>): AgentResult {
  const now = Date.now()
  const query = String(args.query).toLowerCase()
  const items = samples(now)
    .filter(
      (e) =>
        e.sample &&
        e.city === args.city &&
        Date.parse(e.date) > now &&
        e.capacity >= Number(args.seats) &&
        (!args.freeOnly || e.price === 0) &&
        (e.title + ' ' + e.category).toLowerCase().includes(query),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .slice(0, 5)
    .map((e) => ({
      title: e.title,
      detail: [
        e.city,
        e.category,
        localDate(e, true),
        e.price ? e.currency + ' ' + e.price + ' per person' : 'Free',
        e.age === 'adult' ? 'Adults' : 'Family',
      ].join(' · '),
      path: '/world/event?id=' + encodeURIComponent(e.id),
    }))
  return {
    title: items.length ? 'Upcoming events in ' + args.city : 'No matching sample events',
    items,
    notice:
      'Public samples only. Dates, prices and availability are indicative. No tickets reserved.' +
      (!items.length ? ' Try another search in ' + catalogue + '.' : ''),
  }
}
export function runAgent(name: string, input: unknown): AgentResult {
  const args = validate(name, input)
  if (name === 'find_events') return search(args)
  if (name === 'agent_paths')
    return {
      title: args.audience === 'personal' ? 'For you' : 'For your business',
      items: paths[String(args.audience)].map((p) => ({ ...p })),
      notice: 'Choose a destination to continue. No account data was accessed.',
    }
  const draft: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(args)) if (typeof value !== 'boolean') draft[key] = value
  const {
    city,
    currency,
    capacity,
    rate,
    unit,
    occasion,
    guests,
    audience,
    kind,
    value,
    budget,
    title,
    category,
  } = draft
  const known = places.find((p) => p[0] === city)
  if (currency) {
    if (known && currency !== known[2]) throw new Error('Use ' + known[2] + ' for this city.')
    const precision =
      new Intl.NumberFormat('en', { style: 'currency', currency: String(currency) }).resolvedOptions()
        .maximumFractionDigits ?? 2
    const amount = Number(budget ?? rate ?? value)
    if (Number(amount.toFixed(precision)) !== amount)
      throw new Error('Check the number of decimal places for this currency.')
  }
  const review = (label: string, detail: string, path: string): AgentResult => ({
    title: label,
    draft,
    items: [{ title: 'Review in iBloov Events', detail, path }],
    notice:
      'Draft only. Nothing saved, sent, booked or published.' +
      (!known ? ' Add or select this city in the app before continuing.' : ''),
  })
  switch (name) {
    case 'draft_event':
      return review(
        String(title),
        [
          city,
          category,
          headcount(capacity),
          budget ? currency + ' ' + budget + ' budget' : 'Budget pending',
        ].join(' · '),
        '/world/create',
      )
    case 'plan_private_event':
      return review(
        'Private gathering',
        [city, occasion, headcount(guests), 'Invitation only'].join(' · '),
        '/world/private',
      )
    case 'draft_venue':
      return review(
        'Venue listing',
        [city, headcount(capacity), currency + ' ' + rate + ' per ' + unit].join(' · '),
        '/world/list',
      )
    case 'draft_sponsor_offer':
      return review(
        'Sponsorship offer',
        [city, kind, currency + ' ' + value, 'At least ' + headcount(audience, 'attendee')].join(' · '),
        '/world/sponsor-studio',
      )
    default:
      throw new Error('Choose an available iBloov Events tool.')
  }
}
