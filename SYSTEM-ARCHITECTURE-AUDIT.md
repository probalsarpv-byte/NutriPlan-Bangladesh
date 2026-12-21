# System Architecture Audit

> Historical preliminary inspection performed against v0.10.10 (`1c2cf61`). It is not a completed full-architecture audit of current main. For verified v0.10.12 scope and blockers, see `AUDIT-BASELINE-RECONCILIATION.md` and `MEAL-PLANNER-WORKFLOW-VERIFICATION.md`.

## Entry points

- `index.html` is the application shell.
- `app.js` owns food database state and workspace routing.
- `child-nutrition-ui.js` owns the Child Nutrition workspace.
- Meal Planner modules are loaded as separate ES modules from `index.html`.
- `sw.js` provides the PWA cache shell.

## Core boundaries

- Calculation logic is generally separated into `*-core.js` modules.
- UI modules capture inputs, events and persistence and delegate calculations to core modules.
- Shared FCT and guideline state remain independent: `core.js`/`food-storage-core.js` and `guideline-core.js`.
- Child, Meal Planner and mixed-programme workflows have explicit scope adapters rather than a shared implicit population model.
- CSV/JSON storage is local-first; there is no backend/API dependency.

## Verified consistency

- The prior v0.10.10 run reported 133 listed assets and passed its offline/release checks on that machine state. Current v0.10.12 has 129 pins; Git-blob SHA-256 comparison matched all 129.
- Current Windows working-tree release-cache and offline-closure checks exit nonzero because `core.autocrlf=true` converts pinned text files from indexed LF to working-tree CRLF. These are not treated as passing; no service-worker regeneration was performed.
- The repository exposes many focused test suites rather than a single package/build runner.

## Findings

- No complete dependency/circularity proof was made. No blocker was found in the limited files inspected.
- A test harness bug prevented the full Node test process from treating one VM-evaluated UI module consistently. It is corrected in `phase0941-tests.mjs`.
- The no-build architecture is appropriate for GitHub Pages but makes module and test-harness compatibility especially sensitive to Node/runtime changes.
