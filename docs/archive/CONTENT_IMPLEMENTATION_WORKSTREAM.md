# Content implementation workstream

## Batch 01 — existing save and class grant adapters

Base main: `798d58839067b5ed7b48f4ca41297489f1d24802`. Source revision: `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`. Branch: `content/rollout-01-save-feats-class-grants`.

Policy: only existing engine capabilities; no new generic engine features or alternative execution paths. Preserve archive rule arrays verbatim, explicit scope, typed stacking, action ownership, imported sheet totals, old save fallback. No automatic rune progression. Check main and open PRs before every batch; do not assume an unmerged capability is available. Status here refers to individual bindings, not total game coverage.

| Exact source | Level | Binding | Status / outstanding mechanics |
| --- | --- | --- | --- |
| feats:0lieFKdwgNVXep7u Poison Resistance | 2 | rule:0, +1 status on actual poison saves | Partial; level-scaled resistance needs verified inherited defense binding |
| feats:GNMy7NYfF3AQwHpN Divine Health | 2 | rules:0–1, +2 status and success upgrade on actual disease/poison saves, owner only | Partial; aura, persistent poison recovery and Sacred Body critical-failure exception not claimed |
| feats:qbH9ns3HMYBxIvEQ Fire Resistance | 4 | rule:0, +1 circumstance on actual fire saves | Partial; level-scaled resistance needs verified inherited defense binding |
| classes:7s57JDCaiYYCAdFx/item:ixkp9 Druid | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |
| classes:30qVs46dVNflgQNx/item:havjj Inventor | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |
| classes:1L7geK3aoosye3Xj/item:imvIA Guardian | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |
| classes:Oyee5Ds9uwYLEkD0/item:wiw7F Commander | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |
| classes:vZ0jL7pwthV2pm4A/item:0Y2AR Exemplar | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |
| classes:5RK0O6eiijmC7NmA/item:obb4T Runesmith | 1 | Shield Block via class-features:eZNCckLzbH3GyncH/rule:0 → feats:jM72TjJ965jocBV8 | Bound via existing class grant graph; existing reaction eligibility and unsupported-case restrictions unchanged |

Batch delta: 3 class feat sources / 4 exact save occurrences; 6 class progression edges to one shared class feature/action grant; zero new monster bindings. Tests added for exact archived records and class progression edges, negative/missing traits, no DC inflation, typed stacking, duplicate grants, wrong source book, level and non-PC gates. CI pending at authoring; do not mark mechanically verified until checks pass. Browser/AI/simulator parity not asserted.

### Revisit ledger

| Source or family | Blocker / next prerequisite |
| --- | --- |
| Well-Versed (feats:iX5HEqRImhKzfPR2, bard 1) | FlatModifier slug not accepted by merged translator; needs generic verified slug support, plus reviewed explicit auditory/illusion/linguistic/sonic/visual trait mapping. Do not strip source fields to bypass. |
| Resilient Mind (feats:0Bm4WMi9u0EOHbkp, 2) | Slug and origin-undead AdjustModifier override; need origin and scoped adjustment support. |
| Adrenaline Rush / Draconic Arrogance (barbarian 1) | Authoritative Rage option in actual skill/save contexts, additional Bulk adjustment for Adrenaline Rush. |
| Shield Your Eyes (guardian 2) | Raised shield context, defensive DC adjustment, source prose/degree discrepancy requires audit. |
| Undead Spotter / Lie Detector / Detective's Readiness (investigator 1–4) | Target/lead provenance, scope/expiry, DCs and Clue In interaction. |
| Trap Finder (1), Athletic Strategist (2) | Trap origin, rank expression and eligibility; stratagem substitution and weapon maneuver provenance (PR #80 open at base). |
| Entreat with Forebears / Oath of the Slayer | Validated choice or GM-authorized target and duration; no generic toggle assumption. |
| Class feature save candidates | Cursebound numeric values and live condition options, exemplar divine spark lifecycle, Superstition Instinct Rage/origin, Sparkling Targe magic and shield value. Do not inject features into imported feats by name. |
| Monster abilities | Main already has the reviewed Pack Attack/Sneak Attack 102-clause adapter (#77), shared persistence (#78) and explicit ability trait save path (#72). No bulk embedded FlatModifier activation: translator rejects embedded lifecycle. Revisit source-specific origin modifiers (Street Musician/False Priest), Grab/Knockdown maneuver parity and actual ability/effect scope as new contracts merge. |
| Existing unresolved audits | Leave open parallel audit branches alone; preserve mixed-owner routing and no fallback after execution rejection. |

Next pass: recheck main, inspect newly merged capability contracts and actual callers, select largest safe low-level cohort, retain exact source/occurrence IDs and track blocked siblings. Class feature and monster audits are not counted as implemented just because their rules exist in the archive.
