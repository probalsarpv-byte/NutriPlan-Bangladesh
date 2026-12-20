# NutriPlan Part A: independent baseline verification
Checked on 20 December 2026 against the public repository and Pages via read-only requests; no deployment was attempted.

| Item | Verified observation |
| --- | --- |
| GitHub main | `b5d4e13df65bd3448e07c0375f6d83d60cf6b234`, `0.9.20` |
| Latest changelog | `0.9.20 · Multi-dish cooking and serving` |
| GitHub Pages | `version.json` returns `0.9.20` |
| Pristine old fixture | Matching GitHub archive and local v0.9.20 fixture (`diff -rq`, no differences) |
| Existing review candidate | Local child candidate `42ed3f9d19f27d3103cc0f8177f09cfc0664aef4`, parent is exact public main |
| Baseline automated checks | 51 passed, none skipped |
| Existing candidate automated checks | 322 passed, none skipped, including WHO comparison fixtures |
| Existing candidate browser smoke | Chromium 131, 390px: bilingual routing, eligible and urgent synthetic children, multi-dish plan and observation, and a cold-install offline reload passed |
| Existing candidate registry browser smoke | Chromium: actual two-tab optimistic conflict, revision history, import/restore, duplicate block, consent and deletion passed |

Primary references: [actual pinned main commit](https://github.com/probalsarpv-byte/NutriPlan-Bangladesh/commit/b5d4e13df65bd3448e07c0375f6d83d60cf6b234), [main version](https://raw.githubusercontent.com/probalsarpv-byte/NutriPlan-Bangladesh/main/version.json), [changelog](https://github.com/probalsarpv-byte/NutriPlan-Bangladesh/blob/main/CHANGELOG.md) and [live version](https://probalsarpv-byte.github.io/NutriPlan-Bangladesh/version.json).

## Online application migration
A separate Chromium run against a frozen integrated 0.10.1 snapshot, with service workers explicitly blocked, passed 0.9.20 → 0.10.1 → 0.9.20. The synthetic saved recipe, population, programme, draft and stock keys were byte-identical; recipe values, portions and stock balance were exact in all three phases. A synthetic child registry created in 0.10.1 was still installed after rollback. This confirms data compatibility, not service worker behavior.

## Service-worker upgrade
Cold installation is not the same as an old installation upgrading. The independent synthetic `upgrade-smoke.mjs` harness checks old tabs, a waiting candidate, exact preservation of legacy recipe/population/calendar/stock data, an offline reopen, and rollback behavior. Two runs confirmed that the v0.9.20 worker controlled both tabs and the newer build correctly waited while those tabs remained open. Other runs could not consistently observe the controlling worker after rapid navigation. A subsequent first candidate reopen sometimes read an old shell even after the new worker/cache appeared active. Neither a product regression nor a successful complete upgrade has been established by these runs; keep installed-upgrade and rollback verification open unless a corrected run proves them. No real user records were used.

Harness reproduction from the project workspace:
```sh
NP_BASELINE_DIR=/path/to/extracted/pinned/main \
NP_CANDIDATE_DIR=/path/to/a/frozen/candidate \
CHROMIUM=/path/to/chromium \
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
node scripts/child-upgrade-smoke.mjs
```
Pass `--online-only` for a separate app migration and rollback check without service workers. The harness serves copies of both builds on a synthetic local origin with the same subpath as Pages; it never alters GitHub Pages.
