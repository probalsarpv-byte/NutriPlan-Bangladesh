# Individual workflow v0.10.13 candidate verification

Baseline: GitHub main ad0330bd41311a8758b8b8b27dca1063c18597c4, v0.10.12. Main is not directly overwritten by this candidate. Synthetic data only; no clinical or field certification.

## Verified

- `node --test *tests.mjs scripts/test-child-anthro.mjs`: 461 passed, 0 failures, 2 skipped. The routine follow-up browser test is conditionally skipped in this default command but was exercised separately with actual Chromium. WHO numerical fixtures remain unchanged.
- `scripts/check-offline-closure.mjs`: 137 listed static and mutable assets; dependency closure and pinned hashes checked.
- `scripts/workspace-shell-browser.mjs` and `scripts/mobile-child-group-browser.mjs`: four browser tests passed, including separate workspace navigation, 390px/desktop, dark theme, mobile menu resume, six-step group workflow and 12 × 50g = 600g.
- `scripts/individual-guided-workflow-browser.mjs`: Chromium 390px / 1200px, new child and saved draft, first baseline, IYCF, under-six observation (no complementary foods), explicit report review, guidance and sanitized print; saved routine follow-up then opens next visit for same Child ID. Urgent scenario routes directly to referral.
- `child-diet-browser-smoke.mjs`: Chromium smoke passed for five eating slots, searchable canonical food and recipe, actual intake grams, retained historical records, report reload in Bengali, guideline recipe lookup and referral safeguards.
- `child-followup-tests.mjs` with Chromium: registry and visit revision checks, reload, rescheduling, backup and restore, and deletion without generating a referral.
- Independent synthetic arithmetic: cooked rice 80g + fish 25g + spinach 30g, mapped FCT rows; 150g from a 600g batch = 25% of independently calculated nutrients. Not a patient diet prescription.
- Visual review at 1280px and 390px in light and dark modes, no horizontal overflow, consistent green cards and mobile bottom tabs.

## Limits

The report review is a tab-scoped acknowledgement, not clinical clearance. A changed visit, registry, food source or recall requires fresh review. The age-based protocol plan is preventive only; generated protocol charts are explicitly planned and are not measured intake. Under six months, routine complementary foods are not generated. IYCF age validity is unchanged. Missing references or food composition values still withhold comparable results.

Routine follow-up records are additive within the local registry; retain a pre-upgrade backup. A v0.10.12 app cannot parse a registry containing routine schedules. Do not erase new records to roll back; reopen this newer release to recover the latest history or restore a pre-upgrade backup separately. No real child's information was entered, synced, or exported to GitHub. Actual iPhone PWA installation and clinician field validation remain unverified.
