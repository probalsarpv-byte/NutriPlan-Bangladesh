# NutriPlan Bangladesh

## v0.10.13 candidate — Individual child care and mobile navigation
This update preserves the existing Child Nutrition and Meal Planner calculation engines. Follow the visit-linked Individual workflow, age-gated feeding and dietary assessment, integrated report review, and age-specific chart/referral. See USER-MANUAL.md and CHANGELOG.md. Save work and export important local backups before any upgrade; local browser records are not encrypted medical storage. Before upgrade export a pre-upgrade child-registry backup. An older v0.10.12 app cannot read a registry or backup containing a new routine follow-up. Do not clear or strip browser data to downgrade; reopen v0.10.13 to recover latest records, or restore the pre-upgrade backup only into a separate old-version test environment.

## Historical Phase 01.1 (v0.1.1)

## Install on GitHub Pages (no build)
1. Extract the release ZIP. Upload the root files into `probalsarpv-byte/NutriPlan-Bangladesh` on `main`, keeping the repository's LICENSE.
2. Preserve the `data/` directory. On mobile, if folder upload is unsupported, create a file called `data/.gitkeep` from GitHub's Add file > Create new file; commit it, open the `data` directory, and upload the nine data files there. Do not upload the ZIP itself.
3. Settings > Pages > Deploy from a branch > main > /(root). Open https://probalsarpv-byte.github.io/NutriPlan-Bangladesh/ after deployment.
4. First load reads bundled data/fct-2013.json. No external GitHub request, API key, backend or build is needed. If Phase 01 already saved data on the device, export JSON backup in CSV Studio and click **Load / restore reconstructed database** in **Meal Planner → Data & settings → Food database → Database status and source references**, then confirm. Existing data is not silently replaced; the replacement also saves one local pre-replacement backup (exportable in CSV Studio). Backups can be overwritten by subsequent replacements; export important copies first.
5. If the old version is cached, reload. Service worker caches the new application and data for offline use once installed. Verify offline behavior on the actual device before operational use.

Home has two choices: **Meal Planner** and **Child Nutrition**. Each opens only its own sidebar. Use **Back to Home** to switch. On a phone, expand **Workspace menu** to see the sidebar tools.

## Database
Source: Shaheen et al., *Food Composition Table for Bangladesh*, first edition, June 2013, INFS/CARS, University of Dhaka. User-supplied PDF `FCT_10_2_14_final_version.pdf`, SHA-256 in `data/audit-summary.json`. Original values per 100 g edible portion. Extraction uses PDF text coordinates and Food ID, not OCR; the main tables and annexes 1–5 are linked by code. Selected values visually cross-checked. 381 records, 15 categories, 94 distinct stored composition columns (27 main + 67 annex); the publication reports 87 components under its own counting convention. These counts are not interchangeable: energy units, fatty-acid subtypes and reported assays are separately stored. 11,389 source observations including edible portion, of which 145 are trace and 372 bracketed. 28 edible portion values remain unreported; none of the recovered EP coefficients exceed 1. The original book's numeric zero is not a missing value. Brackets mark alternative analytical method or lower-quality values, as specified in the publication; fibre, vitamin E, beta-carotene and niacin definitions may differ. The data contain source irregularities, flagged rather than silently corrected. Values are not independently laboratory validated.

Bengali-script display labels are adapted from the previous digital database, with selected obvious mismatches corrected using the PDF's original names. English name and Roman Bengali name are extracted from the main table. The full Bengali translation and scientific-name index have not been individually reviewed; search by Food ID or source English name for precise matching. `source_cells` is JSON text per food, mapping field to `[value, raw_token, PDF_page, quality]`. The raw token preserves brackets and trace. A local CSV edit invalidates old cell provenance when the value changes. CSV is for tabular transfer; JSON is preferred for exact registry labels and definitions.

