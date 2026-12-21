# Child Nutrition Workflow Verification

## Source trace

1. **Registry → visit:** `child-nutrition-ui.js` mounts the local care workspace; `child-care-core.js` validates profile/revision and visit history; `child-storage.js` persists a versioned registry.
2. **Growth assessment:** `child-nutrition-ui.js:129` passes exact age, sex, measurements, body position and oedema to `assessChildAnthro` in `child-anthro-core.js`. Unknown age, reference domain and clinical flags remain gated.
3. **Dietary assessment:** `child-diet-core.js:202–225` validates recall, calculates known food/recipe nutrient subtotals, assigns child references, and withholds comparison unless scope, completeness and matched definitions permit it.
4. **Integrated report:** `child-integrated-report.js:61–110` combines current visit growth, earlier valid visits, saved recall, referral status and a same-visit intervention snapshot. It keeps observed findings, intake and planned items distinct.
5. **Nutrition requirements:** `child-diet-core.js:183–185` uses `childRequirements` keyed by completed months, sex and breastfeeding status. It separates complementary-food estimates from whole-diet references; no breastmilk subtraction is inferred.
6. **Diet chart:** `child-protocol-menu-core.js:43–85` creates illustrative age-band menu choices with allergy/tolerance filters; portions and nutrient totals are null/not calculated. `child-diet-core.js:297–325` can generate a different recall-based draft from exact matched foods and consumed grams.
7. **Intervention:** `buildChildDietPlan` in `child-diet-core.js:246–295` requires same-day eligibility, current safety context, explicit items/grams/texture/preparation and `authorizeDietItem` evidence for each selected item. Save revalidates current sources and revision in `child-diet-ui.js`.
8. **Follow-up:** referral status, professional review, linked later reassessment and follow-up date remain separate facts. Attendance alone does not clear a referral or imply recovery. Follow-up summaries and tests are in `child-care-core.js` and `child-monitoring-core.js`.

## Do assessment findings/gaps drive the chart?

No automatic nutrient-gap-to-chart path was found. The protocol menu takes age, breastfeeding status and known/tolerated allergens, and explicitly states it has no portions or nutrient totals. The observed chart uses previously consumed, matched food/recipe rows and grams; it does not select new portions to close gaps. The separately authored preventive plan is manual and review-gated, not an optimizer driven by the assessment comparison.

Thus the product exposes age-/protocol-based examples and a recall-derived draft, not a personalized nutrient-driven prescription. This is a documented scope limitation, not a defect to “fix” by bypassing review.

## 24–59 month check

Executed at 24, 36 and 59 completed months in `independent-calculation-tests.mjs`; each returned exact age, `scope:'whole'`, known 109 kcal intake, and an available reference comparison for the selected non-breastfed/no-supplement fixture. `child-diet-tests.mjs` additionally verifies 36-month source identity and that supplements or incompatible breastfeeding scope withhold comparison.

## Executable evidence

- `node --test child-diet-tests.mjs child-protocol-menu-tests.mjs child-integrated-report-tests.mjs child-care-tests.mjs`
- `node --test child-care-tests.mjs child-monitoring-tests.mjs child-integrated-report-tests.mjs child-operations-tests.mjs child-group-menu-tests.mjs child-unified-operations-tests.mjs scripts/test-child-anthro.mjs`

Both command groups passed. The second includes 260 tests/oracle cases, 0 failed, 0 skipped.

Clinical workflow approval, field suitability, and live browser rendering remain unverified.
