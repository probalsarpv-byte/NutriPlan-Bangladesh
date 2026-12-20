# Guideline recipe calculation data

NutriPlan ships a factual, independently structured set of ingredient gram
weights and printed batch outputs from all 11 recipe entries in the [FAO Bangladesh /
Bangladesh Breastfeeding Foundation complementary feeding booklet](https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/EN-Recipe_booklet_complementary_feeding_English.pdf#page=4).
The booklet adapts examples from the 2013 FAO/BBF work. The
[Bangladesh National Dietary Guidelines 2025, printed p. 41](https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=63)
names selected dishes and refers readers to the earlier work; it does not supply
their exact ingredient matrices. The data are not a government approval,
individual feeding prescription, or verified present-day kitchen yield.

| Entry | English PDF page | Reported cooked batch | Status |
|---|---:|---:|---|
| Chira pilaf | 7 | 230 g | Ingredient model; spice blend remains unspecified. No unvalidated cooked nutrient retention is assumed for this mixed preparation. |
| Vegetable khichuri | 9 | 280 g | Ingredient model; reported 70 g soaking water is not treated as retained. Spice blend unresolved; nut paste type must be checked. |
| Egg suji | 11 | 180 g | Ingredient model; egg, oil and molasses Food IDs are transparent reference choices. Includes added sugar as written in the historical source, not a proposed child meal. |
| Egg khichuri | 15 | 576 g | Named in the national guideline; vitamin/mineral unknowns and unspecified spice blend are not counted as zero. |
| Pumpkin soup | 21 | 398 g | English ingredient-table scenario is calculable; not loadable as a recipe. The English and Bengali versions both disagree between narrative (wheat/chicken) and ingredient table (rice flour/egg). English and Bangla tables also differ in naming the pod vegetable. |
| Suji halwa | 23 | 174 g | Ingredient model, not a feeding recommendation. The source has added sugar. |
| Pusti gura | 13 | 280 g | Carrot powder is not mapped to raw carrot. |
| Chicken liver khichuri | 17 | 210 g | Chicken liver resolved to canonical FCT ID. |
| Sago potato fritters | 19 | 245 g | No verified canonical sago composition; subtotal only. |
| Pumpkin coconut halwa | 25 | 95 g | Published batch, approximate FCT product mappings. |
| Ready-to-eat mix | 27–28 | Not reported | Per 100 g of a dry 4:1:1 example; Mix B and prepared alternatives are linked. No fabricated cooked weight. |

Chicken khichuri, fish cutlet, vegetable omelet and mango payesh remain separate
national-guideline entries with no verified gram/yield matrix located at release.
No missing Food ID is guessed silently. A suggested FCT food can be replaced
with the actual product; unresolved blends must be mapped and weighed separately
to get a complete ingredient model. Source weights and totals are shown
separately when they disagree. Source yield is invalidated in Recipe Studio
after an ingredient or treatment changes; enter a new measured weight for
that variation. Missing retention data and partial known totals are not zero,
nor are original cookbook nutrition results copied into the app.

## Use and provenance

Open the calculator from Recipe Studio, Child Nutrition or Meal Planner. The
same factual records and calculation code are shared across these entry points.
Use **Open a copy in Recipe Studio** to adjust an independent working copy.
This does not add the record to a plan or override existing child safeguards.
For current guidance on added sugars see the [WHO Healthy Diet fact sheet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet).

Model scope is limited to factual quantities, original links, new data mapping
and application code. Source pages, photography, instructions, logos and
original nutrient tables are not redistributed. No FAO, BBF or Bangladesh
government endorsement is claimed. See [FAO reuse terms](https://www.fao.org/contact-us/terms/en/)
for reproducing the underlying booklet or seeking broader permission; third-party
rights are separate. Bangla [pumpkin source](https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/BA-Recipe_booklet_complementary_feeding_Bangla.pdf#page=21).

Verification: `node --test guideline-recipe-tests.mjs release-cache-tests.mjs`,
`node scripts/check-offline-closure.mjs` and
`node scripts/guideline-recipe-browser.mjs` with `CHROMIUM` and `PLAYWRIGHT_MODULE`.
