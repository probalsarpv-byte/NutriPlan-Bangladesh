# NutriPlan Bangladesh 0.10.1 — Child Nutrition Part A review candidate

Upstream release base: public NutriPlan Bangladesh 0.9.20, commit
`b5d4e13df65bd3448e07c0375f6d83d60cf6b234`. The original 0.10.0 candidate is included,
not replaced or published. Existing Meal Planner, links, recipes, population and
inventory schemas are unchanged. No NCD work is included.

## Try in the existing app structure

1. Run a localhost static server from this folder, for example `python3 -m http.server 8765`,
   then open `http://127.0.0.1:8765/` in a disposable browser profile.
2. Select **Home → Child Nutrition → Try sample records → Growth monitoring**.
   The two most recent comparable visits show recorded differences without
   diagnosing faltering, judging recovery or changing referral. Demo data never save.
3. With authorised synthetic records only, create a child and test the optional
   mother–child link on the assessment screen. Consent is for this browser only.
   A profile contains an opaque local identifier, not a maternal clinical record.
   Deleting a child also removes its link in the same transaction. No nutrition
   target, maternal health data, or other identity is transferred.
4. In **Population / programme → Menu & serving**, select the screening window
   and reviewed recipe portions. Unknown danger signs/complications, unresolved referrals,
   ambiguous encounters and invalid measurements do not qualify. A window is not clinical clearance.
   Review production and shopping; **Save reviewed calendar locally** is a separate action.
   Record directly measured totals (unknown is blank; 0 is observed zero). For
   raw-stock movements there is an independent preview and confirmation. The
   child register never changes Meal Planner inventory. Reload shows the same saved
   child schedule, measurements and stock, read-only without the current reviewed plan.
5. **Cohort outcomes** and the reviewed menu each offer separate report cards.
   The local growth export is allowlisted and small-cell-suppressed; review risk
   before sharing. No data is uploaded by these features. Do not put personal
   information in recipe/ingredient names or use a shared browser profile.

## Deliberately not enabled

- No automatic child nutrition adjustment or treatment thresholds. The code
  contains a bounded preventive comparator for already reviewed alternatives.
  Without a verified independent reviewer workflow and complete constraints this
  UI withholds it. A generic account or checkbox is not clinical authorisation.
- No clinical growth-faltering classifier, therapeutic amounts, supplement
  dosing, national extrapolation, recovery claims, or hard-coded referral provider.
- Calendar and stock views are child-only. There is no cross-workspace inventory
  transfer, authenticated programme audit, or automatic resume for subsequent
  actuals on a historical plan after reload. No maternal clinical integration or
  health data syncing/multi-device sharing.
- This is a browser-local review build. Browser-local storage is not encrypted
  clinical storage. Local health authority protocol review, field usability,
  data governance and professional clinical validation remain necessary. The
  September 2026 WHO/UNICEF implementation guidance does not prove Bangladesh
  adoption. See the evidence update and defensive review.

## Git and publication

Do not paste over the live site or replace local browser data to test. The
package patch is relative to the pinned main commit; check it in a clean worktree
before applying. A working branch is for checking changes. After sign-off and
GitHub write permissions, merging the reviewed code to `main` would serve both
Meal Planner and Child Nutrition through the same existing GitHub Pages URL.
This package is not a release receipt and does not itself upload or merge anything.

## Verification summary

- 353 automated checks passed with zero failures or skips, including all 216
  synthetic WHO Anthro/AnthroPlus numerical comparisons.
- Independent integrated Chromium smoke passed with synthetic cases: legacy
  navigation and storage preserved, explicit save/stock confirmation, measured
  report and stale-tab rejection, Bengali mobile layouts, and offline reopen.
  Static dependency and pinned asset verification covered 100 assets.
- Online upgrade and rollback preserved exact test-seeded legacy records and
  calculations. A complete installed-service-worker upgrade/rollback is still
  a release gate. See the baseline verification and independent browser receipt.
