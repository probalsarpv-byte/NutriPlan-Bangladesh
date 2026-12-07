# Project handover — NutriPlan Bangladesh
Repository: https://github.com/probalsarpv-byte/NutriPlan-Bangladesh

Current release v0.1.1, Phase 01.1. Static HTML/CSS/JS modules, IndexedDB, PWA, no build/API/backend. Phase 01.1 supersedes original v6 remote numeric seed with bundled PDF-derived dataset, 381 foods, 94 composition fields, 15 categories. Use `data/fct-2013.json` as canonical seed. Do not use the old GitHub composition numbers. Retain existing user data by explicit replacement only. `source_cells` preserves original value, raw token, page, quality. Do not discard custom fields, unknown values, bracket meaning, trace, or units. `reference_only` assays must not be aggregated into physiological antioxidant scores. Main carbohydrate is available carbohydrate; fibre, niacin, beta-carotene and vitamin E definitions differ on bracketed values. Retain exact source data and review separately. Do not claim the source has complete coverage. Source PDF hash and coverage in audit-summary. Bengali-script labels are adapted and still require language review; scientific names not fully extracted. Tests available in tests.mjs. Recipe reference ingredients are intentionally unmapped; do not select arbitrary food IDs.

Next: Phase 02 National Dietary Guidelines for Bangladesh 2025, source traceability, nutrient-specific age/sex/life-stage mapping, iron/zinc bioavailability, food-group targets, meal coverage; no guessed energy or missing requirements. Then Phase 03 recipe engine (ingredient weights, yields, nutrient retention, raw/cooked state, source completeness). Phase 04 population/portion/procurement; Phase 05 optimization; Phase 06 institution planning; Phase 07 reporting and operations; Phase 08 final scientific and technical audit. Read original guideline PDF for exact values, retain contradictions for review. Validate both mathematical and scientific assumptions before any procurement recommendation. Preserve all prior tested features, release docs and data versions.

## Phase 02 delivered (v0.2.0)
`guideline-core.js` exposes FIELDS, validateGuideline, validateGroup, groupRequirements and calculate. `guideline-ui.js` owns population UI and saves config under localStorage key `nutriplan-population-v2`, independently of the existing IndexedDB food state. `data/guidelines-2025.json` is immutable bundled source; raw rows carry page, sex, age band, stage, component, raw value and optional warning. `calculate` returns `details` per group and `totals` with range/null, coverage, known count and separately identified subtotal. Preserve source uncertainty and do not compare REq with RAE/DFE/NE without validated compatibility. Phase 03 should build a separate recipe calculation engine against all 94+ composition fields and reference-only flags, using measured cooked yield/approved factors, and test partial/trace values. No automatic population recipe scaling or adequacy in Phase 02. Keep original Phase 01.1 food data and local state intact. Full source verification, browser/PWA and live deployment checks pending. See README Phase 02 for limitations and commands.

## Phase 03 delivered (v0.3.0)
`recipe-core.js` exports `analyzeRecipe(state,recipe,profiles)`; returns inputWeight, finalWeight, servings, portion, lines, rows (raw/cooked known totals/status/coverage, normalized amounts, contributions with source pages), warnings. `recipe-ui.js` uses `getFoodState()` exported from `app.js` and listens for `nutriplan:foods-changed`; active local edits and custom nutrients are reflected. Recipe definitions saved under `nutriplan-recipes-v3` and are not immutable nutrient snapshots. Phase 04 should consume recipe output and Phase 02 targets only after checking full data status, compatible nutrient definitions, known yield, per-group energy and serving constraints. Do not equate partial totals to known full totals or combine reference-only assays. Retention profiles are explicitly selected, no automatic extrapolation; stable macro assumption must be explicitly confirmed. Standard recipe mappings still manual. Food and guideline source data unchanged. Browser navigation blocked in this environment; independent source verification and live workflow test pending. Run all three test suites before next release.

## Phase 04 delivered (v0.4.0)
`procurement-core.js` exports `planProcurement(state,guideline,config,recipe,profiles,options)` and `planBasket(guideline,config)`. Uses `calculate` and `analyzeRecipe`; options include feeding days, preparation buffer %, per-group manual cooked grams or energy mode, and optional procurement-only EP overrides with source. Returns count, served/production grams, programme production, group checks, aggregated purchase rows, dynamic nutrient supply and warnings. Preserve complete vs partial, trace/missing, reference-only, bracketed and incompatible definitions. `procurement-ui.js` captures current editor definitions via new exports in guideline-ui and recipe-ui; invalidates stale outputs on editor/data changes. Local plan storage `nutriplan-procurement-v4`. DDP reference food basket is separate, requires explicit cohort rationale and never auto-scales children. No inventory, pack rounding, prices, optimization or validated clinical recommendations yet. Phase 05 next: constrained recipe optimization, guideline compliance and richer adequacy analysis. Run all four test suites before release. Data files are unchanged from Phase 03. GitHub at audit still Phase 02; combined update includes Phase 03 and 04. Browser navigation blocked; deployment and scientific review pending.


