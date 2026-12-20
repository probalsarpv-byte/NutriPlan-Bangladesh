# v0.10.2 architecture correction

**Invariants.** The individual workspace owns local child identity and visit history,
anthropometry, observed feeding, source-scoped dietary analysis, preventive
candidate/intervention, referrals, follow-up and individual reports. It never
owns institutional serving calendars, purchasing or inventory. The Meal Planner owns
direct and eligible-registry cohorts, mixed programme review, production, procurement,
and the existing calendar/stock entry. The food and recipe engines are shared.

* `Child ID → Visit ID → revision history`: `assessment.id` is the existing stable visit
  identifier after an encounter is saved. A correction to the same encounter
  preserves old input; a follow-up gets a new identifier. Derived plans must retain a
  reference snapshot; current-reference reruns are not retroactive changes.
* `Food ID → canonical composition + unit + basis`: do not invent portions,
  absorb missing values as zeros, or move chemical forms between references.
  Unknown breast-milk quantities remain unknown regardless of breastfeeding status.
* `Catalogue recipe → immutable source or separately identified variant`: the shared
  recipe registry and canonical calculation remain the authority for nutrients, yield
  and edible fraction. Eligibility checks never change ingredient totals directly.
* `Population group → meal allocation → approved snapshot → canonical operations`:
  exact age bands and scopes remain distinct. Planned serving is not observed intake.
  Common base is purchased once and branches account for their own additions and yield.
* `Legacy child archive → source-verified preview → explicit transfer/reconciliation`:
  the source archive is not deleted, its actuals don't become automatically editable,
  and a different inventory identity is not co-mingled. Import is idempotent under
  independent review. When preservation cannot be proven, retain read-only history.

Mutations require the relevant stale-data guards; an event is not approval. A local
operator acknowledgement is not a health-worker identity and does not authorize
therapeutic or individualized clinical plans. Existing signed/professional-review
boundaries remain unavailable unless the application receives trustworthy external
authority. Branch and PR delivery never imply publication or clinical clearance.