The raw publication component list and stored fields are not a claim that all foods have all nutrients. Iodine, B12, B5, B7, K, selenium, manganese etc. are not imputed. The source's unreported values are missing. For future recipe analysis, sum only comparable amounts; do not double count fatty acid totals and subclasses or Vitamin A and its contributors. Antioxidant assay fields are reference-only and not interpreted as in-vivo effects. Do not use a bracketed crude fibre value as equivalent to measured dietary fibre without review.

## Reference files
- `data/fct-2013.json`: complete state with dynamic registry and cell metadata.
- `data/fct-2013.csv`: wide importable data with source metadata.
- `data/source-cells.csv`: long audit table, raw token and page per extracted value.
- `data/audit-summary.json`: coverage, source hash, quality counts.
- `data/retention-factors.{json,csv}`: 19 profiles, 9 vitamin + 8 mineral factors from Tables 5–6 (PDF 19–21). Not universally applicable.
- `data/yield-factors.{json,csv}`: 53 cooked-food code-specific yield references from Table 7 (PDF 21–23).
- `data/standard-recipes.{json,csv}`: 11 Annex 6 reference recipes (PDF 184–188), as-printed ingredient weights, yield and serving descriptors. Ingredient codes intentionally unmapped until reviewed; no invented mappings or missing serving counts. Recipes and RF/YF are reference datasets only, not a working recipe engine yet.

## Tests
Run `node --experimental-default-type=module tests.mjs` (Node 22+ recommended). Source-specific test fixtures, CSV round-trip, schema, missing/trace/zero, provenance, factor ranges, counts, and recipe weights tested. `app.js` and `sw.js` syntax checked. Live deployment and real-device PWA are not verified. This release is not certified for clinical or procurement decisions. Human cell-by-cell verification is required before high-stakes use. No external nutrient supplementation or estimation was performed.

## Phase 02 — National guideline and population planner (v0.2.0)

Deploy all files at repository root with `data/` preserved. Existing Phase 01.1 users may instead upload the Phase 02 update-only archive, replacing the included root files and adding the two new data files. Do not delete the existing data directory, LICENSE or custom local food database. GitHub Pages: main / root. Refresh after deployment; service worker cache version has changed.

- `data/guidelines-2025.json` / `data/guideline-requirements.csv`: 475 source cells (including 32 blank cells), transcribed from Annex 8.1–8.4, printed pp.107–110 (PDF pp.129–132), plus general targets p.5, DDP comparison p.7 (2015 column), age-specific guidance pp.42,45,47. Source PDF SHA-256 in JSON. Requirement values are daily per person. Source data stays independent of Food Composition data.
- Population planner: completed ages 1–120, M/F/mixed, whole-person counts, optional adult maternal stage, explicit iron and zinc bioavailability, menarche profile, user-entered energy with rationale, per-component meal coverage, source-linked reports, group CSV import/export and local configuration save. Mixed/age ranges report envelopes; these are not actual demographic means, confidence intervals or safe upper limits. Split groups to remove avoidable uncertainty. Missing data blocks complete totals; a separately labelled known subtotal may appear. No automatic energy target, no automatic recipe calculation or procurement yet.
- Annex 8.2 male adult riboflavin and age-specific sodium/potassium blanks are retained. Male 13–18 iodine 50 µg and pregnancy iodine 200 µg are held for review. The overlapping age 65 rows are handled as bounds. Maternal `+` protein and iron values are modelled as increments over the adult female base (interpretation of the printed plus sign, not supplementation advice). Maternal groups supported only age 19–50. Infant data reference-only; infant feeding requires a separate validated engine. Fat % to grams only when an explicit energy target and appropriate age-specific fat % exist. Maternal fat % is blank. Adult food-group target is visible as a general reference rather than inferred as an age-specific value.
- Reference definitions: REq is not automatically converted from FCT RAE; DFE and NE require compatible composition definitions. No upper-limit matrix, nutrient adequacy assessment, energy requirement matrix or full clinical validation. Food-based fibre guidance remains separate from Annex 8.1. Guideline library records are not user-editable in this phase; CSV import of population and food composition are supported. The raw guideline CSV is for review, not automatic replacement of source references.
- Requirement transcription and tests are not an independent scientific sign-off. No GitHub write/deployment performed in this release generation. Chromium navigation to localhost was blocked by environment policy, so interactive browser/PWA testing remains pending.

