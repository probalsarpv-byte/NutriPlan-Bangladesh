# Child Nutrition flow and protocol menu audit

Baseline: live 0.10.6, main 4c57036bee31a2eed44a696367acd7130d022903. Independent app/browser lanes checked mobile navigation, visit completion, existing recall-generated chart, official source scope, chart safety, and group placement.

| Before | Correction |
|---|---|
| Saving a visit led to record history with no report action. | Direct integrated report shortcut for the chosen visit and a route from dietary analysis. |
| Reports offered print but no contextual action. | The report points to the age-based chart or referral as appropriate; users return to the same report from the chart. |
| The old chart duplicated a quantitative recall, including repeating one food every day. | Protocol meals and alternatives run independently of actual recall; one and seven days supported. Actual recall remains in Dietary analysis. |
| Users were blocked by generic missing-safety text. | Explicit screening shows what to review and links to the child's allergy history, including a reviewed status at registration. Existing recorded concerns cannot be cleared by the planner. |
| Child-only aggregate work was mixed into the institutional view. | Child Nutrition contains anonymous age-group menus and observed outcomes. Adult/maternal/mixed institutional tools remain in Meal Planner. There is only one institutional calendar/stock system. |
| Main-view printing could surface the local child picker. | Detached sanitized report and separate menu print view exclude local names and IDs. |

Sources: Bangladesh National Dietary Guidelines 2025, printed p.38/Table 5, pp.40–41 complementary foods, and pp.42–44 child food selection/routine and the specifically labelled 2–3-year raw food example. The optional combinations and their times are application-authored examples, not exact official meal prescriptions. The 6–23-month sample is scoped to known current breastfeeding; outside that source scope no unverified milk target or data are invented. Published bowl mL and raw basket g are not prepared-food grams. Swaps do not claim nutritional equivalence. Ages below six months, unresolved safety, current complications or referrals and stale visits are not routed into an ordinary plan. Case-specific clinical diet prescription, independent food safety certification and therapeutic diets remain out of scope.
