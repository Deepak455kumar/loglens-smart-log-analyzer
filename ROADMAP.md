# LogLens Product Roadmap

> **Note:** The milestones below represent proposed future engineering iterations for the LogLens portfolio project and are not commitments to specific delivery dates.

---

## v0.1.0 — Functional MVP *(Current Release)*

- Local browser-only UTF-8 CSV log import (`timestamp,level,service,message`) powered by Papa Parse.
- Validation for missing headers, empty files, file-size limits (10 MB), record limits (50,000 rows), and malformed row isolation.
- Deterministic 2,360-record synthetic demo dataset with fictional RFC 5737 / RFC 2606 identifiers.
- Real-time metrics cards and proportional stacked severity distribution bar (`CRITICAL`, `ERROR`, `WARN`, `INFO`, `DEBUG`, `UNKNOWN`).
- Evidence-backed *Latest Signals* panel derived strictly from loaded event counts.
- Searchable, filterable, deterministically sorted, paginated Log Explorer (`10` records per page) + Event Details panel with clipboard copy and keyboard shortcuts.
- Automated Vitest unit/component tests and Playwright browser E2E verification.

---

## v0.2 — Pattern Grouping & Simple Incident Rules *(In Progress — LogLens v0.2 — Phase 1: Detection Foundation)*

- **[Completed — Phase 1: Detection Foundation]** Deterministic repeated authentication failure detection engine (`src/utils/incidentDetection.js`, rule `AUTH_FAILURE_BURST`: 5 failures within 5 minutes grouped by service, non-overlapping sliding-window consolidation, privacy-safe candidate schema, and minimal *Latest Signals* candidate integration).
- **[Planned — Phase 2]** Automated error message signature clustering (grouping dynamic IDs/UUIDs into canonical templates).
- **[Planned — Phase 3]** Dedicated rule-based incident candidates workspace inside the **Incidents** tab (full `v0.2` release remains in progress).

---

## v0.3 — Timeline & Network Context *(Planned)*

- Interactive chronological incident histogram and time-range brush filtering.
- Source IP frequency breakdown and burst analysis.
- Service response-latency extraction (`ms` pattern parsing and percentile summaries).

---

## v0.4 — Multi-Format Import & Sanitized Reports *(Planned)*

- JSON Lines (`.jsonl` / NDJSON) structured log stream import.
- Sanitized incident and summary report export (Markdown & CSV) utilizing spreadsheet formula-injection protection.
- Multi-facet boolean filtering (service + multiple severities + date window + regex toggle).

---

## v1.0 — Production-Ready Release *(Planned)*

- Web Worker off-main-thread streaming parser for 250,000+ row log archives and virtualized table rendering.
- Expanded WCAG 2.2 AA accessibility audit and screen-reader announcements.
- Comprehensive fuzzing, property-based parser tests, and performance benchmarks.
