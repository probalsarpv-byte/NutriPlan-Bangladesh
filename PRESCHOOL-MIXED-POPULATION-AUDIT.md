# Preschool and Mixed-Population Audit

## v0.10.12 3–5 preset

- `general-population-scope.js:1–24` exposes `['3-5',3,5]` and blocks ages below 3 at general Meal Planner authoring.
- `guideline-core.js:49` evaluates each age and sex and returns the requirement envelope; it does not infer a distribution.
- Independent fixture for a 10-person mixed-sex 3–5 group: protein `[12.7,17.1] g/person/day`, aggregate `[127,171] g/day`; calcium `[500,600] mg/person/day`; energy remains null without a supported age-specific requirement or documented target.
- The preset is retained. It is general planning, not child anthropometry, texture clearance, choking-risk or clinical screening.

## Overlap and duplicate counting

The overlap with under-five Child Nutrition groups is 36–59 completed months. The General 3–5 range also includes completed age 5 (60–71 months), which is outside the Child Nutrition under-five group.

The two population planners have separate saved scopes and no shared person-level identity/deduplication. Re-entering the same children in separate programme plans can therefore duplicate beneficiary totals. The mixed child/general programme requires an explicit distinct-membership confirmation (`mixed-programme-core.js`), but that is an attestation, not automatic identity matching. Do not combine counts from separate workspaces without reconciling cohorts.

## Variants, operations and archives

- `mixed-common-base-core.js:44–79` routes a cooked homogeneous base into measured branches, requires base + reserve + waste mass balance, and records add-in purchases separately.
- General operational books are accepted only with explicit `general-3plus-v2` age provenance; child books use child provenance and mixed/unclassified histories are quarantined by `child-operations-scope.js:9–35`.
- Historical younger-child plans are kept/exported as historical; they are not silently migrated into General planning. Operations tests verify book scope and immutable archive behavior.

## Tests

- `node --test independent-calculation-tests.mjs` — 8 passed.
- `node --test general-population-scope-tests.mjs programme-workspace-scope-tests.mjs child-operations-tests.mjs mixed-programme-tests.mjs` — 21 passed.
- Browser scope tests: 6 skipped because Playwright/browser prerequisites are unavailable.
