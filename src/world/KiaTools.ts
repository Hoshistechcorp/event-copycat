import { topics } from './Topics'
import { inferGuide } from './KiaIntent'
import type { KiaContext, Proposal } from './KiaContext'
import { money, localDate } from './data'
import { getSpaces, spaceEstimate } from './SpaceHelpers'
import { prefs, initial } from './MarketCore'
export type Action = { label: string; path: string; role?: string }
export type Card = { head: string; detail: string; cover?: string; id?: string }
export type Reply = {
  answer: string
  actions: Action[]
  cards: Card[]
  draft?: Proposal
  city: string
  ai?: boolean
}
export const publicRoute =
  /^\/world\/(discover|event|tickets|guide|engine|create|host|list|venues|brands|agency|offers|messages|inbox|door|after|room|preferences|partners|integrations|sponsors|sponsor-studio|verification|promote|performance|aura|private|tours|agents)$/
const routes: Record<string, string> = {
  sponsors: 'host',
  'sponsor-studio': 'brand',
  verification: 'host',
  performance: 'host',
  promote: 'promoter',
  discover: 'guest',
  tickets: 'guest',
  event: 'guest',
  list: 'owner',
  host: 'host',
  create: 'host',
  offers: 'host',
  agency: 'agency',
  brands: 'brand',
  door: 'door',
  venues: 'host',
}
export function serviceOrigin(value?: string) {
  try {
    const u = new URL(value || '')
    return u.protocol === 'https:' &&
      !u.search &&
      !u.hash &&
      !u.username &&
      !u.password &&
      u.pathname === '/'
      ? u.origin
      : ''
  } catch {
    return ''
  }
}
export const action = (label: string, p: string, role?: string) => ({
  label,
  path: '/world/' + p,
  role: role || routes[p],
})
const folded = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const catRules = [
  ['Music', 'music|concert|jazz|band|musica|musique|gig|dj'],
  ['Arts', 'art|arts|artes|gallery|exhibition'],
  ['Food', 'food|supper|dinner|brunch|meal|repas|comida'],
  ['Sport', 'sport|sports|run|fitness|5k|carrera'],
  ['Business', 'business|corporate|conference'],
  ['Social', 'social|wedding|birthday|party|fiesta|boda|meetup'],
]
export function cityFor(text: string, names: string[]) {
  const q = folded(' ' + text + ' ').replace(/[^\p{L}\p{N}]+/gu, ' ')
  const candidates = names.slice().sort((a, b) => b.length - a.length)
  return (
    candidates.find((n) => q.includes(' ' + folded(n).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ')) ||
    candidates.find((n) => {
      const short = n.split(',')[0].trim()
      return (
        candidates.filter((k) => k.split(',')[0].trim() === short).length === 1 &&
        q.includes(' ' + folded(short) + ' ')
      )
    }) ||
    [
      ['nyc', 'New York'],
      ['rio', 'Rio de Janeiro'],
      ['londres', 'London'],
      ['東京', 'Tokyo'],
      ['دبي', 'Dubai'],
    ].find(([k]) => q.includes(' ' + k + ' '))?.[1]
  )
}
export function localReply(ctx: KiaContext, question: string): Reply {
  const q = folded(question),
    city = cityFor(q, ctx.cityNames) || ctx.city,
    currency = String(ctx.lookup(city)[2])
  const size =
    Number(
      q
        .match(
          /\b([\d,]{1,9})[ -]*(?:people|person|guests?|attendees?|seats?|invitados|personas|personnes|pax|friends)/,
        )?.[1]
        .replace(/,/g, ''),
    ) || 0
  const category = catRules.find(([, pattern]) => new RegExp('\\b(' + pattern + ')\\b').test(q))?.[0]
  const make = (answer: string, actions: Action[], cards: Card[] = [], draft?: Proposal) => ({
    answer,
    actions,
    cards,
    draft,
    city,
  })
  if (/\b(?:ai agents?|agent tools?|webmcp|connect my assistant|agent workspace)\b/.test(q))
    return make(
      'Choose Personal or Business. Explore sample events or prepare an editable proposal. Your agent cannot buy tickets or publish.',
      [action('AI agents', 'agents'), action('Engineer guide', 'integrations')],
    )
  if (/\b(welcome video|tour|walkthrough|watch guide|video guide)\b/.test(q))
    return make('Choose your role and watch a short welcome with captions.', [
      action('Welcome videos', 'tours'),
    ])
  if (/\b(private (event|party|dinner|gathering)|invite[- ]only|guest invite|invitation link)\b/.test(q))
    return make(
      'Set a guest limit and make a separate invite link for each person. Only the host sees the list. Test replies in this browser.',
      [action('Host privately', 'private', 'host'), action('My AuraLink', 'aura')],
    )
  if (/\b(aura ?link|rsvp|rsvps|my invitations)\b/.test(q))
    return make(
      'Open your tickets to save a confirmed RSVP on AuraLink. Private gatherings stay off your visitor page.',
      [action('Events and RSVPs', 'aura'), action('My tickets', 'tickets')],
    )
  const topic = (n: number) => {
    const [role, title, answer, p] = topics[n]
    return make(answer, [action(title, p, role)])
  }
  const amt = q.match(
    /(?:[$£€₦]|\b(?:aed|usd|eur|gbp|brl|ngn|ghs|jpy|aud|budget(?: of)?|under|max(?:imum)?))\s*([\d,]+(?:\.\d+)?)\s*(k\b)?/i,
  )
  const budget = amt ? Number(amt[1].replace(/,/g, '')) * (amt[2] ? 1000 : 1) : 0
  const currencyWord = q.match(/\b(?:aed|usd|eur|gbp|brl|ngn|ghs|jpy|aud)\b/)?.[0].toUpperCase()
  const code =
    currencyWord ||
    (q.includes('£')
      ? 'GBP'
      : q.includes('₦')
        ? 'NGN'
        : q.includes('€')
          ? 'EUR'
          : q.includes('$') && !['USD', 'CAD', 'AUD', 'NZD', 'SGD'].includes(currency)
            ? 'USD'
            : '')
  const location = question
    .match(
      /\b(?:in|near|around)\s+([\p{L}][\p{L}.' -]*?)(?=\s+(?:for|under|with|on|today|tonight|tomorrow|this|next|at|from|below|within)\b|[?!,]|$)/iu,
    )?.[1]
    ?.trim()
  if (
    !cityFor(q, ctx.cityNames) &&
    location &&
    !/^(?:the|my|a|our|me|town|this|guests?|advance|time|person|please|here|to|one|cash|check|real|minutes?|hours?)\b/i.test(
      location,
    ) &&
    /\b(?:events?|music|wedding|venue|venues|plan|party|shows?|tickets?|places?|concerts?|gigs?|spaces?|sponsors?|find|host|dinner|food)\b/i.test(
      q,
    )
  ) {
    return make(
      'I can’t match “' +
        location.slice(0, 50) +
        '” to your city list. Choose a city or add one with its time zone and currency.',
      [action('Choose city', 'choose-city')],
    )
  }
  if (size > 1000000 || budget > 1e12 || !Number.isFinite(budget))
    return make('Check the guest count and budget, then try again.', [action('Open planner', 'create')])
  if (code && code !== currency)
    return make(
      city +
        ' uses ' +
        currency +
        '. Change your city or enter a budget in ' +
        currency +
        '. I won’t guess an exchange rate.',
      [],
    )
  if (
    /\b(verify|verified|verification|creator badge|identity check)\b/.test(q) &&
    !/payment|ticket|bank transfer/.test(q)
  )
    return make(
      'Use the creator profile to check identity, bank confirmation and 50 verified check-ins at one completed event. A reviewer must approve your application.',
      [action('Creator verification', 'verification')],
    )
  if (
    /promoter sales|commission budget|promoter performance|enable tribemint|set commission|promote my event|add influencers/.test(
      q,
    )
  )
    return make(
      'Pick a paid event. Set a flat fee or 5–20% per ticket, then choose a cap. You can review attributed sales by creator and post.',
      [action('Promoter performance', 'performance')],
    )
  if (
    /tribe ?mint|influencer|promote (an |the |this )?event|promote tickets|referral link|promoter link/.test(
      q,
    )
  )
    return make(
      'Choose an event and a channel. Make a separate link for each post and disclose that you can earn a commission.',
      [action('Events to promote', 'promote'), action('Set a commission', 'performance')],
    )
  if (
    /review creator requests|sponsor profile|publish (an? )?(sponsor |brand |sponsorship )?offer|offer sponsorship|list my offer/.test(
      q,
    )
  )
    return make(
      'Create a sponsor profile, choose the cities, audience and budget, then review event proposals in Requests.',
      [action('Sponsor studio', 'sponsor-studio')],
    )
  if (
    /find (a )?sponsor|request (a )?sponsor|sponsor marketplace|browse (brand |sponsor )?offers|sponsorship request|apply for sponsorship/.test(
      q,
    )
  )
    return make(
      'Select your event to see matching offers. Verify your creator profile before sending a request. The brand sees the proposal and aggregate numbers only.',
      [action('Browse sponsor offers', 'sponsors'), action('Creator verification', 'verification')],
    )
  if (/\b(?:integrat\w*|engineer|mcp|api|developer)\b/.test(q))
    return make('Start with the service checks, then try the public event search in your MCP client.', [
      action('Engineer guide', 'integrations'),
      action('AI agents', 'agents'),
    ])
  if (/\b(?:my tickets?|transfer|refund|claim|qr code|wallet|receipt)\b/.test(q))
    return make(
      'Check your passes and transfer options. Only the connected service can process a real refund.',
      [action('Preview passes', 'tickets'), action('Ticket service', 'engine')],
    )
  if (/\b(?:check[ -]?in|scan|door staff)\b/.test(q)) return topic(12)
  if (/\b(?:reminder|sms|broadcast|announce|update guests|email guests|message guests)\b/.test(q))
    return topic(10)
  if (/\b(?:message|contact|ask) (?:my |the )?host/.test(q)) return topic(9)
  if (/\b(?:agency|clients)\b/.test(q)) return topic(7)
  if (/\b(?:list|rent out|manage|register|add) (?:my |an? |our )?(?:spot|venue|space|experience)/.test(q))
    return topic(5)
  if (
    /\b(?:change city|switch city|choose city|select city|add city|change my city|choose a city|add a city|cities)\b/.test(
      q,
    )
  )
    return make('Choose your city, search by currency or add another city.', [
      action('Choose city', 'choose-city'),
    ])
  if (/\b(?:sponsors?|sponsorship|brands?|deals?|offers?)\b/.test(q)) {
    if (/review|accept|decline|counter|my offers|find sponsors|my event/.test(q)) return topic(8)
    const m = ctx.store.market || initial
    const cards = ctx.events
      .filter(
        (e) =>
          e.city === city &&
          Date.parse(e.date) > Date.now() &&
          !e.interest &&
          e.age === 'adult' &&
          !m.paused &&
          prefs(m, e).enabled,
      )
      .slice(0, 3)
      .map((e) => ({
        head: e.title,
        detail: localDate(e) + ' · ' + e.capacity + ' capacity',
        cover: e.cover || e.film,
      }))
    return make(
      cards.length
        ? 'These previews are open to offers in ' + city + '. The host decides what appears.'
        : 'No open matches here. Save a regional search in the brand workspace.',
      [action('Sponsor events', 'brands'), action('Host offers', 'offers')],
      cards,
    )
  }
  const plan =
    /\b(?:organise|organize|host|wedding|birthday|plan|draft|throw|create|party|boda|organizar|planifier)\b/.test(
      q,
    ) && !/(?:contact|ask) (the )?host/.test(q)
  if (plan || /\b(?:venues?|spaces?|hire|location|capacity|book a room)\b/.test(q)) {
    const capacity = size || 50
    const spots = getSpaces(ctx.store)
      .filter((s) => s.city === city && !s.paused && s.capacity >= capacity)
      .map((s) => ({ s, amount: spaceEstimate(s, capacity, 3) }))
      .filter(({ amount }) => !budget || amount <= budget)
      .sort((a, b) => a.amount - b.amount)
    const cards = spots.slice(0, 3).map(({ s, amount }) => ({
      head: s.title,
      detail:
        money(amount, currency) +
        ' · ' +
        s.capacity +
        ' max · ' +
        (s.unit === 'hour' ? '3 h' : s.unit === 'guest' ? capacity + ' guests' : s.unit),
      cover: s.film,
    }))
    const name = /birthday/.test(q)
      ? 'Birthday party'
      : /wedding|boda/.test(q)
        ? 'Wedding'
        : /conference/.test(q)
          ? 'Conference'
          : /dinner/.test(q)
            ? 'Dinner'
            : /concert/.test(q)
              ? 'Concert'
              : /workshop/.test(q)
                ? 'Workshop'
                : 'Gathering'
    const title = question.match(/[“"]([^”"]{1,80})[”"]/)?.[1] || name + ' in ' + city
    const details =
      (size ? 'For ' + capacity + ' guests' : 'Assuming 50 guests') +
      (budget ? ', up to ' + money(budget, currency) : '') +
      '. '
    return make(
      details +
        (cards.length
          ? 'These estimates cover venue hire only. Check dates with the owner.'
          : 'No matching sample spaces. You can enter your own venue.'),
      [
        {
          ...action('Compare spaces', 'venues'),
          path: '/world/venues?size=' + capacity + (budget ? '&budget=' + budget : ''),
        },
      ],
      cards,
      plan ? { title, city, capacity, budget, currency, category: category || 'Social' } : undefined,
    )
  }
  const suggestion = inferGuide(question)
  if (suggestion !== null && ![0, 2, 4, 6].includes(suggestion)) return topic(suggestion)
  const free = /\b(?:free|gratis|gratuit\w*)\b/.test(q)
  const exact = ctx.events.find((e) => folded(e.title).length > 3 && q.includes(folded(e.title)))
  if (
    free ||
    category ||
    exact ||
    /\b(?:find|tickets?|events?|near|things to do|local|nearby|show|explore|discover|what's on|eventos|billets|evenements?)\b/.test(
      q,
    )
  ) {
    const list = ctx.events.filter(
      (e) =>
        Date.parse(e.date) > Date.now() &&
        (exact ? e.id === exact.id : e.city === city) &&
        (!free || (!e.interest && !e.testRun && e.price === 0)) &&
        (!budget || e.price <= budget) &&
        (!category || exact || category === e.category),
    )
    const cards = list.slice(0, 4).map((e) => ({
      id: e.id,
      head: e.title,
      detail: localDate(e, true) + ' · ' + (e.interest ? 'Interest only' : money(e.price, e.currency)),
      cover: e.cover || e.film,
    }))
    return make(
      cards.length
        ? 'Here are some upcoming previews in ' +
            (exact?.city || city) +
            '. Open an event to check the details.'
        : 'No matching previews in ' + city + '. Try another category or city.',
      [action('Browse events', 'discover')],
      cards,
    )
  }
  if (suggestion !== null) return topic(suggestion)
  const words: string[] = q.match(/[\p{L}]+/gu) || []
  const rank = (t: string[]) =>
    words.reduce(
      (a, w) => a + (w.length > 1 && t[4].split(' ').includes(w) ? 2 : 0),
      t[0] === ctx.role?.toString() ? 0.3 : 0,
    )
  const best = [...topics].sort((a, b) => rank(b) - rank(a))[0]
  return rank(best) >= 1
    ? topic(topics.indexOf(best))
    : make('I can help with a city, tickets, an event plan or sponsorship. Choose a starting point.', [
        action('Find tickets', 'discover'),
        action('Plan an event', 'create'),
        action('Open guide', 'guide'),
      ])
}
type Fields = Record<string, unknown>
const record = (x: unknown): x is Fields => x !== null && typeof x === 'object' && !Array.isArray(x)
export function validateReply(ctx: KiaContext, raw: unknown, question: string): Reply | null {
  if (!record(raw)) return null
  if (!raw || raw.mode !== 'ai' || typeof raw.answer !== 'string' || !raw.answer.trim()) return null
  const city = cityFor(question, ctx.cityNames) || ctx.city
  const actions: Action[] = [],
    cards: Card[] = []
  const rows = (v: unknown): Fields[] => (Array.isArray(v) ? v.slice(0, 5).filter(record) : [])
  for (const a of rows(raw.actions))
    if (typeof a.path === 'string' && publicRoute.test(a.path) && typeof a.label === 'string')
      actions.push(action(a.label.slice(0, 55), a.path.slice(7)))
  const cost = (r: Fields) => {
    if (r.priceMinor === null) return 'No price'
    if (
      typeof r.priceMinor !== 'number' ||
      typeof r.currency !== 'string' ||
      !Number.isSafeInteger(r.priceMinor) ||
      r.priceMinor < 0 ||
      !/^[A-Z]{3}$/.test(r.currency)
    )
      return 'Check price'
    const n = new Intl.NumberFormat(undefined, { style: 'currency', currency: r.currency })
    return r.priceMinor
      ? n.format(r.priceMinor / 10 ** (n.resolvedOptions().maximumFractionDigits ?? 2))
      : 'Free'
  }
  for (const e of rows(raw.events).filter(
    (e) =>
      typeof e.title === 'string' &&
      typeof e.city === 'string' &&
      typeof e.startsAt === 'string' &&
      Number.isFinite(Date.parse(e.startsAt)) &&
      Number.isSafeInteger(e.remaining),
  ))
    cards.push({
      head: String(e.title),
      detail: [
        e.city,
        new Date(String(e.startsAt)).toLocaleDateString(),
        cost(e),
        e.remaining + ' available',
      ].join(' · '),
    })
  if (cards.length) actions.push(action('Open ticket service', 'engine'))
  for (const s of rows(raw.venues).filter(
    (s) =>
      typeof s.title === 'string' &&
      typeof s.unit === 'string' &&
      typeof s.city === 'string' &&
      Number.isSafeInteger(s.capacity),
  ))
    cards.push({
      head: String(s.title),
      detail: [s.city, s.capacity + ' max', cost(s) + ' / ' + s.unit].join(' · '),
    })
  for (const s of rows(raw.sponsors).filter(
    (s) => typeof s.name === 'string' && typeof s.category === 'string' && typeof s.city === 'string',
  ))
    cards.push({ head: String(s.name), detail: [s.city, s.category].join(' · ') })
  if (rows(raw.venues).length || rows(raw.sponsors).length)
    actions.push(action('Open partner service', 'partners'))
  const d = raw.draft
  const draft =
    record(d) &&
    typeof d.city === 'string' &&
    typeof d.currency === 'string' &&
    typeof d.capacity === 'number' &&
    typeof d.budget === 'number' &&
    typeof d.category === 'string' &&
    ctx.cityNames.includes(d.city) &&
    ctx.lookup(d.city)[2] === d.currency &&
    typeof d.title === 'string' &&
    Number.isSafeInteger(d.capacity) &&
    d.capacity > 0 &&
    d.capacity <= 1000000 &&
    d.title.trim() &&
    Number.isFinite(d.budget) &&
    d.budget >= 0 &&
    d.budget <= 1e9 &&
    ['Music', 'Arts', 'Food', 'Social', 'Sport', 'Business', 'Other'].includes(d.category)
      ? {
          title: d.title.slice(0, 88),
          city: d.city,
          capacity: d.capacity,
          budget: d.budget,
          currency: d.currency,
          category: String(d.category),
        }
      : undefined
  return {
    ai: true,
    city: draft?.city || city,
    answer:
      raw.answer.slice(0, 750) +
      (d && !draft ? ' Choose the matching city and currency before creating your draft.' : ''),
    actions: actions.filter((a, i) => actions.findIndex((x) => x.path === a.path) === i),
    cards,
    draft,
  }
}
