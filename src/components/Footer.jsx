import React from 'react';
import { APP_VERSION } from '../utils/constants.js';

export default function Footer({ datasetMode, datasetLabel }) {
  let dotClass = 'll-status-dot--muted';
  let modeText = 'No dataset loaded';

  if (datasetMode === 'demo') {
    dotClass = 'll-status-dot--emerald';
    modeText = 'Synthetic demo data (fictional)';
  } else if (datasetMode === 'csv') {
    dotClass = 'll-status-dot--cyan';
    modeText = datasetLabel ? `Local CSV (${datasetLabel})` : 'Local CSV dataset';
  }

  return (
    <footer className="ll-footer" data-testid="app-footer">
      <div className="ll-footer-left">
        <span className={`ll-status-dot ${dotClass}`} aria-hidden="true" />
        <span data-testid="footer-dataset-mode">{modeText}</span>
        <span className="ll-footer-sep" aria-hidden="true">•</span>
        <span>Browser-only processing</span>
        <span className="ll-footer-sep" aria-hidden="true">•</span>
        <span>No data is sent to any server</span>
        <span className="ll-footer-sep" aria-hidden="true">•</span>
        <span>LogLens {APP_VERSION}</span>
      </div>

      <div className="ll-footer-shortcuts" aria-label="Keyboard shortcuts">
        <span className="ll-shortcut-title">Keyboard shortcuts:</span>
        <span className="ll-shortcut-item">
          <kbd>/</kbd> Search
        </span>
        <span className="ll-shortcut-item">
          <kbd>↑ ↓</kbd> Navigate
        </span>
        <span className="ll-shortcut-item">
          <kbd>Enter</kbd> View details
        </span>
        <span className="ll-shortcut-item">
          <kbd>Esc</kbd> Clear
        </span>
      </div>
    </footer>
  );
}
