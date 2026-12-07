# NutriPlan Bangladesh — Phase 01 (v0.1.0)

Static, local-first food composition workspace. No build, API key or paid backend. UI is primarily English with Bengali food names and search. Phase 02 will implement the National Dietary Guidelines for Bangladesh 2025; Phase 01 does not implement recipes, population targets, procurement or clinical advice.

## Deploy from a phone
1. Extract the ZIP in Files / file manager. Do not upload the ZIP itself.
2. In `probalsarpv-byte/NutriPlan-Bangladesh`, choose Add file → Upload files. Upload the extracted files to the repository root (where README.md and LICENSE are). Commit to `main`. Keep the existing LICENSE. If mobile upload cannot select multiple files, select them in batches, then commit.
3. Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)` → Save. If the mobile GitHub app does not expose settings, use the browser in desktop-site mode.
4. Once GitHub reports the deployment successful, open https://probalsarpv-byte.github.io/NutriPlan-Bangladesh/ . The first load requires the internet. The actual database count should be 381, categories 15, composition fields 27, duplicate IDs 0.
5. Test Search, Food details, CSV preview, data quality and theme. Export a JSON backup before major updates. Offline shell is cached by a service worker; food data persists in IndexedDB on the same browser and origin. Browsers may clear site data.

## Source and first launch
Pinned GitHub source: https://raw.githubusercontent.com/probalsarpv-byte/bangladesh-food-composition-blogger/8c553a0070ab2de5235fc5805c0a79dd7f7d1744/bangladesh-food-composition-blogger.js
Expected Git blob SHA-1: `8341d5f48f8806b2f05eda4b0af9079ed154730f`. The app checks the hash, extracts the `FOODS` JSON array without executing remote code, checks record count and schema, then stores data locally. The source is **not bundled** in this ZIP because the build environment could not download the full raw file. If fetching raw GitHub is blocked, save the exact pinned file above as `source-data.js` and upload it to the repository root; it will be read as text, not executed. Alternatively import an independently verified CSV or JSON backup. Do not use an unverified alternative dataset. No fabricated records are included.

Underlying source attribution: Food Composition Table for Bangladesh (2013), INFS/CARS, University of Dhaka; digital transcription Bangladesh Food Composition Database Pro v6. Original scientific values and usage/reproduction rights have not been independently verified. Confirm applicable source licensing before redistribution or public programme use.

## CSV studio
Use UTF-8 comma-delimited CSV; download template from the app. Required for new records: `code`, `english_name`, `category` (Bengali name recommended). Each nutrient amount must be per 100 g edible portion in its declared units. Numeric fields require recognized unit suffix (`_g`, `_mg`, `_mcg`, `_ng`, `_kcal`, `_kj`, `_iu`); only additive composition components are allowed, not GI, percentages or clinical tags. A new field is registered only when explicitly mapped and committed. Keep definitions such as vitamin A equivalents and dietary folate equivalents consistent; automatic equivalence conversion is not implemented. Blank/NA is missing; Tr is trace; numeric zero is a separate state. No imputation. Import modes: append new records, update existing IDs including clearing mapped blank fields, merge nonblank fields into existing/new IDs, replace dataset. Preview shows ignored columns and new fields. Duplicate IDs, invalid values, unmapped ID and repeated destinations block commit. JSON backup is the most faithful format; CSV preserves food fields, but not all registry metadata. When viewing externally in spreadsheets, import untrusted text columns as text to avoid formula interpretation. A single-food CSV supports manual additions.

## Scientific safeguards and known limits
Original edible-portion values outside (0,1], missing and unusually low values are flagged, not corrected. The source includes missing sodium for salt; no sodium inference. All 27 quantitative fields remain visible, even when missing. Clinical/functional tags (GI, FODMAP etc.) from the source app are a separate evidence layer and not implemented in Phase 01. No recipe, cooking retention or guideline requirement calculation in this phase. UI can operate without paid AI. No shared server, login or multi-device synchronization. Manual scientific validation and real deployment verification remain necessary.

## Tests
Run `node tests.mjs` (Node 22+) to exercise source parsing with synthetic fixtures, blob hashing, CSV roundtrip, data status, duplicate detection, four import modes and dynamic schema. These fixtures are not shipped as food records. Remote fetch and live deployment need verification on the published site.
