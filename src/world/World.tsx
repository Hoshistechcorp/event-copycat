import React, { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { registerAgentTools } from './AgentBridge'
import { useAuth } from '@/contexts/AuthContext'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Menu,
  X,
  Ticket,
  Search,
  Play,
  Pause,
  Heart,
  Compass,
  Sparkles,
  CalendarDays,
  BookOpen,
} from 'lucide-react'
import { names, places, slug, samples, localDate, money } from './data'
import { Guide } from './Guide'
import Spaces from './Places'
import { City } from './Cities'
import { directory } from './CityData'
import type { KiaContext, PreviewStore, PreviewEvent } from './KiaContext'
import './world.css'
import { Orbit, GuideChat, Panel, EngineerGuide } from './Kia'
import './growth.css'
import './aura.css'
import Tours, { TourButton } from './Tours'
import { guideByPage } from './TourData'
const PrivateEvents = lazy(() => import('./PrivateEvents'))
const AuraLink = lazy(() => import('./AuraLink'))

const SponsorHub = lazy(() => import('./SponsorHub'))
const Creator = lazy(() => import('./Creator'))
const Promote = lazy(() => import('./Promote'))
const workspaces: Record<string, string> = {
  sponsors: 'host',
  'sponsor-studio': 'brand',
  performance: 'host',
  promote: 'promoter',
  verification: 'host',
}
const RemoteMarket = lazy(() => import('./RemoteMarket'))
const RemoteInbox = lazy(() => import('./RemoteInbox'))
const Market = lazy(() => import('./Market')),
  Connect = lazy(() => import('./Connect')),
  Book = lazy(() => import('./Book')),
  Create = lazy(() => import('./Create')),
  Engine = lazy(() => import('./Engine'))
