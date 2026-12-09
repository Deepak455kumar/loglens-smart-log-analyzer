# LogLens v0.1.0 — Testing Guide

LogLens employs a two-tier automated test strategy covering deterministic parsing/analytics logic (Vitest) and real Chromium browser workflows across desktop and mobile viewports (Playwright).

---

## 1. Unit & Component Testing (Vitest)

### Run Commands

```bash
# Single run (CI / verification mode)
npm test

# Interactive watch mode
npm run test:watch
```

### Coverage Areas (`src/test/`)

- **`src/test/logLensLogic.test.js`**
  1. **CSV Parsing**: Validates UTF-8 BOM handling, quoted commas, escaped quotes (`""`), multiline log messages, and case-insensitive column headers.
  2. **Malformed Row Isolation**: Ensures rows with missing or extra unquoted columns are tracked in `malformedRows` without corrupting valid log counts.
  3. **Missing Required Columns**: Confirms clear error messages listing missing header names (`timestamp`, `level`, `service`, `message`).
  4. **Empty & Invalid Files**: Tests empty strings, whitespace-only input, header-only CSVs, `0`-byte files, `>10 MB` files, and unsupported `.jsonl` extensions.
  5. **Invalid Timestamps**: Rejects malformed dates and calendar rollovers (e.g., `2026-02-31`), preserving raw display warnings without coercing to Unix epoch `0`.
  6. **Severity Normalization**: Maps standard aliases (`WARN`/`WARNING`, `ERROR`/`ERR`, `CRITICAL`/`FATAL`, `INFO`, `DEBUG`) and assigns unrecognized values explicitly to `UNKNOWN`.
  7. **Event Counts & Percentages**: Verifies exact counts, distribution percentages, and safe `0.0%` handling when zero events are loaded.
  8. **Search & Severity Filtering**: Tests case-insensitive search across message/service fields and combined severity filtering.
  9. **Deterministic Timestamp Sorting**: Confirms ascending/descending ordering, deterministic `rowNumber` tie-breaking for identical timestamps, and placement of invalid timestamps at the end.
  10. **Synthetic Demo & Formula Injection Guard**: Confirms reproducibility of the 2,360-record synthetic dataset and neutralization of `=`, `+`, `-`, `@` spreadsheet formula prefixes.

- **`src/test/App.test.jsx`**
  - Verifies initial empty state and synthetic demo dataset activation.
  - Verifies **XSS resistance** by uploading a CSV containing `<img src=x onerror=...><script>...</script>` and asserting that zero HTML elements execute or mount inside the DOM.
  - Verifies honest *Coming Soon* states for the **Incidents** and **Reports** navigation views.

---

## 2. End-to-End Browser Testing (Playwright)

### Prerequisites

Ensure the production bundle is built (`npm run build`) and Playwright's Chromium binary is installed once:

```bash
npx playwright install chromium
```

### Run Command

```bash
npm run build
npm run test:e2e
```

### Browser Scenarios (`e2e/loglens.spec.js`)

1. **Application Startup & Empty State**: Confirms page title, local privacy status badge, zeroed initial metrics, and empty Log Explorer prompt.
2. **Synthetic Demo Dataset Loading**: Clicks *Load Demo Logs*, verifies the *Demo Mode Active* banner, `2,360` total events, footer indicator, and 10-row pagination slice.
3. **CSV Upload & Validation**: Uploads an in-memory UTF-8 CSV containing `CRITICAL`, `ERROR`, `WARN`, `INFO`, and an invalid timestamp; also tests unsupported file format error messaging.
4. **Search & Severity Filtering**: Filters by `Error`, verifies the filtered-vs-total dataset banner, resets filters, and runs a keyword search.
5. **Event Selection & Details**: Clicks a filtered table row and verifies `Row #`, `Service`, `Level`, and complete `Message` inside the Event Details panel.
6. **Responsive Mobile Layout (`390×844` & `320×700`)**: Asserts `document.documentElement.scrollWidth <= window.innerWidth` (zero page-level horizontal overflow), tests the slide-over mobile navigation drawer, and verifies Log Explorer and Event Details visibility.
