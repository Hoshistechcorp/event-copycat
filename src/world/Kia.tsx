import type { KiaContext, CityData } from './KiaContext'
import type { ReactNode } from 'react'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  MapPin,
  Play,
  RotateCcw,
  Send,
  X,
} from 'lucide-react'
import { Cities } from './Cities'
import { localReply, serviceOrigin, validateReply } from './KiaTools'
import type { Action, Reply } from './KiaTools'
import { money, uid } from './data'
import './kia.css'
const base = serviceOrigin(import.meta.env.VITE_KIA_API_URL)
const prompts: Record<string, string[]> = {
  guest: ['Find a free event', 'Plan a birthday for 40 guests', 'Where are my tickets?'],
  host: [
    'Plan a wedding for 200 guests',
    'Find sponsors',
    'Verify my creator profile',
    'Track promoter sales',
  ],
  promoter: ['Promote an event', 'Track promoter sales', 'Find a free event'],
  door: ['Check in a guest', 'Where are my tickets?'],
  owner: ['List my venue', 'Find local events', 'Manage my space'],
  brand: ['Publish a sponsor offer', 'Review creator requests', 'Find events to sponsor'],
  agency: ['Manage clients', 'Find events to sponsor', 'Compare spaces for 80 guests'],
}
export function Orbit() {
  return (
    <svg className="kc-orbit" width="28" height="28" viewBox="0 0 34 34" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2.4">
        {[0, 60, 120].map((n) => (
          <ellipse key={n} cx="17" cy="17" rx="15" ry="6.5" transform={'rotate(' + n + ' 17 17)'} />
        ))}
      </g>
      <circle cx="17" cy="17" r="2.4" fill="currentColor" />
    </svg>
  )
}
export function Panel({
  children,
  label,
  close,
  styleName = 'kc-modal',
}: {
  children: ReactNode
  label: string
  close: () => void
  styleName?: string
}) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = modal.current,
      old = document.body.style.overflow,
      focus = document.activeElement
    el?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el?.close()
      document.body.style.overflow = old
      if (focus instanceof HTMLElement && focus.isConnected) focus.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={modal}
      className={styleName}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === modal.current) {
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close()
        }
      }}
    >
      {children}
    </dialog>
  )
}
const tabs = [
  ['ask', 'Ask Kia'],
  ['city', 'City'],
  ['welcome', 'Welcome'],
]
export function GuideChat({
  ctx,
  close,
  initial,
}: {
  ctx: KiaContext
  close: () => void
  initial: string
}) {
  const [tab, switchTo] = useState(initial),
    [q, type] = useState(''),
    [asked, sent] = useState(''),
    [reply, answer] = useState<Reply | null>(null),
    [notice, status] = useState(''),
    [busy, wait] = useState(false)
  const abort = useRef<AbortController | null>(null),
    text = useRef<HTMLTextAreaElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    tabRow = useRef<HTMLDivElement>(null)
  const [remote, choose] = useState(false)
  const [startingCity, setStartingCity] = useState(initial === 'city')
  useEffect(
    () => () => {
      abort.current?.abort()
    },
    [],
  )
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [tab, reply, busy])
  const reset = () => {
    const pending = abort.current
    abort.current = null
    pending?.abort()
    answer(null)
    type('')
    sent('')
    status('')
    wait(false)
  }
  function pick(city: string, add?: CityData) {
    reset()
    if (add) ctx.update({ cities: [...(ctx.store.cities || []), add], selected: '', city })
    else ctx.setCity(city)
    if (startingCity) {
      close()
      return
    }
    switchTo('ask')
    status('Using ' + city + '.')
  }
  function changeTab(name: string) {
    if (name !== 'city') setStartingCity(false)
    switchTo(name)
  }
  async function ask(s: string) {
    if (busy || !s.trim()) return
    const value = s.trim().slice(0, 450)
    sent(value)
    type('')
    answer(null)
    status('')
    const fallback = () => answer(localReply(ctx, value))
    if (!remote || !ctx.session?.access_token || !base) {
      fallback()
      return
    }
    const c = new AbortController()
    abort.current = c
    wait(true)
    const t = window.setTimeout(() => c.abort(), 20500)
    try {
      const res = await fetch(base + '/v1/kia', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + ctx.session.access_token,
        },
        redirect: 'error',
        credentials: 'omit',
        body: JSON.stringify({
          question: value,
          city: ctx.city,
          role: ctx.role,
          language: navigator.language,
        }),
        signal: c.signal,
      })
      if (!res.ok) throw new Error(String(res.status))
      const result = validateReply(ctx, await res.json(), value)
      if (!result) throw Error('invalid')
      if (!c.signal.aborted) answer(result)
    } catch (err: unknown) {
      const e = err instanceof Error ? err : new Error()
      if (abort.current !== c) return
      if (e.message === '401' || e.message === '403') {
        choose(false)
        status('Your session needs verification. Sign in again to use AI.')
        fallback()
        return
      }
      status(
        e.message === '429'
          ? 'AI limit reached. Using the local guide.'
          : e.message === '400'
            ? 'Remove personal details. Using the local guide.'
            : 'AI is unavailable. Showing browser suggestions.',
      )
      fallback()
    } finally {
      clearTimeout(t)
      if (abort.current === c) wait(false)
    }
  }
  function run(a: Action) {
    if (reply?.city && ctx.cityNames.includes(reply.city) && reply.city !== ctx.city)
      ctx.setCity(reply.city)
    if (a.path === '/world/choose-city') {
      changeTab('city')
      return
    }
    if (a.role) ctx.setRole(a.role)
    ctx.go(a.path)
  }
  function draft() {
    if (!reply?.draft) return
    const proposalId = uid(),
      d = reply.draft
    ctx.update({
      kiaDraft: { ...d, proposalId },
      role: 'host',
      city: d.city,
      selected: ctx.events.find((e) => e.city === d.city)?.id,
    })
    ctx.go('/world/create?proposal=' + encodeURIComponent(proposalId))
  }
  return (
    <Panel label="Kia event guide" close={close} styleName={'kc-modal kc-' + tab}>
      <header className="kc-top">
        <div>
          <Orbit />
          <strong>Kia</strong>
          <span>iBloov Events</span>
        </div>
        <button aria-label="Close guide" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div
        className="kc-tabs"
        ref={tabRow}
        role="tablist"
        aria-label="Guide tools"
        onKeyDown={(e) => {
          const i = tabs.findIndex((t) => t[0] === tab)
          const n = (
            { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 } as Record<string, number>
          )[e.key]
          if (n != null) {
            e.preventDefault()
            changeTab(tabs[n][0])
            tabRow.current?.querySelectorAll('button')[n]?.focus()
          }
        }}
      >
        {tabs.map(([id, name]) => (
          <button
            role="tab"
            id={'tab-' + id}
            key={id}
            type="button"
            aria-selected={tab === id}
            aria-controls="kc-body"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => changeTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div ref={scroll} className="kc-body" id="kc-body" role="tabpanel" aria-labelledby={'tab-' + tab}>
        {tab === 'city' ? (
          <Cities ctx={ctx} apply={pick} />
        ) : tab === 'welcome' ? (
          <>
            <video
              className="kc-video"
              src="/world/welcome.mp4"
              poster="/world/welcome.jpg"
              autoPlay={initial === 'welcome'}
              playsInline
              controls
              preload="metadata"
              aria-label="Welcome to iBloov Events"
            >
              <track default kind="captions" srcLang="en" label="English" src="/world/welcome.vtt" />
            </video>
            <div className="kc-foot">
              <b>Getting started · 0:29</b>
              <button onClick={() => changeTab('city')}>
                Choose city <ArrowRight size={16} />
              </button>
            </div>
            <details className="kc-transcript">
              <summary>Read transcript</summary>
              <p>
                Welcome to iBloov Events. I’m Kia, your guide. First, choose your city. You can change it
                any time. Looking for plans? Ask me to find a free event near you. Hosting? Tell me your
                guest count, your budget, and the city. We’ll compare spaces and start a draft for you to
                review. For venue owners and sponsors, open the menu and choose your role. Ready? Tap Ask
                Kia, and let’s get started.
              </p>
            </details>
          </>
        ) : (
          <>
            <div className="kc-place">
              <button
                aria-label={'Change city, ' + (reply?.city || ctx.city)}
                onClick={() => changeTab('city')}
              >
                <MapPin size={16} />
                <b>{reply?.city || ctx.city}</b>
                <ChevronDown size={16} />
              </button>
              {(asked || busy) && (
                <button onClick={reset}>
                  <RotateCcw size={15} />
                  Reset
                </button>
              )}
            </div>
            {notice && (
              <small role="status" className="kc-notice">
                {notice}
                {notice.includes('Sign in again') && (
                  <button className="ew-line" onClick={() => ctx.go('/signin')}>
                    Sign in
                  </button>
                )}
              </small>
            )}
            {!asked ? (
              <>
                <h3>
                  {(
                    {
                      host: 'What are you planning?',
                      promoter: 'Which event will you share?',
                      owner: 'How can I help with your space?',
                      agency: 'What does your client need?',
                      brand: 'Who would you like to reach?',
                      door: 'How can I help at the door?',
                    } as Record<string, string>
                  )[ctx.role] || 'What are you in the mood for?'}
                </h3>
                <div className="kc-examples">
                  {(prompts[ctx.role] || prompts.guest).map((s) => (
                    <button key={s} onClick={() => ask(s)}>
                      {s}
                      <ArrowUpRight size={17} />
                    </button>
                  ))}
                </div>
                <div className="kc-foot">
                  <button onClick={() => changeTab('welcome')}>
                    <Play size={15} />
                    Quick tour · 0:29
                  </button>
                  <button onClick={() => ctx.go('/world/agents')}>
                    <Code2 size={15} />
                    AI agents
                  </button>
                  <button onClick={() => ctx.go('/world/guide')}>
                    <BookOpen size={15} />
                    Guide
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="kc-question">{asked}</p>
                <div role="status" aria-live="polite" className="kc-answer">
                  {busy && <span>Checking with Kia…</span>}
                  {reply && (
                    <>
                      <small>
                        {reply.ai ? 'AI response · Check before acting' : 'Local guide · Browser preview'}
                      </small>
                      <p>{reply.answer}</p>
                    </>
                  )}
                </div>
                {reply?.draft && (
                  <section className="kc-proposal">
                    <small>Editable proposal</small>
                    <b>{reply.draft.title}</b>
                    <p>
                      {reply.draft.city} · {reply.draft.capacity} guests
                      {reply.draft.budget > 0
                        ? ' · ' + money(reply.draft.budget, reply.draft.currency)
                        : ''}
                    </p>
                    <button className="ew-primary" onClick={draft}>
                      Review draft <ArrowRight size={16} />
                    </button>
                  </section>
                )}
                {reply?.cards.map((c, i) => {
                  const card = (
                    <>
                      {c.cover && <img alt="" src={'/world/' + c.cover + '.jpg'} />}
                      <span>
                        <b>{c.head}</b>
                        <small>{c.detail}</small>
                      </span>
                    </>
                  )
                  return c.id ? (
                    <button
                      key={i}
                      className="kc-result"
                      onClick={() => {
                        ctx.setRole('guest')
                        ctx.selectEvent(c.id)
                      }}
                    >
                      {card}
                      <ArrowUpRight size={16} />
                    </button>
                  ) : (
                    <div key={i} className="kc-result">
                      {card}
                    </div>
                  )
                })}
                <div className="kc-actions">
                  {reply?.actions.map((a) => (
                    <button className="ew-line" key={a.path} onClick={() => run(a)}>
                      {a.label}
                      <ArrowRight size={16} />
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
      {tab === 'ask' && (
        <form
          className="kc-askbox"
          onSubmit={(e) => {
            e.preventDefault()
            ask(q)
          }}
        >
          <div>
            <textarea
              disabled={busy}
              ref={text}
              value={q}
              autoComplete="off"
              placeholder="Ask about events or plans…"
              onChange={(e) => type(e.target.value)}
              aria-label="Question for Kia"
              maxLength={450}
              rows={2}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  ask(q)
                }
              }}
            />
            <button aria-label="Send question to Kia" disabled={!q.trim() || busy}>
              <Send size={19} />
            </button>
          </div>
          {ctx.session && base ? (
            <label>
              <input
                type="checkbox"
                checked={remote}
                disabled={busy}
                onChange={(e) => {
                  choose(e.target.checked)
                  reset()
                }}
              />
              Use AI · Shares question, city, language and role. Leave out personal details.
            </label>
          ) : (
            <small>{base ? 'Sign in for AI. Local guide available.' : 'Preview · Local guide'}</small>
          )}
        </form>
      )}
    </Panel>
  )
}
export function EngineerGuide({ ctx }: { ctx: KiaContext }) {
  const tasks = [
    [
      'Check the preview',
      'Choose a city in Kia. Ask for a free event, then a birthday for 40 guests. Confirm the draft stays editable and that nothing is published.',
    ],
    [
      'Connect the agent',
      'In isolated staging, point the web build’s VITE_KIA_API_URL at the private HTTPS origin. Configure the model only on the server, verify a signed-in session and check the local fallback.',
    ],
    [
      'Test the MCP tools',
      'Run npm test in server/mcp. Verify seven MCP tools and both paths with agent_paths. Review a sample venue and private gathering. Six of these tools also work in supported browsers.',
    ],
    [
      'Review permissions',
      'Try a denied account, an expired session and a family event. Confirm no tool can publish, send, buy or change a booking. Check cost controls before enabling AI.',
    ],
    [
      'Walk the path twice',
      'Test phone and keyboard navigation. Repeat an entry scan, change city and check speaker captions. Record a result for each role in your team’s release notes.',
    ],
  ]
  const checked = ctx.store.kiaChecks || []
  return (
    <section className="ew-shell ew-pad ew-stack">
      <p className="ew-kicker">
        <Code2 size={18} />
        Kia · Engineering
      </p>
      <h2>Integration guide</h2>
      <div>
        <button className="ew-primary" onClick={() => ctx.go('/world/agents')}>
          Try AI agents & get MCP <ArrowUpRight size={16} />
        </button>
      </div>
      <p>
        {base ? 'Kia origin configured. Verify with a signed-in request.' : 'Kia is using the local guide.'}{' '}
        MCP is a separate client connection. The checklist saves on this device.
      </p>
      <div className="kc-checks">
        {tasks.map(([title, body], i) => (
          <label key={title}>
            <input
              type="checkbox"
              checked={checked.includes(i)}
              onChange={() =>
                ctx.update({
                  kiaChecks: checked.includes(i) ? checked.filter((v: number) => v !== i) : [...checked, i],
                })
              }
            />
            <span>
              <b>{title}</b>
              {body}
            </span>
          </label>
        ))}
      </div>
      <div className="ew-row wrap">
        <b>
          {checked.length} of {tasks.length} reviewed
        </b>
        <button className="ew-line" onClick={() => ctx.go('/world/guide')}>
          All phase reports <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  )
}
