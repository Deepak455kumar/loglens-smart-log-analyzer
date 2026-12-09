import React from 'react';
import { AlertCircle, AlertTriangle, Info, Zap } from 'lucide-react';

export default function LatestSignals({ signals, hasRecords, onSelectSignal }) {
  return (
    <section
      className="ll-card ll-signals-card"
      aria-label="Latest signals"
      data-testid="latest-signals"
    >
      <div className="ll-card-header">
        <Zap size={18} className="ll-icon-amber" aria-hidden="true" />
        <h2 className="ll-section-title">Latest Signals</h2>
      </div>

      {!hasRecords ? (
        <div className="ll-signals-empty">
          <p>
            No dataset active. Load synthetic demo logs or upload a CSV file to compute top error
            services and repeated error messages.
          </p>
        </div>
      ) : (
        <div className="ll-signals-list">
          {signals.map((sig) => {
            const isCritOrErr = sig.severity === 'CRITICAL' || sig.severity === 'ERROR';
            return (
              <button
                key={sig.id}
                type="button"
                className="ll-signal-item"
                onClick={() => onSelectSignal(sig)}
                title="Click to inspect matching records in Log Explorer"
              >
                <span
                  className={`ll-signal-icon ${
                    isCritOrErr ? 'll-signal-icon--error' : 'll-signal-icon--warn'
                  }`}
                  aria-hidden="true"
                >
                  {isCritOrErr ? <AlertCircle size={17} /> : <AlertTriangle size={17} />}
                </span>
                <span className="ll-signal-content">
                  <span className="ll-signal-title">{sig.title}</span>
                  <span className="ll-signal-detail">{sig.detail}</span>
                </span>
                <span
                  className={`ll-signal-badge ${
                    isCritOrErr ? 'll-signal-badge--error' : 'll-signal-badge--warn'
                  }`}
                >
                  {sig.badge}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="ll-signals-footnote">
        <Info size={14} aria-hidden="true" />
        <span>
          Signals reflect observed record counts—not confirmed security incidents. Advanced
          incident detection, IP analysis, and anomaly alerts are planned for a future release.
        </span>
      </div>
    </section>
  );
}
