import type { CityData } from './KiaContext'
import { names, slug } from './data'
const supported = (kind: string, fallback: string[]): string[] => {
  try {
    return (Intl as typeof Intl & { supportedValuesOf: (kind: string) => string[] }).supportedValuesOf(kind)
  } catch {
    return fallback
  }
}
export const local = Intl.DateTimeFormat().resolvedOptions().timeZone
export const zones = Array.from(
  new Set([
    ...supported('timeZone', [
      'Europe/London',
      'America/New_York',
      'Asia/Dubai',
      'Africa/Lagos',
      'America/Sao_Paulo',
      'Asia/Tokyo',
      'Australia/Sydney',
    ]),
    local,
    'UTC',
  ]),
).sort()
export const currencies = supported('currency', [
  'GBP',
  'USD',
  'EUR',
  'NGN',
  'AED',
  'JPY',
  'AUD',
  'BRL',
  'CAD',
  'INR',
  'KES',
  'ZAR',
  'GHS',
])
export function directory(store: { cities?: CityData[] }) {
  const added = (store.cities || []).filter(
    (p) => typeof p.name === 'string' && currencies.includes(p.currency) && zones.includes(p.zone),
  )
  return {
    cityNames: [...names, ...added.map((p) => p.name)],
    lookup: (n: string) => {
      const a = added.find((p) => p.name === n)
      return a ? ([a.name, 'nyc', a.currency, a.zone, 'Community film'] as const) : slug(n)
    },
  }
}
