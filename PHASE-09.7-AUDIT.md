# Phase 09.7 — Unified workflow audit and corrections (v0.9.7)

## Scope and disposition
Local v0.9.6 baseline, not a live GitHub deployment. Re-ran all 23 baseline suites. Reviewed Population/Calendar handoff, recipe scheduling and allocation, procurement, production/serving, Operations snapshots, stock-register and exports. Existing FCT assets are unchanged. Release candidate, not certified clinical or stable release.

| Finding | Disposition in 09.7 |
|---|---|
| Archive restoration previously changed Calendar without restoring matching Population settings | Explicit reverse handoff restores group profiles, schedule, feeding weekdays and component allocations. Roundtrip regression. |
| Previously saved Population and Calendar can diverge after interrupted save or old archive restore | Persist pending Population synchronization marker; retry pending handoff on initialization; if an unexplained mismatch remains, block calculation and request review/recalculate rather than overwrite either plan silently. |
| Another browser tab can hold stale programme or Population inputs | Storage-event invalidation and write/calculation guard; reload required. This is not a transactional multi-user locking mechanism. |
| Dish shares edited independently, making transient invalid allocation or automatic resplitting confusing | Explicit Apply allocation validates all positive energy shares totaling 100%; original plan unchanged on rejection. |
| Early Operations snapshot can omit later-added dishes | Refresh provisional plan action before any transaction, kitchen log or day closure. Historical plans protected once actual activity exists. Opening transactions also prevent refresh, conservatively. |
| Import of an Operations ledger can retain the previous active/current flag | Recompute current mode from restored programme ID. |
| Starting a new programme could lose active Population context | New ID and empty menu, retaining current group and schedule settings. Explicit confirmation. |
| Draft storage failure previously allowed continued in-memory calculation | Block after failed draft save. No guarantee of atomicity across separate localStorage keys; retain backups. |

## Regression evidence
- Existing baseline 23 suites passed; new phase097 test checks actual bundled FCT, archive roundtrip, invalid custom shares, 70:30 shares, target 800 kcal/person, two consolidated procurement rows, provisional refresh, rejection after transactions or closure.
- Existing 30-day end-to-end and stock-register regression retained, not an independent clinical trial or a real institutional deployment.
- UI wiring checked statically. Cross-tab guard and archive UI interaction are code-review findings, not real browser automation tests. The localStorage storage event does not eliminate simultaneous writes before events arrive. Use one editing tab.
- Imported FCT data, full dynamic translation, independent cell-level scientific verification, actual printing and offline upgrade remain pending. No supplementary B12/iodine source invented. Existing meal share presets remain planning assumptions.
- Existing operations snapshot and actual ledger records are not migrated or overwritten by this release. Saved recipe snapshots remain fixed until explicitly replaced.

## Acceptance gate
Before declaring v1.0, run actual desktop/mobile workflow: calculate Population; save categorized recipes; fill calendar; verify procurement; adjust prices; select date and meal in Serving; enter measured weight; post actual stock and kitchen records; close day; check next-day stock; restore archive and test reload; verify print, offline update and actual upstream FCT. Back up browser data first. Use independently reviewed nutrition reference and recipe calculations before institutional use.
