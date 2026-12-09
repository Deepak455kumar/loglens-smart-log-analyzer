import { describe, expect, it } from 'vitest';
import {
  normalizeSeverity,
  parseCsvLogContent,
  parseTimestamp,
  validateCsvFileMeta,
} from '../utils/logParser.js';
import {
  calculateLogMetrics,
  deriveLatestSignals,
  filterAndSortLogs,
} from '../utils/logAnalytics.js';
import { sanitizeCsvExportCell } from '../utils/constants.js';
import { DEMO_RECORD_COUNT, generateSyntheticDemoLogs } from '../data/demoLogs.js';

describe('LogLens CSV Parser & Validation', () => {
  it('1. parses valid UTF-8 CSV including quoted commas, escaped quotes, BOM, and multiline messages', () => {
    const csv =
      '\uFEFFTIMESTAMP,Level,Service,Message\r\n' +
      '2026-12-09T10:24:31Z,ERROR,auth-service,"Login failed for ""demo@example.test"", reason: invalid_token"\r\n' +
      '2026-12-09T10:24:32Z,INFO,worker-service,"Multiline job summary:\nLine 2 completed"\r\n';

    const result = parseCsvLogContent(csv);
    expect(result.ok).toBe(true);
    expect(result.error).toBeNull();
    expect(result.malformedRows).toHaveLength(0);
    expect(result.records).toHaveLength(2);

    expect(result.records[0].level).toBe('ERROR');
    expect(result.records[0].service).toBe('auth-service');
    expect(result.records[0].message).toBe(
      'Login failed for "demo@example.test", reason: invalid_token'
    );
    expect(result.records[1].message).toContain('Multiline job summary:\nLine 2 completed');
  });

  it('isolates malformed CSV rows without silently corrupting valid records', () => {
    const csv = [
      'timestamp,level,service,message',
      '2026-12-09T10:00:01Z,INFO,api-gateway,Healthy request',
      '2026-12-09T10:00:02Z,ERROR,only-three-columns',
      '2026-12-09T10:00:03Z,WARN,api-gateway,unquoted,extra,comma',
      '2026-12-09T10:00:04Z,WARN,cache-service,High cache miss ratio',
    ].join('\n');

    const result = parseCsvLogContent(csv);
    expect(result.ok).toBe(true);
    expect(result.records).toHaveLength(2);
    expect(result.malformedRows).toHaveLength(2);
    expect(result.malformedRows[0].csvLineNumber).toBe(3);
    expect(result.malformedRows[1].csvLineNumber).toBe(4);
  });

  it('2. rejects CSV files missing required columns with clear column names', () => {
    const csv = 'timestamp,severity,message\n2026-12-09T10:00:00Z,ERROR,Something broke';
    const result = parseCsvLogContent(csv);

    expect(result.ok).toBe(false);
    expect(result.records).toHaveLength(0);
    expect(result.error).toContain('level');
    expect(result.error).toContain('service');
  });

  it('3. rejects empty files, header-only CSVs, non-CSV formats, and oversized files', () => {
    expect(parseCsvLogContent('').ok).toBe(false);
    expect(parseCsvLogContent('   \n  ').ok).toBe(false);

    const headerOnly = parseCsvLogContent('timestamp,level,service,message\n   \n');
    expect(headerOnly.ok).toBe(false);
    expect(headerOnly.error).toMatch(/no valid log records/i);

    expect(validateCsvFileMeta({ name: 'logs.jsonl', size: 120 }).valid).toBe(false);
    expect(validateCsvFileMeta({ name: 'empty.csv', size: 0 }).valid).toBe(false);
    expect(validateCsvFileMeta({ name: 'huge.csv', size: 25 * 1024 * 1024 }).valid).toBe(false);
    expect(validateCsvFileMeta({ name: 'valid.csv', size: 2048 }).valid).toBe(true);
  });

  it('4. detects invalid timestamps explicitly instead of silently misinterpreting them', () => {
    expect(parseTimestamp('').valid).toBe(false);
    expect(parseTimestamp('not-a-timestamp').valid).toBe(false);
    expect(parseTimestamp('12345').valid).toBe(false);
    // Calendar rollover check: Feb 31 does not exist
    expect(parseTimestamp('2026-02-31T10:00:00Z').valid).toBe(false);

    const validIso = parseTimestamp('2026-12-09T10:24:31.412Z');
    expect(validIso.valid).toBe(true);
    expect(validIso.display).toBe('2026-12-09 10:24:31.412');
  });

  it('5. normalizes standard severities and preserves unknown severities explicitly as UNKNOWN', () => {
    expect(normalizeSeverity('error')).toBe('ERROR');
    expect(normalizeSeverity('ERR')).toBe('ERROR');
    expect(normalizeSeverity('warning')).toBe('WARN');
    expect(normalizeSeverity('WARN')).toBe('WARN');
    expect(normalizeSeverity(' info ')).toBe('INFO');
    expect(normalizeSeverity('debug')).toBe('DEBUG');
    expect(normalizeSeverity('CRITICAL')).toBe('CRITICAL');
    expect(normalizeSeverity('FATAL')).toBe('CRITICAL');
    expect(normalizeSeverity('TRACE')).toBe('UNKNOWN');
    expect(normalizeSeverity('')).toBe('UNKNOWN');
  });
});

