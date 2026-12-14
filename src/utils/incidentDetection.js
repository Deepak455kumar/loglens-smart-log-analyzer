import { normalizeSeverity, parseTimestamp } from './logParser.js';

export const AUTH_FAILURE_RULE_ID = 'AUTH_FAILURE_BURST';
export const AUTH_FAILURE_INCIDENT_TYPE = 'repeated-authentication-failures';
export const AUTH_FAILURE_SUMMARY =
  'Repeated authentication failures detected. Investigation recommended.';

export const DEFAULT_AUTH_FAILURE_OPTIONS = Object.freeze({
  minFailures: 5,
  windowMinutes: 5,
  allowedLevels: Object.freeze(['ERROR', 'CRITICAL']),
});

/**
 * Excludes negated counts, counter resets, and explicit success messages
 * (e.g., "0 failed login attempts", "No authentication failures", "Login succeeded").
 */
const EXCLUDED_AUTH_MESSAGE_PATTERN =
  /\b(?:0|zero|no)\s+(?:failed\s+(?:log-?in|logon|sign-?in|sign\s+in|authentication)|(?:authentication|auth|log-?in|logon|sign-?in|sign\s+in)\s+failures?)\b|\b(?:reset|cleared)\s+failed\s+(?:log-?in|logon|sign-?in|sign\s+in|authentication)\b|\b(?:log-?in|logon|sign-?in|sign\s+in|authentication)\s+(?:succeeded|successful|ok|completed)\b/i;

/**
 * Conservative, word-boundary-anchored patterns for authentication failure messages.
 * Intentionally avoids extracting usernames, passwords, IPs, or tokens.
 */
const AUTH_FAILURE_PATTERNS = [
  // "Login failed", "Log-in failed", "Logon failed", "Sign-in failed", "Signin failed", "Sign in failed"
  /\b(?:log-?in|logon|sign-?in|sign\s+in)\s+(?:failed|failure)\b/i,
  // "Failed login", "Failed login attempt", "Failed sign-in", "Failed sign-in attempt"
  /\bfailed\s+(?:log-?in|logon|sign-?in|sign\s+in)(?:\s+attempts?)?\b/i,
  // "Authentication failed", "Auth failed", "Authentication failure", "Failed authentication"
  /\b(?:authentication|auth)\s+(?:failed|failure)\b/i,
  /\bfailed\s+authentication(?:\s+attempts?)?\b/i,
  // "Invalid password", "Incorrect password", "Wrong password"
  /\b(?:invalid|incorrect|wrong)\s+password\b/i,
  // "Invalid credentials", "Incorrect credentials", "Bad credentials"
  /\b(?:invalid|incorrect|bad)\s+credentials\b/i,
];

/**
 * Conservatively tests whether a log message text indicates a failed authentication event.
 * Never extracts or stores credentials or user identifiers.
 */
