import React from 'react';
import { Menu, Play, RotateCcw, X } from 'lucide-react';

export default function Header({
  datasetMode,
  onLoadDemo,
  onClearDataset,
  mobileNavOpen,
  onToggleMobileNav,
}) {
  return (
    <header className="ll-header">
      <div className="ll-header-left">
        <button
          type="button"
          className="ll-mobile-menu-btn"
          onClick={onToggleMobileNav}
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileNavOpen}
        >
          {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className="ll-brand" aria-label="LogLens Smart Log Analyzer">
          <svg
            className="ll-brand-icon"
            viewBox="0 0 36 28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 15H6.5L9.5 8L13.5 22L17.5 4L21.5 19L24.5 13H29"
              stroke="#FF4B55"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="13" r="2.2" fill="#FF4B55" />
          </svg>
          <span className="ll-brand-title">
            Log<span className="ll-brand-accent">Lens</span>
          </span>
          <span className="ll-brand-divider" aria-hidden="true" />
          <span className="ll-brand-subtitle">Smart Log Analyzer</span>
        </div>
      </div>

      <div className="ll-header-right">
        <div
          className="ll-privacy-pill"
          title="All log parsing and filtering runs locally in your browser memory"
        >
          <span className="ll-status-dot ll-status-dot--emerald" aria-hidden="true" />
          <span>LOCAL ANALYSIS • NO DATA UPLOADED</span>
        </div>

        {datasetMode !== 'empty' && (
          <button
            type="button"
            className="ll-btn ll-btn--ghost"
            onClick={onClearDataset}
            aria-label="Clear loaded dataset"
            title="Clear loaded records from browser memory"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}

        <button
          type="button"
          className="ll-btn ll-btn--demo"
          data-testid="load-demo-btn"
          onClick={onLoadDemo}
        >
          <Play size={15} aria-hidden="true" />
          <span>Load Demo Logs</span>
        </button>
      </div>
    </header>
  );
}
