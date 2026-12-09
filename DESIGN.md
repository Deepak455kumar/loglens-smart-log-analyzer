# LogLens v0.1.0 — UI/UX & Architecture Design Specification

## 1. Visual Direction

LogLens follows a dark cybersecurity operations command-center aesthetic optimized for extended log triage sessions in low-light environments.

### Color Palette

| Token | Hex / Value | Purpose |
| :--- | :--- | :--- |
| Midnight Black | `#050a12` | Primary canvas background with subtle `28px` tactical grid |
| Deep Navy | `#08101d` / `#0b1526` | Sidebar, elevated panels, and log table surfaces |
| Electric Cyan | `#00e5ff` | Brand accent, interactive borders, keyboard focus rings |
| Turquoise | `#00f0d0` | Active navigation highlight, hero callout, `INFO` severity tone |
| Amber | `#ffb020` | `WARN` badges, malformed CSV row notices, caution signals |
| Alert Red / Critical | `#ff4b55` / `#ff2e55` | Brand pulse glyph, `ERROR` and `CRITICAL` badges, validation errors |
| Soft White | `#f1f5f9` | Primary typography and high-contrast metric figures |

### Typography & Hierarchy

- **UI Sans-Serif**: `Inter` / system UI stack for clear dashboard scannability.
- **Terminal Monospace**: `JetBrains Mono` / `Cascadia Code` / `Consolas` for timestamps, row indices, severity badges, service tags, and raw log messages.
- **Restrained Motion**: Hover states and stacked distribution segments use subtle `150ms–250ms` transitions and strictly honor `@media (prefers-reduced-motion: reduce)`.

---

## 2. Layout Architecture

1. **Sticky Command Header**
   - Brand pulse mark + **LogLens** wordmark and *Smart Log Analyzer* subtitle.
   - Persistent privacy assurance pill (`LOCAL ANALYSIS • NO DATA UPLOADED`).
   - Quick-action `Load Demo Logs` and `Clear` dataset controls.
2. **Collapsible Sidebar Navigation**
   - **Overview**: Full command-center layout displaying hero status, 4 real-time metric cards, CSV drag-and-drop uploader, proportional severity distribution bar, evidence-backed Latest Signals, Log Explorer table, and Event Details inspector.
   - **Log Explorer**: Dedicated workspace view collapsing overview cards into a compact toolbar so analysts can focus on searching, sorting, and inspecting log rows.
   - **Incidents (`Soon`)** & **Reports (`Soon`)**: Honest roadmap views clearly labeled *Coming Soon* without fake or non-functional controls.
3. **Responsive Adaptation**
   - **Wide Desktop (`1920×1080`, `1600×900`, `1366×768`)**: Two-column command grid pairing primary panels with sticky `Latest Signals` and `Event Details` sidebars (`336px`).
   - **Compact Desktop & Tablet (`1024×768`, `768×1024`)**: Sidebar collapses into an accessible slide-over drawer; metric cards arrange in a `2×2` grid.
   - **Mobile (`390×844`, `320×700`)**: Single-column stacked cards, horizontally scrollable log table container (`.ll-table-scroll`) with zero page-level horizontal overflow, and full Event Details accessibility below the table.

---

## 3. Data Flow & Security-by-Design

```text
[Local UTF-8 CSV File]  ──or──► [Seeded Synthetic Demo Generator (2,360 records)]
          │
          ▼
[validateCsvFileMeta]  ──► Enforces .csv extension, non-empty size, and 10 MB cap
          │
          ▼
[parseCsvLogContent]   ──► Papa Parse + case-insensitive column check + quote/column validation
          │                (Malformed rows isolated; fields capped at 16,000 chars)
          ▼
[In-Memory React State] ─► Memoized metrics, deterministic timestamp sort, plain-text JSX rendering
```

- **Zero Server Communication**: No `fetch`, `XMLHttpRequest`, WebSocket, analytics beacon, or external CDN scripts are used.
- **XSS Prevention**: Log fields are rendered exclusively via React text bindings—never via `innerHTML` or `dangerouslySetInnerHTML`.
- **Console Hygiene**: Uploaded log contents are never printed to `console.log` or `console.error`.