export function isAuthenticationFailureMessage(message) {
  if (typeof message !== 'string') {
    return false;
  }
  const trimmed = message.trim();
  if (!trimmed) {
    return false;
  }
  if (EXCLUDED_AUTH_MESSAGE_PATTERN.test(trimmed)) {
    return false;
  }
  for (let i = 0; i < AUTH_FAILURE_PATTERNS.length; i += 1) {
    if (AUTH_FAILURE_PATTERNS[i].test(trimmed)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a record's epoch milliseconds without re-parsing pre-validated LogLens records,
 * and caches raw timestamp strings so identical strings are parsed at most once per run.
 */
function resolveRecordTimestampMs(record, rawTimestampCache) {
  if (record.timestampValid === false) {
    return null;
  }
  if (
    record.timestampValid === true &&
    typeof record.timestampMs === 'number' &&
    Number.isFinite(record.timestampMs)
  ) {
    return record.timestampMs;
  }

  const rawValue =
    typeof record.rawTimestamp === 'string' && record.rawTimestamp.trim() !== ''
      ? record.rawTimestamp
      : record.timestamp;

  if (typeof rawValue !== 'string') {
    return null;
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }

  let cached = rawTimestampCache.get(trimmed);
  if (cached === undefined) {
    const parsed = parseTimestamp(trimmed);
    cached = parsed.valid && Number.isFinite(parsed.epochMs) ? parsed.epochMs : null;
    rawTimestampCache.set(trimmed, cached);
  }
  return cached;
}

function validateDetectionOptions(options = {}) {
  const minFailures = options.minFailures ?? DEFAULT_AUTH_FAILURE_OPTIONS.minFailures;
  const windowMinutes = options.windowMinutes ?? DEFAULT_AUTH_FAILURE_OPTIONS.windowMinutes;
  const allowedLevelsInput = options.allowedLevels ?? DEFAULT_AUTH_FAILURE_OPTIONS.allowedLevels;

  if (typeof minFailures !== 'number' || !Number.isFinite(minFailures) || minFailures < 1) {
    throw new RangeError('minFailures must be a finite number greater than or equal to 1.');
  }
  if (typeof windowMinutes !== 'number' || !Number.isFinite(windowMinutes) || windowMinutes <= 0) {
    throw new RangeError('windowMinutes must be a finite number greater than 0.');
  }

  const allowedLevelSet = new Set(
    Array.isArray(allowedLevelsInput)
      ? allowedLevelsInput.map((lvl) => String(lvl).trim().toUpperCase())
      : DEFAULT_AUTH_FAILURE_OPTIONS.allowedLevels
  );

  return {
    minFailures: Math.ceil(minFailures),
    windowMinutes,
    windowMs: windowMinutes * 60 * 1000,
    allowedLevelSet,
  };
}

function compareFailureEntries(a, b) {
  if (a.timestampMs !== b.timestampMs) {
    return a.timestampMs - b.timestampMs;
  }
  if (a.hasRowNumber && b.hasRowNumber && a.rowNumber !== b.rowNumber) {
    return a.rowNumber - b.rowNumber;
  }
  if (a.recordId !== b.recordId) {
    return a.recordId < b.recordId ? -1 : 1;
  }
  return a.inputIndex - b.inputIndex;
}

function buildCandidateObject({
  service,
  entries,
  episodeLeft,
  episodeRight,
  peakWindowCount,
  windowMinutes,
  minFailures,
  sequenceNumber,
}) {
  const firstEntry = entries[episodeLeft];
  const lastEntry = entries[episodeRight];
  const eventCount = episodeRight - episodeLeft + 1;
  const startTimestampMs = firstEntry.timestampMs;
  const endTimestampMs = lastEntry.timestampMs;

  return {
    id: `auth-failure-burst-${service}-${sequenceNumber}`,
    type: AUTH_FAILURE_INCIDENT_TYPE,
    ruleId: AUTH_FAILURE_RULE_ID,
    status: 'candidate',
    service,
    eventCount,
    peakWindowCount,
    windowMinutes,
    threshold: minFailures,
    startTimestamp: new Date(startTimestampMs).toISOString(),
    endTimestamp: new Date(endTimestampMs).toISOString(),
    startTimestampMs,
    endTimestampMs,
    durationSeconds: Number(((endTimestampMs - startTimestampMs) / 1000).toFixed(3)),
    summary: AUTH_FAILURE_SUMMARY,
  };
}

/**
 * Detects rule-based repeated authentication failure candidates grouped by service
 * within a configurable sliding time window.
 *
 * - Pure function: never mutates input array or record objects.
 * - Privacy-safe: never extracts or stores usernames, passwords, IPs, or raw log messages.
 * - Efficient O(N + K log K) execution suitable for 50,000+ record datasets.
 */
export function detectRepeatedAuthFailures(records = [], options = {}) {
  if (!Array.isArray(records) || records.length === 0) {
    validateDetectionOptions(options);
    return [];
  }

  const { minFailures, windowMinutes, windowMs, allowedLevelSet } =
    validateDetectionOptions(options);

  const failuresByService = new Map();
  const rawTimestampCache = new Map();

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (!rec || typeof rec !== 'object') {
      continue;
    }

    const rawService = typeof rec.service === 'string' ? rec.service.trim() : '';
    if (!rawService) {
      continue;
    }

    const normalizedLevel =
      typeof rec.level === 'string' && allowedLevelSet.has(rec.level)
        ? rec.level
        : normalizeSeverity(rec.level);

    if (!allowedLevelSet.has(normalizedLevel)) {
      continue;
    }

    if (!isAuthenticationFailureMessage(rec.message)) {
      continue;
    }

    const timestampMs = resolveRecordTimestampMs(rec, rawTimestampCache);
    if (timestampMs === null) {
      continue;
    }

    let bucket = failuresByService.get(rawService);
    if (!bucket) {
      bucket = [];
      failuresByService.set(rawService, bucket);
    }

    const hasRowNumber = typeof rec.rowNumber === 'number' && Number.isFinite(rec.rowNumber);
    bucket.push({
      timestampMs,
      hasRowNumber,
      rowNumber: hasRowNumber ? rec.rowNumber : 0,
      recordId: typeof rec.id === 'string' ? rec.id : '',
      inputIndex: i,
    });
  }

  const candidates = [];

  for (const [service, entries] of failuresByService.entries()) {
    if (entries.length < minFailures) {
      continue;
    }

    entries.sort(compareFailureEntries);

    let right = 0;
    let activeLeft = -1;
    let activeRight = -1;
    let activePeakCount = 0;
    let serviceSequence = 0;

    for (let left = 0; left < entries.length; left += 1) {
      if (right < left) {
        right = left;
      }

      while (
        right + 1 < entries.length &&
        entries[right + 1].timestampMs - entries[left].timestampMs <= windowMs
      ) {
        right += 1;
      }

      const windowCount = right - left + 1;
      if (windowCount < minFailures) {
        continue;
      }

      if (activeLeft === -1) {
        activeLeft = left;
        activeRight = right;
        activePeakCount = windowCount;
      } else if (
        left <= activeRight ||
        entries[left].timestampMs <= entries[activeRight].timestampMs
      ) {
        // Overlapping or timestamp-contiguous qualifying window: merge into single candidate
        if (right > activeRight) {
          activeRight = right;
        }
        if (windowCount > activePeakCount) {
          activePeakCount = windowCount;
        }
      } else {
        serviceSequence += 1;
        candidates.push(
          buildCandidateObject({
            service,
            entries,
            episodeLeft: activeLeft,
            episodeRight: activeRight,
            peakWindowCount: activePeakCount,
            windowMinutes,
            minFailures,
            sequenceNumber: serviceSequence,
          })
        );

        activeLeft = left;
        activeRight = right;
        activePeakCount = windowCount;
      }
    }

    if (activeLeft !== -1) {
      serviceSequence += 1;
      candidates.push(
        buildCandidateObject({
          service,
          entries,
          episodeLeft: activeLeft,
          episodeRight: activeRight,
          peakWindowCount: activePeakCount,
          windowMinutes,
          minFailures,
          sequenceNumber: serviceSequence,
        })
      );
    }
  }

  // Deterministic global ordering across services
  candidates.sort((a, b) => {
    if (a.startTimestampMs !== b.startTimestampMs) {
      return a.startTimestampMs - b.startTimestampMs;
    }
    if (a.endTimestampMs !== b.endTimestampMs) {
      return a.endTimestampMs - b.endTimestampMs;
    }
    return a.service.localeCompare(b.service);
  });

  return candidates;
}