## Phase 05 (v0.5.0)
Central concept: ONE cooked formulation for every group, only serving mass differs; aggregate production = sum(count × cooked grams) × buffer, procurement scales the SAME base formulation. Do not generate separate recipes per group. `optimization-core.js` is pure deterministic selected-target solver with bounded mass-transfer search, explicit ingredient and portion limits and candidate yield rationale; `optimization-ui.js` captures editors and transfers valid model to `loadOptimizationPlan` in `procurement-ui.js`. Missing/incompatible/bracketed selected data blocks model. No global optimization claim. Full reports through Bulk & Procurement. Keep all earlier CSV and source provenance and five test suites. Next phase: institutional menu/program planning and cost/seasonal constraints. Browser verification and independent scientific review remain pending.


## Phase 05.1
Premium workspace, grouped data settings, linked navigation, partial Bengali localization, report shortcuts, theme and version checks. Calculation cores unchanged. Full localization, project draft wizard, ZIP report export and browser validation remain pending. Save editor work before refreshing.

### Phase 05.2
Added programme.js, zip-core.js, wizard and draft APIs, expanded dictionary and cache version. Scientific cores and data unchanged. Remaining: full translation including CSV, full draft persistence, browser integration and accessibility audit. Test wizard navigation, restore, report ZIP and cache update on deployed site before Phase 06.

## Phase 06 handover
New menu-core.js, menu-ui.js, menu-tests.mjs. User prices only, BDT/kg as purchased. Missing prices/EP block complete total and budget balance. Menu entries represent feeding occurrences; calendar scheduling, seasonal substitutions, full-day aggregate adequacy, complete bilingual dynamic labels and browser testing remain outstanding. Six automated suites passed. No live deployment performed.


## Phase 07 — Operations
Historical calculated menu snapshot, user-entered actual purchases, opening stock, raw usage and waste, actual price, closing stock and purchase variance. Cooked/served/waste mass balance is separate. Blank is unknown, not zero. One locally saved operational record; no transaction ledger or actual nutrient intake inference. Duplicate menu entries supported. Calendar, seasonal substitution, full translation and daily multi-meal adequacy remain pending. Browser integration not verified.


## Phase 07.1
Adds calendar assignment for consecutive menu runs, daily group-specific reference screening, and a local dated stock ledger with continuity checks and CSV exports. Distinct cohorts require unique labels; same-day group profiles must match. Calendar snapshots must be recaptured after menu edits. No actual intake inference. No bundled prices. Full translation, seasonal substitutions, programme history, calendar persistence and browser integration remain pending.


## Phase 07.2 — stability patch
- Daily reports invalidate when menu entries change; calendar dates persist for matching menu snapshots. Daily and ledger CSV included in report center.
- Reject duplicate group labels; guard incompatible units and bracketed source values; cooked water stays unknown when cooking adjustment is used.
- Menu CSV UTF-8 BOM and additional Bengali labels. No bundled prices or database changes.
- Remaining: full translation, bilingual CSV schemas, seasonal/substitution workflow, multiple programme history, full calendar grid, browser and independent scientific audit.


## Phase 08.1 — Scientific Engine Reconstruction (v0.8.1)
See [PHASE-08.1-NOTES.md](PHASE-08.1-NOTES.md) for implemented changes, source references, test instructions and remaining gates.

## Phase 08.2 handover
Use smart-recipe-core.js and recipe-reference-data.js for method suggestions, EP provenance, automatic yield and template approval. The canonical analyzeRecipe function supports yieldMode auto and returns yieldInfo; procurement uses line EP overrides. Preserve current local data and FCT sync bridge. Next Phase 08.3: canonical meal allocation and multi-dish calendar; see PHASE-08.2-NOTES.md.

## Phase 08.3 handover
New modules: unified-menu-core.js (pure validation, calendar copy, calculation and dated purchase detail), unified-menu-ui.js (programme editor/library/reports), unified-menu-tests.mjs. `getUnifiedProgramme()` returns a cloned programme definition; `getCalculatedProgramme()` returns a cloned current calculation or null if invalidated. Purchase records contain date, slot, recipeId, code, name, edible_g, purchase_g (nullable), ep, source. For Phase 08.4, aggregate selected dates by verified purchase identity, preserve missing purchase weight, apply stock only as a recommendation, add user-entered prices and budgets, and do not mutate inventory from planning. Existing legacy menu and operations remain independent. See PHASE-08.3-NOTES.md.