const roles = [
  ['guest', 'Find tickets', 'discover'],
  ['host', 'Create & host', 'host'],
  ['owner', 'List a space', 'list'],
  ['brand', 'Sponsor events', 'brands'],
  ['agency', 'Manage clients', 'agency'],
  ['promoter', 'Promote events', 'promote'],
  ['door', 'Check in guests', 'door'],
]
const Agents = lazy(() => import('./Agents'))
const pages = [
  ['Find events', 'discover'],
  ['My tickets', 'tickets'],
  ['AuraLink & RSVPs', 'aura'],
  ['Private events', 'private'],
  ['AI agents', 'agents'],
  ['Welcome videos', 'tours'],
  ['Venues & experiences', 'venues'],
  ['Plan an event', 'create'],
  ['Host dashboard', 'host'],
  ['Sponsor marketplace', 'sponsors'],
  ['Publish offers', 'sponsor-studio'],
  ['Creator verification', 'verification'],
  ['Promoter performance', 'performance'],
  ['Events to promote', 'promote'],
  ['Sponsor inbox', 'offers'],
  ['Messages', 'inbox'],
  ['Event room', 'room'],
  ['After the event', 'after'],
  ['Alerts', 'preferences'],
  ['Guide & reports', 'guide'],
  ['Engineer guide', 'integrations'],
  ['Ticket service', 'engine'],
  ['Server inbox', 'messages'],
  ['Partner service', 'partners'],
]
const initialCity = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const exact = places.find((p) => p[3] === zone)
  if (exact) return exact[0]
  if (/^America\/(Sao|Argentina|Bogota|Lima|Montevideo|Santiago|Recife|Fortaleza)/.test(zone))
    return 'Rio de Janeiro'
  if (zone.startsWith('America/')) return 'New York'
  if (zone.startsWith('Africa/')) return 'Lagos'
  if (/^(Australia|Pacific)\//.test(zone)) return 'Sydney'
  if (/^Asia\/(Dubai|Riyadh|Qatar|Kuwait|Baghdad|Bahrain|Muscat)/.test(zone)) return 'Dubai'
  if (zone.startsWith('Asia/')) return 'Tokyo'
  return 'London'
}
function get(key: string): PreviewStore {
  try {
    const cached = JSON.parse(localStorage.getItem(key) || 'null')
    if (cached?.epoch) return cached
  } catch {
    /* Start with an empty preview if the saved session is unreadable. */
  }
  return {
    epoch: Date.now(),
    role: 'guest',
    city: initialCity(),
    events: [],
    tickets: [],
    saved: [],
    requests: [],
    spaces: [],
  }
}
export default function World() {
  const { user, session, loading } = useAuth()
  const [tools, setTools] = useState<number | null>(null)
  useEffect(() => {
    let active = true
    let registration: ReturnType<typeof registerAgentTools> | undefined
    // Defer one tick to avoid double registration during strict-mode mounts.
    void Promise.resolve()
      .then(() => {
        if (!active) return
        registration = registerAgentTools(window)
        return registration.ready
      })
      .then((n) => {
        if (active) setTools(n ?? 0)
      })
      .catch(() => {
        if (active) setTools(0)
      })
    return () => {
      active = false
      registration?.dispose()
    }
  }, [])
  const scope = 'ibloov.world.3.' + (user?.id || 'visitor')
  return loading ? (
    <div className="ew-loader">Opening iBloov…</div>
  ) : (
    <Shell tools={tools} key={scope} scope={scope} session={session} />
  )
}
function Shell({
  tools,
  scope,
  session,
}: {
  tools: number | null
  scope: string
  session: KiaContext['session']
}) {
  const [store, set] = useState<PreviewStore>(() => get(scope)),
    [error, err] = useState(false),
    [menu, open] = useState(false),
    [help, ask] = useState(false)
  const update = (patch: Partial<PreviewStore>) => set((s) => ({ ...s, ...patch }))
  useEffect(() => {
    try {
      localStorage.setItem(scope, JSON.stringify(store))
      err(false)
    } catch {
      err(true)
    }
  }, [scope, store])
  useEffect(() => {
    const reload = (e: StorageEvent) => {
      if (e.key === scope) set(get(scope))
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [scope])
  const [kiaTab, setKiaTab] = useState('ask')
  const openKia = (t = 'ask') => {
    open(false)
    setKiaTab(t)
    ask(true)
  }
  const { pathname, search, hash } = useLocation(),
    nav = useNavigate()
  const page = pathname.startsWith('/world/') ? pathname.split('/')[2] || 'home' : 'home',
    q = new URLSearchParams(search)
  const city = store.city,
    role =
      page === 'private'
        ? hash || q.get('view') === 'invited'
          ? 'guest'
          : 'host'
        : workspaces[page] || (page === 'event' && q.has('ref') ? 'guest' : store.role),
    all: PreviewEvent[] = [...store.events, ...samples(store.epoch)],
    events = all.filter((e) => !e.private && !e.cancelled)
  const event =
    all.find((e) => e.id === (q.get('id') || store.selected)) ||
    events.find((e) => e.city === city) ||
    events[0]
  const go = (path: string) => {
    open(false)
    ask(false)
    nav(path)
  }
  const setRole = (role: string) => update({ role })
  const setCity = (city: string) => update({ city, selected: events.find((e) => e.city === city)?.id })
  const selectEvent = (id: string, path = 'event') => {
    const e = all.find((e) => e.id === id)
    if (!e) return
    update({ city: e.city, selected: id })
    go('/world/' + path + '?id=' + encodeURIComponent(id))
  }
  const visitPage = (p: string) => {
    const routeRole: Record<string, string> = {
      ...workspaces,
      discover: 'guest',
      tickets: 'guest',
      host: 'host',
      create: 'host',
      list: 'owner',
      brands: 'brand',
      agency: 'agency',
      offers: 'host',
      door: 'door',
    }
    if (routeRole[p]) setRole(routeRole[p])
    else if (['inbox', 'after', 'room'].includes(p) && !['guest', 'host'].includes(role)) setRole('guest')
    go('/world/' + p)
  }
  const ctx = {
    ...directory(store),
    addCity: () => openKia('city'),
    openKia,
    store,
    event,
    all,
    events,
    city,
    setCity,
    role,
    setRole,
    page,
    go,
    update,
    key: scope,
    selectEvent,
    visitPage,
    session,
    q,
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    open(false)
    ask(false)
    document.title =
      (page === 'home'
        ? 'Find your people'
        : pages.find((p) => p[1] === page)?.[0] || page[0]?.toUpperCase() + page.slice(1)) +
      ' | iBloov Events'
  }, [pathname, search, page])
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        open(false)
        ask(false)
      }
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [])
  const render = () => {
    if (page === 'home' || page === 'discover')
      return <Discover ctx={{ ...ctx, obstructed: menu || help }} />
    if (page === 'agents') return <Agents key={hash} ctx={ctx} tools={tools} />
    if (page === 'private') return <PrivateEvents ctx={ctx} />
    if (page === 'aura') return <AuraLink ctx={ctx} />
    if (page === 'tours') return <Tours ctx={ctx} />
    if (page === 'integrations') return <EngineerGuide ctx={ctx} />
    if (
      q.has('id') &&
      [
        'event',
        'door',
        'inbox',
        'after',
        'host',
        'offers',
        'room',
        'sponsors',
        'performance',
        'promote',
      ].includes(page) &&
      !all.some((o) => o.id === q.get('id'))
    )
      return (
        <section className="ew-shell ew-pad ew-stack">
          <h2>Event unavailable</h2>
          <p>
            This listing isn’t available in this browser. Custom previews stay on the organizer’s device.
          </p>
          <button className="ew-primary" onClick={() => visitPage('discover')}>
            Browse events
          </button>
        </section>
      )
    if (
      !q.get('id') &&
      ['door', 'room', 'after', 'inbox', 'host', 'offers'].includes(page) &&
      !all.some((e) => e.city === city)
    )
      return (
        <div className="ew-shell ew-pad ew-stack">
          <p className="ew-kicker">{city} · Preview</p>
          <h2>Start the local calendar.</h2>
          <p>No events here yet. Create the first one or choose another city.</p>
          <div className="ew-row wrap">
            <City ctx={ctx} />
            <button
              className="ew-primary"
              onClick={() => {
                setRole('host')
                go('/world/create')
              }}
            >
              Plan an event <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )
    if (page === 'verification') return <Creator ctx={ctx} />
    if (page === 'sponsors' || page === 'sponsor-studio') return <SponsorHub ctx={ctx} />
    if (page === 'promote' || page === 'performance') return <Promote ctx={ctx} />
    if (['event', 'tickets', 'door'].includes(page)) return <Book ctx={ctx} />
    if (['create', 'host'].includes(page)) return <Create ctx={ctx} />
    if (['list', 'venues'].includes(page)) return <Spaces ctx={ctx} />
    if (['inbox', 'room', 'preferences', 'after'].includes(page)) return <Connect ctx={ctx} />
    if (['agency', 'brands', 'offers'].includes(page)) return <Market ctx={ctx} />
    if (page === 'partners') return <RemoteMarket ctx={ctx} />
    if (page === 'messages') return <RemoteInbox ctx={ctx} />
    if (page === 'engine') return <Engine ctx={ctx} />
    return <Guide ctx={ctx} />
  }
  return (
    <div className="ew">
      <a
        className="ew-skip"
        href="#content"
        onClick={(ev) => {
          if (page === 'private' && hash) {
            ev.preventDefault()
            document.getElementById('content')?.focus()
          }
        }}
      >
        Skip to main content
      </a>
      <header className="ew-head">
        <div className="ew-shell ew-row">
          <Link to="/" className="ew-logo">
            <img src="/world/logo.png" alt="iBloov" />
            <b>Events</b>
          </Link>
          <nav className="ew-desktop">
            {[
              ['Discover', 'discover'],
              ['Venues', 'venues'],
              ['Host', 'host'],
              ['Sponsors', 'sponsors'],
              ['Promote', 'promote'],
              ['AI agents', 'agents'],
            ].map(([name, p]) => (
              <button
                key={p}
                aria-current={
                  (
                    {
                      discover: ['discover', 'home', 'event'],
                      venues: ['list', 'venues'],
                      host: ['host', 'create', 'door', 'verification'],
                      sponsors: ['offers', 'agency', 'brands', 'sponsors', 'sponsor-studio'],
                      promote: ['promote', 'performance'],
                      agents: ['agents'],
                    } as Record<string, string[]>
                  )[p].includes(page)
                    ? 'page'
                    : undefined
                }
                onClick={() => {
                  visitPage(p)
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          <button
            className="ew-help"
            onClick={() => openKia('ask')}
            aria-haspopup="dialog"
            aria-expanded={help}
          >
            <Orbit /> <span>Ask Kia</span>
          </button>
          <button aria-label="My tickets" className="ew-ticket" onClick={() => visitPage('tickets')}>
            <Ticket size={19} />
            <span>My tickets</span>
          </button>
          <button
            className="ew-menu"
            aria-label={menu ? 'Close menu' : 'Open menu'}
            aria-expanded={menu}
            onClick={() => {
              ask(false)
              open(!menu)
            }}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {menu && (
        <Panel label="Navigation" close={() => open(false)} styleName="ew-pop kc-nav">
          <section>
            <div className="ew-row">
              <b>Choose your path</b>
              <button aria-label="Close navigation" onClick={() => open(false)}>
                <X />
              </button>
            </div>
            <div className="ew-path">
              {roles.map(([key, label, p]) => (
                <button
                  key={p}
                  aria-pressed={role === key}
                  onClick={() => {
                    setRole(key)
                    go('/world/' + p)
                  }}
                >
                  {label} ↗
                </button>
              ))}
            </div>
            <div className="kc-menurow">
              <City ctx={ctx} />
              <button className="ew-text" onClick={() => openKia('welcome')}>
                <Play size={16} />
                Quick tour
              </button>
            </div>
            <div className="ew-path">
              {pages.map(([name, p]) => (
                <button key={p} onClick={() => visitPage(p)}>
                  {name}
                </button>
              ))}
            </div>
            <div className="ew-row">
              <Link to={session ? '/profile?tab=readme' : '/signin'}>
                {session ? 'Profile & Read Me' : 'Sign in'}
              </Link>
              <Link to="/events">Original listings ↗</Link>
            </div>
          </section>
        </Panel>
      )}
      {help && (
        <GuideChat
          ctx={
            page === 'private'
              ? {
                  ...ctx,
                  store: { ...store, privateEvents: undefined, privateReplies: undefined },
                  q: new URLSearchParams(),
                }
              : ctx
          }
          initial={kiaTab}
          close={() => ask(false)}
        />
      )}
      {error && <p role="alert">Storage is full. Recent changes may be lost when you leave.</p>}
      <main id="content" tabIndex={-1}>
        {page !== 'home' && page !== 'agents' && page !== 'tours' && (
          <div className="ew-strip">
            <div className="ew-shell ew-row">
              <button onClick={() => go('/world/guide')}>
                <BookOpen size={15} />
                {['engine', 'messages', 'partners'].includes(page) ? 'Service guide' : 'Guide'}
              </button>
              {!['messages', 'engine', 'partners'].includes(page) && (
                <TourButton small role={guideByPage[page] || role} />
              )}
              {['room', 'inbox', 'after', 'door', 'offers'].includes(page) && (
                <select
                  aria-label="Current event"
                  value={event.id}
                  onChange={(e) => selectEvent(e.target.value, page)}
                >
                  {all.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </select>
              )}
              {!['engine', 'messages', 'partners'].includes(page) && (
                <select
                  aria-label="Preview role"
                  value={role}
                  onChange={(e) => {
                    const r = e.target.value
                    setRole(r)
                    if (
                      page === 'guide' ||
                      (['inbox', 'room', 'after', 'preferences'].includes(page) &&
                        ['guest', 'host'].includes(r)) ||
                      (page === 'door' && ['door', 'host'].includes(r))
                    )
                      return
                    const destination = roles.find((row) => row[0] === r)?.[2]
                    if (destination) go('/world/' + destination)
                  }}
                >
                  {roles.map(([k]) => (
                    <option key={k} value={k}>
                      {
                        {
                          guest: 'Guest',
                          host: 'Host',
                          owner: 'Venue owner',
                          brand: 'Brand',
                          agency: 'Agency',
                          promoter: 'Influencer',
                          door: 'Door staff',
                        }[k]
                      }
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        )}
        <Suspense fallback={<div className="ew-loader">Opening…</div>}>
          <div key={pathname + search} className="ew-enter">
            {render()}
          </div>
        </Suspense>
      </main>
      <footer className="ew-foot">
        <div className="ew-shell">
          <div className="ew-row">
            <Link to="/" className="ew-logo">
              <img src="/world/logo.png" alt="iBloov" />
              <b>Events</b>
            </Link>
            <Link to="/world/guide">Read Me & phase reports ↗</Link>
          </div>
          <div className="ew-footlinks">
            <Link to="/world/agents">AI agents ↗</Link>
            {roles.map(([r, n, p]) => (
              <button
                key={r}
                onClick={() => {
                  setRole(r)
                  go('/world/' + p)
                }}
              >
                {n}
              </button>
            ))}
            <Link to="/dashboard">Original dashboard</Link>
            <Link to="/events">Original events</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </div>
          <small>
            {['engine', 'messages', 'partners'].includes(page)
              ? 'Connected services · Access depends on your verified account. Check provider mode before use.'
              : 'Browser preview · Sample events and local changes. External delivery and charges are off.'}
          </small>
        </div>
      </footer>
    </div>
  )
}
function Discover({ ctx }: { ctx: KiaContext }) {
  const { events, store, city, page, update, go, selectEvent } = ctx
  const [term, search] = useState(''),
    [cat, filter] = useState('All'),
    [away, toggle] = useState(false),
    [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const hero = useRef<HTMLElement>(null),
    vid = useRef<HTMLVideoElement>(null)
  const [_, film, , , area] = ctx.lookup(city)
  useEffect(() => {
    toggle(false)
    search('')
    filter('All')
  }, [city])
  const cities = ctx.cityNames,
    idx = cities.indexOf(city)
  useEffect(() => {
    const el = vid.current,
      box = hero.current
    if (!el || !box) return
    const run = () => {
      const rect = box.getBoundingClientRect()
      if (paused || ctx.obstructed || document.hidden || rect.bottom <= 0) el.pause()
      else {
        if (el.paused) void el.play().catch(() => {})
        el.style.transform = 'translateY(' + Math.max(0, -rect.top * 0.12) + 'px) scale(1.025)'
      }
    }
    run()
    document.addEventListener('scroll', run, { passive: true })
    document.addEventListener('visibilitychange', run)
    return () => {
      document.removeEventListener('scroll', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [paused, film, ctx.obstructed])
  const rows = events
    .filter(
      (e) =>
        Date.parse(e.date) > Date.now() &&
        (away || e.city === city) &&
        (cat === 'All' ||
          cat === e.category ||
          (cat === 'Free' && !e.interest && !e.testRun && e.price === 0) ||
          (cat === 'Saved' && store.saved.includes(e.id))) &&
        [e.city, e.title, e.venue, e.category].join(' ').toLowerCase().includes(term.trim().toLowerCase()),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  const [fav, save] = [
    store.saved,
    (id: string) =>
      update({
        saved: store.saved.includes(id)
          ? store.saved.filter((f: string) => f !== id)
          : [...store.saved, id],
      }),
  ]
  return (
    <>
      {page === 'home' && (
        <section className="ew-hero" ref={hero}>
          <video
            className="ew-film"
            key={film}
            ref={vid}
            muted
            playsInline
            loop
            preload="metadata"
            poster={'/world/' + film + '.jpg'}
            src={'/world/' + film + '.mp4'}
          />
          <div className="ew-shell ew-copy">
            <div className="ew-row">
              <City ctx={ctx} />
              <button
                className="kc-tour"
                onClick={() => ctx.openKia('welcome')}
                aria-label="Watch welcome video"
              >
                <Play size={15} fill="currentColor" />
                Quick tour <span>0:29</span>
              </button>
            </div>
            <h1>
              Find your <br />
              <em>
                people<span>.</span>
              </em>
            </h1>
            <p>From a first hello to a full house.</p>
            <div className="ew-ctas">
              <a className="ew-primary gold" href="#lineup">
                Explore events <ArrowRight size={19} />
              </a>
              <button
                onClick={() => {
                  ctx.setRole('host')
                  go('/world/create')
                }}
              >
                Host an event <ArrowUpRight size={18} />
              </button>
            </div>
          </div>
          <div className="ew-shell ew-reel">
            <button
              aria-label={paused ? 'Play city film' : 'Pause city film'}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            <span>
              {String(idx + 1).padStart(2, '0')} &nbsp; / &nbsp; {String(cities.length).padStart(2, '0')}
            </span>
            <i />
            {String(area)}{' '}
            <button
              aria-label="Previous city"
              onClick={() => ctx.setCity(cities[(idx + cities.length - 1) % cities.length])}
            >
              <ChevronLeft />
            </button>
            <button aria-label="Next city" onClick={() => ctx.setCity(cities[(idx + 1) % cities.length])}>
              <ChevronRight />
            </button>
          </div>
        </section>
      )}
      <section className="ew-shell ew-pad" id="lineup">
        <div className="ew-row wrap">
          <div>
            <p className="ew-kicker">
              <Compass size={16} /> Local picks · Preview
            </p>
            <h2>{away ? 'Around the world' : city + ' picks'}</h2>
          </div>
          <div className="ew-row">
            <City ctx={ctx} />
            <button className="ew-line" aria-pressed={away} onClick={() => toggle(!away)}>
              {away ? 'Local only' : 'All cities'}
            </button>
          </div>
        </div>
        <div className="ew-row wrap ew-filters">
          <label className="ew-search">
            <Search size={18} />
            <input
              aria-label="Search events"
              placeholder="Search events or venues"
              value={term}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="ew-chips">
            {['All', 'Free', 'Music', 'Food', 'Sport', 'Arts', 'Social', 'Business', 'Other', 'Saved'].map(
              (c) => (
                <button
                  key={c}
                  aria-pressed={cat === c}
                  onClick={() => {
                    filter(c)
                    if (c === 'Saved') toggle(true)
                  }}
                >
                  {c}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="ew-grid">
          {rows.map((e) => (
            <article key={e.id} className="ew-card">
              <button onClick={() => selectEvent(e.id)}>
                <div className="ew-photo">
                  <img src={'/world/' + (e.cover || e.film) + '.jpg'} alt="" loading="lazy" />
                  <b>{e.interest ? 'Test Run' : e.category}</b>
                </div>
                <span>{localDate(e, true)}</span>
                <h3>{e.title}</h3>
                <p>
                  {e.venue} · {e.city}
                </p>
                <strong>{e.interest ? 'Register interest' : money(e.price, e.currency)}</strong>
              </button>
              <button
                aria-label={(fav.includes(e.id) ? 'Unsave ' : 'Save ') + e.title}
                className="ew-like"
                onClick={() => save(e.id)}
              >
                <Heart size={18} fill={fav.includes(e.id) ? '#1145d4' : 'none'} />
              </button>
            </article>
          ))}
        </div>
        {!rows.length && (
          <div className="ew-panel">
            <h3>{cat === 'Saved' ? 'Save a favourite with the heart.' : 'No matches here yet.'}</h3>
            <div className="ew-row wrap">
              <button
                className="ew-primary"
                onClick={() => {
                  search('')
                  filter('All')
                  toggle(true)
                }}
              >
                Explore all cities
              </button>
              <button
                className="ew-line"
                onClick={() => {
                  ctx.setRole('host')
                  go('/world/create')
                }}
              >
                Host here
              </button>
              <button
                className="ew-line"
                onClick={() => {
                  ctx.setRole('owner')
                  go('/world/list')
                }}
              >
                List your space
              </button>
            </div>
          </div>
        )}
      </section>
      <section className="ew-shell ig-band">
        <p className="ew-kicker">Partnerships</p>
        <h2>Give your event a team.</h2>
        <div className="ig-choices">
          {[
            ['sponsors', 'For hosts', 'Find a sponsor', 'london'],
            ['sponsor-studio', 'For brands', 'Publish an offer', 'dinner'],
            ['promote', 'For influencers', 'Promote tickets', 'dubai'],
          ].map(([p, k, t, film]) => (
            <button key={p} onClick={() => ctx.visitPage(p)}>
              <img loading="lazy" alt="" src={'/world/' + film + '.jpg'} />
              <small>{k}</small>
              <strong>
                {t} <ArrowUpRight size={24} />
              </strong>
            </button>
          ))}
        </div>
      </section>
      <section className="ew-shell ew-pad">
        <div className="ia-cta">
          <div>
            <p className="ew-kicker">Private events · AuraLink</p>
            <h2>Just your people.</h2>
          </div>
          <div className="ew-row wrap">
            <button className="ew-primary gold" onClick={() => go('/world/private')}>
              Host privately <ArrowUpRight size={16} />
            </button>
            <button className="ew-line" onClick={() => go('/world/aura')}>
              My AuraLink
            </button>
          </div>
        </div>
      </section>
      <section className="ew-banner">
        <div className="ew-shell ew-pad">
          <p className="ew-kicker">Make it yours</p>
          <h2>Bring the room together.</h2>
          {roles.slice(1, 6).map(([r, n, p], i) => (
            <button
              key={r}
              onClick={() => {
                ctx.setRole(r)
                go('/world/' + p)
              }}
            >
              <span>0{i + 1}</span>
              {n}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
