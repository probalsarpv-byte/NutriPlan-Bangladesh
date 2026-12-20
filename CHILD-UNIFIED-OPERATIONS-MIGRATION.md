# Institutional programme operations and child archive migration

## Canonical route

Population Calendar Operations remains the only place to record institutional
stock, kitchen measures, transfer/return/correction, close or reopen a day,
and export the running operations account. Individual Child Nutrition is for
assessment, feeding and referral, not a second institutional stock ledger.
The canonical programme ID, day, meal code, dish/recipe ID and FCT food ID
stay attached to each snapshot. Calendar, production and procurement calculations
reuse the existing canonical engines. No recipe, population, food database or
health registry is changed by saving an approved operations calendar.

A current review saves an aggregate plan (cohorts, dated meal allocations,
exact recipes, assumptions), reference/food version and screened cohort
revision/dates, a preparation/purchase attribution receipt, and canonical
calculated snapshots. This does not store registry members, clinical records,
referral detail, or an individual child's consumption. Neither a planned serving
nor a posted raw issue implies measured consumption. Created programme books
remain distinct even if they share a food code or planned dates.

The child-only and mixed cores can attach an exact approved programme to the
canonical account. The bridge accepts only a freshly computed, explicitly
approved in-memory review tied to the matching aggregate programme and active
source verifier. Before each write the screen compares the whole stored book
with its displayed copy, verifies the current active review, then checks again
at commit. A current browser coordinates canonical mutations under a shared
same-origin Web Lock where supported. Legacy browser versions outside that
lock and users on different devices are not globally synchronized.

After reload, saved books, references and quantities are available for
historical viewing and backup. Reopening for edits is separate: rehydrate the
saved aggregate input, regenerate the same approved computation with verified
current registry/food/reference inputs and confirm reattachment. Changes in
those inputs block the old approval. An explicitly updated review with exactly
the same historical snapshots can append a review revision; different calendar
quantities never overwrite existing historical records. A corresponding
reviewed replacement programme gets a distinct account. Browser-local storage
is not a durable organizational database or synchronized server.
The enrolment UI must supply the rehydration and current evidence; an old
backup or merely reopening a ledger never grants renewed write permission.
If the app cannot freshly reproduce a mixed registry review, it remains
historical, not a resumed live plan.

## Historical child archive preview

Open the old child programme archives inside the canonical population path. A
user can see the original dates and weights without writing anything. A
migration preview counts the dates, independently observed revisions, and
stock entries. It only copies on explicit confirmation after re-reading the
exact unchanged original. It does not delete or change the original IndexedDB
archive.

The canonical history copy retains the source programme ID, dates, meal and
dish IDs, transaction IDs, stock quantities, audit revisions and timestamps.
Kitchen measurements move from grams to the standard calendar kilograms
(without rounding); original units and source records remain in IndexedDB.
A historical consumed measurement is stored as consumed, not re-labelled plate
waste. Historical group details unavailable from the old aggregate archive
are not fabricated. A generic old snack retains its exact code instead of
being reassigned to a morning or afternoon allocation. Migration keeps no
editable re-review authority: no original population or recipe snapshots existed
in the old archive form. Imported stock is a separate, read-only programme
account. If that ID is already occupied by a different ledger, migration
blocks; never re-key, merge or overwrite. Same copy can safely be retried
without duplication. Unrelated population, stock and clinical records remain
untouched.

## What does and does not post stock

Creating and reviewing a calendar, calculating purchases, and saving observed
cooking/serving/consumption never post raw stock. Explicit opening, purchase,
issue and raw waste use the existing register and balance checks. A transfer
in/out, unused raw ingredient return, or correction in/out is an individually
confirmed entry in the current programme with a written audit reference. The
counterpart account is not automatically changed. These entries are not
purchases. Stock events are append-only for institutional programmes; corrections
use an opposing documented movement rather than deleting the original. A
negative future balance caused by a backdated movement also blocks the whole
posting. Closing and reopening dates are separate events in the audit trail. A recorded zero and null are distinct. A blank price stays unknown.
Cooked food and plate waste do not replenish or deduct raw stock.

Stock provenance is an operator record, not independent verification that a
movement happened. Account combination, transfers across ledgers,
authenticated staff approval, revision recovery against old clients,
local audit hardening, and field/clinical validation are not provided by this
standalone application. Never use real identifiers in editable programme,
recipe, ingredient or transaction labels. Browser data clearing can remove
these local records; the existing operations JSON backup remains available.

## Contracts and checks

- Storage: `nutriplan-calendar-operations-v085` (same canonical library);
  `nutriplan-child-programme-operations` only read for legacy browsing/migration.
- New optional canonical fields: `institutional`, `serviceHistory`, `dayHistory`,
  `migrationStockBatches`, snapshot `source`, optional measured `consumed` and
  observation provenance. Adult ledger schema remains v1 and omits these
  fields unless needed.
- Existing event: `nutriplan:operations-changed` with `{programmeId}`.
  The approved transfer callback calls the bridge explicitly; external events
  alone are not authority.
- Node: `node --test calendar-operations-tests.mjs child-unified-operations-tests.mjs`.
- Real browser: `CHROMIUM=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node --test child-unified-operations-browser-smoke.mjs`.
