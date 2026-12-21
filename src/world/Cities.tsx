import { useState } from 'react'
import { MapPin, ChevronDown, Check, Globe2, Search, Plus, ArrowLeft } from 'lucide-react'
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
function AddCity({ ctx, close, initial, apply }: any) {
  const [name, type] = useState(initial || ''),
    [zone, choose] = useState(local),
    [currency, price] = useState(''),
    [error, warn] = useState('')
  return (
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
        if (found) apply(found)
        else apply(label, { name: label, zone, currency })
      }}
    >
      <div className="ew-row">
        <h3>Add a city</h3>
        <button onClick={close} type="button" aria-label="Close city form">
          <ArrowLeft />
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
  )
}
export function Cities({ ctx, apply }: any) {
  const [query, search] = useState(''),
    [add, form] = useState(false)
  const match = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const results = ctx.cityNames.filter((name: string) =>
    match([name, ...ctx.lookup(name).slice(2, 4)].join(' ')).includes(match(query.trim())),
  )
  if (add) return <AddCity ctx={ctx} initial={query.trim()} close={() => form(false)} apply={apply} />
  return (
    <div className="kc-picker">
      <div className="kc-input">
        <Search size={18} />
        <input
          aria-label="Search cities"
          type="search"
          placeholder="City, time zone or currency"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="kc-cities">
        {results.map((n: string) => {
          const [, film, code, zone] = ctx.lookup(n),
            active = n === ctx.city
          const count = ctx.events.filter(
            (e: any) => e.city === n && Date.parse(e.date) > Date.now(),
          ).length
          return (
            <button key={n} aria-pressed={active} onClick={() => apply(n)}>
              <img src={'/world/' + film + '.jpg'} alt="" />
              <span>
                <b>{n}</b>
                <small>
                  {code} ·{' '}
                  {new Intl.DateTimeFormat(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: zone,
                  }).format(Date.now())}{' '}
                  · {count === 1 ? '1 event' : count + ' events'}
                </small>
              </span>
              {active ? <Check size={19} /> : <span aria-hidden>↗</span>}
            </button>
          )
        })}
      </div>
      {!results.length && <p>No matching cities yet.</p>}
      <button className="kc-add" onClick={() => form(true)}>
        <Plus size={18} />
        Add a city
      </button>
    </div>
  )
}
export function City({ ctx }: any) {
  return (
    <button
      type="button"
      aria-label={'Choose city, ' + ctx.city}
      className="ew-city"
      aria-haspopup="dialog"
      onClick={() => ctx.openKia('city')}
    >
      <MapPin size={17} />
      <span>{ctx.city}</span>
      <ChevronDown size={17} />
    </button>
  )
}
