import { ArrowUpRight, BookOpen, Play, Code2 } from 'lucide-react'
export const reports = [
  [
    'Tickets & entry',
    'US 019–042 · 079–086',
    'Book two sample passes, transfer one, then scan separately. Repeat a scan to check the warning.',
    'Individual QR passes, transfers, a local waitlist and practice scans. A separate ticket service checks inventory, prices, codes and roles on your server.',
    'Live receipts, taxes, FX, identity checks, disputes and settlement need provider tests. Test Runs collect interest only.',
    'No duplicate entry or oversell in concurrent tests. Reconcile every payment and refund.',
    'tickets',
  ],
  [
    'Find, plan & supply',
    'US 007–018 · 043–060 · 073–078',
    'Choose a city. Filter by guests and date. Request a quote, or start your plan from a space.',
    'City films, local event times and prices, venue and experience listings, owner replies, recurring dates and a host checklist.',
    'The city catalogue and booking requests are local examples. Owners need verification and supply onboarding before launch.',
    'Pilot three hosts and five available spaces per city. Track quote response time and attendance.',
    'venues',
  ],
  [
    'Messages & safety',
    'US 087–101',
    'Open a ticket, ask a private question and switch to Host to reply. Use Alerts to set channel choices.',
    'A host inbox, guest room, report controls, separate offer consent and local preferences. Family events use announcements.',
    'Use the server inbox for real identities. Email, SMS, WhatsApp and web push each need setup and delivery proof before use.',
    'Test access, blocked accounts and reminder timing. Track delivery failures and reports per 1,000 messages.',
    'inbox',
  ],
  [
    'Brands & agencies',
    'US 061–065 · 106–120',
    'Use a sample brand to make an offer. In Host view, review the terms before showing a sponsored placement.',
    'Regional matching, page drafts, offer limits, counteroffers, approvals, deliverables and client views.',
    'Brand verification and billing are separate. No subscriptions, cash release or guest data sales. Prices need approval.',
    'No placement without consent. Track accepted and completed deals per eligible event.',
    'brands',
  ],
  [
    'After the event',
    'US 102–105',
    'Check in a practice guest. Go to Afterwards to leave feedback and choose whether to join the Circle.',
    'Ratings, repeat-event voting and optional history choices. Rooms wind down after seven days and archive at thirty.',
    'Picture Share, AuraLink write-back, VibesGigs staffing, TribeMint attribution and Flex-it transfers need service connections.',
    'Measure first-time guests who return within 30 days. Compare only completed follow-up windows.',
    'after',
  ],
  [
    'Guidance & readiness',
    'All roles',
    'Use Ask Kia or choose your path below. Mark each step you have tried.',
    'Role guides, progress saved on this device, phase notes and links to the original 84 user stories.',
    'Kia searches the preview and prepares drafts locally. Generated replies require verified sign-in and the configured Kia service. MCP runs separately for authorized tools.',
    'Check each task on a phone, keyboard and desktop. Record failures before rollout.',
    'guide',
  ],
]
export const topics = [
  [
    'guest',
    'Find tickets',
    'Pick a city, select an event and choose how many people are coming. Each guest gets a separate preview pass.',
    'discover',
    'buy ticket find show music event concert local discover free discover nearby',
  ],
  [
    'guest',
    'My tickets',
    'Open View pass. Assign an extra place, add the date to your calendar or ask the host a private question.',
    'tickets',
    'my tickets wallet transfer claim QR code calendar refund pass',
  ],
  [
    'host',
    'Plan an event',
    'Name the event and set a local time. Add capacity, budget and a space. Try a Test Run to gauge interest.',
    'create',
    'create start host plan organize wedding party budget test run schedule',
  ],
  [
    'host',
    'Run the day',
    'Pick your event on the host dashboard. Use the checklist before opening check-in.',
    'host',
    'host dashboard before during checklist day schedule',
  ],
  [
    'host',
    'Find a space',
    'Set the date and your headcount. Compare local prices, then request a quote.',
    'venues',
    'find venue experience space capacity quote guests hire restaurant location',
  ],
  [
    'owner',
    'List a venue or experience',
    'Enter your offer, capacity, rate and available dates. Review requests from your listing.',
    'list',
    'list my space upload rent owner venue price experience location',
  ],
  [
    'brand',
    'Become a sponsor',
    'Choose a sample verified business or prepare a page for review. Filter eligible events before making an offer.',
    'brands',
    'sponsor brand promotion advertise target deal brands paid',
  ],
  [
    'agency',
    'Represent a client',
    'Select your client before you build an offer. Check the name on the terms before sending.',
    'agency',
    'agency clients campaigns',
  ],
  [
    'host',
    'Review offers',
    'Review terms, counter or decline. Only accept terms you can fulfil. Public placement is a separate choice.',
    'offers',
    'accept approve counter decline sponsorship offers',
  ],
  [
    'guest',
    'Contact the host',
    'Use a claimed pass to open a private question. Other guests cannot join that thread.',
    'inbox',
    'ask help contact reply question message inbox chat',
  ],
  [
    'host',
    'Send an update',
    'Choose the right audience. Preview timing and channel choices before posting a browser rehearsal.',
    'inbox',
    'announcement broadcast message host send guest sms email reminder',
  ],
  [
    'guest',
    'Join the room',
    'Use a valid pass. Choose if your name is visible. Report unwanted messages to the host.',
    'room',
    'moderate join chat room report block safety',
  ],
  [
    'door',
    'Admit a guest',
    'Select the event and scan each code once. Offline entries stay provisional until reconciled.',
    'door',
    'admit door check in scan offline staff',
  ],
  [
    'guest',
    'Return to the group',
    'After check-in you can review your visit, join a Circle and vote on the next date.',
    'after',
    'circle review vote after feedback return follow photo',
  ],
  [
    'guest',
    'Change alerts',
    'Set separate options for event updates and offers. Marketing starts off.',
    'preferences',
    'stop alerts marketing mute unsubscribe preferences',
  ],
  [
    'guest',
    'Connected tickets',
    'Check service availability. Only verified inventory on the ticket service can start an actual checkout.',
    'engine',
    'verify payment pay receipt account real checkout',
  ],
]
export function Guide({ ctx }: any) {
  const seen = ctx.store.seen || []
  return (
    <div className="ew-shell ew-pad ew-stack">
      <p className="ew-kicker">
        <BookOpen size={17} /> Profile / Read Me
      </p>
      <h2>Your event guide.</h2>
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
      <h3>Build reports</h3>
      <p>Local preview · {seen.length} of 6 phases reviewed by you. Ticks track your own walkthrough.</p>
      <progress style={{ width: '100%', accentColor: '#1145d4' }} max={6} value={seen.length} />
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
