# NutriPlan 0.8.1.1 — FCT source synchronization bridge

## Scope
Apply on top of Phase 08.1 (GitHub commit 6033d59b58a83450f675050ebff2cc38a0710b8b). This patch does NOT contain a newly generated offline food dataset; it adds the in-app migration mechanism that downloads or accepts the verified upstream source. Original bundled dataset remains available until you export and install the normalized offline dataset. The app does not execute upstream JavaScript.

Pinned upstream: `probalsarpv-byte/bangladesh-food-composition-blogger` commit `9972e96009272692b506423e8cd3e53b3b430220`, file `data/fct-2013.json`, Git blob SHA-1 `c5e89639df86278813126ea68bb8c488c5db48cb`.

## GitHub Desktop / browser workflow (no command line)
1. Back up local food data through CSV Studio / JSON backup. Also keep your local Git repository backup.
2. Extract this patch in your NutriPlan repository root, overwrite matching files, commit and push. Do not place the files in a new subfolder.
3. Open `https://probalsarpv-byte.github.io/NutriPlan-Bangladesh/?v=0.8.1.1`. In Dashboard / Source & readiness, expand Updated FCT database. Click Preview updated FCT. If the network fetch fails, click Exact source JSON, save the unmodified JSON bytes to disk and choose it in the file selector, then preview again. If the hash differs, do not bypass the check.
4. Click Export offline database ZIP and inspect `fct-sync-diff.csv`. It compares the currently active local data against the normalized upstream. Numeric counts may decrease because some alternate analytical definitions are deliberately moved to separate fields. This is not missing-data fabrication.
5. For a clean official locally saved FCT, click Apply local update and confirm. A copy of the prior database is kept in IndexedDB and downloadable using Download previous backup. Local custom/imported databases are not overwritten by this button. Exporting the offline package is still possible for manual review. Keep an external backup; the in-app rollback snapshot is a single previous state. Recalculate all saved plans after switching database revisions.
6. To make the new database the default for ALL new installs, extract the exported ZIP. After reviewing the diff, copy its `data/` folder (four files) into your NutriPlan repository root and allow replacement, then commit and push. `fct-sync-diff.csv` is a review report, not a required app asset. The app accepts the version 2.1.0 seed. Existing browser databases remain unchanged until the user explicitly updates; no silent replacement.

## Design choices
- Preserve existing 381 stable FCT IDs and Bangla labels; replace source composition with pinned upstream record cells and map nested annex tags into the current registry. Preserve raw tokens, physical PDF pages and trace/missing/bracketed statuses. Upstream scientific names and bibliography/review notes are stored as source metadata.
- Bracketed fibre, beta carotene equivalents, vitamin E and niacin equivalents are moved to separate alternate-definition fields. Other bracketed values retain source flags. New annex F20D3 is mapped separately; antioxidant assays remain reference-only.
- The separate 88-record global food dataset is not included: it has macro-only values and requires a distinct source and compatibility review. No inferred B12, iodine, EP or price values. Retention, yield, recipe library and national guideline files are unchanged.
- SHA-1 is used to verify the exact Git blob identity, not as a clinical validation certificate. No moving `main` target is automatically imported. Future upstream changes require a new pinned review.

## Verification
Read the actual pinned upstream JSON and all 381 source IDs through GitHub; inspected the upstream cell schema, counts, categories, annex tags and source quality flags. Local regression: all nine existing suites and the new migration suite passed on Phase 08.1 with a synthetic upstream-shape fixture. Static JavaScript syntax and duplicate HTML ID checks passed. Direct raw-file retrieval into the execution container was blocked, so end-to-end normalization of the exact upstream bytes and browser UI/network testing were not performed here. This is a staged migration patch, not an already migrated offline data release or an independent scientific validation. Review licensing and original PDF values before redistribution or clinical use.
