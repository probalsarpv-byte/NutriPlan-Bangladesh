# Common-base mass balance · C11

A common batch is a **physical preparation**, not a reusable line item cloned for each client group. Select a saved canonical parent recipe. The original Recipe Studio engine resolves its cooked final weight and relevant ingredient transformations (weights, EP, preparation, retention, yield, source). The recorded multiply factor scales that reference once. Unknown cooked yield must be resolved before a gram-based branch can be planned.

## Equations

- Base output (g) = canonical cooked yield (g/batch) × selected batch multiplier.
- Base allocated to branches + unserved base reserve + base waste = base output.
- Each branch receives its explicitly measured share of a reviewed homogeneous base. Base raw/edible/purchase attribution for that branch = full parent recipe purchase × base allocated / base output. Reserve and waste get an attribution row with no cohort serving.
- A branch may add a scaled, separately cooked canonical addition and explicitly measured added potable water. Variant final mass = allocated base + cooked addition + measured water. Branch output includes the total grams allocated to attendees plus measurable unserved variant grams. Any difference is rejected rather than disguised as yield, intake or purchase.
- Actual canonical purchasing aggregates once across routed parent fractions, explicit base reserve/waste, and branch add-ins. Derived planned preparation buffer is shown only for variant unserved mass; procurement already includes it and must not multiply it again. Water added by measured amount is shown in the branch mass breakdown, not read as an invented food/price or nutrient source.
- Nutrient amounts of a modeled homogeneous parent are scaled by allocated mass and joined with a separately verified cooked addition. The model does not re-apply cooking or retention on a downstream mixed output. Composition is unresolved if a required part is unknown, of incompatible definition, inferred or source-unverified. Scale the final variant by cooked grams per person; do not count reserve as served. Final water content is unresolved when water is added under the gram-only route. This is a planning model, not measured nutrient content.

## Suitability and unresolved cases

An unsuitable ingredient already physically mixed into the parent stays in every branch. Its presence blocks an affected group; there is no subtract/remove option. Split before adding any child-incompatible ingredient, or choose another safe parent or separate preparation. The split does not itself attest absence of cross-contact. Each child branch requires the C07 eligibility, exact ingredient-source, allergy, feeding readiness, texture, particle size, portion and preparation review. A prepared ingredient whose raw procurement basis is unknown stays unknown in procurement; it is never zero.

The first implementation holds accidental or deliberate mass losses after split, further cooking of assembled branches, nonhomogeneous mixing, implicit ingredient substitutions, arbitrary deduced weight or an undeclared shortage. For these, define canonical separate preparations with measured yield, or obtain a professionally reviewed and tested future model. No automatic nutrient correction, price, purchasing or stock posting follows calculation.

## Synthetic fixture

A 200 g cooked parent receives two routes: 90 g base + 10 g water = 100 g variant, and 100 g base + 40 g cooked add-in = 140 g variant. Remaining 5 g reserve + 5 g waste closes 200 g total. The first branch serves 80 g with 20 g left; the second serves 120 g with 20 g left. Procurement contains exactly one 100 g edible parent recipe plus 40 g edible add-in. Tests reject missing base mass, impossible branch yield, attempted removal from an inseparable base and inherited restricted ingredient. The example weights are mathematical fixtures, not child serving recommendations.