Run `node --experimental-default-type=module tests.mjs` and `node --experimental-default-type=module guideline-tests.mjs` (Node 22). Use an HTTP server or GitHub Pages; file:// does not support module/fetch reliably.

## Phase 03 — Recipe studio (v0.3.0)
Open Recipe studio, search the **active** food dataset by ID, Bengali or English name, add ingredients and specify edible or purchased grams. For household units enter a measured gram weight per unit; no universal volume-to-weight assumptions are built in. Enter water/oil separately if used. Each ingredient is explicitly as-is (no further cooking), retention-adjusted using a selected FCT Table 5/6 profile, or cooked with no known factor (unresolved). Do not use an already cooked FCT record plus its original cooking loss again. Select measured final edible weight, a documented recipe-level yield factor, or unknown yield. Equal serving count and optional gram portion are independent. For recipe-level yield, the denominator is the sum of entered edible input weights including added water and oil; do not combine a dry-food-only yield with an input including water. Yield changes concentration, not nutrient amount. A confirmed macro-retention assumption is optional and not valid for cooking liquid disposal, oil transfer or other gains/losses. Water after cooking remains unresolved unless supplied as final-state composition. Source numeric zeros are preserved in the loss-only model; trace and missing remain unresolved. Partial amounts are known contributions only, not complete totals; mass coverage is not nutrient adequacy. FCT DPPH/ORAC/phenolics reference-only fields are shown without summed totals. Overlapping nutrient forms (e.g. fatty acid subtypes and totals) must not be added together. All registry fields appear in the report, including imported custom fields.

The 11 standard recipes load as drafts; explicitly map every source ingredient to an active Food ID, confirm weights, and select matching cooking factors. Templates are not yet independently validated benchmark results. The 53 yield references and 19 retention profiles are selectable, not silently inferred. Save recipes locally (`nutriplan-recipes-v3`), export/restore JSON library and export analysis / ingredient contributions CSV. Stored definitions recalculate against current food data. Export reports for snapshots. No population adequacy, automatic group portion sizing or procurement optimization yet (later phases). The purchase weight displayed is a simple edible-portion estimate only.

Tests: `node tests.mjs`, `node guideline-tests.mjs`, `node recipe-tests.mjs` (Node 22). All pass. JS syntax and static HTML ID/navigation checks pass. Interactive Chromium navigation is blocked by administrator policy; live UI, PWA and mobile-device verification are pending. Scientific source review and real recipe validation remain required. No claim of clinical or national programme validation.

## Phase 04 — Population & procurement (v0.4.0)
1. In **Recipe Studio**, enter ingredients, verify edible/purchase weights and cooking treatments, enter a known final cooked batch weight or a sourced yield factor. Analyze and review missing values.
2. In **Population Planner**, enter whole-person group counts, ages, sex, meal coverage, and source-backed energy targets if energy scaling will be used. Select appropriate iron/zinc settings.
3. In **Bulk & procurement**, capture the current editors. For each group enter cooked grams/person or select match meal energy. Supply feeding days and optional production buffer. Calculate. Captured editor definitions are invalidated when either editor changes; recapture after edits.
4. Review per-group portions and target screening, all dynamic nutrient profiles, daily/programme production, and edible versus as-purchased ingredient weights. A documented EP override is procurement-only; it does not change recipe inputs. Unknown EP yields blank purchase quantity. Duplicate ingredients are combined by Food ID. No rounding to packs or stock subtraction is performed.
5. Export purchase, nutrient, group-target and full group nutrient CSV reports. Save or restore one local plan; saved plans are definitions, recalculated against the active food database. Local storage is not a shared backend.
6. Food basket planner uses the DDP 2015 2,430 kcal reference in National Dietary Guidelines 2025 Table 3. Enter approved food-group amounts and cohort rationale, number, days and coverage; it is not an age-specific prescription or a purchase-weight conversion. Run separately for groups with different allocations.