describe('LogLens Metrics, Filtering, Sorting & Synthetic Data', () => {
  const sampleCsv = [
    'timestamp,level,service,message',
    '2026-12-09T10:00:02Z,ERROR,auth-service,Token validation failed',
    '2026-12-09T10:00:05Z,CRITICAL,db-cluster,Primary replica unreachable',
    '2026-12-09T10:00:01Z,INFO,user-service,Session started',
    'invalid-date-value,WARN,api-gateway,Latency threshold exceeded',
    '2026-12-09T10:00:02Z,DEBUG,cache-service,Cache lookup hit',
    '2026-12-09T10:00:04Z,TRACE_CUSTOM,scheduler,Custom trace checkpoint',
  ].join('\n');

  const parsedRecords = parseCsvLogContent(sampleCsv).records;

  it('6. computes exact event counts across all severity buckets', () => {
    const metrics = calculateLogMetrics(parsedRecords);
    expect(metrics.total).toBe(6);
    expect(metrics.counts.CRITICAL).toBe(1);
    expect(metrics.counts.ERROR).toBe(1);
    expect(metrics.counts.WARN).toBe(1);
    expect(metrics.counts.INFO).toBe(1);
    expect(metrics.counts.DEBUG).toBe(1);
    expect(metrics.counts.UNKNOWN).toBe(1);
    expect(metrics.invalidTimestampCount).toBe(1);
  });

  it('7. calculates accurate severity percentages and handles zero-event datasets safely', () => {
    const emptyMetrics = calculateLogMetrics([]);
    expect(emptyMetrics.total).toBe(0);
    expect(emptyMetrics.percentages.ERROR).toBe(0);
    expect(emptyMetrics.distribution.every((d) => d.formattedPercentage === '0.0%')).toBe(true);

    const fourRecords = parsedRecords.slice(0, 4); // ERROR, CRITICAL, INFO, WARN
    const metrics = calculateLogMetrics(fourRecords);
    expect(metrics.percentages.ERROR).toBeCloseTo(25.0, 4);
    expect(metrics.percentages.WARN).toBeCloseTo(25.0, 4);
    expect(metrics.percentages.INFO).toBeCloseTo(25.0, 4);
    expect(metrics.percentages.CRITICAL).toBeCloseTo(25.0, 4);
  });

  it('8. filters records accurately by case-insensitive search query', () => {
    const byMessage = filterAndSortLogs(parsedRecords, { searchQuery: 'REPLICA' });
    expect(byMessage).toHaveLength(1);
    expect(byMessage[0].service).toBe('db-cluster');

    const byService = filterAndSortLogs(parsedRecords, { searchQuery: 'cache-service' });
    expect(byService).toHaveLength(1);
    expect(byService[0].level).toBe('DEBUG');
  });

  it('9. filters records by severity and combined search + severity criteria', () => {
    const onlyUnknown = filterAndSortLogs(parsedRecords, { severityFilter: 'UNKNOWN' });
    expect(onlyUnknown).toHaveLength(1);
    expect(onlyUnknown[0].rawLevel).toBe('TRACE_CUSTOM');

    const warnGateway = filterAndSortLogs(parsedRecords, {
      severityFilter: 'WARN',
      searchQuery: 'latency',
    });
    expect(warnGateway).toHaveLength(1);
    expect(warnGateway[0].service).toBe('api-gateway');
  });

  it('10. sorts deterministically by timestamp with tie-breaking and places invalid timestamps last', () => {
    const desc = filterAndSortLogs(parsedRecords, {
      sortField: 'timestamp',
      sortDirection: 'desc',
    });
    expect(desc.map((r) => r.rowNumber)).toEqual([2, 6, 1, 5, 3, 4]);
    expect(desc[desc.length - 1].timestampValid).toBe(false);

    const asc = filterAndSortLogs(parsedRecords, {
      sortField: 'timestamp',
      sortDirection: 'asc',
    });
    // Row 1 and Row 5 share 10:00:02Z -> tie broken deterministically by rowNumber (1 then 5)
    // Row 4 has invalid timestamp -> remains last
    expect(asc.map((r) => r.rowNumber)).toEqual([3, 1, 5, 6, 2, 4]);
    expect(asc[asc.length - 1].timestampValid).toBe(false);
  });

  it('generates reproducible synthetic demo data with 2,360 records and evidence-backed signals', () => {
    const runA = generateSyntheticDemoLogs();
    const runB = generateSyntheticDemoLogs();
    expect(runA).toHaveLength(DEMO_RECORD_COUNT);
    expect(runA).toEqual(runB);

    const metrics = calculateLogMetrics(runA);
    expect(metrics.counts.CRITICAL).toBeGreaterThan(0);
    expect(metrics.counts.ERROR).toBeGreaterThan(0);
    expect(metrics.counts.WARN).toBeGreaterThan(0);
    expect(metrics.counts.INFO).toBeGreaterThan(0);
    expect(metrics.counts.DEBUG).toBeGreaterThan(0);

    const signals = deriveLatestSignals(runA);
    expect(signals.length).toBeGreaterThan(0);
  });

  it('neutralizes CSV formula injection payloads for export safety', () => {
    expect(sanitizeCsvExportCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvExportCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvExportCell('-10+20')).toBe("'-10+20");
    expect(sanitizeCsvExportCell('@IMPORTXML()')).toBe("'@IMPORTXML()");
    expect(sanitizeCsvExportCell('Normal log text')).toBe('Normal log text');
  });
});
