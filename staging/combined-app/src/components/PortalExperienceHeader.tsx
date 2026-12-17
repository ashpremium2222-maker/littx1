import type { ReactNode } from 'react'
import './EventMarketplace.css'

type PortalKind = 'organizer' | 'admin' | 'pr'

interface PortalExperienceHeaderProps {
  kind: PortalKind
  eyebrow: string
  title: string
  description: string
  actionLabel: string
  onAction: () => void
  posterUrl?: string | null
  primaryMetric: string
  primaryMetricLabel: string
  secondaryMetric: string
  secondaryMetricLabel: string
  trailing?: ReactNode
}

const portalCopy: Record<PortalKind, { ticketLabel: string; route: string }> = {
  organizer: { ticketLabel: 'EVENT MASTER', route: 'DISCOVER / CHECKOUT / GATE' },
  admin: { ticketLabel: 'CONTROL PASS', route: 'NETWORK / PAYMENTS / LIVE' },
  pr: { ticketLabel: 'PR ACCESS', route: 'SELL / SHARE / ADMIT' },
}

export default function PortalExperienceHeader({
  kind,
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
  posterUrl,
  primaryMetric,
  primaryMetricLabel,
  secondaryMetric,
  secondaryMetricLabel,
  trailing,
}: PortalExperienceHeaderProps) {
  const copy = portalCopy[kind]

  return (
    <section className={`vibe-experience vibe-experience--${kind} pv-glass`}>
      <div className="vibe-experience-copy">
        <div className="vibe-experience-kicker pv-eyebrow"><i className="vibe-live-dot" />{eyebrow}</div>
        <h2>{title}</h2>
        <p>{description}</p>
        <div className="vibe-experience-actions">
          <button type="button" className="vibe-experience-action pv-button" onClick={onAction}>{actionLabel}<span aria-hidden="true">↗</span></button>
          {trailing}
        </div>
        <div className="vibe-experience-ticker pv-tags" aria-label="Live ticketing status">
          <span>{copy.route}</span><span aria-hidden="true">✦</span><span>LIVE EVENT INFRASTRUCTURE</span><span aria-hidden="true">✦</span><span>{copy.route}</span>
        </div>
      </div>
      <div className="vibe-experience-stage" aria-hidden="true">
        <div className="vibe-stage-frame">
          {posterUrl ? <img src={posterUrl} alt="" /> : <div className="vibe-stage-poster"><span>STAGEWAY</span><b>LIVE</b></div>}
          <div className="vibe-stage-shutter" />
          <div className="vibe-stage-index">01 / NOW</div>
        </div>
        <div className="vibe-ticket-stub">
          <div className="vibe-ticket-topline"><span>{copy.ticketLabel}</span><i>●</i></div>
          <strong>{primaryMetric}</strong><small>{primaryMetricLabel}</small>
          <div className="vibe-ticket-rule" />
          <div className="vibe-ticket-foot"><span>{secondaryMetric}</span><small>{secondaryMetricLabel}</small></div>
          <div className="vibe-ticket-barcode"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </div>
      </div>
    </section>
  )
}
