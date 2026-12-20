# Child Nutrition Part A · independent integration browser QA

Run this test from the application root. Nothing reaches production or uses real child or household data. A fresh browser context with an isolated 127.0.0.1 origin contains only a synthetic assessment, recipe, actuals and stock entries. A second tab verifies stale review denial.

```sh
CHROMIUM=/path/to/chromium \
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
NP_APP=/absolute/path/to/test-candidate \
node --test scripts/child-part-a-integration-browser.mjs
```

The script intentionally checks one connected workflow:

- Legacy Home → Meal Planner → Recipe Studio route and browser back work; legacy recipe/population/calendar/menu/stock localStorage keys remain byte-identical throughout the child workflow.
- A synthetic eligible screening produces a reviewed menu. Review alone does not create a saved calendar. Explicit save is required.
- Observed cooked/served/consumed amounts are entered independently; 63 g is visible in saved actuals and the measured report.
- Stock preview does not mutate the ledger. Explicit posting of actual movements produces a 0.85 kg closing balance. The Meal Planner stock is untouched.
- Four planning/operations and seven cohort report panels are present. A local single-child cohort cannot export aggregates.
- After the registry is changed from a second tab, the original review cannot overwrite measured actuals.
- Reload without an active review shows historical actuals and stock but cannot edit them. In Bengali, no page-wide overflow at 390px or 320px. The same data remains readable on an offline reload with the installed service worker.
- No JavaScript page errors or outgoing third-party requests.

This is technical integration verification, not an accessibility audit, real-device matrix, stock field trial, privacy review, or pediatric clinical validation.

## Receipt

December 20, 2026: Chromium 131 (Playwright, isolated loopback app) 1/1
integration scenario passed against the assembled 0.10.1 candidate, ~39.7 s.
No failures, skips, or runtime errors. This stricter pass included both stale
registry denial from another tab and the persisted measurement report assertion.
