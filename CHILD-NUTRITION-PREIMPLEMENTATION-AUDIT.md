# Child Nutrition — pre-implementation repository audit

Baseline retrieved from GitHub main on 2026-12-20: **v0.9.20**,
`b5d4e13df65bd3448e07c0375f6d83d60cf6b234` (PR #13). Checked clean Git tree,
version.json and changelog before editing. Prior merges #12 and #11 added
day-based batches and daily nutrient comparison. The checked-out main is the
test baseline; no old deployment staging was used.

Baseline command: `node --test *tests.mjs`, Node v24.24.0, **51 passed, 0
failed, 0 skipped**. This includes simulated release-cache lifecycle tests; not
a browser or an official WHO validation. No npm/package.json or GitHub Actions
test pipeline at this revision. README and handover have historical headings;
version.json plus changelog identify the running release.

## File-level dependency and integration matrix

| Repository files | Verified behavior / existing feature | Child integration decision |
|---|---|---|
| app.js, index.html, workspace.js, ux-core.js, ux-ui.js, styles.css | Hash views, navigation, document language and events. Food state via getFoodState; DOM events include nutriplan:view-changed, language-changed, foods-changed. | Extend routing, keep all old hash paths valid, group prior tools under Meal Planner; child UI isolated; reuse locale/theme without translating values. |
| app.js, food-storage-core.js, food-sync-core.js, core.js, zip-core.js | Food state in nutriplan-bd-v1/data IndexedDB; source and revision checks; explicit local imports. | Reuse immutable food snapshot in memory for planning. No health records via existing food exports or sync. |
| guideline-core.js, guideline-ui.js, energy-core.js, energy-reference.js, nutrient-fallback.js | validateGroup and calculate require completed integer ages 1–120; pregnancy/lactation/overlap, energy provenance, saved local population and meal-scale refs. No infant age-in-days model. | Keep untouched; reference maternal data via optional local programme link, without transferring targets. Separate child requirements (no adult fallback). |
| recipe-core.js, recipe-ui.js, recipe-batch-core.js, recipe-reference-data.js, smart-recipe-core.js, formulation-core.js, recipe-library-additions.js, compatibility-core.js | Recipes, cooked analysis, source/compatibility, library, conversions and yield; age suitability not evaluated by these modules. Recipe batches run programme requirements. | Use canonical analysis and library, never assume safety from composition. Require reviewed texture/age/allergens, and known yield for portions. Do not call adult batch validation with infants. |
| optimisation (optimization-core.js / optimization-ui.js), daily-targets-core.js | Shared adult requirements and group solver; targets and chemistry compatibility. | No generic solver for infants or acute screening. Only candidate child corrections with proven independent suitability and references. |
| programme-requirements-core.js, programme.js, workflow-core.js, unified-menu-core.js, unified-menu-ui.js | programmeRequirements/calculateProgramme/selectedMealPlan validate legacy groups and assume all dishes apply to groups; applyReviewedProgramme can write legacy population/schedule. | Never call adult programme writer for a child draft. Separate scope and reviewed result, dedicated cohort IDs; any interoperability must explicitly map a verified result shape, not fake integer ages. |
| batch-program-core.js, batch-program-ui.js, batch-serving-core.js, batch-serving-ui.js, production-core.js, production-ui.js | Existing legacy plan, portions and cooking/serving; production renderer consumes calculated snapshots. | Can reuse neutral production arithmetic only after adapter proves shape, rated grams and source status. Preserve measured vs estimated and plan vs actual. |
| procurement-core.js, procurement-calendar-core.js, procurement-calendar-ui.js | Lot and date aggregation, price optional, edible portions, unresolved lines kept separate. | Review child snapshot seam; never treat missing yield/edible portion as zero or transfer automatically. |
| operations-core.js, operations-ui.js, calendar-operations-core.js, calendar-operations-store.js, calendar-operations-ui.js, stock-register-core.js | Local programme operations and lot ledger with separate actual records and validation; scoped keys and external-change protections. | Reuse only with separate programme identity and review; not a child registry; no implicit stock mutations. |
| sw.js, version.json, manifest.webmanifest, scripts/refresh-release-cache.mjs, release-cache-tests.mjs | Versioned, hash-pinned static asset installation with failure retention; no backend. | Add every new code/data asset and refresh pinned hashes. Never cache child assessments as assets. Browser test cold install and offline post-install. |
| data/guidelines-2025.json, data/fct-2013.json, data/*retention*, data/*yield*, data/*standard-recipes* | NDG annex requirements/BD FCT and cooking data. No official WHO growth reference data or IYCF survey records. | Preserve source versions. Add only traceable official WHO reference resources with license and version; do not duplicate FCT. |

## Blocking risks and acceptance gates

- WHO real-age reference dispatch is not interchangeable with feeding stage or survey eligibility.
  Preserve DOB, measurements, precise age-days vs calendar months, positions and provenance.
- Require official Anthro reference comparison before operational scoring. Keep quality
  flags and prevalence denominators indicator-specific; a favorable feeding result
  cannot override severe anthropometry or oedema.
- Bangladesh NDG 2025 Table 5 pp. 37–40 provides complementary-food estimates
  excluding breast milk. These must not populate total infant requirements or
  WHO–UNICEF 2021 observed MDD. Keep differing rules separately labelled.
- Distinguish documented under-six-month age, prematurity/context, and referral;
  no therapeutic dosing, catch-up multiplier or unsupported trend thresholds.
- No support for a child registry found in baseline. Record only locally generated
  IDs, isolate local browser DB, guard conflicting writes, and require explicit
  acknowledgement before identifiable-by-linkage exports. Offline device data is
  not encrypted health-record storage.
- BBS/UNICEF MICS 2025 Table TC.8.1 reported 24.0%, 12.9%, 23.0%;
  supplied 24/13/24 figures and 2030 thresholds are separate unverified
  summit context absent the original notice. No local results warrant
  national inference or causal interpretation.
- Acceptance: existing full regression, real-browser hash/language/history and
  offline checks where available, synthetic encounters, manifest verification,
  and a classification of implementation status without inferring clinical readiness.

## Official entry points

- [WHO 2006 Child Growth Standards](https://www.who.int/tools/child-growth-standards)
- [WHO Anthro software](https://www.who.int/tools/child-growth-standards/software)
- [WHO 2007 reference for ages 5–19](https://www.who.int/tools/growth-reference-data-for-5to19-years)
- [WHO wasting/oedema guideline (2023)](https://www.who.int/publications/i/item/9789240082830)
- [WHO complementary feeding guideline (2023)](https://www.who.int/publications/i/item/9789240081864)
- [WHO–UNICEF IYCF indicators (2021)](https://www.who.int/publications/i/item/9789240018389)
- [Bangladesh NDG 2025](https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf)
- [BBS/UNICEF MICS 2025, Table TC.8.1 (PDF p.188)](https://www.unicef.org/bangladesh/media/13106/file/Bangladesh%202025%20MICS%20Survey%20Findings%20Report.pdf.pdf#page=188)
