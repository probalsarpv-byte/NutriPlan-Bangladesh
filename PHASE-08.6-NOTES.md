# Phase 08.6 — Premium UX & User Manual (v0.8.6)

## Implemented
- Main navigation follows Population → Recipe → Programme Calendar → Calendar Procurement & Budget → Calendar Operations → Reports → Help. Legacy standalone tools remain available in Advanced & legacy tools. Data & settings remain accessible.
- Beginner/Professional is a navigation preference, not a clinical mode: professional expands advanced navigation; beginner collapses it. Required scientific fields and warnings are not removed. Existing light/dark/system theme remains.
- Mobile layout uses a wrapping grid instead of a long horizontal navigation row; improved focus, help disclosure and Bengali typography. Actual browser testing is pending.
- Extended reversible exact-label translation dictionary for primary workflows, control labels, report headers and some instructions. Manual and tour have explicit EN/BN variants. Technical source text, many generated messages, nutrient names and some mixed strings remain English; this is not complete localization. User-entered inputs and report data cells are not translated.
- Built-in searchable help, six-step guided tour (open module), contextual disclosures near selected fields, offline Markdown manual. No auto-launch overlay.
- Training demo calculates one lunch for two example groups using the active food database and canonical calendar engine, without saving anything. Uses ready-cooked food codes; example energy targets are illustrative, not official or nutritionally complete. Does not make raw procurement claims.
- Optional bilingual report ZIP: append Bengali descriptions to mapped CSV headers only; data rows remain untouched, including formula-injection escaping. Canonical individual CSVs and standard ZIP are unchanged. Unmapped headers remain English. Bilingual reports are for human reading, not import templates.
- Legacy procurement/optimizer capture now tests actual snapshot availability, not translated status text; clear failed capture state.

## Verification
15/15 Node suites pass on bundled FCT. JavaScript syntax, static HTML IDs/routes, module/cache paths, all 12 data files preserved byte-for-byte. Chromium navigation to local test server blocked by administrator; no interactive browser, visual/mobile accessibility or live GitHub verification. Upstream FCT migration has not been run here. No GitHub writes.

## Installation
Use Update Only ZIP on existing Phase 05+ repository (cumulative updates, no data directory). Full package is for new test installation and includes old bundled FCT v2.0.0; don't use it over an updated FCT. Commit/push then visit ?v=0.8.6. Keep backups and avoid clearing site storage. Next: Phase 09 final audit, especially localization completeness, mobile browser and end-to-end reporting.
