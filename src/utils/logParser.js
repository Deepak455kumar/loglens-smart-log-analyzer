import Papa from 'papaparse';
import {
  MAX_CSV_BYTES,
  MAX_FIELD_LENGTH,
  MAX_LOG_RECORDS,
  REQUIRED_CSV_COLUMNS,
} from './constants.js';

const SEVERITY_ALIASES = {
  CRITICAL: 'CRITICAL',
  CRIT: 'CRITICAL',
  FATAL: 'CRITICAL',
  EMERGENCY: 'CRITICAL',
  ERROR: 'ERROR',
  ERR: 'ERROR',
  SEVERE: 'ERROR',
  WARN: 'WARN',
  WARNING: 'WARN',
  INFO: 'INFO',
  INFORMATION: 'INFO',
  DEBUG: 'DEBUG',
  DBG: 'DEBUG',
};

/**
 * Normalizes a raw severity string to one of CRITICAL, ERROR, WARN, INFO, DEBUG, or UNKNOWN.
 */
export function normalizeSeverity(rawLevel) {
  if (typeof rawLevel !== 'string') {
    return 'UNKNOWN';
  }
  const cleaned = rawLevel.trim().toUpperCase();
  if (!cleaned) {
    return 'UNKNOWN';
  }
  return SEVERITY_ALIASES[cleaned] || 'UNKNOWN';
}

/**
 * Strictly parses log timestamps without silently accepting loose numeric/text quirks.
 * Accepts ISO-8601 strings and common YYYY-MM-DD HH:mm:ss(.sss)(Z|±HH:mm) log dates.
 */
const STRICT_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})?$/i;

export function parseTimestamp(rawValue) {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) {
    return {
      valid: false,
      epochMs: null,
      display: 'Invalid timestamp (empty)',
      raw: '',
    };
  }

  if (!STRICT_TIMESTAMP_PATTERN.test(raw)) {
    return {
      valid: false,
      epochMs: null,
      display: `Invalid timestamp (${truncateField(raw, 48)})`,
      raw,
    };
  }

  // Normalize space separator to 'T' so Date.parse handles it consistently across engines.
  // If no timezone suffix is present, treat as UTC for deterministic cross-timezone ordering.
  let normalizedIso = raw.replace(' ', 'T');
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalizedIso)) {
    normalizedIso += 'Z';
  }

  // Validate calendar month/day bounds explicitly (e.g., reject 2026-02-31 which JS Date rolls over)
  const dateMatch = normalizedIso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const hour = Number(dateMatch[4]);
    const minute = Number(dateMatch[5]);
    const second = Number(dateMatch[6]);

    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      hour > 23 ||
      minute > 59 ||
      second > 59
    ) {
      return {
        valid: false,
        epochMs: null,
        display: `Invalid timestamp (${truncateField(raw, 48)})`,
        raw,
      };
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day
    ) {
      return {
        valid: false,
        epochMs: null,
        display: `Invalid timestamp (${truncateField(raw, 48)})`,
        raw,
      };
    }
  }

  const epochMs = Date.parse(normalizedIso);
  if (Number.isNaN(epochMs)) {
    return {
      valid: false,
      epochMs: null,
      display: `Invalid timestamp (${truncateField(raw, 48)})`,
      raw,
    };
  }

  // Format human-readable UTC timestamp: YYYY-MM-DD HH:mm:ss.SSS
  const isoOut = new Date(epochMs).toISOString();
  const display = isoOut.replace('T', ' ').replace('Z', '');

  return {
    valid: true,
    epochMs,
    display,
    raw,
  };
}

export function truncateField(value, maxLen = MAX_FIELD_LENGTH) {
  const str = typeof value === 'string' ? value : String(value ?? '');
  if (str.length <= maxLen) {
    return str;
  }
  return `${str.slice(0, maxLen)} … [truncated]`;
}

/**
 * Validates File metadata prior to reading file contents into memory.
 */
export function validateCsvFileMeta(file, maxBytes = MAX_CSV_BYTES) {
  if (!file) {
    return { valid: false, error: 'No file was selected.' };
  }

  const name = typeof file.name === 'string' ? file.name.trim() : '';
  const lowerName = name.toLowerCase();

  if (!lowerName.endsWith('.csv')) {
    return {
      valid: false,
      error:
        'Unsupported file format. LogLens v0.1.0 supports UTF-8 .csv files only (JSON Lines and unstructured text are planned for future versions).',
    };
  }

  if (typeof file.size === 'number') {
    if (file.size === 0) {
      return { valid: false, error: 'The selected CSV file is empty (0 bytes).' };
    }
    if (file.size > maxBytes) {
      const limitMb = (maxBytes / (1024 * 1024)).toFixed(0);
      return {
        valid: false,
        error: `File exceeds the ${limitMb} MB browser safety limit. Split the CSV file into smaller chunks before importing.`,
      };
    }
  }

  return { valid: true, error: null };
}

/**
 * Parses a UTF-8 CSV log string with Papa Parse, validates headers and rows,
 * isolates malformed rows so they cannot silently corrupt metrics, and returns normalized records.
 */
