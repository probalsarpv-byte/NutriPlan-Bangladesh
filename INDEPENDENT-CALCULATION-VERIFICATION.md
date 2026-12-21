# Independent Calculation Verification

Fixture command: `node --test independent-calculation-tests.mjs` — **8 passed, 0 failed, 0 skipped**.

The checks use bundled FCT/guideline source rows and compute expected amounts independently from the displayed formulas. Passing proves arithmetic behavior for these fixtures, not scientific appropriateness of source values.

| Area / source | Independent expectation | Actual | Result |
|---|---|---|---|
| Population bounds: `guideline-core.js:49–50` | Mixed 3–5 group: protein envelope `[12.7,17.1] g/person/day`, calcium `[500,600] mg`; 10 people protein `[127,171] g/day`; energy remains null. | Protein `[12.7,17.1]`, calcium `[500,600]`; aggregate protein `[127,171]`; energy `null`. | Pass; no within-band population distribution is invented. |
| Age selection: `child-requirements-core.js:33–71` | Male protein at 35 completed months `11.9`; at 36 months `13.1`; at 59 and 60 months both `17.1` because the source age band spans the fifth birthday. | `11.9`, `13.1`, `17.1`, `17.1 g/day`. | Pass. |
| Child dietary assessment: `child-diet-core.js:183–225` | At 24, 36 and 59 months, 100 g of the fixture food at 109 kcal/100 g produces 109 kcal. Whole-diet energy reference endpoints are 1,125, 1,250 and 1,350 kcal/day; whole-diet comparison is available for the non-breastfed, no-supplement fixture. | Intake `109 kcal` at all three ages; endpoint references `1125`, `1250`, `1350 kcal/day`; comparison available. | Pass; test does not claim food intake is a usual diet. |
| Maternal energy: `energy-reference.js:33–48`; `energy-core.js:19–40` | BMR `(14.818×55+486.6)=1301.59`; baseline `1301.59×1.85=2407.9415`; pregnancy-2 increment `+285`; final `2692.9415 kcal/person/day`, ten-person total `26929.415`. | BMR `1301.59`; baseline `2407.9415`; final `2692.9415`; total `26929.415 kcal/day`. | Pass; increment applied once. |
| Recipe amount/retention/yield: `recipe-core.js:15–80` | Rice row energy `344 kcal/100g`; thiamin `0.21 mg/100g`; RF02 retention `.5` gives `.105 mg`; factor `3.04` gives 304 g final; cooked energy density `344×100/304=113.1578947 kcal/100g`; 50 g portion gives `56.5789474 kcal`. | `344 kcal`, `.21 mg`, `.105 mg`, `304 g`, `113.1578947 kcal/100g`, `56.5789474 kcal`. | Pass; water remains unresolved. |
| Batch/portion/buffer: `procurement-core.js:8–70` | 10 people × 50 g = 500 g served/day; 10% production buffer = 550 g/day; two days = 1,100 g cooked production. 300 g recipe base scales by `550/300`; duplicate rice lines consolidate to one food procurement row. | `500 g` served, `550 g/day` production, `1,100 g` for two days; scale `1.833333`; one consolidated rice row. | Pass; buffer changes production, not consumed amount. |
| EP: `smart-recipe-core.js:26–37`; `procurement-core.js:36–61` | 500 g edible at EP `.83` requires `500/.83=602.4096386 g` as-purchased. | `602.4096386 g` as-purchased. | Pass. |
| Multi-dish meal: `unified-menu-core.js:39–63` | 40% of 2,000 kcal = 800; 75/25 dish shares yield 600 and 200 kcal/person. Rice portion `600/344×100`; pulse portion `200/317×100`; rice 10% buffer applies only to its purchase quantity. | Meal `800 kcal/person`; portions `174.4186047 g` rice and `63.0914826 g` pulse; buffered rice procurement `1918.604651 g` for 10 people. | Pass. |
| Common-base: `mixed-common-base-core.js:44–79` | 100 g base output = 40 g branch A + 40 g branch B + 20 g reserved; base procurement remains 100 g once; nutrient amount in 40% branch = `.4×base amount`. | `100 g` procured once; branch A `40 g`, branch B `40 g`, reserved `20 g`; branch nutrient fraction `.4`. | Pass. |
| Stock: `calendar-operations-core.js:20–26,80,84` | Opening 10 kg + purchase 5 − issue 4 − waste .5 = 10.5 kg; pre-day-5 balance 10.5 kg; issuing 10.6 kg is rejected. | Balance `10.5 kg`; issue of `10.6 kg` rejected. | Pass. |

## Error, boundary and unknown handling

- Population group with missing energy stays unknown rather than receiving an age-distribution estimate.
- 35/36-month age boundary and 59/60-month boundary were both executed.
- Recipe tests preserve unknown water, missing values and trace values; purchase-basis ingredients with unavailable EP are rejected by `recipe-tests.mjs`.
- Stock negative balance rejection was executed.
- Relevant existing suites: `guideline-tests.mjs`, `energy-reference-tests.mjs`, `recipe-tests.mjs`, `procurement-tests.mjs`, `unified-menu-tests.mjs`, `calendar-operations-tests.mjs`, `child-diet-tests.mjs`.

No application calculation defect was established; therefore no calculation code correction was warranted.
