import { SEVERITY_ORDER } from './constants.js';
import { detectRepeatedAuthFailures } from './incidentDetection.js';

/**
 * Calculates exact dataset metrics and severity distribution percentages.
 * Never hardcodes numbers; safely handles 0-record datasets.
 */
export function calculateLogMetrics(records = []) {
  const counts = {
    CRITICAL: 0,
    ERROR: 0,
    WARN: 0,
    INFO: 0,
    DEBUG: 0,
    UNKNOWN: 0,
  };

  let invalidTimestampCount = 0;

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    const lvl = counts[rec.level] !== undefined ? rec.level : 'UNKNOWN';
    counts[lvl] += 1;
    if (!rec.timestampValid) {
      invalidTimestampCount += 1;
    }
  }

  const total = records.length;
  const percentages = {};
  for (const level of SEVERITY_ORDER) {
    percentages[level] = total > 0 ? (counts[level] / total) * 100 : 0;
  }

  const distribution = SEVERITY_ORDER.map((level) => ({
    level,
    count: counts[level],
    percentage: percentages[level],
    formattedPercentage: total > 0 ? `${percentages[level].toFixed(1)}%` : '0.0%',
  }));

  const otherCount = counts.CRITICAL + counts.DEBUG + counts.UNKNOWN;

  return {
    total,
    counts,
    otherCount,
    invalidTimestampCount,
    percentages,
    distribution,
  };
}

/**
 * Filters records by severity and search query, and sorts deterministically.
 * Invalid timestamps are never silently coerced; they sort deterministically after valid timestamps.
 */
export function filterAndSortLogs(
  records = [],
  {
    searchQuery = '',
    severityFilter = 'ALL',
    sortField = 'timestamp',
    sortDirection = 'desc',
  } = {}
) {
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const activeSeverity = severityFilter ? severityFilter.toUpperCase() : 'ALL';

  const filtered = records.filter((record) => {
    if (activeSeverity !== 'ALL' && record.level !== activeSeverity) {
      return false;
    }

    if (trimmedQuery) {
      const msgMatch = record.message.toLowerCase().includes(trimmedQuery);
      const svcMatch = record.service.toLowerCase().includes(trimmedQuery);
      const lvlMatch = record.level.toLowerCase().includes(trimmedQuery);
      const tsMatch = record.timestamp.toLowerCase().includes(trimmedQuery);
      return msgMatch || svcMatch || lvlMatch || tsMatch;
    }

    return true;
  });

  const dirMultiplier = sortDirection === 'asc' ? 1 : -1;

  const sorted = [...filtered].sort((a, b) => {
    if (sortField === 'service') {
      const svcCmp = a.service.localeCompare(b.service) * dirMultiplier;
      if (svcCmp !== 0) {
        return svcCmp;
      }
    }

    // Deterministic timestamp comparison: valid timestamps come first, invalid always at the end
    if (a.timestampValid && !b.timestampValid) {
      return -1;
    }
    if (!a.timestampValid && b.timestampValid) {
      return 1;
    }
    if (a.timestampValid && b.timestampValid && a.timestampMs !== b.timestampMs) {
      return (a.timestampMs - b.timestampMs) * dirMultiplier;
    }

    // Deterministic tie-breaker using original rowNumber
    return a.rowNumber - b.rowNumber;
  });

  return sorted;
}

/**
 * Derives simple, evidence-backed diagnostic signals strictly from loaded records.
 * Does NOT fabricate security incidents or brute-force claims.
 */
