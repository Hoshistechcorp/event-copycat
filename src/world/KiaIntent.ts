// Indexes match Guide.topics. The final row is a rejection class for related but
// unsupported tasks. The classifier can only return a guide index, never a command.
const examples = [
  'find upcoming events|browse local gigs|discover nearby concerts|buy tickets|what is happening this weekend|things to do tonight|entradas cerca de mi|sorties ce soir',
  'give my ticket to a friend|someone else can go in my place|let a mate take my spot|friend can attend instead|transfer my pass|lost my tickets|add to calendar|download my QR code|request a refund|ceder mi entrada|donner mon billet|passar meu ingresso',
  'plan an event|start a gathering|set up a test run|create a meetup|throw a party|host a workshop|organiser une fete|crear un evento',
  'show my event checklist|run of show|organizer dashboard|tasks for event day|manage my event|before doors open|checklist del evento',
  'find a venue|hire a hall|compare spaces|request a venue quote|rent a space|book a function room|salle a louer|alquilar un salon',
  'list my venue|rent out my space|offer my hall for hire|set my venue rates|publish a listing|manage my venue availability|soy propietario de un local|proposer ma salle',
  'promote my brand|sponsor an event|advertise my business|find events to sponsor|offer a promotion|patrocinar un evento|promouvoir ma marque',
  'represent a client|switch clients|agency account|manage multiple brands|campaign for a client|on behalf of a client|representar un cliente',
  'decline a brand offer|counter a sponsorship proposal|accept offer terms|review sponsor offers|negotiate a sponsor deal|reject a proposal|rechazar una propuesta',
  'get in touch with the host|contact the organizer|reach the organiser|speak to the event organiser|ask a private question|message the promoter|contactar al organizador|parler a l organisateur|falar com o organizador|التواصل مع المنظم',
  'notify attendees|tell everyone the venue changed|send a reminder|broadcast an update|make an announcement|email all guests|message the attendees|avisar a los invitados|prevenir les participants',
  'join the group chat|meet other attendees|talk to other guests|hide my name|report abuse|report someone|block a member|enter the event room|denunciar un mensaje|rejoindre la discussion',
  'scanner stopped working|scan without signal|scanner offline|no signal at the entrance|admit guests without wifi|check tickets at the gate|door staff|validar entradas sin internet|scanner sans reseau|مسح التذاكر بدون انترنت',
  'leave feedback|share a review|rate my visit|vote on the next date|join the circle|after the event|dejar una resena|donner mon avis|avaliar o evento',
  'turn off notifications|stop sending alerts|disable reminders|unsubscribe|opt out of marketing|mute notifications|manage notification preferences|silence email alerts|no more emails|dejar de recibir avisos|desactivar notificaciones|arreter les notifications|ايقاف الاشعارات',
  'real checkout|payment service|pay for real|verify ticket inventory|connected ticket service|live payments|is checkout active|pago real',
  'weather forecast|book a flight|write code|scan a document|printer scanner|stock market|phone has no signal|wifi password|bus stop|train tickets|parking ticket|room service|bank transfer|review my resume|host a website|operating system notifications|football transfer|restaurant review|group project|job offer|buy a house|feedback on my essay|change my password|reserve a hotel room|send a personal message|give someone money|home wifi not working|review a product|contact a bank|contact customer service|scan my passport',
]

const skip = new Set(
  'a an the of to my your his her our their this these that it i me we us he she they you can could would will please how where when what who do does did is was were are be has have had for on at in with from and or want need like get help about just really some there any como puedo posso con el al la las los un una mi mon puis je ici'.split(
    ' ',
  ),
)
const words = (s: string) =>
  Array.from(
    new Set(
      (
        s
          .normalize('NFKD')
          .replace(/\p{M}/gu, '')
          .toLowerCase()
          .replace(/organiser\b/g, 'organizer')
          .match(/\p{L}+/gu) || []
      ).filter((w) => !skip.has(w)),
    ),
  )
const rows = examples.flatMap((line, id) => line.split('|').map((phrase) => ({ id, terms: words(phrase) })))
const profiles = examples.map((_, id) => new Set(rows.filter((r) => r.id === id).flatMap((r) => r.terms)))
const frequencies = new Map<string, number>()
for (const row of rows) for (const w of row.terms) frequencies.set(w, (frequencies.get(w) || 0) + 1)
const weight = (term: string) => 1 + Math.log((rows.length + 1) / (1 + (frequencies.get(term) || 0)))
const trigrams = (term: string) => {
  const padded = '^' + term + '$'
  const result = new Set<string>()
  for (let i = 0; i < padded.length - 2; i++) result.add(padded.slice(i, i + 3))
  return result
}
const vocabulary = [...frequencies.keys()]
  .filter((w) => w.length >= 5)
  .map((w) => ({ w, grams: trigrams(w) }))
// Treat only close spelling neighbours as matches. Unknown words still count
// against confidence, unlike projecting the question onto known vocabulary.
function match(term: string) {
  if (frequencies.has(term) || term.length < 5) return term
  const grams = trigrams(term)
  let best = term,
    high = 0.67
  for (const candidate of vocabulary) {
    if (Math.abs(candidate.w.length - term.length) > 2) continue
    let common = 0
    for (const g of grams) if (candidate.grams.has(g)) common++
    const score = (2 * common) / (grams.size + candidate.grams.size)
    if (score > high) {
      high = score
      best = candidate.w
    }
  }
  return best
}
const anchors = new Set(
  'feedback scanner notifications notification unsubscribe checkout organizer alerts reminders sponsorship dashboard checklist attendees organiser'.split(
    ' ',
  ),
)
// A topic needs a subject, not just a pair of generic verbs (e.g. “send a message”).
const weak = new Set(
  'friend mate my no go share signal instead give let else someone send message working stop internet without name tell touch next talk use get take run'.split(
    ' ',
  ),
)
const weighted = rows.map(({ id, terms }) => ({
  id,
  terms,
  total: terms.reduce((n, t) => n + weight(t), 0),
}))

/** Weighted token overlap with nearest exemplars. Reject ties and weak evidence. */
export function inferGuide(text: string): number | null {
  if (!text || text.length > 500) return null
  const tokens = words(text)
  if (!tokens.length || tokens.length > 24) return null
  const query = new Set(tokens.map(match))
  if ([...query].every((t) => weak.has(t))) return null
  const total = [...query].reduce((n, t) => n + weight(t), 0)
  // Include class-level coverage for novel word combinations alongside single examples.
  const scores = profiles.map((profile, id) => {
    if (id === profiles.length - 1) return 0
    const hits = [...query].filter((w) => profile.has(w))
    if (hits.length < 2 || hits.every((w) => weak.has(w))) return 0
    return (0.83 * hits.reduce((n, w) => n + weight(w), 0)) / total
  })
  for (const { id, terms, total: mass } of weighted) {
    const hits = terms.filter((t) => query.has(t))
    if (!hits.length || (id !== profiles.length - 1 && hits.every((w) => weak.has(w)))) continue
    if (hits.length === 1 && (!anchors.has(hits[0]) || query.size > 2)) continue
    const overlap = hits.reduce((n, t) => n + weight(t), 0)
    scores[id] = Math.max(scores[id], overlap / Math.sqrt(mass * total) + (hits.length === 1 ? 0.035 : 0))
  }
  const confidence = Math.max(...scores)
  const topic = scores.indexOf(confidence)
  if (
    topic === examples.length - 1 ||
    confidence < 0.48 ||
    scores.some((v, i) => i !== topic && confidence - v < 0.09)
  )
    return null
  return topic
}
