# LogLens — Testing Guide (`v0.1.0` & `LogLens v0.2 — Phase 1: Detection Foundation`)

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

- **`src/test/incidentDetection.test.js`** *(LogLens v0.2 — Phase 1: Detection Foundation — 14 tests)*
  1. **Below-Threshold Suppression**: Confirms fewer than 5 authentication failures within 5 minutes produces no candidate.
  2. **Threshold Detection**: Verifies 5 failures within 5 minutes emits an `AUTH_FAILURE_BURST` candidate with accurate `startTimestamp`, `endTimestamp`, `durationSeconds`, and non-accusatory summary text.
  3. **Exact Window Boundaries**: Verifies inclusive `300,000 ms` (`5m 00.000s`) boundary matching and rejection at `300,001 ms` or wider intervals.
  4. **Service Isolation**: Confirms failures across distinct services never combine into a false candidate.
  5. **Login Success & Negation Filtering**: Ensures `INFO`/`WARN`/`DEBUG` logs, successful logins, and negated error summaries (`"0 failed login attempts"`, `"Cleared failed login counter"`) are ignored.
  6. **Conservative Pattern Matching**: Verifies recognition of `Login failed`, `Failed login attempt`, `Authentication failed`, `Invalid password`, `Invalid credentials`, and `Failed sign-in` while ignoring unrelated HTTP 500, timeout, schema, and asset errors.
  7. **Out-of-Order & Identical Timestamps**: Confirms shuffled inputs and identical timestamps produce deterministic results.
  8. **Invalid Timestamp Exclusion**: Ensures malformed dates and calendar rollovers (`2026-02-31`) are excluded safely without breaking valid bursts.
  9. **Overlapping Window Consolidation**: Verifies extended bursts consolidate into a single candidate rather than emitting duplicate overlapping candidates, while separated waves remain distinct.
  10. **Empty & Malformed Inputs**: Confirms safe `[]` return on empty, `null`, or incomplete record objects.
  11. **Configurable Thresholds**: Tests custom `{ minFailures, windowMinutes }` overrides and `RangeError` validation for non-positive parameters.
  12. **Input Immutability**: Deep-freezes the input array and record objects (`Object.freeze`) to prove zero mutation.
  13. **Timezone Offsets, Privacy Non-Extraction & Signal Integration**: Verifies mixed ISO offsets (`+05:30`, `-05:00`, `Z`), confirms zero passwords/emails/IPs appear in candidate output, and validates `deriveLatestSignals` candidate integration.
  14. **50,000-Record Performance Benchmark**: Verifies linear sliding-window scalability on the maximum 50,000-record dataset well within interactive browser latency bounds.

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
