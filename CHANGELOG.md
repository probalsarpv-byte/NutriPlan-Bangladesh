# Changelog

## 0.10.14 · Programme and intake review

- Day/night workspace cards, planned servings based on feeding days, and incomplete/unallocated row counts.
- Recorded intake preview with known amounts and links back to unresolved entries; preserves the original nutrient and growth calculations.
- Explicit warning on failed draft saves before changing guided steps. Four concurrent, integrity-checked offline downloads with a waiting-worker indicator.

## 0.10.13 · Individual child visit workflow and mobile navigation

- Guides the same child and visit from records through growth, feeding, measured intake, integrated report, review, age-based guidance and referral/follow-up. Urgent referrals remain separate; previous visits and locally stored data are not replaced.
- Adds searchable food and recipe intake with separate served/consumed amounts, age-appropriate eating occasions, cooked-yield scaling and transparent incomplete data.
- Shows under-six-month breastfeeding support instead of complementary-food charts; keeps reviewed age-specific chart eligibility for 6–59 completed months.
- Improves Individual dashboard visual hierarchy, forms, local-care summaries, responsive bottom tabs and step-by-step navigation. Scientific sources remain in Home → References.
- A report approval is a review acknowledgement in the current tab, not clinical authorization. No therapeutic diets, prescription guidance or new clinical certification are introduced.

## 0.10.12 · Premium Green and preschool planning

- Adds the 3–5 completed-years preset to Meal Planner Population Planner. Child Nutrition and its under-five-specific controls are unchanged; general planning is not an age-specific texture assessment. Existing legacy archives remain accessible.
- Uses ivory, emerald and clay accents in a lighter dashboard, with Individual and Group entry cards before the summary counts.
- Applies matching surfaces, clearer forms and table stripes to child routes while preserving printed reports, scientific logic, saved records and the Meal Planner.

## 0.10.11 · Home reference library

- Keeps adult-cohort planning off Meal Planner Overview without removing ordinary population planning.
- Moves scientific source links to Home → References, including calorie, life-stage, child, food and recipe sources. The calculator and saved data are unchanged.

## 0.10.10 · Child Nutrition and data presentation

- Redesigned the child dashboard and Individual and Group screens with clearer hierarchy, layered surfaces, responsive controls, and light/dark palettes.
- Improved readability of data tables, food search results, recipes, and reports without changing calculations, workflows, or saved records.

## 0.10.9 · Child Nutrition dashboard and group workflow

- Removes the mixed-cohort workbench from the Meal Planner overview. Group-based child programmes remain in Child Nutrition. Existing general planning tools and saved programmes are unchanged.
- Child Nutrition opens on a dashboard with separate Individual and Group choices. The Group sidebar guides users from ages to recipes, meal portions, batch, cooking, and calendar procurement/budget.
- Child recipes reuse the exact canonical Recipe Studio editor for manual drafts and guideline copies; plans still require age-specific suitability checks.

## 0.10.1 · Child Nutrition Part A expanded review candidate

- Adds consent-based pseudonymous local maternal links, descriptive latest-visit comparisons, and 11 standalone bilingual programme reports.
- Saves reviewed child calendars and aggregate observations to a separate browser ledger; posts child stock only after explicit preview and confirmation. Historical entries are read-only without the current reviewed plan.
- Withholds cohorts without explicit recorded safety observations; rejects stale registry, recipe, and source inputs for durable operations.
- Stages a reviewer-gated preventive menu comparator; no automatic treatment, correction or cross-workspace stock transfer is enabled.
- Not published or qualified for clinical use. See CHILD-PART-A-0.10.1.md for scope and remaining release gates.

## 0.10.0 · Child Nutrition workspace (review candidate)

- Home now separates the bilingual Meal Planner and Child Nutrition workspaces while preserving existing links and data.
- Adds exact-age local registry, WHO growth charts, concurrent screening findings and referral support, observed feeding recall and descriptive local reporting.
- Adds separate reviewed child meal, nutrient density and production/procurement previews using canonical recipes; no legacy writes or treatment automation.
- Pins official WHO datasets for offline use, with numerical test evidence and explicit limitations. External clinical review, full programme operations integration and deployment remain separate.

