import { describe, expect, it } from 'vitest';
import {
  AUTH_FAILURE_INCIDENT_TYPE,
  AUTH_FAILURE_RULE_ID,
  AUTH_FAILURE_SUMMARY,
  detectRepeatedAuthFailures,
  isAuthenticationFailureMessage,
} from '../utils/incidentDetection.js';
import { parseCsvLogContent } from '../utils/logParser.js';
import { deriveLatestSignals } from '../utils/logAnalytics.js';

function buildCsvRecords(rows) {
  const csv = ['timestamp,level,service,message', ...rows].join('\n');
  const parsed = parseCsvLogContent(csv);
  if (!parsed.ok) {
    throw new Error(`Test CSV parse failed: ${parsed.error}`);
  }
  return parsed.records;
}

describe('LogLens v0.2 Phase 1 — Repeated Authentication Failure Detection Engine', () => {
  it('1. produces no candidate when fewer than 5 failures occur within the window', () => {
    const records = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:30Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:30Z,ERROR,auth-service,Login failed',
    ]);

    expect(detectRepeatedAuthFailures(records)).toEqual([]);
  });

  it('2. detects a candidate when exactly 5 failures occur within 5 minutes', () => {
    const records = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:30Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:30Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:02:00Z,ERROR,auth-service,Login failed',
    ]);

    const candidates = detectRepeatedAuthFailures(records);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      type: AUTH_FAILURE_INCIDENT_TYPE,
      service: 'auth-service',
      eventCount: 5,
      peakWindowCount: 5,
      windowMinutes: 5,
      threshold: 5,
      status: 'candidate',
      ruleId: AUTH_FAILURE_RULE_ID,
      startTimestamp: '2026-12-14T10:00:00.000Z',
      endTimestamp: '2026-12-14T10:02:00.000Z',
      durationSeconds: 120,
      summary: AUTH_FAILURE_SUMMARY,
    });
  });

  it('3. respects exact 5-minute threshold boundaries and ignores failures spread outside the window', () => {
    // 5 failures spaced 2 minutes apart (total span 8 minutes; max 3 in any 5-minute window)
    const spreadOut = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Authentication failed',
      '2026-12-14T10:02:00Z,ERROR,auth-service,Authentication failed',
      '2026-12-14T10:04:00Z,ERROR,auth-service,Authentication failed',
      '2026-12-14T10:06:00Z,ERROR,auth-service,Authentication failed',
      '2026-12-14T10:08:00Z,ERROR,auth-service,Authentication failed',
    ]);
    expect(detectRepeatedAuthFailures(spreadOut)).toEqual([]);

    // Exact boundary: 300,000 ms (5m 00.000s) inclusive -> triggers candidate
    const exactBoundary = buildCsvRecords([
      '2026-12-14T10:00:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:01:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:02:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:03:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:05:00.000Z,ERROR,auth-service,Invalid credentials',
    ]);
    expect(detectRepeatedAuthFailures(exactBoundary)).toHaveLength(1);

    // 1 millisecond past boundary: 300,001 ms -> does NOT trigger candidate
    const oneMsOverBoundary = buildCsvRecords([
      '2026-12-14T10:00:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:01:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:02:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:03:00.000Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:05:00.001Z,ERROR,auth-service,Invalid credentials',
    ]);
    expect(detectRepeatedAuthFailures(oneMsOverBoundary)).toEqual([]);
  });

  it('4. isolates grouping by service so different services never combine into a false candidate', () => {
    const splitAcrossServices = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:10Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:20Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:30Z,ERROR,customer-sso,Login failed',
      '2026-12-14T10:00:40Z,ERROR,customer-sso,Login failed',
      '2026-12-14T10:00:50Z,ERROR,customer-sso,Login failed',
    ]);
    expect(detectRepeatedAuthFailures(splitAcrossServices)).toEqual([]);

    const twoDistinctServiceBursts = buildCsvRecords([
      ...Array.from({ length: 5 }, (_, i) => `2026-12-14T10:01:0${i}Z,ERROR,portal-auth,Failed sign-in`),
      ...Array.from({ length: 5 }, (_, i) => `2026-12-14T10:00:0${i}Z,ERROR,admin-sso,Invalid password`),
    ]);
    const candidates = detectRepeatedAuthFailures(twoDistinctServiceBursts);
    expect(candidates).toHaveLength(2);
    expect(candidates.map((c) => c.service)).toEqual(['admin-sso', 'portal-auth']);
  });

  it('5. ignores successful login events, non-error severities, and negated failure counters', () => {
    const nonFailures = buildCsvRecords([
      '2026-12-14T10:00:01Z,INFO,auth-service,User login succeeded',
      '2026-12-14T10:00:02Z,INFO,auth-service,Authentication successful',
      '2026-12-14T10:00:03Z,INFO,auth-service,Login failed audit counter initialized',
      '2026-12-14T10:00:04Z,WARN,auth-service,Login failed warning retry',
      '2026-12-14T10:00:05Z,DEBUG,auth-service,Invalid password validator loaded',
      '2026-12-14T10:00:06Z,ERROR,auth-service,Session summary: 0 failed login attempts',
      '2026-12-14T10:00:07Z,ERROR,auth-service,No authentication failures detected in window',
      '2026-12-14T10:00:08Z,ERROR,auth-service,Cleared failed login counter after recovery',
      '2026-12-14T10:00:09Z,ERROR,auth-service,Login succeeded with post-login profile fetch error',
      '2026-12-14T10:00:10Z,ERROR,auth-service,Authentication completed',
    ]);

    expect(detectRepeatedAuthFailures(nonFailures)).toEqual([]);
  });

  it('6. ignores unrelated error messages while recognizing supported authentication failure patterns', () => {
    expect(isAuthenticationFailureMessage('Login failed')).toBe(true);
    expect(isAuthenticationFailureMessage('Failed login attempt from synthetic client')).toBe(true);
    expect(isAuthenticationFailureMessage('Authentication failed for account')).toBe(true);
    expect(isAuthenticationFailureMessage('Invalid password supplied')).toBe(true);
    expect(isAuthenticationFailureMessage('Invalid credentials')).toBe(true);
    expect(isAuthenticationFailureMessage('Failed sign-in on tenant portal')).toBe(true);
    expect(isAuthenticationFailureMessage('Sign-in failed')).toBe(true);

    const unrelatedErrors = buildCsvRecords([
      '2026-12-14T10:00:01Z,ERROR,auth-service,HTTP 500: Internal Server Error',
      '2026-12-14T10:00:02Z,ERROR,auth-service,Database connection pool exhausted',
      '2026-12-14T10:00:03Z,ERROR,auth-service,JWKS key rotation fetch timed out after 3000 ms',
      '2026-12-14T10:00:04Z,ERROR,auth-service,Failed to load login page CSS asset',
      '2026-12-14T10:00:05Z,ERROR,auth-service,Invalid payload schema on /api/v1/profile',
      '2026-12-14T10:00:06Z,ERROR,auth-service,Webhook signature verification failed',
      '2026-12-14T10:00:07Z,CRITICAL,auth-service,Primary Redis node unreachable',
    ]);

    expect(detectRepeatedAuthFailures(unrelatedErrors)).toEqual([]);
  });

  it('7. produces identical deterministic results for out-of-order and identical-timestamp records', () => {
    const orderedRows = [
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:45Z,ERROR,auth-service,Invalid password',
      '2026-12-14T10:00:45Z,ERROR,auth-service,Invalid credentials',
      '2026-12-14T10:02:10Z,CRITICAL,auth-service,Authentication failed',
      '2026-12-14T10:03:55Z,ERROR,auth-service,Failed login attempt',
    ];
    const shuffledRows = [
      orderedRows[3],
      orderedRows[0],
      orderedRows[4],
      orderedRows[2],
      orderedRows[1],
    ];

    const expected = detectRepeatedAuthFailures(buildCsvRecords(orderedRows));
    const actual = detectRepeatedAuthFailures(buildCsvRecords(shuffledRows));

    expect(actual).toEqual(expected);
    expect(actual).toHaveLength(1);
    expect(actual[0].startTimestamp).toBe('2026-12-14T10:00:00.000Z');
    expect(actual[0].endTimestamp).toBe('2026-12-14T10:03:55.000Z');
  });

  it('8. safely excludes invalid timestamps without throwing or corrupting valid windows', () => {
    const mixedInvalidAndFourValid = buildCsvRecords([
      'not-a-valid-date,ERROR,auth-service,Login failed',
      '2026-02-31T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:20Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:40Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:00Z,ERROR,auth-service,Login failed',
    ]);
    // Only 4 valid timestamps -> must not produce a candidate
    expect(detectRepeatedAuthFailures(mixedInvalidAndFourValid)).toEqual([]);

    // Adding a 5th valid timestamp produces 1 accurate candidate ignoring the invalid rows
    const withFifthValid = [
      ...mixedInvalidAndFourValid,
      ...buildCsvRecords(['2026-12-14T10:01:20Z,ERROR,auth-service,Login failed']),
    ];
    const candidates = detectRepeatedAuthFailures(withFifthValid);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].eventCount).toBe(5);
  });

  it('9. consolidates overlapping burst windows into one candidate while keeping distinct bursts separate', () => {
    // 8 failures within 2m20s -> overlapping 5-event windows must merge into 1 candidate
    const singleExtendedBurst = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:20Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:40Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:20Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:40Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:02:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:02:20Z,ERROR,auth-service,Login failed',
    ]);

    const merged = detectRepeatedAuthFailures(singleExtendedBurst);
    expect(merged).toHaveLength(1);
    expect(merged[0].eventCount).toBe(8);
    expect(merged[0].peakWindowCount).toBe(8);

    // Sustained 10-minute wave (1 failure/min -> sliding 5m windows overlap) + separate wave 25m later
    const twoWaves = buildCsvRecords([
      ...Array.from(
        { length: 10 },
        (_, idx) => `2026-12-14T10:0${idx}:00Z,ERROR,auth-service,Failed login attempt`
      ),
      ...Array.from(
        { length: 5 },
        (_, idx) => `2026-12-14T10:35:0${idx}Z,ERROR,auth-service,Failed login attempt`
      ),
    ]);

    const waveCandidates = detectRepeatedAuthFailures(twoWaves);
    expect(waveCandidates).toHaveLength(2);
    expect(waveCandidates[0].eventCount).toBe(10);
    expect(waveCandidates[0].peakWindowCount).toBe(6);
    expect(waveCandidates[1].eventCount).toBe(5);
    expect(waveCandidates[1].startTimestamp).toBe('2026-12-14T10:35:00.000Z');
  });

  it('10. returns an empty array safely for empty or malformed record inputs', () => {
    expect(detectRepeatedAuthFailures([])).toEqual([]);
    expect(detectRepeatedAuthFailures()).toEqual([]);
    expect(detectRepeatedAuthFailures(null)).toEqual([]);
    expect(detectRepeatedAuthFailures([null, undefined, {}, { service: 'auth-service' }])).toEqual(
      []
    );
  });

  it('11. supports custom minFailures and windowMinutes options and validates invalid thresholds', () => {
    const records = buildCsvRecords([
      '2026-12-14T10:00:00Z,ERROR,auth-service,Invalid password',
      '2026-12-14T10:00:40Z,ERROR,auth-service,Invalid password',
      '2026-12-14T10:01:20Z,ERROR,auth-service,Invalid password',
    ]);

    expect(detectRepeatedAuthFailures(records)).toEqual([]);

    const customCandidates = detectRepeatedAuthFailures(records, {
      minFailures: 3,
      windowMinutes: 2,
    });
    expect(customCandidates).toHaveLength(1);
    expect(customCandidates[0].eventCount).toBe(3);
    expect(customCandidates[0].windowMinutes).toBe(2);
    expect(customCandidates[0].threshold).toBe(3);

    expect(() => detectRepeatedAuthFailures(records, { minFailures: 0 })).toThrow(RangeError);
    expect(() => detectRepeatedAuthFailures(records, { windowMinutes: -5 })).toThrow(RangeError);
  });

  it('12. does not mutate the input array or individual record objects', () => {
    const records = buildCsvRecords([
      '2026-12-14T10:02:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:00Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:30Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:00:30Z,ERROR,auth-service,Login failed',
      '2026-12-14T10:01:00Z,ERROR,auth-service,Login failed',
    ]);

    const snapshot = JSON.stringify(records);
    records.forEach((rec) => Object.freeze(rec));
    Object.freeze(records);

    const candidates = detectRepeatedAuthFailures(records);
    expect(candidates).toHaveLength(1);
    expect(JSON.stringify(records)).toBe(snapshot);
  });

  it('handles identical timestamps, ISO timezone offsets, privacy non-extraction, and signal integration', () => {
    // Mixed explicit timezone offsets (+05:30 vs Z) representing identical/adjacent UTC instants
    const mixedOffsets = [
      {
        timestamp: '2026-12-14T15:30:00+05:30', // 10:00:00Z
        level: 'ERROR',
        service: 'auth-service',
        message: "Invalid password 'SyntheticSecretValue!99' for demo.user@example.test from 198.51.100.25",
      },
      {
        timestamp: '2026-12-14T10:00:00Z',
        level: 'ERROR',
        service: 'auth-service',
        message: "Login failed for demo.user@example.test",
      },
      {
        timestamp: '2026-12-14T10:00:00Z',
        level: 'ERROR',
        service: 'auth-service',
        message: 'Failed sign-in',
      },
      {
        timestamp: '2026-12-14T05:01:00-05:00', // 10:01:00Z
        level: 'ERROR',
        service: 'auth-service',
        message: 'Invalid credentials',
      },
      {
        timestamp: '2026-12-14T10:01:30Z',
        level: 'ERROR',
        service: 'auth-service',
        message: 'Authentication failed',
      },
    ];

    const candidates = detectRepeatedAuthFailures(mixedOffsets);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].startTimestamp).toBe('2026-12-14T10:00:00.000Z');
    expect(candidates[0].endTimestamp).toBe('2026-12-14T10:01:30.000Z');

    // Privacy check: no passwords, user emails, IPs, or brute-force accusations leaked in output
    const serialized = JSON.stringify(candidates);
    expect(serialized).not.toContain('SyntheticSecretValue!99');
    expect(serialized).not.toContain('demo.user@example.test');
    expect(serialized).not.toContain('198.51.100.25');
    expect(serialized.toLowerCase()).not.toContain('brute-force');

    // Pipeline integration check with deriveLatestSignals
    const normalizedForSignals = buildCsvRecords(
      Array.from(
        { length: 5 },
        (_, i) => `2026-12-14T10:00:0${i}Z,ERROR,auth-service,Authentication failed`
      )
    );
    const signals = deriveLatestSignals(normalizedForSignals);
    const authSignal = signals.find((s) => s.id === 'sig-auth-failure-candidate');
    expect(authSignal).toBeDefined();
    expect(authSignal.badge).toBe('Candidate');
    expect(authSignal.detail).toContain('Investigation recommended');
  });

  it('processes 50,000 normalized log records cleanly within interactive browser latency bounds', () => {
    const baseMs = Date.UTC(2026, 11, 14, 8, 0, 0);
    const largeDataset = new Array(50000);

    for (let i = 0; i < 50000; i += 1) {
      const tsMs = baseMs + i * 1000;
      const isBurstEvent = i >= 25000 && i < 25007; // 7 auth failures in 7 seconds
      largeDataset[i] = {
        id: `perf-${i + 1}`,
        rowNumber: i + 1,
        timestamp: '2026-12-14 08:00:00.000',
        timestampValid: true,
        timestampMs: tsMs,
        level: isBurstEvent ? 'ERROR' : i % 10 === 0 ? 'ERROR' : 'INFO',
        service: isBurstEvent ? 'auth-service' : i % 2 === 0 ? 'api-gateway' : 'order-service',
        message: isBurstEvent
          ? 'Authentication failed for synthetic session'
          : i % 10 === 0
          ? 'HTTP 500: Upstream service timeout'
          : 'HTTP 200 GET /api/v1/healthz completed in 3 ms',
      };
    }

    const t0 = performance.now();
    const candidates = detectRepeatedAuthFailures(largeDataset);
    const elapsedMs = performance.now() - t0;

    expect(candidates).toHaveLength(1);
    expect(candidates[0].service).toBe('auth-service');
    expect(candidates[0].eventCount).toBe(7);
    expect(elapsedMs).toBeLessThan(300);
  });
});
