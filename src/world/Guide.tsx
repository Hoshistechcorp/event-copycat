import { ArrowUpRight, BookOpen, Play, Code2 } from 'lucide-react'
import type { KiaContext } from './KiaContext'
import { topics, reports } from './Topics'
export function Guide({ ctx }: { ctx: KiaContext }) {
  const seen = ctx.store.seen || []
  return (
    <div className="ew-shell ew-pad ew-stack">
      <p className="ew-kicker">
        <BookOpen size={17} /> Profile / Read Me
      </p>
      <h2>Your event guide.</h2>
      <div className="ia-cta">
        <div>
          <p className="ew-kicker">Eight welcome videos · English captions</p>
          <h2>Meet your guide.</h2>
          <p>{(ctx.store.toursSeen || []).length} of 8 watched in this browser</p>
        </div>
        <button className="ew-primary gold" onClick={() => ctx.go('/world/tours?role=' + ctx.role)}>
          Watch your guide <Play size={16} />
        </button>
      </div>
      <div className="ew-row wrap">
        <button className="ew-primary" onClick={() => ctx.openKia('welcome')}>
          <Play size={16} />
          Watch the welcome · 0:29
        </button>
        <button className="ew-line" onClick={() => ctx.openKia('ask')}>
          Ask Kia
        </button>
        <button className="ew-line" onClick={() => ctx.go('/world/integrations')}>
          <Code2 size={16} />
          Engineer guide
        </button>
        <button className="ew-line" onClick={() => ctx.go('/world/agents')}>
          <Code2 size={16} />
          AI agents
        </button>
      </div>
      <div className="ew-row wrap">
        <p>Choose a role above to see its shortcuts.</p>
        <button className="ew-primary" onClick={() => ctx.go('/read-me')}>
          Original guide · 84 stories ↗
        </button>
      </div>
      <div className="ew-grid">
        {topics
          .filter((t) => t[0] === ctx.role)
          .map(([r, l, d, p]) => (
            <div className="ew-panel ew-stack" key={l}>
              <h3>{l}</h3>
              <p>{d}</p>
              <button className="ew-line" onClick={() => ctx.visitPage(p)}>
                Try it <ArrowUpRight size={15} />
              </button>
            </div>
          ))}
      </div>
      <div className="ew-panel ew-stack">
        <h3>Private events &amp; AuraLink</h3>
        <p>
          Make an invitation, try a reply and check the guest count. Only you see private shortcuts. A
          public event needs your permission before it shows on your profile preview.
        </p>
        <div className="ew-row wrap">
          <button className="ew-line" onClick={() => ctx.go('/world/private')}>
            Try an invitation
          </button>
          <button className="ew-line" onClick={() => ctx.go('/world/aura')}>
            My AuraLink
          </button>
        </div>
      </div>
      <div className="ew-panel ew-stack">
        <h3>Partnerships &amp; promotion</h3>
        <p>
          Try either side in one browser. Use sample evidence only. Each request carries event details and
          aggregate attendance, never the guest list.
        </p>
        <div className="ig-actions">
          {[
            ['Verify creator', 'verification'],
            ['Browse offers', 'sponsors'],
            ['Publish an offer', 'sponsor-studio'],
            ['Promote events', 'promote'],
            ['Track commissions', 'performance'],
          ].map(([label, id]) => (
            <button key={id} className="ew-line" onClick={() => ctx.visitPage(id)}>
              {label} <ArrowUpRight size={16} />
            </button>
          ))}
        </div>
      </div>
      <h3>Build reports</h3>
      <p>
        Local preview · {seen.length} of {reports.length} phases reviewed by you. Ticks track your own
        walkthrough.
      </p>
      <progress
        style={{ width: '100%', accentColor: '#1145d4' }}
        max={reports.length}
        value={seen.length}
      />
      {reports.map(([title, id, task, work, limits, measure, p], i) => (
        <details key={title} className="ew-panel ew-report">
          <summary>
            {seen.includes(i) ? '✓ ' : ''}0{i + 1} &nbsp; {title}
          </summary>
          <div className="ew-stack">
            <small>{id}</small>
            <p>{work}</p>
            <b>Try it</b>
            <p>{task}</p>
            <b>Before launch</b>
            <p>{limits}</p>
            <p>{measure}</p>
            <div className="ew-row wrap">
              {i !== 5 && (
                <button className="ew-line" onClick={() => ctx.visitPage(p)}>
                  Open feature
                </button>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={seen.includes(i)}
                  onChange={() =>
                    ctx.update({
                      seen: seen.includes(i) ? seen.filter((v: number) => v !== i) : [...seen, i],
                    })
                  }
                />{' '}
                I’ve reviewed this phase
              </label>
            </div>
          </div>
        </details>
      ))}
      <div className="ew-row wrap">
        <button className="ew-line" onClick={() => ctx.go('/world/engine')}>
          Server tickets
        </button>
        <button className="ew-line" onClick={() => ctx.go('/world/messages')}>
          Server inbox
        </button>
        <button className="ew-line" onClick={() => ctx.go('/world/partners')}>
          Partner service
        </button>
        <button className="ew-line" onClick={() => ctx.go(ctx.session ? '/profile?tab=readme' : '/signin')}>
          {ctx.session ? 'Account profile' : 'Sign in'}
        </button>
      </div>
    </div>
  )
}
