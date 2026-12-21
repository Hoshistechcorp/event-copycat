import React, { useState, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Building2,
  UserRound,
  ArrowUpRight,
  ArrowRight,
  Copy,
  Download,
  ShieldCheck,
  Check,
  ChevronDown,
  Plug,
  CalendarDays,
  MapPin,
} from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { Orbit } from './Kia'
import { parseReview, connectedSearch } from './AgentBridge'
import { runAgent, specs, type AgentResult } from './AgentCore'
import { names } from './data'
import AgentSettings from './AgentSettings'
import './agents.css'
const tasks = [
  ['find_events', 'Find tickets', 'Search events'],
  ['plan_private_event', 'Private gathering', 'Review gathering'],
  ['draft_event', 'Host an event', 'Review event'],
  ['draft_venue', 'Venue listing', 'Review listing'],
  ['draft_sponsor_offer', 'Offer sponsorship', 'Review offer'],
]
const labels: Record<string, string> = {
  city: 'City',
  seats: 'Tickets',
  query: 'Event or category',
  freeOnly: 'Free events only',
  category: 'Category',
  title: 'Public event title',
  capacity: 'Capacity',
  budget: 'Budget',
  currency: 'Currency',
  guests: 'Guest limit',
  occasion: 'Occasion',
  rate: 'Rate',
  unit: 'Per',
  kind: 'Support',
  audience: 'Minimum audience',
  value: 'Offer value',
}
type Values = Record<string, string | number | boolean>
type Field = {
  enum?: string[]
  type: string
  maximum?: number
  minimum?: number
  exclusiveMinimum?: number
  maxLength?: number
}
const defaults: Values = {
  query: '',
  seats: 2,
  freeOnly: false,
  title: 'Sunset sessions',
  category: 'Music',
  budget: 0,
  capacity: 100,
  guests: 12,
  occasion: 'Dinner',
  rate: 150,
  unit: 'hour',
  kind: 'Product',
  audience: 100,
  value: 500,
}
function request(name: string, v: Values) {
  const ask = (
    {
      find_events:
        'Find events for ' +
        v.seats +
        ' in ' +
        v.city +
        (v.query ? ' matching ' + v.query : '') +
        (v.freeOnly ? ', free only' : '') +
        '. Label samples clearly and verify the total before checkout.',
      plan_private_event:
        'Plan an invitation-only ' +
        String(v.occasion).toLowerCase() +
        ' in ' +
        v.city +
        ' for ' +
        v.guests +
        ' guests.',
      draft_event:
        'Prepare a ' +
        v.category +
        ' event in ' +
        v.city +
        ' for ' +
        v.capacity +
        ' people, titled “' +
        v.title +
        '”' +
        (v.budget ? ' with a budget of ' + v.currency + ' ' + v.budget : '') +
        '.',
      draft_venue:
        'Draft a venue listing in ' +
        v.city +
        ' for ' +
        v.capacity +
        ' people at ' +
        v.currency +
        ' ' +
        v.rate +
        ' per ' +
        v.unit +
        '.',
      draft_sponsor_offer:
        'Draft a ' +
        v.kind +
        ' sponsorship in ' +
        v.city +
        ' worth ' +
        v.currency +
        ' ' +
        v.value +
        ' for an audience of at least ' +
        v.audience +
        '.',
    } as Record<string, string>
  )[name]
  return (
    'Use iBloov Events (' +
    name +
    '). ' +
    ask +
    ' Show me the result for review. Do not purchase, send or publish.'
  )
}
export default function Agents({ ctx, tools }: { ctx: KiaContext; tools: number | null }) {
  const { hash } = useLocation(),
    nav = useNavigate(),
    pre = parseReview(hash)
  const [biz, business] = useState(!!pre && ['draft_venue', 'draft_sponsor_offer'].includes(pre.name))
  const [task, select] = useState(pre?.name || 'find_events')
  const [values, set] = useState<Values>({
    ...defaults,
    city: ctx.city,
    currency: ctx.lookup(ctx.city)[2],
    ...pre?.draft,
  })
  const [result, show] = useState<AgentResult | null>(pre?.result || null)
  const [error, warn] = useState(
    hash.startsWith('#review=') && !pre
      ? 'This proposal could not be verified. Start a new request below.'
      : '',
  )
  const [copied, copy] = useState(false),
    [busy, load] = useState(false),
    seq = useRef(0)
  const panel = useRef<HTMLDivElement>(null)
  const chosen = tasks.find((t) => t[0] === task)!
  const spec = specs.find((s) => s.name === task)!.inputSchema as {
    properties: Record<string, Field>
    required: string[]
  }
  const input = Object.fromEntries(Object.keys(spec.properties).map((key) => [key, values[key]]))
  const route = runAgent('agent_paths', { audience: biz ? 'business' : 'personal' })
  const reset = () => {
    seq.current++
    load(false)
    show(null)
    warn('')
    copy(false)
  }
  const prompt = request(task, values)
  const submit = async (copyOnly: boolean) => {
    reset()
    const n = seq.current
    try {
      let next = runAgent(task, input)
      if (copyOnly) {
        await navigator.clipboard.writeText(prompt)
        if (n === seq.current) copy(true)
        return
      }
      if (task === 'find_events') {
        load(true)
        next = (await connectedSearch(input)) || next
      }
      if (n !== seq.current) return
      show(next)
      requestAnimationFrame(() => panel.current?.focus())
    } catch (e) {
      if (n === seq.current)
        warn(
          copyOnly
            ? 'Copy the request from the text below.'
            : e instanceof Error
              ? e.message
              : 'Check the details and try again.',
        )
    } finally {
      if (n === seq.current) load(false)
    }
  }
  const checkCity =
    !!result?.draft &&
    (!ctx.cityNames.includes(String(values.city)) ||
      (input.currency && ctx.lookup(String(values.city))[2] !== input.currency))
  const change = (key: string, value: string | number | boolean) => {
    reset()
    set({ ...values, [key]: value, ...(key === 'city' ? { currency: ctx.lookup(String(value))[2] } : {}) })
  }
  return (
    <div className="ag">
      <div className="ew-shell ag-main">
        <section className="ag-story">
          <div className="ag-label">
            <Orbit /> iBloov Events <span> / </span> AI agents
          </div>
          <div>
            <h1>
              {biz ? (
                <>
                  Build your
                  <br />
                  next <em>event.</em>
                </>
              ) : (
                <>
                  Plan it
                  <br />
                  <em>together.</em>
                </>
              )}
            </h1>
            <p>
              {biz
                ? 'Give your assistant the brief. Review event plans, venue listings and sponsor offers in one place.'
                : 'Find a night out or plan a private dinner. Start here or take a request to your AI assistant.'}
            </p>
          </div>
          <a href="#connect">
            <Plug size={18} /> Connect your agent <ChevronDown size={18} />
          </a>
        </section>
        <section aria-label="Agent workspace" className="ag-work">
          <div role="group" aria-label="Who is this for?" className="ag-switch">
            {[false, true].map((b, i) => {
              const Icon = b ? Building2 : UserRound
              return (
                <button
                  key={i}
                  aria-pressed={biz === b}
                  onClick={() => {
                    if (b !== biz) {
                      reset()
                      business(b)
                      select(b ? 'draft_event' : 'find_events')
                    }
                  }}
                >
                  <Icon size={19} />
                  {b ? 'Business' : 'Personal'}
                </button>
              )
            })}
          </div>
          <div>
            <p className="ag-eyebrow">{pre && !!result?.draft ? 'Review proposal' : 'Choose a task'}</p>
            <div className="ag-tasks">
              {tasks.slice(biz ? 2 : 0, biz ? 5 : 3).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={task === key}
                  onClick={() => {
                    reset()
                    select(key)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit(false)
            }}
          >
            <div className="ag-fields">
              {Object.entries(spec.properties).map(([key, f]) => {
                if (key === 'currency') return null
                const options =
                  key === 'city' ? Array.from(new Set([String(values.city), ...ctx.cityNames])) : f.enum
                const numeric = f.type === 'integer' || f.type === 'number'
                const label =
                  labels[key] +
                  (['rate', 'budget', 'value'].includes(key) ? ' (' + values.currency + ')' : '')
                if (f.type === 'boolean')
                  return (
                    <label className="ag-tick" key={key}>
                      <input
                        type="checkbox"
                        checked={!!values[key]}
                        onChange={(e) => change(key, e.target.checked)}
                      />
                      {label}
                    </label>
                  )
                return (
                  <label key={key}>
                    {label}
                    {options ? (
                      <select value={String(values[key])} onChange={(e) => change(key, e.target.value)}>
                        {options.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={numeric ? 'number' : 'text'}
                        min={f.minimum ?? f.exclusiveMinimum}
                        max={f.maximum}
                        maxLength={f.maxLength}
                        step={f.type === 'number' ? 'any' : undefined}
                        placeholder={key === 'query' ? 'Any event' : ''}
                        required={spec.required.includes(key)}
                        value={String(values[key])}
                        onChange={(e) =>
                          change(
                            key,
                            numeric && e.target.value !== '' ? Number(e.target.value) : e.target.value,
                          )
                        }
                      />
                    )}
                  </label>
                )
              })}
            </div>
            <div className="ag-actions">
              <button className="ew-primary" disabled={busy} type="submit">
                {busy ? 'Searching…' : chosen[2]} <ArrowRight size={18} />
              </button>
              <button className="ew-line" type="button" onClick={() => void submit(true)}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy prompt'}
              </button>
            </div>
          </form>
          {error && (
            <div role="alert">
              {error}
              {error.startsWith('Copy') && <p>{prompt}</p>}
            </div>
          )}
          {result && (
            <div className="ag-results" ref={panel} tabIndex={-1} role="region" aria-label="Review results">
              <h3>{result.title}</h3>
              <small>{result.notice}</small>
              {result.draft ? (
                <>
                  <p>{result.items[0].detail}</p>
                  {checkCity ? (
                    <button className="ew-line" onClick={() => ctx.openKia('city')}>
                      Check city & currency
                    </button>
                  ) : (
                    <button
                      className="ew-primary"
                      onClick={() => {
                        // Match the preview persona used by the regular navigation. This grants no server permission.
                        ctx.setRole(
                          task === 'draft_venue'
                            ? 'owner'
                            : task === 'draft_sponsor_offer'
                              ? 'brand'
                              : 'host',
                        )
                        nav(result.items[0].path!, {
                          state: { agentProposal: { name: task, input: result.draft } },
                        })
                      }}
                    >
                      Open editable{' '}
                      {task === 'plan_private_event'
                        ? 'gathering'
                        : task === 'draft_event'
                          ? 'event'
                          : task === 'draft_venue'
                            ? 'listing'
                            : 'offer'}{' '}
                      <ArrowUpRight size={17} />
                    </button>
                  )}
                </>
              ) : (
                result.items.map((i) => (
                  <Link to={i.path || '/events'} key={i.title + i.detail}>
                    <strong>{i.title} ↗</strong>
                    <small>{i.detail}</small>
                  </Link>
                ))
              )}
            </div>
          )}
          <small className="ag-caution">
            <ShieldCheck size={18} />
            {task === 'find_events' && !import.meta.env?.VITE_EVENTS_API_URL
              ? 'Sample listings only. Check live prices and seats on the event page.'
              : 'Review first. Nothing is purchased, sent or published here.'}
          </small>
        </section>
      </div>
      <section className="ew-shell ag-links">
        <h3>{biz ? 'Business tools' : 'Your events'}</h3>
        <div>
          {route.items.map((i) => (
            <Link key={i.path} to={i.path!}>
              {i.title}
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </section>
      <section id="connect" className="ew-shell ag-setup">
        <div>
          <div className="ag-label">
            <Plug size={18} />
            For connected assistants
          </div>
          <h2>Bring your agent.</h2>
          <p>
            {tools === null
              ? 'Checking browser tools…'
              : tools
                ? tools + ' browser tools registered. Your assistant needs browser tool support.'
                : 'Browser tools aren’t available here. Use the form above or connect the MCP kit.'}
          </p>
          <a className="ew-primary" href="/agent/ibloov-events-mcp.zip" download>
            <Download size={16} /> Download MCP kit
          </a>
        </div>
        <div>
          <details>
            <summary>
              <CalendarDays size={18} /> Try a request
            </summary>
            <p>{prompt}</p>
            <p>
              Paste your request into an assistant with iBloov Events connected. Keep names, ticket codes
              and private locations out of the request.
            </p>
          </details>
          <details>
            <summary>
              <MapPin size={18} /> Check coverage
            </summary>
            <p>
              Sample cities include {names.join(', ')}. Your own events and saved tickets stay out of the
              sample catalogue.
            </p>
            <Link to="/events">Browse event listings ↗</Link>
          </details>
          <details>
            <summary>
              <Plug size={18} /> Connect with MCP
            </summary>
            <p>
              Unzip the kit. With Node 24, open <code>server/mcp</code> and run{' '}
              <code>npm ci --ignore-scripts</code>, then <code>node config.js</code>. Add the resulting
              configuration to your MCP client and restart it.
            </p>
            <p>
              Start with <code>agent_paths</code> and choose personal or business. The local connector
              starts in demo mode. Account tools require a configured Events service and delegated access.
            </p>
            <a href="/.well-known/ibloov-agent.json">Manifest ↗</a> ·{' '}
            <a href="/agent/api.json">API reference ↗</a> ·{' '}
            <Link to="/world/integrations">Setup checklist ↗</Link>
          </details>
        </div>
      </section>
      <AgentSettings ctx={ctx} />
    </div>
  )
}
