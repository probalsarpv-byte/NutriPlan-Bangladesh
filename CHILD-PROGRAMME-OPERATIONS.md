# Child programme calendar, aggregate actuals, and raw-ingredient stock

This is an additive, browser-local programme archive, not an active case-management
or multi-user stock system. No changes are made to the Meal Planner calendar, its
stock data, the FCT, the recipe library, or children's registry records.

## Workflow and boundaries

1. Review the programme with the current Child Nutrition tools, then choose
   **Save reviewed calendar locally**. Saving captures only a plan: scheduled dates,
   dishes, planned aggregate cooked and served weight, and the canonical day's
   planned ingredient weights. It never posts stock or records measurements.
2. The archive reopens by programme and service date after reload. Historical
   archives are **read-only** without the exact current review. Continuing edits
   on a later day or after reload is **not implemented**: the current planner does
   not reopen an editable plan with the original programme ID and re-establish its
   eligibility, recipe, and food data review. Future dates are planning views only.
3. In the current freshly reviewed session, enter independently measured cooked,
   served, and consumed dish weights. Blank means unknown, not zero. Corrections
   append versions. Quantities are programme aggregates and do not infer any
   child's actual intake, food safety, referral outcome, or individual reach.
4. In the same current reviewed session choose actual raw ingredient opening
   stock, purchases, issues and/or waste for the date. A planned quantity or
   measured cooked quantity never creates a raw stock transaction. An unknown
   opening balance blocks movement: enter the measured opening balance (explicit
   zero if none). One ingredient can be reviewed at a time in the interface.
5. Check the ingredients and projected closing quantity on **Review stock
   movement**, then **Confirm and post actual stock**. No other ledger is affected.
   The child stock scope is one saved programme. An actual price, when available,
   is optional and applies to purchases only. This is not shared inventory,
   financial settlement, planned-stock deduction, or a transfer to adult stock.

## Implementation and limitations

- A confirmed, current adapter object is required for capture. The canonical
  calendar/procurement logic supplies planned quantities and the canonical stock
  register/replay logic validates actual transactions. Noncanonical child meal
  names remain in the child calendar (the child programme is not converted into
  the adult Calendar).
- Storage uses a separate IndexedDB database, with a compare-and-save in a single
  read/write transaction. Repeated identical saves do not duplicate stock posts or
  latest dish actuals. Changed quantities require a fresh preview; distinct stock
  previews have independent IDs, so staff still need to avoid counting the same
  physical event twice under a different review. Invalid or negative stock (even
  in replayed backdated entries) rejects the complete batch.
- Separate archived actual and stock revisions preserve chronology. Archive report
  compatibility uses the canonical child actuals summarizer for an active reviewed
  plan. An archived plan records derived planning values, not a rehydratable model
  or renewed clinical authorization. It does not support stock reversal, stock
  close/reopen, imports, exports, synchronization, reconciliation between separate
  programmes, or long-term guaranteed storage.
- No child, cohort or assessment identities, ages, clinical data or referral
  reasons are projected from the planning inputs. Recipe names are free-text labels
  from the source recipes; do not put personal information in them. IndexedDB is
  browser-local and not app-encrypted, so avoid shared/browser profiles for real
  work. Data can be unavailable or lost if profile storage is cleared/evicted or
  moved to another origin. This feature provides no independent clinical sign-off
  or field validation.

## Tests

Run all ordinary tests including `node --test child-persistence-tests.mjs`.
Set `FAKE_INDEXEDDB_MODULE` to the IndexedDB test module entry to exercise the
optional two-handle race and durable reopen assertion. Run
`CHROMIUM=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node --test child-persistence-browser-smoke.mjs`
for synthetic mobile-width authorization, recording and reload checks in a
real browser. The standalone smoke covers the operations component, not the
whole application integration or real-device workflow.