export function parseCsvLogContent(csvText, options = {}) {
  const maxRecords = options.maxRecords ?? MAX_LOG_RECORDS;

  if (typeof csvText !== 'string') {
    return {
      ok: false,
      error: 'Invalid CSV content: expected UTF-8 text.',
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  // Strip UTF-8 BOM if present
  const cleanedText = csvText.replace(/^\uFEFF/, '');
  if (!cleanedText.trim()) {
    return {
      ok: false,
      error: 'The CSV file is empty. Provide headers (timestamp,level,service,message) and at least one log row.',
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  // Reject apparent binary files (null bytes)
  if (cleanedText.includes('\u0000')) {
    return {
      ok: false,
      error: 'Invalid file encoding: binary content detected. Upload a valid UTF-8 CSV file.',
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  const parsed = Papa.parse(cleanedText, {
    header: false,
    skipEmptyLines: false,
  });

  const rawRows = parsed.data || [];
  if (rawRows.length === 0) {
    return {
      ok: false,
      error: 'The CSV file contains no readable rows.',
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  // Locate header row (first non-empty row)
  let headerRowIndex = -1;
  for (let i = 0; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    const isBlank = !Array.isArray(row) || row.every((cell) => String(cell ?? '').trim() === '');
    if (!isBlank) {
      headerRowIndex = i;
      break;
    }
  }

  if (headerRowIndex === -1) {
    return {
      ok: false,
      error: 'The CSV file is empty.',
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  const headerCells = rawRows[headerRowIndex].map((col) => String(col ?? '').trim().toLowerCase());
  const colIndexMap = {};
  headerCells.forEach((colName, idx) => {
    if (colName && colIndexMap[colName] === undefined) {
      colIndexMap[colName] = idx;
    }
  });

  const missingColumns = REQUIRED_CSV_COLUMNS.filter((reqCol) => colIndexMap[reqCol] === undefined);
  if (missingColumns.length > 0) {
    return {
      ok: false,
      error: `Missing required CSV column(s): ${missingColumns.join(', ')}. Expected columns: timestamp, level, service, message.`,
      records: [],
      malformedRows: [],
      truncatedRecordLimit: false,
    };
  }

  // Index PapaParse row-level quote errors by 0-based row index
  const quoteErrorsByRow = new Map();
  if (Array.isArray(parsed.errors)) {
    for (const err of parsed.errors) {
      if (typeof err.row === 'number') {
        quoteErrorsByRow.set(err.row, err.message || 'Malformed CSV quoting');
      }
    }
  }

  const expectedColumnCount = headerCells.length;
  const records = [];
  const malformedRows = [];
  let truncatedRecordLimit = false;
  let logicalRowNumber = 0;

  for (let i = headerRowIndex + 1; i < rawRows.length; i += 1) {
    const row = rawRows[i];
    if (!Array.isArray(row)) {
      continue;
    }

    // Ignore completely blank trailing/intermediate lines cleanly
    const isCompletelyEmpty =
      row.length === 0 || (row.length === 1 && String(row[0] ?? '').trim() === '');
    if (isCompletelyEmpty && !quoteErrorsByRow.has(i)) {
      continue;
    }

    const csvLineNumber = i + 1;

    if (quoteErrorsByRow.has(i)) {
      malformedRows.push({
        csvLineNumber,
        reason: quoteErrorsByRow.get(i),
      });
      continue;
    }

    // Check column count mismatch (e.g., unquoted commas shifting columns or missing fields)
    if (row.length !== expectedColumnCount) {
      malformedRows.push({
        csvLineNumber,
        reason: `Expected ${expectedColumnCount} columns, found ${row.length}`,
      });
      continue;
    }

    const rawTimestamp = String(row[colIndexMap.timestamp] ?? '').trim();
    const rawLevel = String(row[colIndexMap.level] ?? '').trim();
    const rawService = String(row[colIndexMap.service] ?? '').trim();
    const rawMessage = String(row[colIndexMap.message] ?? '');

    // Require service and non-empty message so broken rows do not pollute counts
    if (!rawService || !rawMessage.trim()) {
      malformedRows.push({
        csvLineNumber,
        reason: !rawService ? 'Missing required service value' : 'Missing required message value',
      });
      continue;
    }

    if (records.length >= maxRecords) {
      truncatedRecordLimit = true;
      break;
    }

    logicalRowNumber += 1;
    const ts = parseTimestamp(rawTimestamp);
    const level = normalizeSeverity(rawLevel);

    records.push({
      id: `log-${logicalRowNumber}`,
      rowNumber: logicalRowNumber,
      csvLineNumber,
      timestamp: ts.display,
      rawTimestamp: truncateField(rawTimestamp, 128),
      timestampValid: ts.valid,
      timestampMs: ts.epochMs,
      level,
      rawLevel: truncateField(rawLevel || 'UNKNOWN', 32),
      service: truncateField(rawService, 120),
      message: truncateField(rawMessage, MAX_FIELD_LENGTH),
    });
  }

  if (records.length === 0) {
    const malformedDetail =
      malformedRows.length > 0
        ? ` (${malformedRows.length} malformed row(s) were rejected due to column or quote errors).`
        : '.';
    return {
      ok: false,
      error: `No valid log records were found after the CSV header${malformedDetail}`,
      records: [],
      malformedRows,
      truncatedRecordLimit: false,
    };
  }

  return {
    ok: true,
    error: null,
    records,
    malformedRows,
    truncatedRecordLimit,
  };
}
