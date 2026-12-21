// A public listing is a preview only. Never read an endpoint, role or entitlement from a shared link.
export type ListingCard = {
  id: string
  title: string
  city: string
  currency: string
  category: string
  type: 'percent' | 'flat'
  rate: number
  price: number
  date?: string
  zone?: string
}
const line = (v: unknown, n: number): v is string =>
  typeof v === 'string' && v.trim().length >= 1 && v.length <= n && !/[<>\p{Cc}]/u.test(v)
export function parseCard(raw: string): ListingCard | null {
  try {
    if (!raw || raw.length > 5500) return null
    const v = JSON.parse(decodeURIComponent(raw))
    if (
      !line(v.id, 60) ||
      !/^([a-z0-9]+[01]|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(v.id) ||
      !line(v.title, 140) ||
      !line(v.city, 80) ||
      !line(v.currency, 3) ||
      !/^([A-Z]{3})$/.test(v.currency) ||
      !line(v.category, 30) ||
      !Number.isFinite(v.price) ||
      v.price <= 0 ||
      v.price > 1e8 ||
      !Number.isFinite(v.rate) ||
      v.rate <= 0
    )
      return null
    if (
      v.type === 'percent'
        ? !Number.isInteger(v.rate) || v.rate < 5 || v.rate > 20
        : v.type !== 'flat' || v.rate > v.price
    )
      return null
    if (!line(v.date, 32) || !(Date.parse(v.date) > Date.now()) || !line(v.zone, 96)) return null
    new Intl.DateTimeFormat('en', { timeZone: v.zone }).format(Date.parse(v.date))
    const { id, title, city, category, currency, price, type, rate, date, zone } = v
    return { id, title, city, category, currency, price, type, rate, date, zone }
  } catch {
    return null
  }
}
export function shareCard(
  e: Pick<ListingCard, 'id' | 'title' | 'city' | 'category' | 'price' | 'currency' | 'date' | 'zone'>,
  c: Pick<ListingCard, 'rate' | 'type'>,
) {
  const { id, title, city, category, price, currency, date, zone } = e
  return parseCard(
    encodeURIComponent(
      JSON.stringify({
        id,
        title,
        city,
        category,
        price,
        currency,
        date,
        zone,
        type: c.type,
        rate: c.rate,
      }),
    ),
  )
}
