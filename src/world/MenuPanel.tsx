import React, { useRef, useState, useEffect } from 'react'
import {
  Compass,
  PartyPopper,
  Handshake,
  MessagesSquare,
  CircleHelp,
  ArrowLeft,
  ChevronRight,
  Search,
  X,
  ArrowUpRight,
  UserRound,
  MapPin,
} from 'lucide-react'
import { Panel } from './Kia'
import type { KiaContext } from './KiaContext'
import { entries, groups, menuSearch, normalizeSearch, type Group } from './MenuIndex'
import './menu.css'

const icons = {
  explore: Compass,
  host: PartyPopper,
  partner: Handshake,
  connect: MessagesSquare,
  help: CircleHelp,
}
export default function MenuPanel({ ctx, close }: { ctx: KiaContext; close: () => void }) {
  const [query, setQuery] = useState(''),
    [group, setGroup] = useState<Group | null>(null)
  const [cursor, point] = useState(0)
  const field = useRef<HTMLInputElement>(null),
    results = useRef<HTMLDivElement>(null)
  const activeGroup = groups.find((g) => g[0] === group)
  const searching = !!normalizeSearch(query)
  const matches = searching
    ? menuSearch(query, ctx.city, !!ctx.session)
    : entries.filter((p) => p.group === group)
  const showingGroups = !searching && !group
  const profile = ctx.session ? '/profile?tab=readme' : '/signin'
  const rows = showingGroups
    ? groups.map(([key, label, sub]) => ({ key, label, sub, section: key }))
    : matches.map((m) => ({ key: m.key, label: m.label, sub: '', section: m.group }))
  useEffect(() => {
    if (window.matchMedia?.('(pointer:fine)').matches) field.current?.focus({ preventScroll: true })
  }, [])
  const reset = () => {
    point(0)
    if (results.current) results.current.scrollTop = 0
  }
  const drill = (g: Group | null) => {
    setGroup(g)
    setQuery('')
    reset()
    requestAnimationFrame(() => results.current?.querySelector('button')?.focus({ preventScroll: true }))
  }
  const activate = (key: string) => {
    if (showingGroups) {
      drill(key as Group)
      return
    }
    if (['city', 'welcome', 'ask'].includes(key)) {
      ctx.openKia(key)
      return
    }
    if (key.startsWith('/')) {
      close()
      ctx.go(key)
      return
    }
    ctx.visitPage(key)
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' && e.target === field.current) {
      e.preventDefault()
      if (rows[cursor] && (searching || group)) activate(rows[cursor].key)
      return
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !rows.length) return
    e.preventDefault()
    const buttons = results.current?.querySelectorAll<HTMLButtonElement>('button')
    const current = Array.from(buttons || []).findIndex((b) => b === document.activeElement)
    const next =
      current === -1
        ? e.key === 'ArrowDown'
          ? 0
          : rows.length - 1
        : (current + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
    point(next)
    buttons?.[next]?.focus()
  }
  return (
    <Panel label="Navigation" close={close} styleName="ew-pop kc-nav mn-panel">
      <section onKeyDown={keys}>
        <div className="mn-top">
          {activeGroup && !searching ? (
            <button className="mn-back" onClick={() => drill(null)} aria-label="Back to all groups">
              <ArrowLeft size={19} />
              {activeGroup[1]}
            </button>
          ) : (
            <h2>{searching ? 'Search results' : 'Explore iBloov'}</h2>
          )}
          <button className="mn-x" aria-label="Close navigation" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="mn-search">
          <Search aria-hidden="true" size={19} />
          <input
            ref={field}
            aria-label="Search pages and tools"
            placeholder="Search pages and tools"
            maxLength={100}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              reset()
            }}
          />
          {query ? (
            <button
              onClick={() => {
                setQuery('')
                reset()
                field.current?.focus()
              }}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          ) : (
            <kbd>Ctrl / ⌘ K</kbd>
          )}
        </div>
        <span className="mn-announce" role="status">
          {searching ? rows.length + ' results' : activeGroup?.[1] || 'All groups'}
        </span>
        <div ref={results} className="mn-list">
          {rows.map(({ key, label, section, sub }, i) => {
            const Icon = icons[section]
            return (
              <button
                className={'mn-entry mn-' + section}
                key={(showingGroups ? 'group' : 'page') + key}
                data-first={searching && cursor === i ? 'yes' : undefined}
                aria-current={!showingGroups && ctx.page === key ? 'page' : undefined}
                onClick={() => activate(key)}
                onFocus={() => point(i)}
              >
                <span className="mn-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="mn-name">
                  {label}
                  {sub ? <small>{sub}</small> : null}
                </span>
                {showingGroups ? <ChevronRight size={18} /> : <ArrowUpRight size={17} />}
              </button>
            )
          })}
          {!rows.length && (
            <div className="mn-empty">
              <strong>No matching page</strong>
              <p>Try “QR”, “sponsor” or “RSVP”.</p>
              <button onClick={() => drill(null)}>Browse all groups</button>
            </div>
          )}
        </div>
        <div className="mn-base">
          <button onClick={() => ctx.openKia('city')} aria-label={'Choose city, ' + ctx.city}>
            <MapPin size={17} />
            <span>{ctx.city}</span>
          </button>
          <button
            onClick={() => {
              close()
              ctx.go(profile)
            }}
          >
            <UserRound size={17} />
            {ctx.session ? 'Profile & Read Me' : 'Sign in'}
          </button>
        </div>
      </section>
    </Panel>
  )
}
