# LogLens — Smart Log Analyzer

**Baseline Release:** `LogLens v0.1.0 — Functional MVP`

**Active Increment:** `LogLens v0.2 — Phase 1: Detection Foundation` *(v0.2 in progress)*

LogLens is a privacy-first, browser-based CSV log explorer and operational diagnostics dashboard. Designed around a dark cybersecurity command-center interface, LogLens lets developers, SREs, and security engineers load structured CSV log files locally in their browser to inspect severity distributions, isolate errors, search messages, and review full event details—without uploading a single byte to any external server.

---

## MVP Features (v0.1.0)

- **100% Local Browser Processing**: All CSV parsing, filtering, sorting, and metric calculations execute in client-side memory. No backend, database, or network upload is involved.
- **CSV Log Importer**:
  - Supports file browser selection and drag-and-drop import.
  - Powered by **Papa Parse** with support for UTF-8 BOM, quoted fields, escaped quotes (`""`), and multiline log messages.
  - Case-insensitive column header matching (`timestamp`, `level`, `service`, `message`).
  - Isolates malformed CSV rows with explicit line-number warnings so structural errors never silently corrupt metrics.
  - Enforces practical browser safety limits (`10 MB` file cap, `50,000` records cap, `16,000` character per-cell truncation).
- **Real-Time Dashboard Metrics & Severity Distribution**:
  - Dynamically calculates Total Events, Errors, Warnings, Info, Critical, Debug, and Unknown counts alongside exact percentages.
  - Proportional stacked severity distribution bar with zero-dataset safety.
  - Distinguishes between overall dataset statistics and active filtered-result counts.
- **Searchable & Paginated Log Explorer**:
  - Instant case-insensitive search across messages, service names, severity levels, and timestamps.
  - One-click severity filter pills (`All`, `Critical`, `Error`, `Warn`, `Info`, `Debug`, `Unknown`).
  - Deterministic timestamp and service sorting with stable row-number tie-breaking and explicit flagging of invalid timestamps.
  - Clean pagination (`10` records per page by default) and keyboard navigation (`/` search, `↑`/`↓` row step, `Enter` select, `Esc` clear).
- **Event Details Inspector**:
  - Displays original row and CSV line number, timestamp, service badge, normalized severity, and full wrapped/scrollable log message.
  - One-click clipboard copy with confirmation feedback.
- **Evidence-Backed Latest Signals**:
  - Surfaces top error-producing services, recent critical/error counts, and repeated error message frequencies derived strictly from loaded records (without fabricating unverified security incidents).
- **Reproducible Synthetic Demo Mode**:
  - One-click **Load Demo Logs** button generates `2,360` deterministic fictional microservice log events using reserved RFC 5737 / RFC 2606 documentation identifiers.

---

## Design Reference

LogLens implements a dark cybersecurity operations center UI featuring a midnight-black grid canvas (`#050a12`), deep-navy analytical cards (`#0b1526`), electric-cyan outlines (`#00e5ff`), color-coded severity badges, and responsive layouts spanning `1920×1080` desktop monitors down to `320×700` mobile viewports. See [DESIGN.md](./DESIGN.md) for full UI and architectural specifications.

---

## Technology Stack

- **Frontend Framework**: React 18 (JavaScript + JSX)
- **Build Tool**: Vite 6
- **CSV Parsing**: Papa Parse
- **Icons**: Lucide React
- **Styling**: Custom responsive CSS Variables & Grid/Flexbox (no heavy UI framework bloat)
- **Unit & Component Testing**: Vitest + React Testing Library + jsdom
- **End-to-End Browser Testing**: Playwright

---

## Local Installation & Quick Start

### Prerequisites
- **Node.js** `v18.18+` (tested on Node `v24`) and **npm** `v9+`

### Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Run automated unit & component tests
npm test

# 4. Build static production bundle
npm run build

