# Chromium QA · v0.10.2 review candidate

Synthetic data and isolated loopback origins only. No clinical or real child data,
no analytics or external AI sends, no remote data writes. Browser tests used
Chromium 131 and Playwright. No Safari/iPhone hardware, assistive-technology or
clinical field testing.

| Scenario | Evidence and result |
|---|---|
| A, B, C and H — installed individual/workspaces | Integrated browser fixture verified the source-scoped energy view for a synthetic 8-month visit, adding a separate second visit ID and preserving the first, report printing entry, quantitative view at 36 months outside IYCF, urgent oedema with prevention withheld, no duplicate child stock panel, and legacy population/maternal controls. This is not verification that default users can produce a named clinical plan. |
| A — actual quantitative recall, restricted drafts | Separate Chromium diet fixture saved real IndexedDB recall at 109 kcal, printed the separate professional report, and reopened history in Bengali. The stored one-day candidate was admitted only with an explicit synthetic independent ingredient verifier and vetted local allergy profile, never the browser deployment. Default clinical authorization not tested or enabled. |
| D, E, F, G — institutional model and operations | Pure fixtures cover one/five child groups, counts 10/15/25/20/30 and lifecycle groups. Independent Chromium exercised eight mixed cohorts, view/matrix and saved-plan reopening; a synthetic vetted evidence adapter was required for the named transfer. Independent canonical Operations Chromium covered mass-balance transfer contract, same-ID historical migration, no automatic stock posting, same-plan reattachment, stale review rejection and consent-controlled private exports. |
| G — sensitive data | Independent care fixture covered private name/profile, draft resume, analyses, maternal relationship, empty-destination restore, stale destination denial and damage confined to optional link recovery. Dedicated deletion test uses the actual database and verifies another child's diet rows remain unchanged. |
| I — offline | Cold worker installation, a controlled online reload, then offline child views, existing sample records, reference and Bengali layout were tested in the integrated browser fixture at 390 px. See the installed-worker upgrade/reversal receipt below for separate verification. |

```sh
export CHROMIUM=/path/to/chromium
export PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs
node --test scripts/child-v0102-browser.mjs scripts/child-diet-deletion-browser.mjs
node --test mixed-programme-browser-smoke.mjs child-unified-operations-browser-smoke.mjs
node --test child-diet-browser-smoke.mjs child-care-browser-smoke.mjs scripts/child-recipe-browser-smoke.mjs
NP_BASELINE_DIR=/path/to/exact-v0.10.1 NP_CANDIDATE_DIR=/path/to/exact-v0.10.2 node scripts/child-upgrade-smoke.mjs
```

### Installed-worker receipt

The exact pinned runtime from `13e2662827322cbd921be38a1f72431479ea023f`
passed the direct integrated browser fixture and separate atomic deletion check
(2/2). A separate two-tab upgrade test started with the actual v0.10.1 worker
controlling both tabs and confirmed the candidate waited. Closing both tabs
activated v0.10.2, preserved exact selected legacy keys and calculated food/portion
values, and reopened offline. Switching the same simulated deployment back to
v0.10.1 preserved those exact keys/results and retained the child database;
the old shell also reopened offline. This verifies software/data migration on
a synthetic browser profile, not user-data recovery or clinical field approval.
