import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  FileText,
  Hash,
  Layers,
  Tag,
} from 'lucide-react';

export default function EventDetails({ selectedEvent }) {
  const [copyStatus, setCopyStatus] = useState('idle'); // 'idle' | 'copied' | 'failed'

  useEffect(() => {
    setCopyStatus('idle');
  }, [selectedEvent?.id]);

  const handleCopyMessage = async () => {
    if (!selectedEvent) {
      return;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(selectedEvent.message);
        setCopyStatus('copied');
      } else {
        // Fallback for restricted contexts without Clipboard API
        const textarea = document.createElement('textarea');
        textarea.value = selectedEvent.message;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const succeeded = document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopyStatus(succeeded ? 'copied' : 'failed');
      }
    } catch {
      setCopyStatus('failed');
    }

    setTimeout(() => {
      setCopyStatus('idle');
    }, 2400);
  };

  return (
    <aside
      className="ll-card ll-details-card"
      aria-label="Selected event details"
      data-testid="event-details"
    >
      <div className="ll-card-header">
        <FileText size={18} className="ll-icon-cyan" aria-hidden="true" />
        <h2 className="ll-section-title">Event Details</h2>
      </div>

      {!selectedEvent ? (
        <div className="ll-details-empty" data-testid="event-details-empty">
          <p>Select any row in the Log Explorer to inspect its full timestamp, service, severity, and untruncated message.</p>
        </div>
      ) : (
        <div className="ll-details-body">
          <div className="ll-detail-group">
            <div className="ll-detail-label">
              <Hash size={14} aria-hidden="true" />
              <span>Original Row</span>
            </div>
            <div className="ll-detail-value ll-mono" data-testid="detail-row-number">
              Row #{selectedEvent.rowNumber}
              {selectedEvent.csvLineNumber ? ` (CSV line ${selectedEvent.csvLineNumber})` : ''}
            </div>
          </div>

          <div className="ll-detail-group">
            <div className="ll-detail-label">
              <Calendar size={14} aria-hidden="true" />
              <span>Timestamp</span>
            </div>
            <div className="ll-detail-value ll-mono" data-testid="detail-timestamp">
              {selectedEvent.timestampValid ? (
                selectedEvent.timestamp
              ) : (
                <span className="ll-invalid-ts">
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>{selectedEvent.timestamp}</span>
                </span>
              )}
            </div>
          </div>

          <div className="ll-detail-group">
            <div className="ll-detail-label">
              <Layers size={14} aria-hidden="true" />
              <span>Source / Service</span>
            </div>
            <div className="ll-detail-value">
              <span className="ll-service-pill" data-testid="detail-service">
                {selectedEvent.service}
              </span>
            </div>
          </div>

          <div className="ll-detail-group">
            <div className="ll-detail-label">
              <Tag size={14} aria-hidden="true" />
              <span>Level</span>
            </div>
            <div className="ll-detail-value ll-detail-level-row">
              <span
                className={`ll-sev-badge ll-sev-badge--${selectedEvent.level.toLowerCase()}`}
                data-testid="detail-level"
              >
                {selectedEvent.level}
              </span>
              {selectedEvent.level === 'UNKNOWN' &&
                selectedEvent.rawLevel &&
                selectedEvent.rawLevel.toUpperCase() !== 'UNKNOWN' && (
                  <span className="ll-raw-level-note">
                    Raw value: {selectedEvent.rawLevel}
                  </span>
                )}
            </div>
          </div>

          <div className="ll-detail-group ll-detail-group--message">
            <div className="ll-detail-msg-header">
              <div className="ll-detail-label">
                <FileText size={14} aria-hidden="true" />
                <span>Message</span>
              </div>

              <button
                type="button"
                className="ll-copy-btn"
                onClick={handleCopyMessage}
                aria-label="Copy log message to clipboard"
                data-testid="copy-message-btn"
              >
                {copyStatus === 'copied' ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : copyStatus === 'failed' ? (
                  <span>Copy failed</span>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div
              className="ll-detail-message-box"
              data-testid="detail-message"
            >
              {selectedEvent.message}
            </div>

            <div className="ll-sr-only" aria-live="polite">
              {copyStatus === 'copied'
                ? 'Log message copied to clipboard.'
                : copyStatus === 'failed'
                ? 'Failed to copy log message to clipboard.'
                : ''}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
