import React from 'react';
import { AlertTriangle, ArrowLeft, BarChart3, Clock } from 'lucide-react';

const PLANNED_DETAILS = {
  incidents: {
    title: 'Incidents — Coming Soon',
    milestone: 'Planned for LogLens v0.2 – v0.3',
    icon: AlertTriangle,
    description:
      'Automated incident correlation is intentionally deferred in v0.1.0 so the MVP avoids unverified security claims or false-positive alerts.',
    plannedCapabilities: [
      'Repeated authentication failure grouping and threshold rules (v0.2)',
      'Error signature clustering across microservices (v0.2)',
      'Chronological incident timeline and documentation IP grouping (v0.3)',
    ],
  },
  reports: {
    title: 'Reports — Coming Soon',
    milestone: 'Planned for LogLens v0.4',
    icon: BarChart3,
    description:
      'Client-side diagnostic report generation and sanitized exports are scheduled for a future milestone.',
    plannedCapabilities: [
      'Sanitized Markdown & CSV summary exports with formula-injection protection (v0.4)',
      'JSON Lines (.jsonl) log stream import support (v0.4)',
      'Shareable executive severity breakdown snapshots (v0.4)',
    ],
  },
};

export default function ComingSoonPanel({ viewId, onBackToOverview }) {
  const info = PLANNED_DETAILS[viewId] || PLANNED_DETAILS.incidents;
  const Icon = info.icon;

  return (
    <section
      className="ll-card ll-coming-soon-card"
      aria-label={info.title}
      data-testid="coming-soon-panel"
    >
      <div className="ll-coming-soon-badge">
        <Clock size={14} aria-hidden="true" />
        <span>Coming Soon • {info.milestone}</span>
      </div>

      <div className="ll-coming-soon-title-row">
        <span className="ll-coming-soon-icon" aria-hidden="true">
          <Icon size={26} />
        </span>
        <h1>{info.title}</h1>
      </div>

      <p className="ll-coming-soon-desc">{info.description}</p>

      <div className="ll-coming-soon-list-wrap">
        <h2>Planned Roadmap Capabilities</h2>
        <ul className="ll-coming-soon-list">
          {info.plannedCapabilities.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        className="ll-btn ll-btn--demo"
        onClick={onBackToOverview}
        data-testid="back-to-overview-btn"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Return to Overview</span>
      </button>
    </section>
  );
}
