# v0.10.2 baseline audit · not a clinical release

Local checkpoint: public main commit `4aab776e7fc169dae9ebc3345a5bdb23810802e4`,
`version.json` 0.10.1, PR #14 head `aed86f1f52b333db19d011f65c2e346739c08cd2`.
`git ls-remote origin HEAD refs/heads/main` matched. No 0.10.2 tag or named release branch was advertised at baseline. PRs #10–13 established linked batch/serving, multi-day batch and mobile navigation; PR #14 adds the child workspace, pins references and adds validation. The prior 0.10.0 review's deployment statements are historical; v0.10.1 is public. Baseline is recoverable directly by SHA; six isolated worktree branches descend from it. Never reset a user's live data or merge main to roll back.

Evidence was cross-checked against CHILD-NUTRITION-PREIMPLEMENTATION-AUDIT.md,
CHILD-NUTRITION-RELEASE-REVIEW.md, CHILD-PART-A-0.10.1.md,
CHILD-PART-A-DEFENSIVE-REVIEW.md, CHILD-PART-A-EVIDENCE-UPDATE.md,
CHILD-PROGRAMME-INTEGRATION.md, CHILD-PROGRAMME-OPERATIONS.md,
CHILD-ANTHRO-VALIDATION.md, CHILD-FEEDING-VALIDATION.md,
CHILD-MENU-CORRECTION.md, CHILD-REGISTRY-PRIVACY.md and CHILD-PART-A-BROWSER-QA.md.

| Scope | Observed source and contract at 4aab776 | Baseline state |
|---|---|---|
| C01 / C12 | `child-nutrition-ui.js:planning/addSavedProgramme/requireFreshReview` mounts `child-persistence-ui.js:mountChildProgrammeOperations`. `child-persistence-core.js:openChildProgrammeLedger` stores schema-1 independent child archive in separate IndexedDB. Calendar uses `unified-menu-ui.js:getUnifiedProgramme/getCalculatedProgramme` and canonical `calendar-operations-store.js:OPS_KEY`, schema-1 book per programme. | Duplicate institutional UI and ledgers present. Child read-only after loss of live review; no safe automatic inventory merge/bridge. |
| C02 | `child-storage.js:openChildStore/register/recordAssessment/reviseAssessment` maintains distinct stable child/assessment IDs, CAS revision in one transaction, assessment/referral histories, strict consent JSON restore. `child-nutrition-ui.js:render/picker/assessment` offers four individual tabs. | Partial: no practical optional name/profile search, saved explicit workflow draft, richer intervention history or cross-visit worklist. |
| C03 | `child-requirements-core.js:childRequirements` splits `wholeDietDaily` / `complementaryDaily`, limited NDG Annex 8 keys, independent bioavailability, 200/300/550 for applicable breastfed cohorts only. `energy-reference.js` already dispatches established FAO and maternal energy. | Partial; no total infant energy, age-resolved micronutrient coverage, full vitamin list/UL, or individual coverage UI. |
| C04 / C05 | `child-iycf-core.js:calculateIycf` and `child-feeding-core.js:childFeedingGuidance` use separate age clocks; `feeding()` returns after survey day 729. Canonical `core.js` distinguishes numeric zero/trace/unknown; `recipe-core.js` carries calculation provenance. | IYCF implemented. Quantitative dated recall for 6–59 months, intake estimates, integrated gaps and wider feeding/context not implemented. |
| C06 / C07 | `recipe-ui.js:getRecipeLibrary/getRecipeProfiles` expose shared saved inputs; `child-programme-adapter.js:previewChildProgramme/reviewChildProgramme` snapshots reviewed grams and checks review metadata and signatures. | Partial; no immutable rights-checked child recipe collection, no automated five-state age compatibility. |
| C08 / C09 | `child-menu-correction-core.js:createChildMenuCorrection` compares exact pre-reviewed candidate snapshots with trusted callback; `child-menu-correction-ui.js` is disabled without real authorization. | Defensive comparator tested; automated intervention not available. Individual day/week plans not implemented. |
| C10 / C11 | `child-nutrition-ui.js:buildCohorts` derives only screened registry groups; canonical `unified-menu-core.js:validateProgramme/calculateProgramme` supports its existing schema and portion logic; `workflow-core.js:syncPopulationPlan` syncs canonical population. | Child direct aggregate not implemented. No age-in-months lifecycle cohort contract, common-base branches, or true mixed transfer. |
| C13 | `child-anthro-core.js:assessChildAnthro/loadChildAnthroReferences`, `child-age-core.js:childAge` tested raw/corrected age/measurement/referral; `child-growth-comparison.js:compareRecentChildMeasurements` compares latest two; pseudonymous `child-maternal-link.js` local consent. | Numerical core implemented. Comparison selection/clinical growth velocity and intervention effectiveness not complete. |
| C14 | `child-monitoring-core.js:summarizeChildOutcomes` separate denominators, national-source context; `child-programme-reports.js` limited programme cards and threshold-suppressed aggregates; `child-storage.js` CAS, strict backup/deletion; `sw.js` hash-pinned offline closure. | Partial: individual reports not comprehensive, deployment is unauthenticated local browser, not encrypted medical record storage. |

Event contract in actual source: `population-dirty` plain Event from guideline
edits, `foods-changed` invalidates calendar and recipes, `calendar-changed`
plain Event from calendar changes, `programme-invalidated` plain Event emitted
before recalculation, `programme-calculated` from canonical calculation,
`operations-changed` CustomEvent with `detail.programmeId` (null when another
tab changed). These are UI invalidation signals, not authority or transactional locks.

Reproduce: `node --test *tests.mjs` (120 pass / one browser storage test skipped
without configured Chromium), `node scripts/test-child-anthro.mjs` (232 pass:
216 independent WHO oracle comparisons, 16 guards), `node scripts/check-offline-closure.mjs`
(100 pinned, closure passed). Full configured browser receipt follows in
CHILD-V0102-BROWSER-QA.md. Real records and production write access are not needed.

Baseline Chromium from a detached, untouched checkout reproduced individual and
institutional Part A smoke behavior, including the workspace/offline journey.
The original two standalone registry/maternal harnesses used too narrow a module
allowlist or an out-of-checkout default path; the baseline attempt produced a
dependency 404. The long combined baseline integration encountered a timeout
at an offline reload while concurrent tests were running. These are recorded
separately; neither result is counted as an untouched-baseline pass. The candidate
keeps their assertions and fixes fixture serving; its new architecture browser
scenarios do not assert that the now removed parallel institutional screens exist.
