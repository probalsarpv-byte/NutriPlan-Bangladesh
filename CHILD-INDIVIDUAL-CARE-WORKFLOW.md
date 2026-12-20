# Individual child care, v0.10.2 candidate

## Entry and compatibility

From Child Nutrition, open the **Care workspace** individual tab. The same local
registry, WHO reference assets, referral workflow and Meal Planner remain in use.
For installation, import `mountChildCareWorkspace` from `child-care-ui.js` in the
existing workspace. Pass the live scorer as `getAnthro(row)`, existing tab/selection
routing as `onOpenChild({childId,assessmentId,section})`, and a parent freshness
callback as `onRegistryChanged()`. Load both `child-care-core.js` and
`child-care-ui.js` in the same release's offline asset map. Use mount's
`canLeave()`/ `dispose()` hooks for external route changes. Synthetic demo mode
does not open the health registry.

1. **Dashboard/Registry:** Filter local IDs, optional names (explicit display),
   completed months, last date or follow-up. Registration creates a UUID and
   records the local registration date for new profiles only. Same reference
   sex and exact DOB (or exact local name if DOB is unknown) warn of a possible
   duplicate; the operator may continue for a separate child, never merge.
   Optional structured birth, feeding and allergen history are assertions from
   the operator, not treatment or verified clinical facts. Caregiver UUID is
   optional and local only. Do not infer a passed allergen review from a blank
   history.
2. **Guided visit:** Use Next/Back across date, measurements, feeding/health,
   safety and final review. The local draft is explicit and separate: no results
   enter other modules, exports or population counts until finalization. After
   reload, choose the same child, reopen Guided visit and resume the saved
   stage. A distinct same-day encounter requires explicit confirmation; the
   original separate correction view remains available. Visit ID is the
   canonical `assessment.id`; all subsequent references are visit/revision
   scoped. Create a separate new visit rather than replacing history.
3. **Growth and history:** Previous/current, first/last, and selected pairs
   retain exact visit dates and elapsed days. Different WHO standards,
   uncertain age/identity, ambiguous same-day measurements, position changes,
   oedema and missing/invalid inputs are withheld where relevant. The
   longitudinal list shows original measurements across visits, not velocities.
   Z comparisons require valid identical indicator types and reference
   versions; weight-related indicators already inherit the WHO engine's oedema
   boundary. MUAC differences are descriptively displayed for applicable
   6–59-month visit pairs, not a recovery or velocity inference. Illness,
   food-access and referral observations appear side by side, not as causes.
4. **Integrated analysis/history:** Review raw visit revisions. A finalized
   guided visit stores its original available WHO output and provenance with
   that revision. A later recalculation is distinct, opt-in, and never replaces
   recorded inputs or the original. Legacy/imported/externally corrected visits
   may lack an original snapshot, which is shown as unavailable; the current
   scorer must not fill the original column. The dedicated feeding/health,
   reference curves, diet/intervention, referral, report and programme views
   stay linked via existing workspace routes instead of duplicating decisions.
   Optional diet-history comparison is an integration hook, not a derived
   adherence estimate.
5. **Follow-up:** Date-sorted local queue with overdue/today/planned/unscheduled
   states. Attendance and later linked reassessment remain separate.
   Attendance, linked reassessment or measurement change never establishes
   discharge or recovery. No reminder is sent and no external appointment is
   made.
6. **Counselling:** The consent-based pseudonymous maternal link shows a child
   timeline from the actual recorded DOB to the second birthday, not an actual
   conception date or transfer of nutrition targets. Maternal programme
   requirements remain separate; the link is not verified legal identity.

## Privacy and lifecycle

Profile details, incomplete drafts and optional analysis history are additive
keys within the existing IndexedDB object store. They are not synced, logged to
the console, added to browser URLs, rendered from HTML strings, or included in
registry JSON backup/import or aggregate reports. The existing backup still
contains sensitive finalized health observations and date of birth. Exported
backup files already on disk are not erased by deleting browser data. Names are
optional, consent recorded at the point of saving, shown only when toggled; do
not enter operational personal records on shared devices. This architecture is
**not encrypted storage, authentication, or a national clinical registry**.

Registry child deletion removes the associated draft, optional profile and
analysis history in the same read/write transaction as the child and maternal
link; an existing downloaded backup is unaffected. Saving a draft and
committing a visit use independent CAS (draft ID and version, plus registry
revision at finalization). Stale tabs cannot overwrite newer drafts; failed
finalization leaves the latest surviving draft available for a deliberate retry.
No confirmation or promise of clinical review is inferred from any checkbox.

## Validation scope

`node --test child-care-tests.mjs child-storage-tests.mjs child-growth-comparison-tests.mjs`
exercises restrictive persistence input, local matching, revision preservation,
draft-independent follow-up logic and WHO boundary cases.
`CHROMIUM=... PLAYWRIGHT_MODULE=... node --test child-care-browser-smoke.mjs`
uses a local isolated synthetic registry with the actual pinned WHO assets.
External health-worker review and usable local referral pathways are release
gates. No real patient data, public release or institutional integration tested.

## Optional sensitive local transfer

The distinct `nutriplan-sensitive-child-care-transfer-v1` plain-JSON envelope
includes the base finalized registry, visit/revision histories, optional profile
names and history, drafts with saved stages, retained growth snapshots, and
pseudonymous maternal links. It is **not** the ordinary merge backup and does
not include child-diet records, programme calendars, procurement or stock
ledgers. Export only with explicit consent and physically controlled local
storage. This is neither encryption nor an identity-controlled export.

Restore checks exact keys, dates, linked IDs and revisions, metadata cardinality,
duplicate draft IDs, and a 12 MB maximum. Only counts are shown in the preview.
The target child-care database must be fresh and empty; any other key blocks
restore, even when the registry has no visible children. The transaction
rechecks emptiness atomically before writing anything. This is not a merge, does
not overwrite, and does not clear a destination automatically. This operation
does not touch localStorage or separate programme databases. If encountering a
malformed optional mother–child envelope, the separate recovery flow validates
it again inside its transaction and deletes that optional collection only after
explicit confirmation. An already-valid collection cannot be erased by that
recovery action; ordinary legacy backup remains possible even when the optional
link envelope is damaged.
