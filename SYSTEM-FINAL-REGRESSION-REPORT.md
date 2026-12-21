# System Final Regression Report

> Historical report from v0.10.10 (`1c2cf61`), not the current v0.10.12 main baseline. Current continuation results supersede it; see `FINAL-TEST-RECEIPT.md`.

## Engine verification

The prior repository-wide Node run identified and cleared `phase0941-tests.mjs`; the failure was in test source extraction rather than application behavior. Its complete rerun was on v0.10.10. The focused harness passes again on v0.10.12.

## Targeted commands

```text
node --test phase0941-tests.mjs
node scripts/refresh-release-cache.mjs --check (v0.10.10 historical run)
node scripts/check-offline-closure.mjs (v0.10.10 historical run)
```

## Status

- Test-harness regression: fixed.
- Current `--check` and offline closure commands exit nonzero on this Windows CRLF checkout; all 129 current-main manifest hashes match remote Git blobs.
- Current complete Node suite: not run; focused v0.10.12 suites passed.
- Full browser/PWA and clinical validation: pending.
