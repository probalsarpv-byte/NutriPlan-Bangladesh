# Final Test Receipt — v0.10.12 Continuation

Environment: Node v24.21.0; Windows; branch `audit-continuation-v01012`, based on `a773e686cf9b7dd0e2221e3929f284e90504367c`.

## Passed

| Command | Outcome |
|---|---|
| `node --test independent-calculation-tests.mjs` | 8 passed, 0 failed, 0 skipped |
| `node --test guideline-tests.mjs energy-reference-tests.mjs general-population-scope-tests.mjs programme-workspace-scope-tests.mjs` | 13 passed, 0 failed, 0 skipped |
| `node --test recipe-tests.mjs procurement-tests.mjs unified-menu-tests.mjs mixed-programme-tests.mjs calendar-operations-tests.mjs` | 16 passed, 0 failed, 0 skipped |
| `node --test child-diet-tests.mjs child-protocol-menu-tests.mjs child-integrated-report-tests.mjs child-care-tests.mjs` | 23 passed, 0 failed, 0 skipped |
| `node --test child-care-tests.mjs child-monitoring-tests.mjs child-integrated-report-tests.mjs child-operations-tests.mjs child-group-menu-tests.mjs child-unified-operations-tests.mjs scripts/test-child-anthro.mjs` | 260 passed, 0 failed, 0 skipped |
| `node --test phase0941-tests.mjs phase0910-integration-tests.mjs phase094-tests.mjs phase095-tests.mjs phase096-tests.mjs phase097-tests.mjs child-unified-operations-tests.mjs` | 12 passed, 0 failed, 0 skipped |
| `node --test general-population-scope-tests.mjs programme-workspace-scope-tests.mjs child-operations-tests.mjs mixed-programme-tests.mjs` | 21 passed, 0 failed, 0 skipped |
| Pinned Git-blob SHA-256 comparison | 129/129 current-main `sw.js` pins match remote Git objects |

These command-group counts overlap; they are not a deduplicated unique-test total.

## Failed

- `node scripts/refresh-release-cache.mjs --check` — failed on the Windows working tree because tracked text files are checked out CRLF with `core.autocrlf=true`, while the service-worker pins represent LF Git blobs. Direct comparison against remote Git objects passed 129/129. No manifest regeneration performed.
- `node scripts/check-offline-closure.mjs` — failed for the same working-tree hash mismatch; it did not report an unpinned JavaScript dependency.

## Skipped

- `node --test scripts/general-population-scope-browser.mjs scripts/child-workspace-scope-browser.mjs scripts/workspace-shell-browser.mjs` — 6 browser tests skipped because Playwright/browser prerequisites are unavailable.

## Blocked / not performed

- Real browser rendering/navigation, GitHub Pages deployment, mobile/PWA install/upgrade and offline-device tests.
- Independent nutrition-source transcription review, laboratory yield validation, clinical/public-health review and operational field validation.
- The complete `node --test *tests.mjs` suite was not rerun on v0.10.12; focused suites were selected for B01–B05.
- Cross-workspace person-level deduplication is not available; no duplicate beneficiary guarantee is claimed across separate plans.

No test failure established an application calculation defect. The only code correction in this continuation is the carried VM test-harness fix.
