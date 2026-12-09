import React from 'react';
import { AlertCircle, AlertTriangle, ClipboardList, Info } from 'lucide-react';

export default function MetricCards({ metrics, onQuickFilter }) {
  const { total, counts } = metrics;

  return (
    <section className="ll-metrics-grid" aria-label="Dataset summary metrics">
      <button
        type="button"
        className="ll-metric-card ll-metric-card--total"
        onClick={() => onQuickFilter('ALL')}
        data-testid="metric-total"
      >
        <div className="ll-metric-header">
          <span className="ll-metric-icon ll-metric-icon--total">
            <ClipboardList size={18} aria-hidden="true" />
          </span>
          <span className="ll-metric-label">Total Events</span>
        </div>
        <div className="ll-metric-body">
          <span className="ll-metric-value" data-testid="metric-total-value">
            {total.toLocaleString()}
          </span>
          <svg className="ll-sparkline" viewBox="0 0 76 28" fill="none" aria-hidden="true">
            <path
              d="M2 24L14 18L24 21L38 9L50 16L62 12L74 19"
              stroke="#00F0D0"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>

      <button
        type="button"
        className="ll-metric-card ll-metric-card--error"
        onClick={() => onQuickFilter('ERROR')}
        data-testid="metric-errors"
      >
        <div className="ll-metric-header">
          <span className="ll-metric-icon ll-metric-icon--error">
            <AlertCircle size={18} aria-hidden="true" />
          </span>
          <span className="ll-metric-label">Errors</span>
          {counts.CRITICAL > 0 && (
            <span
              className="ll-metric-subpill ll-metric-subpill--critical"
              title={`${counts.CRITICAL} additional CRITICAL events`}
            >
              +{counts.CRITICAL} Crit
            </span>
          )}
        </div>
        <div className="ll-metric-body">
          <span className="ll-metric-value" data-testid="metric-errors-value">
            {counts.ERROR.toLocaleString()}
          </span>
          <svg className="ll-sparkline" viewBox="0 0 76 28" fill="none" aria-hidden="true">
            <path
              d="M2 23L16 19L27 22L40 10L53 17L63 13L74 21"
              stroke="#FF5252"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>

      <button
        type="button"
        className="ll-metric-card ll-metric-card--warn"
        onClick={() => onQuickFilter('WARN')}
        data-testid="metric-warnings"
      >
        <div className="ll-metric-header">
          <span className="ll-metric-icon ll-metric-icon--warn">
            <AlertTriangle size={18} aria-hidden="true" />
          </span>
          <span className="ll-metric-label">Warnings</span>
        </div>
        <div className="ll-metric-body">
          <span className="ll-metric-value" data-testid="metric-warnings-value">
            {counts.WARN.toLocaleString()}
          </span>
          <svg className="ll-sparkline" viewBox="0 0 76 28" fill="none" aria-hidden="true">
            <path
              d="M2 24L15 20L28 16L41 21L54 10L64 16L74 14"
              stroke="#FFB020"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>

      <button
        type="button"
        className="ll-metric-card ll-metric-card--info"
        onClick={() => onQuickFilter('INFO')}
        data-testid="metric-info"
      >
        <div className="ll-metric-header">
          <span className="ll-metric-icon ll-metric-icon--info">
            <Info size={18} aria-hidden="true" />
          </span>
          <span className="ll-metric-label">Info</span>
          {(counts.DEBUG > 0 || counts.UNKNOWN > 0) && (
            <span
              className="ll-metric-subpill ll-metric-subpill--debug"
              title={`Additional events: ${counts.DEBUG} DEBUG, ${counts.UNKNOWN} UNKNOWN`}
            >
              +{counts.DEBUG + counts.UNKNOWN} Other
            </span>
          )}
        </div>
        <div className="ll-metric-body">
          <span className="ll-metric-value" data-testid="metric-info-value">
            {counts.INFO.toLocaleString()}
          </span>
          <svg className="ll-sparkline" viewBox="0 0 76 28" fill="none" aria-hidden="true">
            <path
              d="M2 22L15 19L29 23L43 15L55 18L65 11L74 13"
              stroke="#00E5FF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>
    </section>
  );
}
