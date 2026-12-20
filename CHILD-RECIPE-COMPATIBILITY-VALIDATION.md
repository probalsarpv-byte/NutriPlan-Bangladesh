# Age-specific recipe compatibility validation

See [ARCE technical evidence](CHILD-RECIPE-COMPATIBILITY.md). The five
engineering results do not certify food safety or establish clinical clearance.
`child-recipe-compatibility.js:evaluateChildRecipeCompatibility` returns explicit
rules/evidence; unknown ingredients, insufficient evidence, oral-motor concerns
and unknown critical metadata are not silently compatible.
`child-recipe-search-tests.mjs` and `scripts/child-recipe-browser-smoke.mjs` use
synthetic food and operator data; actual preparation is outside software QA.
