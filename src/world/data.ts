export const places = [
  [
    'London',
    'london',
    'GBP',
    'Europe/London',
    'Southbank',
    'Riverside Soul',
    'Music',
    'A brass quartet opens the evening. Stay for sunset and a live soul set by the water.',
    28,
  ],
  [
    'Lagos',
    'lagos',
    'NGN',
    'Africa/Lagos',
    'Oniru',
    'Atlantic Sessions',
    'Music',
    'Meet the next wave of live Afrobeats at an open-air waterfront stage.',
    18000,
  ],
  [
    'Dubai',
    'dubai',
    'AED',
    'Asia/Dubai',
    'Dubai Marina',
    'Marina Afterglow',
    'Arts',
    'An evening of live music, light installations and creative encounters along the marina.',
    135,
  ],
  [
    'New York',
    'nyc',
    'USD',
    'America/New_York',
    'Brooklyn',
    'Rooftop Social',
    'Social',
    'Share a table, swap stories and watch Manhattan light up from a Brooklyn rooftop.',
    32,
  ],
  [
    'Tokyo',
    'tokyo',
    'JPY',
    'Asia/Tokyo',
    'Kiyosumi',
    'Lantern Market',
    'Food',
    'Follow the lanterns through small-batch ceramics, seasonal bites and local maker stalls.',
    1500,
  ],
  [
    'Rio de Janeiro',
    'rio',
    'BRL',
    'America/Sao_Paulo',
    'Urca',
    'Samba at Sundown',
    'Music',
    'Learn the opening rhythm with local percussionists, then join the sunset roda.',
    65,
  ],
  [
    'Sydney',
    'sydney',
    'AUD',
    'Australia/Sydney',
    'Circular Quay',
    'Harbour Striders',
    'Sport',
    'Meet your pace group for an easy morning 5K and breakfast by the harbour.',
    0,
  ],
] as const
export const names: string[] = places.map((p) => p[0])
export const slug = (city: string) => places.find((p) => p[0] === city) || places[0]
export const uid = () => crypto.randomUUID()
export const money = (value: number, currency: string) =>
  value === 0
    ? 'Free'
    : new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: value % 1 ? 2 : 0,
      }).format(value)
export const localDate = (e: { date: string; zone?: string }, full = false) =>
  new Date(e.date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(full ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : {}),
    timeZone: e.zone,
  })
export function atLocation(s: string, zone: string) {
  const wall = new Date(s + 'Z').getTime()
  let utc = wall
  for (let i = 0; i < 3; i++) {
    const x = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .format(new Date(utc))
      .replace(' ', 'T')
    if (x === s) return new Date(utc).toISOString()
    utc += wall - Date.parse(x + 'Z')
  }
  throw Error('Choose another local time. Check daylight saving changes.')
}
export function samples(epoch: number) {
  return places.flatMap(([city, film, currency, zone, venue, headline, theme, description, price], i) => {
    return [
      headline,
      [
        'Sunday Print Club',
        'Island Supper Club',
        'Desert Table',
        'The Vinyl Exchange',
        'Tea & Textiles',
        'Botanical Sketch Walk',
        'Craft on the Quay',
      ][i],
      [
        'Bridge Run',
        'Waterfront Walk',
        'Marina Run',
        'Park Sketch Club',
        'Community Run',
        'Sunrise Run',
        'Sunday Singalong',
      ][i],
    ].map((title, j) => {
      const d = new Date(epoch + 86400000 * [4 + i, 12 + i, 20 + i][j])
      const category =
        j === 0
          ? theme
          : j === 1
            ? ['Arts', 'Food', 'Food', 'Social', 'Arts', 'Arts', 'Arts'][i]
            : ['Sport', 'Sport', 'Sport', 'Arts', 'Sport', 'Sport', 'Music'][i]
      const cover =
        j === 0
          ? film
          : j === 1
            ? ['makers', 'dinner', 'brunch', 'music', 'cafe', 'coast', 'flowers'][i]
            : ['team', 'team', 'team', 'flowers', 'team', 'team', 'music'][i]
      return {
        id: film + j,
        title,
        city,
        film,
        cover,
        currency,
        zone,
        date: atLocation(
          d.toISOString().slice(0, 10) + (category === 'Sport' ? 'T07:30' : j === 2 ? 'T10:00' : 'T18:30'),
          zone,
        ),
        venue,
        category,
        description:
          j === 0
            ? description
            : j === 1
              ? 'A small group hosted by local makers. Meet at the welcome table, then settle into a guided two-hour session.'
              : 'Bring the family to this free community gathering. Check in at the welcome flags ten minutes before we start.',
        price: j === 0 ? price : j === 1 ? Math.round((price || 40) * 1.5) : 0,
        capacity: [240, 24, 60][j],
        offers: j === 0,
        age: j === 2 ? 'family' : 'adult',
        sample: true,
      }
    })
  })
}
export function calendar(e: {
  date: string
  end?: string
  title: string
  venue: string
  city: string
  id: string
}) {
  const clean = (s: string) => s.replace(/[\r\n]/g, ' ').replace(/[,;]/g, ' ')
  const date = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//iBloov//Events//EN',
    'BEGIN:VEVENT',
    'UID:' + e.id + '@events.ibloov.com',
    'DTSTAMP:' + date(new Date()),
    'DTSTART:' + date(new Date(e.date)),
    'DTEND:' + date(new Date(e.end || Date.parse(e.date) + 10800000)),
    'SUMMARY:' + clean(e.title),
    'LOCATION:' + clean(e.venue + ', ' + e.city),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }))
  a.download = 'iBloov.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