Calculation: served grams = sum(count × cooked portion); daily production = served × (1 + buffer/100); recipe scale = daily production / final cooked batch grams; programme edible = base edible × daily scale × days; purchase = edible / documented EP. Energy mode requires complete positive cooked energy and a single positive source-backed meal energy target. It is energy-only matching, not optimization. Partial nutrient sums are labelled; reference-only components are not summed. Target screening blocks incompatible REq/RAE, DFE, NE and food group comparisons; bracketed source values require review. This is not a safety limit, clinical prescription or validated national procurement recommendation. No guarantee of recipe homogeneity or linear cooking yield at industrial scale. Validate with a test batch and independent experts.

Tests: `node --experimental-default-type=module tests.mjs`, `guideline-tests.mjs`, `recipe-tests.mjs`, `procurement-tests.mjs` (same flag). All four executed successfully; JavaScript syntax and static HTML checks passed. Chromium navigation was blocked by administrator policy, so interactive UI/PWA and deployed site remain unverified. Full scientific source validation is pending. The combined update targets GitHub Phase 02 or Phase 03 and preserves all existing data files. No repository write was made.


## Phase 05 — One common recipe, different serving sizes

Open Population Planner and enter the age/sex groups, documented daily energy and meal coverage. Open Recipe Studio and build one homogeneous recipe with known final cooked weight, explicit cooking assumptions and retention profiles. Open Shared recipe optimizer and capture both editors. Set min/max cooked grams per person for each group, choose comparable nutrient targets (energy mandatory), and select lower or upper requirement-range endpoint. Default energy tolerance is an editable ±5% planning setting, not a national guideline. The optimizer tests each group independently and never pools adequacy.

Optional ingredient adjustment unlocks existing lines only; specify edible gram bounds and an explicitly justified yield factor. Total edible input mass is conserved. The bounded deterministic search evaluates up to 1,000 candidate mass transfers; it is not a globally optimal solver and cannot establish infeasibility. No new foods are automatically added. Unknown or bracketed selected composition or missing requirements block optimization. For a successful selected-target model, transfer the single proposed recipe and group portions to Bulk & Procurement. Recalculate after checking actual cooked yield and missing edible coefficients. All 94+ registered components remain available in the complete procurement report. Preparation buffer affects production and purchase only. Food group allocations are ingredient-input equivalents, not consumed cooked weights. General daily guideline observations are reference-only; no inference about individual deficiency, total-day adequacy or safe upper limits. Cost optimization and full daily menu compliance remain future work.

Run `node tests.mjs`, `node guideline-tests.mjs`, `node recipe-tests.mjs`, `node procurement-tests.mjs`, `node optimization-tests.mjs` (Node 22). Automated mathematical and syntax checks passed; interactive browser deployment still needs verification.


## Phase 05.1
Premium workspace, grouped data settings, linked navigation, partial Bengali localization, report shortcuts, theme and version checks. Calculation cores unchanged. Full localization, project draft wizard, ZIP report export and browser validation remain pending. Save editor work before refreshing.

### Phase 05.2
Start food programme opens a guided workspace. Enter programme details, proceed through population and recipe, then calculate bulk procurement and optionally optimize. Save draft stores programme metadata and the two editors locally; restore requires confirmation and recalculation. Reports center can collect available CSV exports into one ZIP. Existing individual exports remain available. Bengali coverage is expanded, not complete; CSV schemas remain English. Draft does not preserve bulk/optimizer controls. Browser integration requires manual testing.

