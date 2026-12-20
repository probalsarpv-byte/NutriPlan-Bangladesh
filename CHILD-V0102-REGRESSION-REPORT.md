# v0.10.2 regression verification

| Verification | Result |
|---|---|
| Immutable public baseline 4aab776 — existing Node tests | 120 passed, one configured-browser storage test skipped in the default Node run. |
| Immutable public baseline — separate WHO oracle | 232 passed: 216 independent WHO numerical comparisons and 16 defenses. |
| Candidate full Node run | 404 passed, 0 failed, one configured-browser storage test skipped in the plain run. This count includes the same 216 independent numerical comparisons; do not add them again. |
| Source equivalence | WHO anthropometric calculations, pinned reference tables, IYCF definitions and original numerical oracle fixtures are byte-identical to the baseline. |
| Offline closure | 119 installed asset paths, including mutable FCT entries. SHA-256 pins verified for immutable files and all packaged files listed in RELEASE-ASSET-MANIFEST.json. |
| Adult and maternal | Existing FAO sex/age/PAL, pregnancy and lactation calculations, distinct headcounts, exact fixed-energy screening, Recipe Studio, batch/serving, procurement/buffer, stock and budget regressions passed. |
| Browser and deployment | See [browser QA](CHILD-V0102-BROWSER-QA.md). Direct publication was not attempted. |

Reproduce in the source tree:

```sh
node --test *tests.mjs scripts/test-child-anthro.mjs
node scripts/refresh-release-cache.mjs --check
node scripts/check-offline-closure.mjs
node scripts/write-release-assets.mjs --check
```

Historical v0.10.1 browser smoke files remain in the repository. Exercise their
old child-programme buttons against the immutable v0.10.1 source, not the v0.10.2
surface that deliberately removed them. Supplemental browser fixture servers now
allow the actual top-level ES module dependencies. Chrome fixture failures that
were corrected (hidden version/control selectors and initial worker control only
on second navigation) are test adaptations, not removed data assertions.
