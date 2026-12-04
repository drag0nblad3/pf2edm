# Sessions 1–6 enemy completion milestone

Independent workstream on integration/session-enemy-completion. No campaign balance edits, new ability activation or parallel rules engine.

## Inventory and evidence

Run `node --test tests/session-enemy-inventory.test.mjs` and, after dependency installation, `node scripts/run-session-enemy-audit.mjs session-enemy-audit.json`. The runner bundles the actual six exported session graphs and replaces image imports only. It excludes standalone encounters because they are not combat nodes in those graphs. Conditional placements remain included even if a particular playthrough avoids them.

Initial source inspection: 26 campaign encounters, 79 placements, 55 published placements and 24 authored placements. This is a provisional source count until the runtime report passes. Repeated published roots are grouped by exact compendium ID, authored ones by session/node/placement, not display name. The report captures native-candidate, manual, review and scoped-native-evidence requirements separately. None is complete verification. Source notes may overlap more specific requirements; occurrence counts are not content-unlock counts. Source root priority is the distinct number of roots affected by each domain, not a dependency-aware estimate of fully unlocked creatures.

## Next implementation batches

1. Review the generated per-root report; enumerate all missing source/occurrence bindings and template variations. Separate exact existing native coverage from unsupported mechanics. Use trusted archived rules and campaign-authored text; no name-only activation.
2. First production cohort: shared weapon riders, monster action costs, exact spellcasting entry/DC/resource identity, and damage defenses needed by the actual roster. Reuse combatEngine, monsterRules, monsterSpells, shared native action transactions and reviewed source ownership. Prefer shared primitives over creature-specific branches.
3. Geometry, movement and condition/affliction lifecycle; then multi-step activities, triggered reactions, auras and remaining custom/published prose.
4. Tactical AI: legal usable action generation, conditional target choices, limited-use resources, and appropriate movement. Validate native decisions and save/load; avoid adding duplicate executors.
5. Promote each root only after all source occurrences have a reviewed disposition and actual encounter behavior tests. Include both successful and unsuccessful outcomes, action and MAP costs, target legality, modifiers, duration, reaction timing, resources, conditional spawning, and checkpoint restoration.

Existing agents' work remains authoritative where it overlaps. Use merged #130 monster ownership, #133 action composition, #101 spell targeting and existing reviewed Strike riders. Reconcile #169 if it lands. Do not assert that reference-only or headless compiler output is gameplay-ready.

## Limitations

This first batch measures inventory and candidate gaps, not fully implemented enemies. It does not yet independently compare every authored description with the native executor, verify all repeated placement template differences, enumerate campaign hazards outside enemy statblocks, or certify AI usage. The dedicated CI workflow must confirm actual graph execution; local connector environment has no repository clone/network build access.
