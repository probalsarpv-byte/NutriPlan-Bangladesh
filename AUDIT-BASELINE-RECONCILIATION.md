# Audit Baseline Reconciliation

## Current continuation baseline

- Remote: `origin` → `https://github.com/probalsarpv-byte/NutriPlan-Bangladesh.git`
- Fetched main commit: `a773e686cf9b7dd0e2221e3929f284e90504367c`
- Version: `0.10.12` (`version.json`; `index.html`)
- Continuation branch: `audit-continuation-v01012`, created from that exact main commit.
- No merge or push was done.

## Prior audit branch and commit

- Prior branch: `audit-comprehensive-20261221`
- Prior audit commit: `c8fec43310e07ea25ec05ad362abe9a353c12fe0`
- Commit files: added `AUDIT-PROGRESS.md`, `SCIENTIFIC-REQUIREMENT-CALCULATION-AUDIT.md`, `SYSTEM-ARCHITECTURE-AUDIT.md`, `SYSTEM-AUDIT-MASTER.md`, `SYSTEM-FINAL-CORRECTION-SUMMARY.md`, `SYSTEM-FINAL-REGRESSION-REPORT.md`, `SYSTEM-WORKFLOW-AUDIT.md`; modified `phase0941-tests.mjs` and `sw.js`.
- The audit was performed against v0.10.10 at `1c2cf61`; its assertions do not establish v0.10.12 behavior.

## Service-worker change disposition

The prior commit changed `CACHE` from `nutriplan-v0.10.10-7aea4a9d363b` to `nutriplan-v0.10.10-98105abfb672` but retained the prior 129-entry pinned manifest. That cache-key-only edit was committed (it was not an uncommitted worktree change). It was not carried onto this continuation. Current main has cache ID `nutriplan-v0.10.12-46dfeb659ae4`, 129 pins, and all 129 SHA-256 values match the corresponding `origin/main` Git blobs.

## Test-environment discrepancy

With Windows `core.autocrlf=true`, tracked JS/HTML/CSS files show LF in the Git index and CRLF in the working tree. `refresh-release-cache.mjs --check` hashes working-tree bytes and therefore reports widespread stale hashes. This is a line-ending mismatch, not evidence that the remote manifest is stale. No cache regeneration was run because no source asset was changed and regenerating against CRLF would corrupt the intended deployed-byte manifest.
