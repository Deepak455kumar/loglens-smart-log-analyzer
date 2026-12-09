import React from 'react';
import { SEVERITY_META } from '../utils/constants.js';

export default function SeverityDistribution({ metrics }) {
  const { total, distribution } = metrics;

  // Always show ERROR, WARN, INFO in legend, plus CRITICAL, DEBUG, UNKNOWN when > 0
  const legendItems = distribution.filter(
    (item) =>
      item.level === 'ERROR' ||
      item.level === 'WARN' ||
      item.level === 'INFO' ||
      item.count > 0
  );

  const activeSegments = distribution.filter((item) => item.count > 0);

  return (
    <section
      className="ll-card ll-distribution-card"
      aria-label="Severity distribution"
      data-testid="severity-distribution"
    >
      <div className="ll-distribution-header">
        <h2 className="ll-section-title">Severity Distribution</h2>
        <span className="ll-distribution-total">
          Total: <strong>{total.toLocaleString()}</strong>
        </span>
      </div>

      <div
        className="ll-stacked-bar"
        role="img"
        aria-label={
          total === 0
            ? 'No events loaded'
            : activeSegments
                .map((seg) => `${seg.level} ${seg.formattedPercentage} (${seg.count})`)
                .join(', ')
        }
      >
        {total === 0 ? (
          <div className="ll-stacked-bar-empty" />
        ) : (
          activeSegments.map((seg) => (
            <div
              key={seg.level}
              className={`ll-stacked-segment ll-stacked-segment--${seg.level.toLowerCase()}`}
              style={{
                width: `${Math.max(seg.percentage, 0.8)}%`,
                backgroundColor: SEVERITY_META[seg.level]?.color,
              }}
              title={`${seg.level}: ${seg.formattedPercentage} (${seg.count.toLocaleString()})`}
            />
          ))
        )}
      </div>

      <div className="ll-distribution-legend">
        {legendItems.map((item) => (
          <div key={item.level} className="ll-legend-item">
            <span
              className="ll-legend-swatch"
              style={{ backgroundColor: SEVERITY_META[item.level]?.color }}
              aria-hidden="true"
            />
            <span className="ll-legend-name">{item.level}</span>
            <span className="ll-legend-stats">
              {item.formattedPercentage} ({item.count.toLocaleString()})
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