## 0.9.20 · Multi-dish cooking and serving

- Choose multiple saved recipes per meal in a searchable bilingual list. Saved batch dates open individually; daily nutrition adds selected dishes across meals without substituting missing components.
- Cooking & Serving uses the selected date and meal directly from Batch & Serving and shows each dish's group portions. Enter the whole measured batch per dish, or use the supported recipe yield. A shortfall changes portions only in an explicit preview.
- Programme Calendar moved to legacy navigation; earlier reports, stock histories and Calendar data remain intact.

## 0.9.19 · Day-by-day Batch & Serving

- Start with the saved Population schedule and its feeding dates and meal slots, or choose manual dates. Select one or more dishes per meal, optionally repeat a menu over a date range, or copy matching Calendar snapshots without modifying Calendar or Population.
- Shopping shows gross kg by date and whole-period totals. Edible ingredients for cooking and cooked serving quantities remain separate. Unknowns are shown explicitly; selected-meal coverage is not a claim about a complete day.
- Compare daily per-person amounts, percentages, remaining and above-reference amounts by group. The Batch report uses Bangladesh NDG first; verified blanks may use IOM 1998 riboflavin RDA or NASEM 2019 potassium AI for applicable healthy groups only, without replacing conflicts, unverified sodium values or incompatible composition definitions.
- Bilingual Batch & Serving labels and tables. The former single-dish tools remain available separately within the tab.

## v0.1.1 — Phase 01.1
- Reconstructed main FCT and annex 1–5 by code and PDF coordinates. Added 67 composition fields, 94 total. Bundled source JSON/CSV and cell-level provenance. Preserved reported zero, trace, bracket and missing values.
- Recovered EP, minerals and vitamins; audit missing EP and anomalous proximate totals. No silent imputation.
- Added Tables 5–7 cooking factors and Annex 6 recipes as reference datasets.
- Updated existing Phase 01 dashboard, CSV studio, registry and PWA shell. No silent replacement of locally saved data. Added old-data backup export.
- Core/schema and dataset regressions passed. Actual GitHub Pages and real-device validation pending; scientific cell-by-cell review pending.

## v0.1.0 — Phase 01
Local-first dashboard, food browser, registry, import/export, validation and offline shell.

## 0.2.0 — Phase 02 (2026-12-07)
- Added National Dietary Guidelines 2025 Annex 8 source registry, general dietary targets, DDP and age-specific guidance.
- Added population calculator with source-linked bounds, group-level iron/zinc and maternal controls, explicit energy, meal coverage, CSV and local save.
- Preserved Phase 01.1 FCT data files byte-for-byte; updated cache and navigation.
- Existing and new deterministic tests passed. Browser navigation blocked by environment; live verification pending.

## 0.3.0 — Phase 03 (2026-12-07)
- Added Recipe Studio using the active IndexedDB food dataset and registry, ingredient weight conversions, explicit cooking retention, measured or reference yield, per-serving and gram portions.
- Added complete 94+ field output, source-linked ingredient contributions, partial/missing/trace and reference-only handling, local recipe library and CSV/JSON export.
- Added FCT standard recipe drafts and selectable cooking references, requiring explicit food mappings and factor applicability.
- Phase 01–02 regressions and new recipe calculation tests passed. Live/browser verification pending (administrator blocks local navigation).

## v0.4.0 — Phase 04
- Integrated current recipe and population editors with manual or energy-target cooked portion sizing.
- Added programme feeding days, preparation buffer, ingredient aggregation, edible/purchase weight estimates, documented procurement-only EP overrides and local plan save/restore.
- Added group target screening, all active nutrient fields for programme and groups, four CSV reports, and editable DDP reference food basket planner.
- Preserve all existing data and calculation modules; update offline cache. Combined Phase 03/04 update package for repository observed at Phase 02.
- All four calculation suites and syntax/static checks pass; browser navigation blocked, live testing pending.


## v0.5.0 — Shared recipe optimizer
- Confirmed Phase 04 uses a single homogeneous recipe and group-specific cooked portions.
- Added per-group energy and selected nutrient constraint screening, explicit portion bounds, requirement-range policy, locked ingredient weights, bounded deterministic common recipe adjustment, food-group input allocations and daily guideline reference observations.
- Added explicit transfer to procurement only for selected-target feasible model; full dynamic nutrient report retained.
- Five automated suites and syntax/navigation checks passed; independent scientific and live browser validation pending.


