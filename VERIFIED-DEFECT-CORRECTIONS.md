# Verified Defect Corrections

## AUD-001 — VM test import stripping

- **Severity:** P2 (test reliability), not application runtime.
- **File/function:** `phase0941-tests.mjs`, source extraction before `vm.runInNewContext`.
- **Reproduction:** `node --test phase0941-tests.mjs` on the prior audit branch with a CRLF import line left in `procurement-calendar-ui.js`.
- **Expected:** All static ES-module import declaration lines are removed before the browser-style fixture is evaluated as a classic script.
- **Actual before correction:** A remaining `import` triggered `SyntaxError: Cannot use import statement outside a module`.
- **Root cause:** `^import .*;\n` only matched LF-terminated import lines.
- **Correction:** Match every import line through LF, CRLF or EOF with `^import[^\\r\\n]*(?:\\r?\\n|$)`.
- **Regression:** `node --test phase0941-tests.mjs`.
- **Current result:** Passed on v0.10.12 continuation.

## Application defects

No B01–B05 application calculation or workflow defect was established with the independent fixtures and focused tests. No production calculation change was made. Do not interpret that as proof that no defect exists outside the tested cases.

## Prior `sw.js` change

The cache-key-only service-worker change was committed in `c8fec43`; it was not a preserved uncommitted worktree edit. It retained the v0.10.10 pin manifest and was intentionally not carried into the v0.10.12 continuation. Current v0.10.12 pins were verified against all 129 remote Git blobs.
