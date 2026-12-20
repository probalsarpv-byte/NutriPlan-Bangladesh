# Child quantitative diet, observed context and preventive draft

## Integrate

Mount from each relevant guided visit route (exactly one mounted instance per route):

```js
await mountChildDietWorkspace(host, {
  initialMode: 'recall', // 'recall' opens entry; 'analysis' shows saved analysis; 'plan' opens draft editor
  lang, assessment, assessmentResult, state, recipes, profiles, demo, hasOpenReferral, knownAllergens, careProfileRevision, authorizeDietItem,
  // Return current exact assessment, age/anthro score and current unresolved referral flag;
  // use canonical persisted food and recipe freshness checks before returning active draft sources.
  getFreshAssessment: async () => ({assessment, assessmentResult, state, recipes, profiles, hasOpenReferral, knownAllergens, careProfileRevision, authorizeDietItem}),
  onDirty: changed => { /* optional navigation guard */ }
});
```

- Add `child-diet-core.js`, `child-diet-store.js` and `child-diet-ui.js` to the release cache. Place quantitative assessment before any under-two qualitative IYCF early return; the quantitative module applies from 6 to 59 completed months. It does not replace IYCF, change its answers or produce survey indicators from food rows.
- `assessmentResult` uses existing `{age,anthro}` shape. `getFreshAssessment` must use the current persisted visit and rerun the anthropometry; a stale revision aborts. `hasOpenReferral` must be an explicit false to permit a plan. Unknown/inactive care profile, unknown allergy history or an unreviewed important safety answer withholds named portions. Pass the exact positive `careProfileRevision` from the current versioned care profile into the initial options and fresh callback. The shared IndexedDB transaction rechecks it and the explicit active/no-allergen status before persisting any draft. `authorizeDietItem(details)` must check exact ingredient/recipe and age/portion scope through independently reviewed application compatibility evidence, and return `{eligible:true, foodSafetyCertified:false, clinicalDecision:false, ruleRefs}`. This cannot be authorized by an ordinary review checkbox; omit when no verified source workflow exists. Keep separate registered caregiver consent, data-minimization, preventive and real-world safety checks at the site.
- `getDietHistory(assessment, options?)` in the store returns current-visit immutable records and up to 20 prior same-child recalls and plans. The input must still be an existing saved visit at its latest revision. Do not send this data to analytics or automatic exports. There are no free-text clinical fields, remote writes, family names or clinical certification. The current registry backup does not include this independent key. In the existing child delete IDB transaction, read `CHILD_DIET_KEY`; if present call `removeChildDietRecords(value,childId)`, put its changed revision under that key, and abort the whole transaction on validation error.
- Saved drafts are local snapshots, not delivery or intake. A stale/removed visit cannot write. Adherence links an immutable plan ID for the same child and a previously scheduled meal occasion, not a serving estimate. Quantitative entries, 7-day frequency, observed IYCF and planned menus are distinct.

## Mathematical and clinical boundaries

- Input is edible grams as consumed or a same-unit offered − leftover calculation. A household unit needs an explicit measured/documented grams-per-unit value or a labelled user estimate; no generic bowl, mL-to-gram, or raw-to-cooked assumption. Trace is not zero. A selected food must actually match how it was eaten. The exact cooked FCT row or canonical recipe cooked analysis determines per-100 g values. A mismatched or unknown entry remains an unresolved row. Known subtotals are not full-day totals.
- For breastfeeding at 6–23 months, a complete and compatible recall can be compared only with a matching complementary-food reference; breastmilk is not estimated. For ages 24–59 months, a whole-diet comparison requires whole-food coverage, resolved quantities, and non-breastfeeding confirmed during the recall and current visit. If supplements were reported or not recorded, a whole-diet comparison is withheld. Source, units, chemical form, coverage and scope must match. Iron and zinc bioavailability are not inferred. A single recalled day is not usual intake; a numeric difference is not a deficiency, toxicity finding or a therapeutic target.
- A reviewed one-day or seven-day preventive draft deliberately does not optimize, prescribe servings or fill missing dates. Every item needs a selected canonical food/recipe and source-backed energy, deliberate serving grams, a reviewed age-stage texture, a preparation and positive acknowledgement. Dates crossing a feeding-stage boundary require fresh review. The app blocks unresolved referral/signs, reported swallowing/allergy/illness concerns and under-six/unknown/unvalidated screening. The app does not certify safety: name/ingredient checks for obvious raw or unpasteurized foods and honey under 12 months address only certain documented risks. Alternative names have no automatically inherited servings.
- The caregiver printout is separate from nutrient and anthropometry assessment. It describes draft amounts and actions and encourages responding to hunger and fullness without pressure. The inline sensitive workspace is excluded from general page printing, so chart printing uses the dedicated print view. Current gram-chart printing reruns the fresh review and exact source comparison, and historical snapshots never expose a gram-print control. Reports need intentional printing; no clinical record is transferred outside this browser by the application.
- A signed qualified field review, deliberate handling of sensitive local sessions/backups, fuller suitability screening and operational validation remain necessary before real services use.

## Sources

- [FAO individual food intake survey methods](https://www.fao.org/4/Y4249E/y4249e0a.htm), especially normal day-to-day variability and quantification error.
- [WHO/UNICEF, Indicators for assessing infant and young child feeding practices (2021)](https://www.who.int/publications/i/item/9789240018389), a separate observed survey approach.
- [Bangladesh National Dietary Guidelines (2025), Table 5](https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=60) and Annex 8 (source IDs retained from requirements module).
- [WHO, Complementary feeding of infants and young children 6–23 months of age (2023)](https://www.who.int/publications/i/item/9789240081864).
- [CDC, Foods and Drinks to Avoid or Limit](https://cdc.gov/infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html), for the explicit honey and unpasteurized-food screening safeguards (not used for Bangladeshi requirements).
