# Child anthropometry: reference verification and screening scope

## Implemented

- Official WHO 2006 sex-specific daily and by-length/height LMS tables for LAZ/HAZ, WAZ, WLZ/WHZ and BAZ; official WHO 2007 monthly AnthroPlus tables for HAZ, WAZ and BAZ. WAZ ends at 120 completed reference months. Older-child BMI-for-age thinness is distinct from under-five wasting. Older children never run the under-five MUAC or weight-for-length/height rules.
- WHO position correction of ±0.7 cm with a 731-day reference boundary. This workspace withholds stature-derived outputs when position is unrecorded or standing height was entered under nine WHO reference months. The raw value remains available for remeasurement. No guessed positions; no prematurity correction.
- Exact non-exclusive observed deficit flags use unrounded z (<−2 and <−3, with floating-point equality tolerance). The WHO survey contribution uses the official implementation's two-decimal z and biological-plausibility flags. Near a cutoff a displayed two-decimal number can differ from the exact decision. Display greater precision or explain the rounding. Missing or implausible measurements are not classified; weight-based indices are withheld for explicitly present or unknown oedema.
- Chart lines use actual WHO LMS parameters from −3 to +3 SD with labelled axes. Keep the WHO reference transition separate in plotted history. Do not graph a hypothetical z for oedema or infer growth faltering solely from trends.
- Urgent and professional-assessment gates are separate from measurements and food plans. No assessment gives a clinical diagnosis or admission/discharge decision. No automated treatment or therapeutic-food dosing.
- Aggregate each indicator with its own denominator. Under the WHO Anthro analysis convention, oedema can contribute to severe weight-based prevalence without a measured z. Unknown oedema is excluded rather than assumed absent. Local descriptive summaries are not representative or causal. No national survey weighting or variance methodology is implemented here.
- The reference manifest pins source URLs, versions, hashes, attribution, limits, rules, and review status. Byte-identical data files have separate upstream licensing; no WHO or Bangladesh government endorsement.

## Two age clocks

Feeding stages use birthdays and completed calendar months. Growth uses the daily WHO 2006 tables or interpolates in older months using exact ageDays / 30.4375. The official R survey implementation excludes ages after day 1826. WHO 2007's public page describes 61–228 months; the AnthroPlus 1.1.0 data include a month-60 transition anchor and duplicate upper anchors for interpolation. Switch the individual reference at exactly 60 completed calendar months, treating day 1826 on an exact fifth birthday as reference month 60.

## Independent numerical comparison

Verified untouched WHO Anthro v1.1.0 (80c8db44575425463423ed07bddfd79a3a3301b9) and WHO AnthroPlus 1.1.0 (7cfcdb39026e9a55de55732bc3cf14c82261bcf7). Ran the official anthro_zscores() and anthroplus_zscores() against 216 deterministic synthetic observations under R 4.5.0. The fixture generator sources the official calculation files and the official R/sysdata.rda tables, linking the four unchanged R helper functions AnthroPlus imports. Expected data were not generated in JavaScript. Outputs cover sex, reference endpoints, interpolation, positional changes, measurement domains, extreme tails, BIV flags, oedema and missingness. Deliberately stricter input exclusions are covered separately.

    Rscript scripts/generate-child-anthro-oracle.R /path/to/anthro-1.1.0 /path/to/anthroplus-1.1.0 scripts/child-anthro-oracle-fixtures.tsv
    node --test scripts/test-child-anthro.mjs

No R runtime, real child record, external service or copy of WHO R implementation is shipped. Independent field or clinical validation has not been performed.

## Referral-source choices and review

- The [WHO 2023 wasting guideline](https://iris.who.int/bitstream/handle/10665/376075/9789240082830-eng.pdf), §1.2.1 (p. 4), lists WLZ <−2 as part of broader under-six risk identification. Recommendation A2(b)(iii) (p. 29) uses WAZ <−2 and WLZ <−3 among criteria for in-depth assessment and clinical judgment; it is not the basis for the app’s more conservative WLZ <−2 risk-review prompt. The <110 mm rule applies at day 42 through <6 completed months, never the 115/125 mm thresholds used in 6–59 months. See also [WHO/UNICEF 2026 implementation guidance](https://www.who.int/publications/i/item/9789240122840); do not presume Bangladesh adoption.
- Bangladesh DGHS/IPHN 2017 facility-based guidance (classification pp. 15–16, Annex 9) also recognizes under-six WLZ <−3 or professionally observed visible wasting. These lead to a conservative urgent professional assessment alert, not admission or treatment. Oedema and documented danger signs remain urgent independently of anthropometry.
- Bangladesh 2017 CMAM signed Table 1 matches MUAC 115–<125 mm for 6–59 months. A separate DGHS case-identification document varies endpoint notation, and is not substituted for the signed protocol. Qualified local review must confirm currently applicable national protocols and approved local referral destinations before operational clinical use.
- No numerical longitudinal growth-faltering threshold, underlying diagnosis, individual nutrient deficiency, recovery/discharge decision, or therapeutic prescription is implemented.
