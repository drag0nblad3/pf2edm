# Shared spell checks and damage packets

## Runtime contract

The PC spellcasting and published monster spell branches now call the same pure spell check functions. Pass the actual heightened SpellEntry, caster/target level, selected caster statistic, and resolved target AC or spell DC. Cantrips and focus spells automatically heighten; the Incapacitation threshold is strictly greater than twice the effective rank (Player Core: https://pf2e.fyi/trait/incapacitation). Saves improve and caster checks worsen by one degree. Raw roll degree is preserved for enemy-stat deductions; the existing inherited-save-before-incapacitation ordering is retained, not a general conflict-ordering engine.

Spell saves reuse the inherited save/degree and worn item pipelines with explicit effect traits, fear/Soothe bonuses and typed Reflex cover. Spell attack modifiers reuse the numerical stack: MAP is untyped; conditions, Guidance and attack bonuses compete as appropriate; Sure Strike suppresses circumstance penalties, not MAP/status penalties (https://pathdb.net/spell/sure-strike). The current caller retains ownership of attack count, action resources, targeting flat checks, fortune dice and reactions. Spell DC uses the selected casting ability where available, legacy mental fallback otherwise.

Direct damage packets use explicit formulas, with separate damage types and optional precision; no invented damage for a formula-less spell. Shared area/multi-target rolls are scaled per creature without rerolling. Critical-only persistent riders use the existing damage settlement/immunity path. Non-direct categories require distinct handlers. Existing basic-save rounding and IWR behavior are preserved; this does not establish parity for the new general IWR engine.

## Coverage boundaries

No additional spell definitions have been activated. Existing special handlers, target selection, slot/focus settlement, effect immunity beyond existing checks, non-basic outcome tables, save-specific condition durations, special Sustain, spellstrike, summon lifecycles, and atomic reaction handling remain separate. Monster multi-target selection and attack fortune handling are not migrated. Legacy Bane aura saving throws lack complete effect context. Unknown spell traits are not inferred from damage or condition names. Unsupported component categories are not automatically treated as direct damage; do not mark a definition fully automated until all its components and outcome branches are implemented.

The initial merged Sustain/Dismiss foundation is available separately (PR #84). Regression cases are in tests/rules-inherited-check-effects.test.ts. Validate both integrated rules and web app before merging.