## Phase 05.1
Premium workspace, grouped data settings, linked navigation, partial Bengali localization, report shortcuts, theme and version checks. Calculation cores unchanged. Full localization, project draft wizard, ZIP report export and browser validation remain pending. Save editor work before refreshing.

## 0.5.2
- Guided programme navigation, population/recipe draft save and restore, expanded Bengali UI dictionary, ZIP of available CSV reports. No scientific engine changes.
- Limitations: draft does not store procurement/optimizer controls; CSV schemas remain English; dynamic translations incomplete; browser integration unverified.

## 0.6.0
- Menu snapshots, consolidated procurement, optional user pricing and budget comparison; three CSV exports.
- Expanded Bengali labels, wizard draft autosave, navigation invalidation refinements. No scientific data or existing calculation core changes.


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

## 0.8.2 — Smart Recipe Studio
- Source-matched automatic single-food yield, conditional recipe weight controls, ingredient cooking method/RF suggestions, sourced EP overrides carried into procurement, Quick Add, measured household conversions and reviewed standard recipe drafts. See PHASE-08.2-NOTES.md for limitations.

## v0.8.3 — Unified Meal & Menu Planning
- Added date-based programme calendar, meal distribution presets and custom shares, multi-dish group-specific serving calculations, daily nutrition screening, local project library and five CSV reports.
- Preserved legacy workflows and original data files; see PHASE-08.3-NOTES.md for limitations and testing.

## v0.8.4 — Intelligent Calendar Procurement & Budget
- Added inclusive date-range consolidation, optional user-entered BDT/kg prices and quote metadata, stock/reserve planning deduction, per-period gross food budget comparisons, reviewed alternative dish recalculation and three CSV exports.
- Calendar/food/price changes invalidate dependent results; original data files preserved. See PHASE-08.4-NOTES.md for limitations and workflow.

## 0.8.5 — Calendar Operations & Reporting
- Immutable day-level calendar plan snapshots, programme-specific actual purchase/issue/raw waste ledger and chronological balance checks.
- Kitchen production/serving, unserved and plate waste separation; no automatic raw stock deduction or actual-intake inference.
- Confirmed opening stock transfer into date-range procurement, stale ledger import invalidation, history, validated JSON backup and four CSV reports.
- 14 regression suites passed; browser smoke blocked. No bundled data changed. See PHASE-08.5-NOTES.md.

## Phase 08.6 — Premium UX & User Manual

Main workflow navigation, advanced tools disclosure, Beginner/Professional navigation preference, expanded bilingual labels, searchable bilingual manual, six-step guided tour, contextual help, isolated calculated training demo, optional bilingual report ZIP headers, language-independent snapshot capture. See PHASE-08.6-NOTES.md and USER-MANUAL.md. No data or scientific core changes. Remaining: full dynamic translation, individual bilingual CSV, browser and independent scientific validation.

## 0.9.1 — Phase 09.1
- Tightened EP, metadata, finite nutrient and cooked mass validation; blocked repeat retention on prepared foods.
- Explicit prepared-food purchase basis, duplicate formulation guard, propagated recipe assumptions, older-adult average consent and component override capture warning.
- Actual day closure and unrecorded vs confirmed zero; price date validation and coherent hash-pinned shell update.
- Data files unchanged; see PHASE-09.1-NOTES.md for unresolved release gates.

## v0.9.2 — Population & Recipe Formulation
- Programme dates, meal allocation, complete requirements, Calendar handoff and daily component allocation.
- 100 g edible defaults, live nutrition and ingredient contributions, optional cooking, separate recipe libraries.
- New regression tests and updated release cache. Data unchanged.

## Phase 09.3 (v0.9.3)
Combined Phase 09.2 + 09.3; yield-free energy scaling in Calendar, per-dish attendance preparation, measured serving and print/CSV, null-preserving Operations snapshots and explicit measured-weight handoff. See PHASE-09.3-NOTES.md for workflow and limits.