## Phase 06 — Menu and user-defined pricing
Calculate a current Bulk & Procurement plan, open Menu & budget, enter a meal label and add the calculated meal. Repeat for other meals. Each entry retains its own recipe, population, portions, feeding occurrences and buffer. Recalculate to consolidate purchases by Food ID; optional user-entered BDT/kg prices apply to as-purchased weights. Missing price or edible factor leaves total and budget balance unresolved; known subtotal is not a complete cost. Zero is explicit only. Save/restore menu locally. Export meal-specific target screening, full nutrient supply and purchase/budget CSV, also via report ZIP. No bundled market prices, no automatic calendar assignment, no daily multi-meal adequacy claim, no seasonality database or automatic substitutions. Expanded Bengali labels and wizard draft autosave (while active); scientific/dynamic messages and canonical CSV headers remain partly English. Browser integration still requires testing.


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

## Phase 08.2
Smart Recipe Studio is implemented; see [PHASE-08.2-NOTES.md](PHASE-08.2-NOTES.md) for installation, reference scope and testing. Use the update-only package to preserve migrated food data. Next: Phase 08.3 unified meal and calendar planning.

## Phase 08.3
Open **Programme calendar** for single-meal, partial-day or full-day plans, saved recipe snapshots, daily/weekly/monthly scheduling, meal energy and daily nutrition analysis, and programme storage. See [Phase 08.3 notes](PHASE-08.3-NOTES.md). Use the update-only ZIP to preserve migrated FCT files.

## Phase 08.4 (v0.8.4)
Calculate Programme calendar, then open Calendar procurement & budget. Choose dates, enter optional own prices, stock and budgets; review complete vs partial quantities/costs. Stock deduction is a recommendation, not a transaction. Alternatives are manually selected recipes and compared across every group on the affected day. See [Phase 08.4 notes](PHASE-08.4-NOTES.md). Run `node --experimental-default-type=module procurement-calendar-tests.mjs` plus all previous test suites.

## Phase 08.5 — Calendar Operations
Open Calendar operations after calculating Programme calendar. Capture a date, establish actual opening stock for each food, then post confirmed purchases, kitchen issues and raw storage waste. Record each scheduled dish's measured cooked/served/unserved waste/plate waste separately. Use confirmed opening stock in Calendar procurement for date-specific purchasing, with explicit reserve. Historical plan snapshots are not changed by future edits. History, four CSV reports and JSON backup/restore are available. Legacy tools remain separate; do not double-post. No market prices or actual nutrient intake inferred. See [Phase 08.5 notes](PHASE-08.5-NOTES.md) for workflow and limitations.

## Phase 08.6 — Premium UX & User Manual

Main workflow navigation, advanced tools disclosure, Beginner/Professional navigation preference, expanded bilingual labels, searchable bilingual manual, six-step guided tour, contextual help, isolated calculated training demo, optional bilingual report ZIP headers, language-independent snapshot capture. See PHASE-08.6-NOTES.md and USER-MANUAL.md. No data or scientific core changes. Remaining: full dynamic translation, individual bilingual CSV, browser and independent scientific validation.

## Phase 09.1 — correction release (v0.9.1)
See PHASE-09.1-NOTES.md for P01–P11 fixes, migration and release limitations. Use Update Only on existing repository to preserve updated FCT. Save unfinished work and close all app tabs to activate a waiting service worker update. Do not clear browser data. Not stable v1.0; real upstream migration and browser validation remain required.

## Phase 09.2
See [phase notes](PHASE-09.2-NOTES.md) and [user manual](USER-MANUAL.md). Programme requirements and formulation redesign. Phase 09.3 remains production and serving.

## Phase 09.3 (v0.9.3)
Combined Phase 09.2 + 09.3; yield-free energy scaling in Calendar, per-dish attendance preparation, measured serving and print/CSV, null-preserving Operations snapshots and explicit measured-weight handoff. See PHASE-09.3-NOTES.md for workflow and limits.

### Developer & contact (v0.9.3.1)
Developed by Probal Kumar Mondal, Nutritionist. Contact & Donation is available in the main navigation and footer. Voluntary donation enquiries: probalofficial007@gmail.com; mobile 01827664306. No payment gateway is included.


