# System Architecture Audit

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

- Offline closure lists 133 assets and passes.
- Release-cache SHA-256 validation passes for the checked pinned assets.
- The repository exposes many focused test suites rather than a single package/build runner.

## Findings

- No architectural blocker or circular dependency was reproducibly identified in the available source test baseline.
- A test harness bug prevented the full Node test process from treating one VM-evaluated UI module consistently. It is corrected in `phase0941-tests.mjs`.
- The no-build architecture is appropriate for GitHub Pages but makes module and test-harness compatibility especially sensitive to Node/runtime changes.