export function deriveLatestSignals(records = [], options = {}) {
  if (!Array.isArray(records) || records.length === 0) {
    return [];
  }

  const signals = [];
  const criticalRecords = [];
  const errorRecords = [];
  const serviceErrorCounts = new Map();
  const messageErrorCounts = new Map();

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec.level === 'CRITICAL') {
      criticalRecords.push(rec);
    }
    if (rec.level === 'ERROR' || rec.level === 'CRITICAL') {
      errorRecords.push(rec);
      serviceErrorCounts.set(rec.service, (serviceErrorCounts.get(rec.service) || 0) + 1);
      const normalizedMsg = rec.message.trim();
      if (normalizedMsg) {
        messageErrorCounts.set(normalizedMsg, (messageErrorCounts.get(normalizedMsg) || 0) + 1);
      }
    }
  }

  // Signal 1: Recent CRITICAL or ERROR events
  if (criticalRecords.length > 0) {
    const sortedCriticals = filterAndSortLogs(criticalRecords, {
      sortField: 'timestamp',
      sortDirection: 'desc',
    });
    const latestCrit = sortedCriticals[0];
    signals.push({
      id: 'sig-critical',
      severity: 'CRITICAL',
      badge: 'Observed',
      title: `${criticalRecords.length} Critical Event${criticalRecords.length === 1 ? '' : 's'} Recorded`,
      detail: `Latest in ${latestCrit.service} at ${latestCrit.timestamp}`,
      filterLevel: 'CRITICAL',
      targetRecordId: latestCrit.id,
    });
  } else if (errorRecords.length > 0) {
    const sortedErrors = filterAndSortLogs(errorRecords, {
      sortField: 'timestamp',
      sortDirection: 'desc',
    });
    const latestErr = sortedErrors[0];
    signals.push({
      id: 'sig-recent-error',
      severity: 'ERROR',
      badge: 'Observed',
      title: `${errorRecords.length} Error Event${errorRecords.length === 1 ? '' : 's'} Recorded`,
      detail: `Most recent in ${latestErr.service} (${latestErr.timestamp})`,
      filterLevel: 'ERROR',
      targetRecordId: latestErr.id,
    });
  }

  // Signal 2 (when triggered): Rule-based repeated authentication failure candidate
  const authCandidates = Array.isArray(options.authFailureCandidates)
    ? options.authFailureCandidates
    : detectRepeatedAuthFailures(records);

  if (authCandidates.length > 0) {
    const latestCandidate = authCandidates[authCandidates.length - 1];
    const extraCount = authCandidates.length - 1;
    const extraNote = extraCount > 0 ? ` (+${extraCount} earlier candidate${extraCount === 1 ? '' : 's'})` : '';
    signals.push({
      id: 'sig-auth-failure-candidate',
      severity: 'WARN',
      badge: 'Candidate',
      title: `Repeated Auth Failures: ${latestCandidate.service}`,
      detail: `${latestCandidate.eventCount} failed attempts within ${latestCandidate.windowMinutes}m window${extraNote}. Investigation recommended.`,
      searchTerm: latestCandidate.service,
    });
  }

  // Signal 2: Service with the highest ERROR + CRITICAL volume
  if (serviceErrorCounts.size > 0) {
    let topService = '';
    let topCount = 0;
    for (const [svc, cnt] of serviceErrorCounts.entries()) {
      if (cnt > topCount || (cnt === topCount && svc < topService)) {
        topService = svc;
        topCount = cnt;
      }
    }
    const share = ((topCount / errorRecords.length) * 100).toFixed(0);
    signals.push({
      id: 'sig-top-service',
      severity: 'WARN',
      badge: 'Top Service',
      title: `Highest Error Volume: ${topService}`,
      detail: `${topCount} error/critical events (${share}% of all errors)`,
      searchTerm: topService,
    });
  }

  // Signal 3: Most frequent repeated error message
  if (messageErrorCounts.size > 0) {
    let topMessage = '';
    let topMsgCount = 0;
    for (const [msg, cnt] of messageErrorCounts.entries()) {
      if (cnt > topMsgCount) {
        topMessage = msg;
        topMsgCount = cnt;
      }
    }
    if (topMsgCount >= 2) {
      const preview = topMessage.length > 58 ? `${topMessage.slice(0, 58)}…` : topMessage;
      signals.push({
        id: 'sig-frequent-msg',
        severity: 'ERROR',
        badge: `${topMsgCount}× Repeated`,
        title: 'Most Frequent Error Message',
        detail: preview,
        searchTerm: topMessage.slice(0, 36),
      });
    }
  }

  // Fallback signal if dataset contains zero ERROR/CRITICAL events
  if (signals.length === 0) {
    const warnCount = records.filter((r) => r.level === 'WARN').length;
    signals.push({
      id: 'sig-clean',
      severity: warnCount > 0 ? 'WARN' : 'INFO',
      badge: 'Summary',
      title: 'No Error or Critical Events Found',
      detail:
        warnCount > 0
          ? `${warnCount} warning event${warnCount === 1 ? '' : 's'} present across ${records.length} records.`
          : `All ${records.length} loaded events are informational or debug records.`,
      filterLevel: warnCount > 0 ? 'WARN' : 'ALL',
    });
  }

  return signals.slice(0, 3);
}
