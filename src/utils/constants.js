export const APP_VERSION = 'v0.1.0';
export const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB practical browser limit
export const MAX_LOG_RECORDS = 50000; // 50,000 records cap for responsive client-side analysis
export const MAX_FIELD_LENGTH = 16000; // Guard against multi-MB single-cell payloads
export const DEFAULT_PAGE_SIZE = 10;

export const SEVERITY_ORDER = ['CRITICAL', 'ERROR', 'WARN', 'INFO', 'DEBUG', 'UNKNOWN'];

export const SEVERITY_META = {
  CRITICAL: {
    label: 'CRITICAL',
    shortLabel: 'Critical',
    color: '#ff2e55',
  },
  ERROR: {
    label: 'ERROR',
    shortLabel: 'Error',
    color: '#ff5252',
  },
  WARN: {
    label: 'WARN',
    shortLabel: 'Warn',
    color: '#ffb020',
  },
  INFO: {
    label: 'INFO',
    shortLabel: 'Info',
    color: '#00e5c3',
  },
  DEBUG: {
    label: 'DEBUG',
    shortLabel: 'Debug',
    color: '#38bdf8',
  },
  UNKNOWN: {
    label: 'UNKNOWN',
    shortLabel: 'Unknown',
    color: '#94a3b8',
  },
};

export const REQUIRED_CSV_COLUMNS = ['timestamp', 'level', 'service', 'message'];

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, tab, CR)
 * for any future CSV/spreadsheet export functionality.
 */
export function sanitizeCsvExportCell(value) {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}