## v0.9.3.1 — Developer credit and voluntary support
- Shared footer credit; bilingual Contact & Donation view; phone and email links.
- No payment gateway or mandatory donation; calculation engines and data unchanged.


## Phase 09.4 (v0.9.4)
Task-first Calendar, categorized recipe library, validated population auto-sync with compatible menu preservation, editable automatic meal allocation, selected-meal preview and separate production/serving workspace. See PHASE-09.4-AUDIT.md. This is a release candidate, not v1.0.

## Phase 09.4.1 (v0.9.4.1)
- Calendar procurement opens with the current calculated programme automatically; no manual capture needed. Whole programme is the initial range.
- One shopping table with automatically aggregated purchase kg, editable BDT/kg, live line cost, price completeness and total or explicitly partial subtotal. No supplied market prices. Prices persist locally on committed changes; storage failures are disclosed.
- Optional stock deduction, reserve, price metadata, budgets and alternative analysis retained. Changing the start date pauses previous stock deduction. Current reports invalidate when calendar or food data change; full costs remain unknown for incomplete quantities or prices.
- Existing source database and calculation engines preserved; no actual inventory transactions generated by planning.

## v0.9.5 — Smart Calendar & Serving
See [Phase 09.5 notes](PHASE-09.5-NOTES.md). Weekly feeding schedules, editable meal grid, Reports-based nutrition screening, and planned vs measured serving.

## 0.9.6
- Combined 09.5 + 09.6: programme-linked stock register, atomic multi-food actual movements, opening/closing carry-forward, three operations tabs, kitchen preview and period logistics CSV.
- Existing ledger schema and all 12 bundled data files retained. Real browser validation remains pending.

## 0.9.7 — Unified workflow audit and corrections
- Atomic dish energy-share editing; synchronized archive restore; pending population sync and cross-tab guards; protected provisional plan refresh; correct ledger restore context; new programme retains population and schedule. Existing data files unchanged. See PHASE-09.7-AUDIT.md for evidence and release blockers.

## v0.9.8 — Offline release, data integrity and calendar corrections
- Rebuilt the offline asset manifest from exact repository bytes. Four published CSV files had LF line endings while v0.9.7 expected CRLF checksums, preventing offline installation. Added a repeatable manifest refresh/check and fixed CSV line endings in Git.
- Food database writes now compare the saved state in the same IndexedDB transaction as the write. A stale tab cannot overwrite newer data; file replacement and its rollback copy commit together. CSV and JSON import reject stale file selections.
- Calendar and Population Planner agree that partial coverage requires at least two meals. Date inputs use a locale-independent Dhaka date; calendar selection stays in sync with its visible date input; applying the NDG reference checkbox recalculates instead of leaving stale reports.
- The update control explains how to close/reopen the app without unnecessarily reloading the old app. No nutrient values, reference data, local storage keys or saved data formats were changed.

## v0.9.9 — Faster ingredient entry
- Search for a food and add that exact result in one click. The list shows the source name, preparation clue and Food ID, and stays available for the next ingredient.
- Adds searchable Bengali, English, Roman Bangla and Food ID entry, feedback, a clear action, and touch-friendly row buttons.
- Keeps measured household weights tied to the selected Food ID; adding a different food uses the usual editable starting weight without consuming the pending measure.
- No change to nutrient data, recipe calculations or saved recipe format.

## v0.9.10 — Life-stage population planning
- Add separate aggregate adolescent, pregnancy, lactation, and same-person overlap cohorts; preserve source bands and count each person once.
- Use a documented baseline with National Dietary Guidelines for Bangladesh 2025 stage increments, or use a documented final energy target without any increment.
- Menarche-specific iron applies only to the source age split (11–14). Maternal iron conflicts and simultaneous-stage references remain unresolved, not zero.
- Population requirements follow the existing Calendar, procurement and production workflows. Cohort changes invalidate stale outputs and cannot silently reuse manual portions.

## v0.9.11 — Population-first recipe batching
- In Recipe Studio, load the saved population and select a planned meal. Scale the fixed recipe once for all groups, with per-group energy or documented gram portions.
- Separate cooked serving, kitchen input, purchase-weight and actual-cooked reconciliation; CSV includes the distinct quantities. The recipe and population are never changed by the preview.
- Compare a saved alternative without replacing the original. Separate unallocated or unavailable nutrient comparisons from demonstrated shortfalls, and do not reuse multi-meal targets as a single-meal allocation.

