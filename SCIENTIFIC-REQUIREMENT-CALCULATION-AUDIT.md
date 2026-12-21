# Scientific Requirement Calculation Audit

> This was a preliminary v0.10.10 engineering summary, not independent scientific sign-off. Current v0.10.12 arithmetic fixtures and source locations are in `INDEPENDENT-CALCULATION-VERIFICATION.md`.

## Verified engineering properties

- Missing, trace, numeric zero, bracketed and reference-only values are modeled separately in tested calculation paths.
- Population requirements retain source-specific bands and compatibility guards.
- Maternal, adolescent and mixed-cohort scope rules are tested with disjoint-count safeguards.
- Recipe and programme calculations retain partial, unknown and incompatible nutrient states instead of silently converting them to zero.
- Production and procurement keep batch, edible, purchased, yield and preparation-buffer quantities separate.

## Scientific limitation

Automated tests verify implemented logic and independent fixture values where available. They do not replace source transcription review, laboratory yield validation or external clinical/clinical-nutrition review.
