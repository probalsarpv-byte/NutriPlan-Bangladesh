# Child Nutrition Part A — candidate release review

**Candidate 0.10.0 · baseline b5d4e13df65bd3448e07c0375f6d83d60cf6b234 (0.9.20)**

This is a review candidate, not a deployed or clinically qualified release.
Do not substitute it for a health worker's judgment. The successful GitHub
read did not imply write permission: creating the dedicated remote branch
returned HTTP 403. Use the supplied update package on a dedicated branch
from the pinned base. Live main, GitHub Pages and user records were not changed.

## Scope and status

| Requested area | Status | Evidence and remaining limit |
|---|---|---|
| A1 Home, Meal Planner, Child Nutrition navigation | Implemented and tested | Existing hashes, food and recipe workflows retained; bilingual workspace; no NCD scope. |
| A1 exact date age, registry, revisions, safe import/export | Implemented and tested | Calendar/DOB rules separate from observational survey clocks; uncertain age does not fabricate WHO input; isolated transaction-versioned registry; opt-in plain JSON backup and local deletion; household identifiers not used. |
| A2 anthropometry, curves, concurrent findings, safety referral flags | Implemented and tested numerically; pending external scientific review | Official WHO Anthro/AnthroPlus 216 synthetic comparison fixtures, BIV, raw and corrected measurements, missingness and chart curves. Bangladesh protocol choices documented separately; no diagnosis or treatment. |
| A3 feeding stages, recalls, guideline-based prevention | Implemented and tested for scoped rules; pending external scientific review | 12 WHO–UNICEF indicators and age-linked guidance; unknowns and observed data separate from menus. No infant complementary planning, formula recommendations or therapeutic doses. |
| A3 growth faltering and broader malnutrition interventions | Partially implemented | Show true longitudinal reference curves, screening, context and referral; do not infer confirmed faltering, etiology or micronutrient deficiency. No validated automatic growth-faltering rule or case management treatment pathways. |
| A4 child nutrient targets | Partially implemented | Whole diet vs complementary food separate, including published Annex 8 values where they apply and reviewed bioavailability assumptions only. No inferred infants' total targets, non-breastfed equivalent, unverified vitamin D or upper limits. |
| A4 child recipe suitability and density | Implemented and tested for reviewed portions | Canonical food and recipe engines, cooked-yield requirement, missingness/provenance, known ingredient quantities; reviewed suitability gate, not automatic allergen, texture, or food-safety certification. |
| A4 automated nutrition correction | Not implemented | No validated child optimizer/correction rules qualified for release; do not reuse adult optimizer, create catch-up calorie multipliers, or claim a feasible solution. |
| A5 scoped cohort and production planning | Partially implemented | Latest, non-ambiguous age-accurate assessments; active referral blocks; multiple dishes and cohorts with approved amounts; canonical production/procurement read-only calculations. No legacy calendar change, stock transactions, or mixed-household transfer. |
| A5 First 1,000 days / maternal linkage | Partially implemented | Child milestones and navigation to existing maternal planner. No mother-child records linkage or transfer of maternal nutrient targets. |
| A5 programme implementation and operations | Partially implemented | Read-only child input, planned meal quantities and purchased weight are not observed consumption; no stock posting or clinical status transfer. |
| A6 risk/WASH observations, referral and follow-up | Partially implemented | Structured observations and local referral destination/status/reassessment; no proprietary risk score or direct appointment. No unverified instrument or automated discharge/recovery. |
| A6 prevalence and national targets | Implemented and tested for descriptive local measurement | Per-indicator denominators, latest encounter, age exclusions, concurrent deficits, conservative missingness and MICS source separation. User-provided summit context unverified. Not an official or causal estimate. No sample weights or national inference. |
| A6 reports | Partially implemented | Printable growth/assessment/feeding/referral/local monitoring and planned menu/procurement views; not all 11 standalone reports or programme exports. |
| A7 scientific audit and privacy | Implemented and tested for stated scope; external review pending | Official WHO fixture method, independent internal code critique, data provenance and limitations; no prospective field validation or qualified independent clinical sign-off. |
| A7 release / approval | GitHub publication blocked | Connected integration cannot create a branch (HTTP 403). No push, PR, merge, or launch. Package is a review candidate, not authorization for production clinical use. |

## Scientific gaps and release gates

- Verify which Bangladesh national infant/child and acute-malnutrition protocols are
  currently approved for each intended site, and validate local referral operations
  before programme deployment. No assumption that WHO 2023 was officially adopted.
- Verify age-specific total diet, complementary-only and upper-limit references
  before extending nutrient coverage. Never treat EAR, RNI, AI, and UL as equivalent.
- Conduct measured workflow validation for trained staff, privacy review, accessibility
  evaluation with assistive technology and end-to-end operational field evaluation.
- Refer to CHILD-ANTHRO-VALIDATION.md, CHILD-FEEDING-VALIDATION.md,
  CHILD-REGISTRY-PRIVACY.md and CHILD-PROGRAMME-INTEGRATION.md for rule scope.

## Test receipt and synthetic demonstration

- Baseline: `node --test *tests.mjs` on pinned v0.9.20, **51 passed**.
- Candidate: `node --test *tests.mjs scripts/test-child-anthro.mjs`, **322 passed**.
  The WHO subset includes **216 synthetic records** with independently produced
  R oracle outputs from official Anthro/AnthroPlus v1.1.0, and 16 extra guards.
- Local Chromium 131 Playwright smoke passed: English Home and Meal Planner,
  legacy Recipe Studio hash and browser Back, Bengali responsive layout at 390 px,
  sample isolation, true charts, urgent oedema with unknown age, unchanged prior
  revision after correction, an eligible child cohort with the urgent encounter
  excluded, two dishes, reviewed production/shopping, operations measurements,
  observed outcomes and cold service worker installation followed by offline
  same-device reload. Also ran the isolated real-browser two-tab storage smoke.
  No Safari/device review, full real upgrade from an active installed v0.9.20
  service worker, assistive technology sign-off or health service validation.
- Repeat with Chromium and Playwright supplied as test-only dependencies:
  `CHROMIUM=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node --test scripts/child-workspace-browser-smoke.mjs`.
  For registry tests use `node child-storage-browser-smoke.mjs` with the same
  environment variables.
- A reviewer can reproduce the example from **Home → Child Nutrition →
  Try sample records → Growth monitoring**, then switch to the second sample
  for referral screening. The browser test creates a fresh temporary profile
  with two *synthetic* children and two *synthetic* saved recipes. Never put
  operational child data in the repository or the package.

Observed feeding reports show actual prior-day responses and count insufficient
responses separately. Programme operations record independent aggregate produced,
served and consumed amounts only for the current reviewed plan and session;
recorded zero differs from unrecorded. They are cleared on reload, do not infer
child reach/intake and do not post to stock. Multi-day procurement includes a day
breakdown and a whole-plan total. Durable operations and approved transfers remain
a separate integration step.