# 5. Preview production bundle locally
npm run preview
```

A synthetic sample file is included at `samples/synthetic-demo-sample.csv` for quick manual upload testing.

---

## Required CSV Format

LogLens v0.1.0 accepts UTF-8 encoded `.csv` files containing four required columns (matched case-insensitively):

```text
timestamp,level,service,message
```

### Example CSV

```csv
timestamp,level,service,message
2026-12-09T10:24:31Z,ERROR,auth-service,"Authentication failed for 'demo.user@example.test' (invalid token)"
2026-12-09T10:24:29Z,WARN,api-gateway,"High response latency: 2,186 ms for GET /api/v1/users"
2026-12-09T10:24:28Z,INFO,user-service,User session created: sessionId=sess_demo_8f4c2d1a
2026-12-09T10:24:25Z,CRITICAL,db-cluster,Primary replica connection pool exhausted
```

### Supported Severity Values
- `CRITICAL` (aliases: `CRIT`, `FATAL`, `EMERGENCY`)
- `ERROR` (aliases: `ERR`, `SEVERE`)
- `WARN` (alias: `WARNING`)
- `INFO` (alias: `INFORMATION`)
- `DEBUG` (alias: `DBG`)
- Unrecognized or custom severity levels are preserved explicitly under `UNKNOWN` (with the original raw value visible in Event Details) rather than silently discarded.

---

## Privacy & Security Considerations

> **Important Confidentiality Notice:** Server and application logs frequently contain confidential operational details, internal hostnames, session identifiers, IP addresses, or personal data. Treat real production log files as sensitive data at all times, and never commit private log datasets to version control.

### Built-In Protections
- **Local-Only Analysis**: Uploaded files are read directly in browser memory via the standard File API and never transmitted over the network.
- **No Persistence by Default**: Loaded records live solely in ephemeral React state; refreshing or closing the tab clears all imported data immediately.
- **Zero Telemetry**: No analytics SDKs, tracking pixels, or external network requests are included.
- **Console Hygiene**: LogLens never prints raw imported log messages to the browser developer console.
- **XSS Mitigation**: Imported strings are never passed to `innerHTML` or `dangerouslySetInnerHTML`.
- **Export Sanitization Utility**: Includes spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) ready for upcoming export features.

*Disclaimer: LogLens v0.1.0 is an open-source portfolio MVP and does not claim formal security certification or compliance auditing.*

---

## Repeated Authentication Failure Detection (`LogLens v0.2 — Phase 1: Detection Foundation`)

Phase 1 of `v0.2` introduces a deterministic, rule-based detection engine in `src/utils/incidentDetection.js` (`detectRepeatedAuthFailures`) without altering the `v0.1.0` command-center layout or browser-only privacy architecture.

### Supported Message Patterns
The detector inspects `ERROR` and `CRITICAL` events using conservative, word-boundary-anchored matching for:
- `Login failed` / `Logon failed` / `Sign-in failed`
- `Failed login` / `Failed login attempt` / `Failed sign-in`
- `Authentication failed` / `Auth failed` / `Authentication failure` / `Failed authentication`
- `Invalid password` / `Incorrect password` / `Wrong password`
- `Invalid credentials` / `Incorrect credentials` / `Bad credentials`

Negated counters (e.g., `"0 failed login attempts"`, `"No authentication failures"`), counter resets, explicit login-success logs, non-error severities (`INFO`, `WARN`, `DEBUG`), and unrelated errors (HTTP 500s, database timeouts, asset load errors) are excluded.

### Default Threshold & Internal Configuration
- **Minimum Failed Attempts (`minFailures`)**: `5`
- **Sliding Detection Window (`windowMinutes`)**: `5` minutes (`300,000 ms`, inclusive boundary)
- **Grouping Key**: `service` (failures from separate services never combine)

Thresholds can be configured programmatically via an options object (`detectRepeatedAuthFailures(records, { minFailures: 5, windowMinutes: 5 })`). No settings UI is required or exposed in Phase 1.

### Timestamp & Window Behavior
- Reuses pre-parsed UTC epoch timestamps (`timestampMs`) on normalized records and caches raw timestamp strings so identical timestamps are never parsed repeatedly.
- Sorts events deterministically per service, supporting out-of-order inputs, identical timestamps, and explicit ISO-8601 timezone offsets without local-machine timezone assumptions.
- Safely excludes records with invalid timestamps from sliding-window calculations.
- Consolidates overlapping qualifying windows into a single burst candidate while preserving distinct, separated bursts as separate candidates.

### Example Candidate Result
All outputs are framed strictly as rule-based candidates requiring human review—never as confirmed brute-force attacks—and omit usernames, passwords, IPs, and raw private log text:

```json
{
  "id": "auth-failure-burst-auth-service-1",
  "type": "repeated-authentication-failures",
  "ruleId": "AUTH_FAILURE_BURST",
  "status": "candidate",
  "service": "auth-service",
  "eventCount": 5,
  "peakWindowCount": 5,
  "windowMinutes": 5,
  "threshold": 5,
  "startTimestamp": "2026-12-14T10:00:00.000Z",
  "endTimestamp": "2026-12-14T10:02:00.000Z",
  "startTimestampMs": 1797242400000,
  "endTimestampMs": 1797242520000,
  "durationSeconds": 120,
  "summary": "Repeated authentication failures detected. Investigation recommended."
}
```

### Phase 1 Limitations
- Full `v0.2` is **not yet complete**: error signature clustering, configurable threshold UI controls, and the dedicated **Incidents** dashboard view remain scheduled for upcoming `v0.2` phases.
- Grouping is scoped strictly to `service` (no IP or account extraction/attribution).

---

## Known Limitations (v0.1.0 / v0.2 Phase 1)

1. **CSV Format Only**: JSON Lines (`.jsonl`) and unstructured plaintext/syslog ingestion are not supported in v0.1.0.
2. **In-Memory Browser Limits**: Files larger than `10 MB` are rejected upfront, and parsing caps at `50,000` valid records to prevent browser tab freezes on the main thread.
3. **Limited Incident Detection**: The *Latest Signals* panel provides deterministic log statistics and rule-based repeated-authentication-failure candidates. Full incident classification, advanced anomaly detection, and incident timelines are deferred to future releases.
4. **Incidents & Reports Tabs**: Marked as *Coming Soon* in v0.1.0 and v0.2 Phase 1.

---

## Future Enhancements

See [ROADMAP.md](./ROADMAP.md) for planned milestones:
- **v0.2** *(In Progress)*: Repeated failed-login detection *(Phase 1 foundation implemented)*, error signature grouping, and simple incident rules.
- **v0.3**: Chronological incident timeline, IP-based grouping, and response-latency analysis.
- **v0.4**: JSON Lines (`.jsonl`) import, sanitized incident report export, and advanced multi-facet filtering.
- **v1.0**: Web Worker streaming parser, virtualized table rendering, expanded accessibility, and production hardening.

Additional documentation:
- [DESIGN.md](./DESIGN.md) — Visual design system and layout architecture
- [TESTING.md](./TESTING.md) — Automated unit and Playwright browser test documentation
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Static deployment and CSP header recommendations
