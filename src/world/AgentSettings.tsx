import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ShieldCheck, RefreshCw } from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { apiOrigin, account, paymentLink, parseInterests, money, minor, type Action } from './AgentAccount'
import './agentSettings.css'

const scopes: Record<string, string> = {
  read_events: 'Find public events',
  hold_tickets: 'Hold seats temporarily',
  purchase: 'Request a purchase for my approval',
  read_tickets: 'Read my ticket updates',
  manage_tickets: 'Request transfers and refunds',
  host_admin: 'Draft events, request publishing and view reports',
  brand_offers: 'Find matches and prepare sponsor offers',
  read_receipts: 'Read my agent activity',
}
type Mandate = {
  mandateId: string
  city: string
  category: string
  currency: string
  ceilingMinor: number
  minMatchStrength: number
  uses: number
  maxUses: number
  expiresAt: number
  active: boolean
}
type Connection = {
  connectionId: string
  agentName: string
  scopes: string[]
  active: boolean
  expiresAt: number
  mandates: Mandate[]
}
type Receipt = {
  id: string
  action: string
  agentName: string
  summary: string
  currency?: string
  amountMinor?: number
  basis: string
  at: number
  status: string
}
type Pending = {
  id: string
  agentName: string
  action: string
  summary: string
  details: unknown
  expiresAt: number
}
type Status = {
  capabilities?: {
    emailReceipts?: boolean
    auralinkInterests?: boolean
    mode?: string
    publishAndOffer?: boolean
  }
  agents: { id: string; name: string; scopes?: string[] }[]
  connections: Connection[]
  receipts: Receipt[]
  pending: Pending[]
  interests: string[]
  analytics: Record<string, { action: string; status: string; count: number }[]>
}
type Save = (action: Action, body: Record<string, unknown>) => void
const label = (value: string) =>
  value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/^./, (x) => x.toUpperCase())
