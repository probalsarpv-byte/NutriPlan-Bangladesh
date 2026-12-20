# Child programme standalone report views

The extension adds 11 separately openable bilingual report views. It does not add
observations or make medical determinations.

| View | Canonical source |
|---|---|
| Growth screening outcomes | Child monitoring core, latest encounter per child, indicator-specific eligible denominators |
| Overlapping anthropometric findings | Child monitoring core, overlapping categories recorded separately |
| Assessment data quality | Child monitoring core, ages, ambiguous encounters and invalid records |
| Descriptive change over time | Child monitoring core comparison; like scope, reference and nonoverlapping windows only |
| Observed feeding indicators | Child IYCF cohort core; actual prior-day/night recall and known response denominators |
| Referral and reassessment coverage | Child monitoring core referral process counts, not recovery |
| Published national survey context | BBS/UNICEF MICS 2025 Final Table TC.8.1; separate from the local programme, no unverified government-target claim |
| Reviewed menu and portions | Reviewed child programme portions and per-child planned energy |
| Production plan | Canonical child production output, planned cooked weight |
| Procurement quantities | Canonical child procurement output, daily and whole-plan views, unknowns retained |
| Measured production and meals | Canonical child operations aggregate; observed zeros independent of missing data |

The original full clinical-use limitations remain. Individual growth, feeding and
referral prints in the host workspace remain separate and are not part of this
export. Operational report labels can contain user-entered recipe names; they are
displayed as plain text and excluded from the aggregate export.

## Integration

Copy the JS and MJS side by side with `child-monitoring-core.js` and
`child-iycf-core.js`. Import the renderer and builder into the host workspace and
add the module to the service-worker app shell. Construct reports inside the
existing monitoring form with `{current, baseline, feeding, followUp}` and inside
the existing reviewed plan with
`{programme:{reviewed, operations, production, procurement, byDate}}`.
Set `lang` to `'bn'` for Bengali.

Before exporting, verify the monitoring view's source snapshot is current in the
host, obtain explicit consent for this export, and call
`exportChildProgrammeAggregate(reports,{confirmed:true})`. The export is a
purpose-built JSON object, never an HTML or CSV serialization of everything on
screen. It contains growth totals only, not records, input text, rare reasons,
process observations or programme identifiers. Small cells are blocked for the
whole file, not concealed by substitutable totals. This cannot guarantee
anonymity, especially across overlapping time windows or repeated releases.
Do not automatically share an export.

`node --test child-programme-reports-tests.mjs` runs five focused checks.
