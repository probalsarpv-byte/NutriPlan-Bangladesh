# NutriPlan Bangladesh — Phase 01.1 (v0.1.1)

## Install on GitHub Pages (no build)
1. Extract the release ZIP. Upload the root files into `probalsarpv-byte/NutriPlan-Bangladesh` on `main`, keeping the repository's LICENSE.
2. Preserve the `data/` directory. On mobile, if folder upload is unsupported, create a file called `data/.gitkeep` from GitHub's Add file > Create new file; commit it, open the `data` directory, and upload the nine data files there. Do not upload the ZIP itself.
3. Settings > Pages > Deploy from a branch > main > /(root). Open https://probalsarpv-byte.github.io/NutriPlan-Bangladesh/ after deployment.
4. First load reads bundled data/fct-2013.json. No external GitHub request, API key, backend or build is needed. If Phase 01 already saved data on the device, export JSON backup in CSV Studio and click **Load / restore reconstructed database** on Overview, then confirm. Existing data is not silently replaced; the replacement also saves one local pre-replacement backup (exportable in CSV Studio). Backups can be overwritten by subsequent replacements; export important copies first.
5. If the old version is cached, reload. Service worker caches the new application and data for offline use once installed. Verify offline behavior on the actual device before operational use.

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
