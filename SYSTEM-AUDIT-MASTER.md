# NutriPlan Bangladesh — Audit Master (v0.10.12 Continuation)

## Verified baseline

- Fetched `origin/main`: `a773e686cf9b7dd0e2221e3929f284e90504367c`.
- `version.json` and `index.html`: v0.10.12.
- Working branch: `audit-continuation-v01012`, created directly from `origin/main`.
- Audit commit reviewed: `c8fec43310e07ea25ec05ad362abe9a353c12fe0`.
- Worktree was clean before carrying forward the single test-harness correction and audit files.
- The prior audit commit contains 7 new audit documents, modifies `phase0941-tests.mjs`, and modifies `sw.js`.
- The prior `sw.js` change set its cache ID to a v0.10.10 value while keeping the v0.10.10 129-entry asset manifest. This is not carried forward. The v0.10.12 service worker is unchanged.
- No remote branch was merged, pushed, or rewritten.

## Work performed on current main

- Carried `phase0941-tests.mjs` import-line parser fix and the prior audit documents; corrected those documents where they overstated completion or described `sw.js` as uncommitted.
- Added `independent-calculation-tests.mjs`: 8 independently derived engineering fixtures.
- Inspected actual source paths for B01–B05 and ran focused calculation, workflow, scope, archive, and storage suites.
- No application calculation/workflow defect was established by the fixtures; no production calculation code was changed.
- A prior test-harness correction remains the only carried code correction.

## B01–B05 results

1. **B01 Population, age, requirements:** Per-age/sex values are enveloped; aggregate totals multiply by headcount without assuming a demographic mix. Maternal increments are added once to a reviewed baseline. See `INDEPENDENT-CALCULATION-VERIFICATION.md`.
2. **B02 Recipe/cooking/portion:** Source values, retention, yield concentration, serving grams, buffer, EP conversion and procurement arithmetic match direct equations. No verified calculation defect.
3. **B03 Child workflow:** The 24–59-month dietary assessment is executable and whole-diet scoped. Age-based protocol menus do not ingest nutrient gaps. Recall-based charts reuse matching recorded foods/grams. Personalized preventive plans require same-day safety gates and independent item review; they are not automatically produced from nutrient gaps.
4. **B04 Meal Planner:** The canonical chain uses shared requirement, recipe, procurement and programme calculation cores. Population and food updates invalidate or recalculate dependent views; planned recipe definitions are snapshots until deliberately replaced. Targeted integration tests passed.
5. **B05 Preschool/mixed/operations:** The 3–5 completed-years preset is present. It queries source values for each age and reports bounds without fabricating age distribution. It overlaps Child Nutrition at 36–59 months; separate planners cannot automatically detect that the same real beneficiaries were entered in both. General 3–5 planning has no child-specific texture/safety clearance. Scope and archive classification tests passed.

## Test environment caveats

- Node: v24.21.0.
- Interactive browser tests: 6 skipped because browser prerequisites are unavailable; browser behavior remains unverified.
- `node scripts/refresh-release-cache.mjs --check` reports all pinned assets stale in this Windows checkout because `core.autocrlf=true` checks out JS/CSS/HTML with CRLF while the manifest hashes LF Git blobs. A direct Git-blob SHA-256 comparison matched all 129/129 `origin/main` pinned assets. Do not regenerate the service-worker manifest to hash CRLF working files.
- `node scripts/check-offline-closure.mjs` also exits nonzero for the same pinned-text line-ending mismatch; it did not report an unpinned dependency in this run.
- Clinical validation, independent source transcription review, real-device PWA and real GitHub Pages checks were not performed.

## Findings and correction status

- Prior `phase0941-tests.mjs` parser correction: retained and passes on current main.
- No B01–B05 application defect reproduced. No speculative application change made.
- The prior v0.10.10 audit marked phases A06–A16 complete without sufficient evidence; that claim is superseded and withdrawn.