## v0.9.12 — Source-based cooked yield and nutrition
- Adds a guided cooking profile, water entry, source-matched retention and a live raw/cooked nutrient preview. Exact FCT yield references remain narrow; no generic mixed-recipe factor.
- Save a one-time same-kitchen cooked-weight observation for the same recipe proportions, food/method and setup. A changed basis invalidates the estimate; measured weight remains optional.
- Interlinks with fixed Population batch sizing and the existing Calendar engine. An unresolved yield allows only eligible energy-based ingredient estimates; gram portions and cooked weight stay unresolved.
- Preserves original recipes, food data, and NDG references. No blanket replacement of missing retention factors or unmeasured nutrient content.

## v0.9.13 — Reviewed fixed Population energy targets
- Added age/sex/activity FAO/WHO/UNU group reference estimates with explicit approval and documented custom totals; adult estimates require group mean weight. Supported maternal stages add the applicable Bangladesh NDG increment once.
- Mixed or broad-age groups use actual subgroup counts for a weighted preview; split into exact reviewed groups before serving calculations. No midpoint of the Bangladesh adolescent envelope or 50/50 composition assumed.
- Saved targets flow to Recipe Studio and Calendar through the existing Population handoff. Nutrient references, food composition data and v0.9.12 modes remain unchanged.

## v0.9.14 — Per-person population energy input
- Two choices: fixed calculation or manual kcal per person per day. The preview multiplies by headcount. Older records keep their original calculation history; exact accepted targets reopen with the same daily amount.

## v0.9.15 — Pregnancy and lactation fixed calories
- Use the selected maternity stage, female reference and a supported age band directly in the estimator. Shared-FAO-equation age bands no longer require fake exact age or count entry. Enter actual representative baseline weight and habitual activity, then use the explicit Calculate calories control. Overlap/unknown stages remain manual review only.

## v0.9.16 — Recipe Studio before/after and Batch & Serving
- Keep the before/after nutrient views and conditional cooking settings in one panel. Save directly below ingredients.
- Move batch and serving into a dedicated tab with explicit saved-recipe selection; keep original Production and Calendar tools.
- Add three FAO Bangladesh recipe drafts without transferring cooked yield or assigning ambiguous ingredients. Centralize recipe sources under Overview.

## v0.9.17 — Direct Batch & Serving and cooked kcal guidance
- Batch & Serving has its own sidebar link immediately below Recipe Studio, with linked Population and recipe views.
- Exact approved Plain Khichuri uses the published cooked FCT source without a second checkbox. Explicitly confirmed kept-liquid moist cooking activates only matching macro estimates; confirmed source values take priority.
- Distinguish missing group targets from incomplete recipe energy and link back to the selected recipe's cooking settings.

## v0.9.18 — Full-day nutrient reference coverage
- Batch & Serving reports each dish contribution versus the whole-day group reference, with percentage covered and percentage/amount remaining. No implicit nutrient quota by meal.
- Calendar Reports combine served amounts by programme date and group, distinguish incomplete amounts from zero and show the same daily comparison.

## 0.10.2 · Child Nutrition completion and unified integration (review candidate)

- Child care profiles, visit drafts and immutable histories, separately retained WHO
  calculations, observed diet and linked intervention records, growth comparison,
  follow-up and local recovery workflows.
- Extended source-scoped child nutrient references, catalogue coverage and
  food/recipe-based recall; missing composition, trace, nutrient chemical forms,
  breastmilk assumptions and clinical eligibility remain distinct.
- Shared child recipe source manifest, reference-linked compatibility checks and
  bounded preventive candidate validation gated by independent review.
- Direct/screened child cohorts and mixed groups, shared base/variant routing,
  mass-balance, canonical operations transfer and same-plan re-review.
- Retained prior independent archives; optional conservative historical transfer.
  No automatic inventory allocation, cross-institution merge or stock posting.
- Explicit private backup consent, institutional CSV note suppression and
  exact version comparison for the PWA update notice.

