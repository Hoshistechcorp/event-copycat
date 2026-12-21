export const EVENTS = 'https://id-preview--5a1f8231-f0c9-4469-8bf4-c4dfeff9f16b.lovable.app'
export const AURA = 'https://id-preview--23945af2-c08f-4937-bf0a-6fb54dc6edaf.lovable.app/events'
export type Kind = 'private' | 'invited' | 'going' | 'hosting' | 'attended'
export type Card = {
  kind: Kind
  id: string
  title?: string
  date?: string
  zone?: string
  city?: string
  free?: boolean
}
export type Entry = Card & { listed: boolean; alias?: string }
export const secret = (c: Card) => c.kind === 'private' || c.kind === 'invited'
export const uid = (c: Card) => c.kind + '_' + c.id
const hasText = (v: unknown, n: number): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= n && !/[<>\p{Cc}\p{Cf}]/u.test(v)
export function project(v: Partial<Card> | null): Card | null {
  if (
    !v ||
    !hasText(v.id, 48) ||
    !/^([a-z]{2,14}[012]|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(v.id)
  )
    return null
  const { id, kind, title, date, zone, city, free } = v
  if (kind === 'private' || kind === 'invited') return id.length === 36 ? { kind, id } : null
  if (kind !== 'going' && kind !== 'hosting' && kind !== 'attended') return null
  if (
    !hasText(title, 150) ||
    !hasText(city, 96) ||
    !hasText(zone, 80) ||
    !hasText(date, 38) ||
    !Number.isFinite(Date.parse(date)) ||
    typeof free !== 'boolean'
  )
    return null
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format(Date.parse(date))
  } catch {
    return null
  }
  return { kind, id, title, city, date, zone, free }
}
export function receive(fragment: string): Card | null {
  if (fragment.length > 4000 || !fragment.startsWith('#event=')) return null
  try {
    return project(JSON.parse(decodeURIComponent(fragment.slice(7))))
  } catch {
    return null
  }
}
export function handoff(c: Card) {
  const checked = project(c)
  return checked ? AURA + '#event=' + encodeURIComponent(JSON.stringify(checked)) : null
}
export const target = (c: Card) =>
  EVENTS +
  (c.kind === 'private'
    ? '/world/private?id=' + encodeURIComponent(c.id)
    : c.kind === 'invited'
      ? '/world/private?view=invited'
      : '/world/event?id=' + encodeURIComponent(c.id))
export const caption = (c: Card) =>
  ({
    going: 'Going',
    hosting: 'Hosting',
    attended: 'Attended',
    private: 'Private host',
    invited: 'Invitation',
  })[c.kind]
export const canList = (c: Card, adult: boolean, now = Date.now()) =>
  adult && !secret(c) && !!project(c) && (c.kind === 'attended' || Date.parse(c.date || '') > now)
export function visible(items: Entry[], adult: boolean) {
  return items.flatMap((c) => {
    const clean = project(c)
    return clean && c.listed && canList(clean, adult) ? [clean] : []
  })
}
export const passportKey = 'ibloov.events.passport.v1'
export function restore(raw: string | null, scope: string, adult: boolean): Entry[] {
  try {
    const parsed = JSON.parse(raw || 'null')
    if (!parsed || parsed.scope !== scope || !Array.isArray(parsed.cards)) return []
    const rows: Entry[] = []
    for (const item of parsed.cards.slice(0, 100)) {
      const c = project(item)
      if (!c || rows.some((o) => uid(o) === uid(c))) continue
      rows.push({
        ...c,
        listed: item.listed === true && canList(c, adult),
        ...(secret(c) && hasText(item.alias, 50) ? { alias: item.alias } : {}),
      })
    }
    return rows
  } catch {
    return []
  }
}
