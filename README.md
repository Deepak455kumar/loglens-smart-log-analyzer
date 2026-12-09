# LogLens — Smart Log Analyzer

**Release:** `LogLens v0.1.0 — Functional MVP`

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

## Known Limitations (v0.1.0)

1. **CSV Format Only**: JSON Lines (`.jsonl`) and unstructured plaintext/syslog ingestion are not supported in v0.1.0.
2. **In-Memory Browser Limits**: Files larger than `10 MB` are rejected upfront, and parsing caps at `50,000` valid records to prevent browser tab freezes on the main thread.
3. **Descriptive Signals Only**: The *Latest Signals* panel reports deterministic record counts (recent critical/error events, top error service, most frequent error text). Automated brute-force detection, anomaly scoring, and incident timelines are deferred to later releases.
4. **Incidents & Reports Tabs**: Marked as *Coming Soon* in v0.1.0.

---

## Future Enhancements

See [ROADMAP.md](./ROADMAP.md) for planned milestones:
- **v0.2**: Repeated failed-login detection, error signature grouping, and simple incident rules.
- **v0.3**: Chronological incident timeline, IP-based grouping, and response-latency analysis.
- **v0.4**: JSON Lines (`.jsonl`) import, sanitized incident report export, and advanced multi-facet filtering.
- **v1.0**: Web Worker streaming parser, virtualized table rendering, expanded accessibility, and production hardening.

Additional documentation:
- [DESIGN.md](./DESIGN.md) — Visual design system and layout architecture
- [TESTING.md](./TESTING.md) — Automated unit and Playwright browser test documentation
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Static deployment and CSP header recommendations
