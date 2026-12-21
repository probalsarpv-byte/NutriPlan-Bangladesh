# Meal Planner Workflow Verification

## Source trace

- **Population → requirements:** `guideline-ui.js` saves scoped groups; `guideline-core.js:49–50` chooses per-age/sex source rows and calculates per-group bounds and headcount totals.
- **Recipe:** `recipe-ui.js` delegates to `analyzeRecipe` in `recipe-core.js:15`; `planProcurement` calls the same canonical recipe analysis.
- **Menu/portion/batch:** `unified-menu-core.js:15–63` validates saved recipe snapshots, group portion modes, energy shares, dates and meal slots. `calculateProgramme` delegates each dish allocation to `planProcurement`.
- **Cooking:** `production-ui.js` obtains the selected canonical calculated meal and uses `production-core.js`/`batch-serving-core.js` for actual attendance, capacity, measured cooked mass and explicit reserve.
- **Procurement:** `procurement-core.js:8` computes served amount, production buffer, scaling, edible quantities, EP conversion and source status; `procurement-calendar-core.js` consolidates dated purchases.
- **Calendar/operations:** `captureOperationsDay` captures the calculated plan. `calendar-operations-core.js` stores immutable snapshots and separate actual transactions/service measurements; planning does not post stock.
- **Reports:** programme and operations CSV/report views read those calculation results and keep missing/partial values visible.

## Invalidation and snapshot semantics

- `unified-menu-ui.js:29–31,57–64,97` clears calculated output on schedule edits, marks population dirty, and invalidates/recalculates after food-state changes.
- `production-ui.js:21` clears downstream production when the programme is invalidated or population becomes dirty.
- `procurement-ui.js:26` invalidates captured recipe/population results on food changes.
- Recipes inserted into a calendar are intentional immutable snapshots; changing the library does not silently rewrite an already scheduled recipe. A user must explicitly replace/update the snapshot. Food composition changes recalculate against the active food state.
- Operations snapshots are intentionally historical. `refreshUnrecordedSnapshot` only refreshes a provisional day without actual activity or closure; recorded/closed days are protected.

## Independent examples

`independent-calculation-tests.mjs` checks a 40%-energy lunch split 75/25 across two dishes: for a 2,000 kcal target the dishes calculate 600 and 200 kcal/person, total 800; a 10% rice buffer changes rice purchase quantity but not meal energy. A separate 10-person 50 g serving fixture gives 500 g served/day and 550 g production/day with 10% buffer.

## Executable evidence

- `node --test guideline-tests.mjs energy-reference-tests.mjs general-population-scope-tests.mjs programme-workspace-scope-tests.mjs`
- `node --test recipe-tests.mjs procurement-tests.mjs unified-menu-tests.mjs mixed-programme-tests.mjs calendar-operations-tests.mjs`
- `node --test phase0941-tests.mjs phase0910-integration-tests.mjs phase094-tests.mjs phase095-tests.mjs phase096-tests.mjs phase097-tests.mjs child-unified-operations-tests.mjs`

All passed. The current source model retains recipe snapshots by design; exact browser navigation and rendered reports remain unverified.
