import { useState, useRef } from 'react'
import { ArrowRight, Check, PlayCircle, Clapperboard } from 'lucide-react'
import type { KiaContext } from './KiaContext'
import './tours.css'

import { paths, guideFor, transcripts } from './TourData'
export function TourButton({ role, small = false }: { role: string; small?: boolean }) {
  const [key, label] = guideFor(role)
  return (
    <a
      className={small ? 'it-quick' : 'ew-line it-guide'}
      aria-label={'Watch welcome for ' + label}
      href={'/world/tours?role=' + key}
    >
      <PlayCircle size={17} aria-hidden />
      <span>{small ? 'Watch guide' : 'Watch the welcome'}</span>
    </a>
  )
}
export default function Tours({ ctx }: { ctx: KiaContext }) {
  const current = guideFor(ctx.q.get('role') || ctx.role)
  const [role, label, heading, description, action, page] = current
  const video = useRef<HTMLVideoElement>(null)
  const [started, begin] = useState(false)
  const [error, fail] = useState(false)
  const seen = ctx.store.toursSeen || []
  const change = (key: string) => ctx.go('/world/tours?role=' + key)
  const index = paths.findIndex((row) => row[0] === role)
  return (
    <div className="ew-shell ew-pad it-wrap">
      <div className="it-top">
        <div>
          <p className="ew-kicker">
            <Clapperboard size={17} /> Welcome to iBloov Events
          </p>
          <h1>
            {label} welcome<span>.</span>
          </h1>
        </div>
        <button className="ew-line" onClick={() => ctx.go('/world/guide')}>
          {seen.length} of 8 watched · Read Me <ArrowRight size={16} />
        </button>
      </div>
      <div className="it-layout">
        <nav aria-label="Welcome videos">
          {paths.map(([key, name], i) => (
            <button key={key} onClick={() => change(key)} aria-pressed={key === role}>
              <small>0{i + 1}</small>
              {name}
              {seen.includes(key) ? (
                <Check size={16} aria-label="Watched" />
              ) : (
                key === role && <PlayCircle size={17} />
              )}
            </button>
          ))}
        </nav>
        <section className="it-stage">
          <div className="it-screen">
            <video
              ref={video}
              key={role}
              onPlaying={() => begin(true)}
              onPlay={() => begin(true)}
              controls
              playsInline
              preload="metadata"
              aria-label={label + ' welcome with voice guide'}
              poster={'/world/tours/' + role + '.jpg'}
              src={'/world/tours/' + role + '.mp4'}
              onLoadedMetadata={() => fail(false)}
              onError={() => fail(true)}
              onEnded={() => {
                if (!seen.includes(role)) ctx.update({ toursSeen: [...seen, role] })
              }}
            >
              <track
                kind="captions"
                srcLang="en"
                label="English"
                default
                src={'/world/tours/' + role + '.vtt'}
              />
            </video>
            {!error && !started && (
              <button
                aria-label={'Play ' + label + ' welcome'}
                className="it-play"
                onClick={() => {
                  if (video.current) video.current.play().catch(() => begin(true))
                }}
              >
                <PlayCircle size={26} />
                Play guide
              </button>
            )}
          </div>
          <div className="it-about">
            <p className="ew-kicker">
              0{index + 1} / 08 · {label}
            </p>
            <h2>{heading}</h2>
            <p>{description}</p>
            <details className="it-transcript">
              <summary>Read the transcript</summary>
              <p>{transcripts[role]}</p>
            </details>
            {error && (
              <p role="alert">
                Video unavailable. You can still read the transcript or{' '}
                <a href={'/world/tours/' + role + '.mp4'}>open the film</a>.
              </p>
            )}
            <div className="ew-row wrap">
              <button
                className="ew-primary"
                onClick={() => {
                  ctx.setRole(role === 'aura' ? 'host' : role)
                  ctx.go('/world/' + page)
                }}
              >
                {action} <ArrowRight size={16} />
              </button>
              {role === 'aura' ? (
                <button className="ew-line" onClick={() => ctx.go('/world/aura')}>
                  My AuraLink
                </button>
              ) : (
                <button className="ew-line" onClick={() => ctx.openKia('ask')}>
                  Ask Kia
                </button>
              )}
              <button className="ew-text" onClick={() => change(paths[(index + 1) % paths.length][0])}>
                Next guide →
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
