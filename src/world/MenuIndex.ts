// Each destination has one place in the menu. Aliases keep old page names searchable.
export const groups = [
  ['explore', 'Explore & attend', 'Find events, tickets and RSVPs'],
  ['host', 'Create & host', 'Planning, spaces and check-in'],
  ['partner', 'Sponsors & promotion', 'Offers, agencies and promoters'],
  ['connect', 'Community', 'Messages, event rooms and alerts'],
  ['help', 'Help & tools', 'Tours, AI agents and services'],
] as const
export type Group = (typeof groups)[number][0]
export type PageLink = { group: Group; key: string; label: string; keywords: string }
export const entries: PageLink[] = [
  [
    'explore',
    'discover',
    'Find events',
    'find tickets search browse discover lineup city whats on buy concerts',
  ],
  ['explore', 'tickets', 'My tickets', 'my passes wallet qr code admission bookings refund transfer'],
  ['explore', 'aura', 'AuraLink & RSVPs', 'aura link rsvp profile attendance invites invitations 4i fyi'],
  [
    'explore',
    'private',
    'Private events',
    'invite only birthday dinner gathering party invitation guest list',
  ],
  [
    'explore',
    'venues',
    'Venues & experiences',
    'find a space hire places spots booking price rentals locations',
  ],
  ['explore', '/events', 'Original listings', 'original events catalogue directory'],
  ['host', 'create', 'Plan an event', 'create event publish host start organize organiser new'],
  ['host', 'host', 'Host dashboard', 'create host manage my events analytics sales organizer organiser'],
  ['host', 'list', 'List a space', 'venue owner venue listing rent out my space price experience'],
  ['host', 'door', 'Check in guests', 'checkin scan door staff qr code entry checkpoint attendance'],
  ['host', 'verification', 'Creator verification', 'verify organizer host approval badge'],
  ['host', '/dashboard', 'Original dashboard', 'old dashboard account'],
  [
    'partner',
    'sponsors',
    'Sponsor marketplace',
    'find sponsors sponsorship browse brand offers event sponsor',
  ],
  [
    'partner',
    'brands',
    'Sponsor events',
    'brand dashboard sponsor an event discover matching events brand profile',
  ],
  [
    'partner',
    'sponsor-studio',
    'Publish offers',
    'create offer sponsorship brand studio product sponsor packages',
  ],
  ['partner', 'offers', 'Sponsor inbox', 'sponsorship requests deals counter offers'],
  ['partner', 'agency', 'Manage clients', 'agency agencies client campaigns'],
  [
    'partner',
    'promote',
    'Events to promote',
    'promote events promoter influencer tribemint tribe mint links',
  ],
  [
    'partner',
    'performance',
    'Promoter performance',
    'analytics referral sales stats report promoter tracking',
  ],
  ['connect', 'inbox', 'Messages', 'event messages inbox chat community questions contact host'],
  ['connect', 'room', 'Event room', 'chat board updates announcements group discussion'],
  ['connect', 'preferences', 'Alerts', 'notifications reminders settings preferences sms email'],
  ['connect', 'after', 'After the event', 'reviews feedback photos recap pictures follow up'],
  ['help', 'welcome', 'Quick tour', 'welcome intro getting started short video'],
  ['help', 'tours', 'Welcome videos', 'guides tutorial watch walkthrough welcome videos onboarding'],
  [
    'help',
    'agents',
    'AI agents',
    'assistant personal business mcp connector prompts permissions connect agent',
  ],
  ['help', 'guide', 'Guide & reports', 'read me readme phases progress checklist help'],
  ['help', 'integrations', 'Engineer guide', 'developers api mcp integrations technical'],
  ['help', 'engine', 'Ticket service', 'connected tickets payment checkout server'],
  ['help', 'messages', 'Server inbox', 'connected inbox server messages delivery'],
  ['help', 'partners', 'Partner service', 'connected partners sponsorship server'],
  ['help', 'ask', 'Ask Kia', 'guide support assistant ai chat help'],
].map(([group, key, label, keywords]) => ({ group: group as Group, key, label, keywords }))
export const pageTitle = (key: string) => entries.find((p) => p.key === key)?.label
export const normalizeSearch = (q: string) =>
  q
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
export function menuSearch(q: string, city: string, signedIn: boolean) {
  const query = normalizeSearch(q)
  if (!query) return []
  const words = query
    .replace(
      /\b(offers|agents|promoters|venues|sponsors|tickets|events|brands|rooms|tools|messages|clients|alerts|guests|passes)\b/g,
      (word) => (word === 'passes' ? 'pass' : word.slice(0, -1)),
    )
    .split(' ')
    .filter((w) => !['a', 'to', 'an', 'for', 'and', 'the'].includes(w))
  const all: PageLink[] = [
    ...entries,
    {
      group: 'explore',
      label: 'Change city · ' + city,
      key: 'city',
      keywords: 'locations region country near me choose city',
    },
    {
      group: 'help',
      label: signedIn ? 'Profile & Read Me' : 'Sign in',
      key: signedIn ? '/profile?tab=readme' : '/signin',
      keywords: 'account profile log in login signin sign in settings',
    },
  ]
  return all
    .map((p) => {
      const name = normalizeSearch(p.label),
        keywords = normalizeSearch(p.key + ' ' + p.keywords)
      const score =
        name === query
          ? 0
          : name.startsWith(query)
            ? 1
            : name.includes(query)
              ? 2
              : keywords.includes(query)
                ? 3
                : words.length && words.every((w) => name.includes(w) || keywords.includes(w))
                  ? 4
                  : 5
      return { p, score }
    })
    .filter((r) => r.score < 5)
    .sort((a, b) => a.score - b.score)
    .map((r) => r.p)
}
