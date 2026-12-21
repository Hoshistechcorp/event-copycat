import { useState } from 'react'
import { MapPin, ChevronDown, Check, Globe2, Search, Plus, ArrowLeft } from 'lucide-react'
import { local, zones, currencies } from './CityData'
import type { CityData, KiaContext } from './KiaContext'
type Picker = { ctx: KiaContext; apply: (name: string, city?: CityData) => void }
function AddCity({ ctx, close, initial, apply }: Picker & { close: () => void; initial: string }) {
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
export function Cities({ ctx, apply }: Picker) {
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
          const count = ctx.events.filter((e) => e.city === n && Date.parse(e.date) > Date.now()).length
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
export function City({ ctx }: { ctx: KiaContext }) {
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