## 0.10.3 · Guideline recipe calculations

- Child guideline recipes now expose cited ingredient gram weights, mapped or suggested Bangladesh FCT food IDs, reported batch yield, and independently calculated nutrient values.
- Open a working copy in Recipe Studio to verify oil, variety and blends. Editing the ingredient or treatment model invalidates the original yield assumption.
- Contradictory pumpkin soup source entries remain visibly unresolved; no original publication content or recommendation is presented as clinical approval.

## 0.10.4 · Complete complementary-feeding booklet catalog

- Included all 11 named FAO/BBF booklet recipes in the shared picker.
- Added calculated profiles with published batch weights when available. The English pumpkin soup table is a calculable source scenario with its documented conflict and no editor import. The dry mix uses a declared dry-input basis instead of a guessed cooked yield.

## 0.10.5 · Automatic child meal-chart drafts

- Generate and print one-day or seven-day charts from a typical quantitative recall at the current visit, using exact eligible FCT foods and the amounts already consumed.
- Weekly drafts reuse the observed day and do not represent a varied seven-day menu or a nutritionally complete plan. No automatic institutional transfer, clinical sign-off, therapeutic recommendation or new prescribed portion is created.
- The same age, referral, feeding and documented allergy checks apply. Changing recall inputs clears the chart; printing revalidates the current visit and chart.
- Added a dedicated recipe tab inside Child Nutrition, available without opening a visit. Cooked quantity lookup stays in that workspace; the individual workflow no longer sends users to institutional planning.

## 0.10.6 · Separate workspaces and guided child assessment

- Home opens either Meal Planner for All or Child Nutrition; each workspace has its own sidebar, with direct Home return.
- Child dashboard shows local activity and opens registration, draft resumption, new visits, and follow-up. Growth can be previewed before saving a separate encounter and compared against prior records.
- IYCF questions and indicators only appear when eligible for the selected visit. The previous-day/night assessment is analysed without writing, then saved separately; prior-week habits are a separate dietary context. Age-ineligible visits retain general dietary assessment.
- Child diet intake forms support quick selections and known amounts. Integrated reports combine the visit's growth, recalled feeding and food, applicable plan, and referral/follow-up. Source and local record controls are grouped under Nutrient references.

## 0.10.7 · New age-based child menus after the report

- Fixed six mismatches found while walking real mobile visits: analysis history stopped before reports, reports stopped before planning, missing safety inputs had no next action, automatic charts repeated recall, child group planning/outcomes appeared under Meal Planner, and the print surface included the local picker.
- Added a direct path from the assessment and dietary analysis into the integrated report, then a Bangladesh NDG age-based day/week menu with named meals, stage-appropriate texture, optional snacks and independently selectable alternatives. Actual food intake is not copied into the protocol menu or overwritten.
- Moved child-only group meal previews and aggregate outcomes into Child Nutrition; mixed institutional planning, calendars and stock remain canonical.
- Integrated reports open a detached sanitized print view with no local child or visit IDs. Growth/referral, current-age and documented feeding safety gates are retained. Historical and unsupported cases are not treated as clinically approved. Example raw weights and infant mL guidance are not represented as individual grams or required consumption.

## 0.10.8 · Child Group workspace and five-year boundary

- Child Nutrition now has separate Individual and Group-based tabs and direct routes. The group workspace has its own anonymous age-band menus, canonical reviewed programme tools, child recipe library, and historical records.
- Group menus show the exact selected portion and age-stage texture guidance for each cohort, plus dated calendar, production and procurement previews. Shared-base texture adaptation and separately reviewed variants use the existing common-base engine; infant complementary planning is blocked below six months.
- Saved eligible child books use the same Calendar Operations panel inside Child Nutrition; the selected book is scoped and never shown in General when leaving. Historical child archives may be opened without stock changes. A new approval to post actuals still needs independent verified evidence.
- General authoring starts at five completed years. Population and programme forms, imports, transfers and calculations reject under-five or mixed-boundary records. General recipe/library/calendar navigation no longer offers dedicated child tools. Older plans remain byte-preserved and available in child archives; age-ambiguous or hybrid stock books can be exported as original historical files only.