const date = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const base = apiOrigin(import.meta.env?.VITE_EVENTS_API_URL)
function Details({ value, currency }: { value: unknown; currency?: string }) {
  if (value == null) return <>—</>
  if (typeof value !== 'object') return <>{String(value)}</>
  const code = 'currency' in value && typeof value.currency === 'string' ? value.currency : currency
  return (
    <dl className="ad-data">
      {Object.entries(value)
        .filter(([k]) => !/token|secret|password|checkoutUrl|pinCode|authorization/i.test(k))
        .map(([key, v]) => (
          <div key={key}>
            <dt>{/^\d+$/.test(key) ? 'Item ' + (Number(key) + 1) : label(key.replace(/Minor$/, ''))}</dt>
            <dd>
              {code && /^[A-Z]{3}$/.test(code) && typeof v === 'number' && key.endsWith('Minor') ? (
                money(v, code)
              ) : key === 'expires' && typeof v === 'number' ? (
                date(v)
              ) : (
                <Details value={v} currency={code} />
              )}
            </dd>
          </div>
        ))}
    </dl>
  )
}
export function Connect({ agents, save }: { agents: Status['agents']; save: Save }) {
  const [selection, set] = useState(agents[0]?.id || '')
  const agent = agents.find((a) => a.id === selection)
  if (!agents.length) return <p>No approved agents are available.</p>
  return (
    <details className="ad-section">
      <summary>Connect an agent</summary>
      <form
        className="ad-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          save('issue', {
            agentId: selection,
            ttlSeconds: Number(f.get('ttl')),
            scopes: f.getAll('scopes'),
          })
        }}
      >
        <label>
          Approved agent
          <select value={selection} onChange={(e) => set(e.target.value)}>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Access expires in
          <select name="ttl" defaultValue="900">
            <option value="300">5 minutes</option>
            <option value="900">15 minutes</option>
            <option value="3600">1 hour</option>
          </select>
        </label>
        <fieldset className="ad-wide ad-grid" key={selection}>
          <legend>Choose permissions</legend>
          {Object.entries(scopes)
            .filter(([key]) => !agent?.scopes || agent.scopes.includes(key))
            .map(([key, text]) => (
              <label className="ad-check" key={key}>
                <input type="checkbox" name="scopes" value={key} />
                {text}
              </label>
            ))}
        </fieldset>
        <label className="ad-wide ad-check" key={selection + 'consent'}>
          <input type="checkbox" required />I authorize {agent?.name} for the selected tasks and time.
        </label>
        <div className="ad-row ad-wide">
          <button className="ad-primary" type="submit" disabled={!agent}>
            Grant access
          </button>
          <small>Two-step verification required</small>
        </div>
      </form>
    </details>
  )
}
function Limit({ connection: c, save }: { connection: Connection; save: Save }) {
  const [error, set] = useState('')
  return (
    <details className="ad-section">
      <summary>Allow offers within limits</summary>
      <p>
        {c.agentName} may send offers without asking again only within these limits. A verified match score
        is required.
      </p>
      <form
        className="ad-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const value = (key: string) => String(f.get(key)).trim()
          const currency = value('currency').toUpperCase()
          const ceilingMinor = minor(value('amount'), currency)
          if (!ceilingMinor) {
            set('Use a valid currency and a positive amount in that currency.')
            return
          }
          const expiresAt = Math.min(c.expiresAt, Date.now() + Number(value('minutes')) * 60000)
          if (expiresAt <= Date.now()) {
            set('This connection expired.')
            return
          }
          set('')
          save('mandate', {
            connectionId: c.connectionId,
            action: 'send_offer',
            ceilingMinor,
            currency,
            category: value('category'),
            city: value('city'),
            minMatchStrength: Number(value('score')),
            maxUses: Number(value('uses')),
            expiresAt,
          })
        }}
      >
        <label>
          City
          <input required name="city" maxLength={80} />
        </label>
        <label>
          Event category
          <input required name="category" maxLength={80} />
        </label>
        <label>
          Currency
          <input name="currency" placeholder="USD" pattern="[A-Za-z]{3}" maxLength={3} required />
        </label>
        <label>
          Limit per offer
          <input name="amount" inputMode="decimal" placeholder="250.00" required />
        </label>
        <label>
          Minimum score out of 100
          <input name="score" type="number" min={1} max={100} required />
        </label>
        <label>
          Maximum offers
          <input name="uses" type="number" defaultValue={1} min={1} max={100} required />
        </label>
        <label>
          Duration in minutes
          <input name="minutes" type="number" min={1} max={60} required />
        </label>
        <p>Ends when access expires at the latest.</p>
        <label className="ad-wide ad-check">
          <input type="checkbox" required />I authorize automatic offers under these limits.
        </label>
        {error && (
          <p className="ad-wide" role="alert">
            {error}
          </p>
        )}
        <div>
          <button type="submit" className="ad-primary">
            Allow limited offers
          </button>
        </div>
      </form>
    </details>
  )
}
export function Profile({ info, save }: { info: Status; save: Save }) {
  const [error, set] = useState('')
  return (
    <>
      <details className="ad-section" open={info.connections.some((c) => c.active)}>
        <summary>Connections · {info.connections.filter((c) => c.active).length} active</summary>
        {!info.connections.length && <p>No connections yet.</p>}
        {info.connections.map((c) => (
          <article key={c.connectionId} className="ad-card">
            <div className="ad-row">
              <strong>{c.agentName}</strong>
              <span>{c.active ? 'Expires ' + date(c.expiresAt) : 'Inactive'}</span>
              {c.active && (
                <button type="button" onClick={() => save('revoke', { connectionId: c.connectionId })}>
                  Revoke access
                </button>
              )}
            </div>
            <p>{c.scopes.map((k) => scopes[k] || label(k)).join(' · ')}</p>
            {c.mandates.map((m) => (
              <div className="ad-row ad-policy" key={m.mandateId}>
                <span>
                  {m.active ? 'Automatic offers' : 'Inactive limit'} · {m.city} · {m.category} · up to{' '}
                  {money(m.ceilingMinor, m.currency)} per offer · score {m.minMatchStrength}+ · {m.uses}/
                  {m.maxUses} used · ends {date(m.expiresAt)}
                </span>
                {m.active && (
                  <button type="button" onClick={() => save('revokeMandate', { mandateId: m.mandateId })}>
                    Revoke offer permission
                  </button>
                )}
              </div>
            ))}
            {c.active && c.scopes.includes('brand_offers') && <Limit connection={c} save={save} />}
          </article>
        ))}
      </details>
      <details className="ad-section">
        <summary>Personal interests</summary>
        {info.capabilities?.auralinkInterests && (
          <button type="button" onClick={() => save('interests', { importAura: true })}>
            Replace my topics with AuraLink interests
          </button>
        )}
        <p>Optional. Add up to eight topics to guide recommendations. Separate them with commas.</p>
        <form
          className="ad-stack"
          onSubmit={(e) => {
            e.preventDefault()
            const interests = parseInterests(String(new FormData(e.currentTarget).get('topics')))
            if (!interests?.length) {
              set('Use up to eight topics of 32 characters each. Leave out links and contact details.')
              return
            }
            set('')
            save('interests', { interests })
          }}
        >
          <label>
            Topics
            <input
              name="topics"
              defaultValue={info.interests.join(', ')}
              placeholder="Jazz, food, photography"
              maxLength={270}
            />
          </label>
          <label className="ad-check">
            <input type="checkbox" required />
            Use these interests to personalize my event suggestions.
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="ad-row">
            <button type="submit" className="ad-primary">
              Save interests
            </button>
            {info.interests.length > 0 && (
              <button type="button" onClick={() => save('interests', { interests: [] })}>
                Remove all interests
              </button>
            )}
          </div>
        </form>
      </details>
      <details className="ad-section">
        <summary>Activity receipts · {info.receipts.length}</summary>
        {!info.receipts.length && <p>Your agent’s actions will appear here.</p>}
        {info.receipts.map((r) => (
          <article className="ad-card" key={r.id}>
            <strong>
              {r.agentName} · {label(r.action)}
            </strong>
            <p>{r.summary}</p>
            {r.currency && Number.isSafeInteger(r.amountMinor) && (
              <strong>{money(r.amountMinor!, r.currency)}</strong>
            )}
            {info.capabilities?.emailReceipts && (
              <div>
                <button type="button" onClick={() => save('email', { id: r.id })}>
                  Email me this receipt
                </button>
              </div>
            )}
            <small>
              {date(r.at)} · {label(r.status)} ·{' '}
              {r.basis.startsWith('mandate:') ? 'Standing permission ' + r.basis.slice(-8) : label(r.basis)}
            </small>
          </article>
        ))}
      </details>
      <details className="ad-section">
        <summary>Agent activity</summary>
        <p>Recorded agent actions by role</p>
        {Object.entries(info.analytics).map(([role, rows]) => (
          <div key={role} className="ad-card">
            <strong>{label(role)}</strong>
            {!rows.length && <p>No activity yet.</p>}
            {rows.map((row) => (
              <div className="ad-row" key={row.action + ':' + row.status}>
                <span>
                  {label(row.action)} · {label(row.status)}
                </span>
                <strong>{row.count}</strong>
              </div>
            ))}
          </div>
        ))}
      </details>
    </>
  )
}
export function Requests({ pending, save }: { pending: Pending[]; save: Save }) {
  if (!pending.length) return <p>No requests waiting for approval.</p>
  return (
    <section className="ad-stack" aria-label="Pending approvals">
      <h3>Waiting for you · {pending.length}</h3>
      {pending.map((p) => (
        <form
          key={p.id}
          className="ad-card"
          onSubmit={(e) => {
            e.preventDefault()
            save('approve', { id: p.id })
          }}
        >
          <strong>
            {p.agentName} · {label(p.action)}
          </strong>
          <p>{p.summary}</p>
          <Details value={p.details} />
          <small>Expires {date(p.expiresAt)}</small>
          <label className="ad-check">
            <input type="checkbox" required />I reviewed these details and approve this action once.
          </label>
          <div className="ad-row">
            <button type="submit" className="ad-primary" disabled={p.expiresAt <= Date.now()}>
              Approve once
            </button>
            <button type="button" onClick={() => save('deny', { id: p.id })}>
              Deny
            </button>
          </div>
        </form>
      ))}
    </section>
  )
}
function Secret({ value, clear }: { value: string; clear: () => void }) {
  const [visible, reveal] = useState(false)
  return (
    <section className="ad-card ad-secret">
      <strong>One-time connection key</strong>
      <p>
        Enter this key in your trusted client’s secure settings. Never paste it into a chat. It disappears
        from this screen in one minute.
      </p>
      <label>
        Connection key
        <input
          readOnly
          autoComplete="off"
          spellCheck={false}
          type={visible ? 'text' : 'password'}
          value={value}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <div className="ad-row">
        <button type="button" onClick={() => reveal(!visible)}>
          {visible ? 'Hide key' : 'Show key'}
        </button>
        <button type="button" onClick={clear}>
          Dismiss key
        </button>
      </div>
    </section>
  )
}
function Connected({ token }: { token: string }) {
  const [info, set] = useState<Status | null>(null)
  const [state, status] = useState({ busy: false, error: '', notice: '' })
  const [secret, issue] = useState('')
  const [payment, pay] = useState(''),
    [transfer, send] = useState(false)
  const [rev, revision] = useState(0)
  const current = useRef<AbortController | null>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const load = React.useCallback(
    async (action: Action | 'status' = 'status', body?: Record<string, unknown>) => {
      if (current.current) return
      if (action === 'issue' && !(body?.scopes as string[])?.length) {
        status({ busy: false, error: 'Choose at least one permission.', notice: '' })
        feedback.current?.focus()
        return
      }
      const control = new AbortController()
      current.current = control
      const timer = setTimeout(() => control.abort(), 20000)
      status({ busy: true, error: '', notice: '' })
      issue('')
      pay('')
      send(false)
      let notice = ''
      try {
        if (action !== 'status') {
          const result = await account(base, token, action, body, control.signal)
          if (control !== current.current) return
          if (action === 'issue' && result?.token) issue(result.token)
          if (action === 'approve') {
            if (result?.status === 'pending') pay(paymentLink(result.checkoutUrl))
            if (result?.status === 'transfer_in_app') send(true)
          }
          notice =
            action === 'approve' && result?.status === 'pending'
              ? 'Approval recorded. Payment is still required.'
              : action === 'issue'
                ? 'Access granted. Store the key securely.'
                : action === 'deny'
                  ? 'Request denied.'
                  : action === 'approve'
                    ? 'Approval recorded.'
                    : action === 'email'
                      ? 'Receipt requested.'
                      : 'Settings updated.'
          set(null)
        }
        const data = await account(base, token, 'status', undefined, control.signal)
        if (control !== current.current) return
        if (
          !data?.analytics ||
          ![data.agents, data.pending, data.receipts, data.connections, data.interests].every(Array.isArray)
        )
          throw Error('Account settings unavailable. Please refresh.')
        set(data)
        revision((i) => i + 1)
        status({ busy: false, error: '', notice })
      } catch (e) {
        if (control !== current.current) return
        set(null)
        status({
          busy: false,
          notice,
          error:
            e instanceof Error &&
            !(e instanceof TypeError) &&
            !control.signal.aborted &&
            !(e instanceof SyntaxError)
              ? e.message
              : 'The request could not be verified. Refresh to check its status before retrying.',
        })
      } finally {
        clearTimeout(timer)
        if (control === current.current) {
          current.current = null
          if (action !== 'status') feedback.current?.focus()
        }
      }
    },
    [token],
  )
  useEffect(() => {
    void load()
    return () => {
      current.current?.abort()
      current.current = null
    }
  }, [load])
  useEffect(() => {
    if (!secret) return
    const timeout = setTimeout(() => issue(''), 60000)
    return () => clearTimeout(timeout)
  }, [secret])
  const save: Save = (action, body) => {
    void load(action, body)
  }
  return (
    <section className="ad-stack">
      <div className="ad-row">
        <p>Only grant access to an agent you trust. Revoke it at any time.</p>
        <button disabled={state.busy} type="button" onClick={() => void load()}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      <div className="ad-stack ad-feedback" tabIndex={-1} ref={feedback}>
        <div role="status">{state.busy ? 'Checking your account…' : state.notice}</div>
        {state.error && <p role="alert">{state.error}</p>}
        {secret && <Secret value={secret} clear={() => issue('')} />}
        {payment && (
          <a
            className="ad-link"
            href={payment}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
          >
            Continue to payment ↗
          </a>
        )}
        {transfer && (
          <Link className="ad-link" to="/world/engine">
            Review ticket transfer
          </Link>
        )}
      </div>
      {info && (
        <fieldset disabled={state.busy} className="ad-stack" key={rev}>
          {info.capabilities?.mode === 'pilot' && (
            <small>Pilot account · Check each request before approving.</small>
          )}
          <Requests pending={info.pending} save={save} />
          <Connect agents={info.agents} save={save} />
          <Profile info={info} save={save} />
        </fieldset>
      )}
    </section>
  )
}
export default function AgentSettings({ ctx }: { ctx: KiaContext }) {
  const token = ctx.session?.access_token
  const { hash } = useLocation()
  const section = useRef<HTMLDetailsElement>(null)
  const [open, toggle] = useState(!!base || hash === '#permissions')
  useEffect(() => {
    if (hash !== '#permissions') return
    toggle(true)
    const frame = requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [hash])
  // Remount on session rotation to discard the prior account's receipts and short-lived secrets.
  const sessionKey = React.useMemo(() => (token ? Math.random().toString(36) : 'signed-out'), [token])
  return (
    <div className="ew-shell ag-manage">
      <details
        id="permissions"
        ref={section}
        className="ad-settings"
        open={open}
        onToggle={(e) => toggle(e.currentTarget.open)}
      >
        <summary>
          <ShieldCheck aria-hidden size={24} /> Agent access &amp; approvals
        </summary>
        {!base ? (
          <p>
            Account connections and agent purchases are unavailable in this preview.{' '}
            <Link className="ad-link" to="/world/integrations">
              View setup checklist
            </Link>
          </p>
        ) : !token ? (
          <p>
            <Link className="ad-link" to="/signin">
              Sign in
            </Link>{' '}
            to manage your agents, approvals and receipts.
          </p>
        ) : open ? (
          <Connected key={sessionKey} token={token} />
        ) : null}
      </details>
    </div>
  )
}