## Phase 09.4 (v0.9.4)
Task-first Calendar, categorized recipe library, validated population auto-sync with compatible menu preservation, editable automatic meal allocation, selected-meal preview and separate production/serving workspace. See PHASE-09.4-AUDIT.md. This is a release candidate, not v1.0.

## Phase 09.4.1 (v0.9.4.1)
Open Calendar procurement & budget after setting population and scheduling meals. The selected programme's complete date range is loaded automatically. Enter BDT/kg in the shopping list to calculate line costs and totals live. Missing prices or quantities remain unknown; a known subtotal is not the final bill. Optional stock, metadata and budgets are collapsed. The update-only package excludes data files. See PHASE-09.4.1-NOTES.md.

## Phase 09.5 (v0.9.5)
See [Phase 09.5 notes](PHASE-09.5-NOTES.md). Choose actual feeding weekdays, then select saved recipes directly in the meal calendar. Production & Serving can show planned portions if the recipe yield is supported.

## Phase 09.6 (v0.9.6)
Daily Operations now opens the current programme's Excel-style stock register. Enter actual opening (once), new purchases, issues and storage waste; confirm movements to update the existing ledger. Closing balances carry forward by date. Kitchen and summary are separate tabs; logistics CSV supports daily, weekly, monthly and custom ranges. See `PHASE-09.6-NOTES.md`. The combined update includes 09.5 and excludes data files.

## Phase 09.7 (v0.9.7)
Workflow audit fixes for archive restoration, Population synchronization, meal share editing and provisional operations plans. See `PHASE-09.7-AUDIT.md`. Not a stable release: live browser and independent scientific verification pending. Combined update excludes data files.

## 0.10.1 Child Nutrition Part A expanded review candidate

See [the current scope and release gates](CHILD-PART-A-0.10.1.md). The original engineering notes below describe the 0.10.0 baseline.

## 0.10.0 Child Nutrition Part A review candidate

Home now links to existing Meal Planner tools and a separate Child Nutrition
workspace. See [pre-implementation audit](CHILD-NUTRITION-PREIMPLEMENTATION-AUDIT.md),
[release status](CHILD-NUTRITION-RELEASE-REVIEW.md), [user manual](USER-MANUAL.md),
[anthropometry validation](CHILD-ANTHRO-VALIDATION.md), and
[WHO reference manifest](data/child-anthro-reference-manifest.json).
The local build is not a clinical release and must not be merged or published as
one. Child and legacy databases are separate and no health data is sent externally.

Baseline is v0.9.20 at `b5d4e13df65bd3448e07c0375f6d83d60cf6b234`.
From the candidate: `node --test *tests.mjs scripts/test-child-anthro.mjs`;
`node scripts/refresh-release-cache.mjs --check`. Browser smoke commands
are in the release review and use localhost with synthetic data.

## v0.10.2 review candidate · Child Nutrition and Meal Planner

This dedicated-branch build does not change the public site. The individual
workspace includes browser-local registry and resumable visits, historical growth,
quantitative 24-hour recall for 6–59 completed months, distinct nutrient reference
scopes, referral, review and reporting. Mixed institutional plans live under Meal
Planner; previously saved child-only operations are available as read-only sources
under the existing Calendar Operations view. See [release scope](CHILD-V0102-FINAL-INDEPENDENT-AUDIT.md),
[bilingual instructions](USER-MANUAL.md), and [scientific verification](CHILD-V0102-SCIENTIFIC-VALIDATION.md).

Not clinical or field-certified. Published recipe links are not licensable data or
automatically suitable dishes. Named child portions and therapeutics are withheld
in public browser-only mode when the necessary independent evidence is unavailable.
Data is local and not encrypted medical-record storage. Only synthetic records are
included in the tests and examples.


Open **Home → References** for the calorie-method sources, national population tables, child nutrition, and food/recipe provenance. The Meal Planner Overview does not offer a separate adult-cohort workbench.
