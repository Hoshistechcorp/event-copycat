import { useRef, useEffect, useState } from 'react'
import { MapPin, ChevronDown, X, Globe2 } from 'lucide-react'
import { names, slug } from './data'
const supported = (kind: string, fallback: string[]): string[] => {
  try {
    return (Intl as any).supportedValuesOf(kind)
  } catch {
    return fallback
  }
}
const local = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = Array.from(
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
const currencies = supported('currency', [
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
export function directory(store: any) {
  const added = (store.cities || []).filter(
    (p: any) => typeof p.name === 'string' && currencies.includes(p.currency) && zones.includes(p.zone),
  )
  return {
    cityNames: [...names, ...added.map((p: any) => p.name)],
    lookup: (n: string) => {
      const a = added.find((p: any) => p.name === n)
      return a ? [a.name, 'nyc', a.currency, a.zone, 'Community film'] : slug(n)
    },
  }
}
export function AddCity({ ctx, close }: any) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, type] = useState(''),
    [zone, choose] = useState(local),
    [currency, price] = useState(''),
    [error, warn] = useState('')
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog className="ew-kia" ref={ref} onCancel={close} aria-label="Add a city">
      <form
        className="ew-form"
        onSubmit={(e) => {
          e.preventDefault()
          const label = name.trim().replace(/\s+/g, ' ')
          if (!label || !currency) {
            warn('Choose a city and its ticket currency.')
            return
          }
          const found = ctx.cityNames.find((n: string) => n.toLowerCase() === label.toLowerCase())
          if (found) {
            ctx.setCity(found)
          } else
            ctx.update({
              city: label,
              selected: '',
              cities: [...(ctx.store.cities || []), { name: label, zone, currency }],
            })
          if (!['home', 'discover'].includes(ctx.page)) ctx.go('/world/discover')
          close()
        }}
      >
        <div className="ew-row">
          <h3>Bring your city.</h3>
          <button onClick={close} type="button" aria-label="Close city form">
            <X />
          </button>
        </div>
        <p>Host, list spaces or invite offers anywhere. New cities start with an empty local calendar.</p>
        <label>
          City and country
          <input
            required
            maxLength={48}
            value={name}
            placeholder="Accra, Ghana"
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <label>
          Local time zone
          <select value={zone} onChange={(e) => choose(e.target.value)}>
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label>
          Ticket currency
          <select required value={currency} onChange={(e) => price(e.target.value)}>
            <option value="">Choose currency</option>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <small>Browser preview. Payment support requires a separate check.</small>
        <button className="ew-primary">
          <Globe2 size={17} /> Use this city
        </button>
      </form>
    </dialog>
  )
}
export function City({ ctx }: any) {
  return (
    <label className="ew-city">
      <MapPin size={17} />
      <span>{ctx.city}</span>
      <ChevronDown size={17} />
      <select
        aria-label="Choose city"
        value={ctx.city}
        onChange={(e) => (e.target.value === '' ? ctx.addCity() : ctx.setCity(e.target.value))}
      >
        {ctx.cityNames.map((n: string) => (
          <option key={n}>{n}</option>
        ))}
        <option value="">＋ Add a city</option>
      </select>
    </label>
  )
}
