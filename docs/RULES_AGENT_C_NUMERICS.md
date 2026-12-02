# Agent C — Numerical foundation and integration notes

## Delivered

- `resolution/modifiers.ts`: signed typed stacking, per-candidate trace, proficiency and DC helper.
- `resolution/checks.ts`: injected dice, check and flat check resolution, roll-twice fortune/misfortune cancellation, caller-ordered degree effects, MAP including off-turn and flurry.
- `resolution/damage.ts`: weapon critical dice, basic save scaling, typed components, IWR, temporary HP arithmetic.
- `tests/rules-numerics.test.ts`: focused fixture suite. Run `bun tests/rules-numerics.test.ts`.

## Important RAW changes

Use Paizo's **Spring 2026 Player Core errata, p. 408** (https://paizo.com/pathfinder/faq), not the early 2026 draft or older per-instance IWR algorithm. Each distinct applicable weakness adds damage once per effect, including different material and damage-type weaknesses. Broad resistance applies once per effect, not once per damage type; only one resistance is assigned per damage type. The engine chooses the assignment minimizing total damage by default (AI/automatic defense policy). Source traits and materials are explicit tokens. Bleed is physical for IWR under updated Player Core p. 409.

Critical-hit immunity removes the damage doubling, not critical-only extra dice or precision damage by itself. See official FAQ, critical-hit immunity. Precision must retain the underlying damage type and be separately marked so precision immunity removes only the precision portion.

## Legacy call-site inventory / handoff

- `pf2eRules.ts`: existing evaluateDegreeOfSuccess and computeMAP are reused; avoid parallel formulas. chooseMedicineTier currently reimplements degree arithmetic. Move shared primitives out of this legacy module when H migrates callers.
- `combatEngine.ts`: statusPenalty, statusBonus, effective AC, attack, skills, perception and saves manually combine modifiers; condition declaration owner D and runtime owner H should produce candidates for the shared stacking function.
- `TacticalCombatBoard.tsx`: current damage handler matches arbitrary substrings, incorrectly treats critical-hit immunity as precision immunity, omits bleed from physical group, and uses highest weakness only. Current strike construction doubles base damage before determining target critical immunity. H should migrate whole effects, rather than calling mitigation separately for each rune or damage type; use explicit actual weapon dice, striking dice, traits and source tags.
- `TacticalCombatBoard.tsx`: numerous independent attack/check call sites, including spells and class actions. B supplies normalized applicability; E supplies turn history and delayed-MAP timing; A decides contract and degree-effect order.

## Contract decisions and remaining work

These are pure subsystem interfaces pending A's shared contract. No React, global state mutation, random calls, remote services, generated compendium changes, or automatic rune progression. Caller supplies prefiltered candidates, explicit normalized tokens, resolved critical immunity, and one effect's already rolled/scaled components. Do not apply the legacy damage handler after using this resolver.

The initial scope does not implement reactive Shield Block, all special damage riders, non-damaging weakness triggers, legacy-rules IWR mode, imported compound IWR translation, conditional reroll windows or contextual degree-effect selection. Specific combined-damage activities must decide grouping in E. Weakness allocation to a particular damage type in ambiguous multi-type effects is caller-overridable; fallback is first matching type. Conditional mixed-source resistances and weakness attribution need further RAW fixtures, as do minimum damage and rounding across multiple components. The resolver currently chooses a maximum-reduction assignment; explicit defender choice is not yet exposed. Report unsupported cases rather than assuming full automation.

No live code migration or shared-core edits in this branch. Full integration requires A/B/D/E/H coordination.
