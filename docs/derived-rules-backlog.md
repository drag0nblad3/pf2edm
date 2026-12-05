# Derived rules backlog

Priority: remove mechanical classifications based on display-name substrings and arbitrary content lists before expanding the execution engine. Preserve RAW and explicit imported statistics. A stable ID may resolve an individual rule implementation; it must not substitute for a general eligibility predicate. Exact legacy-name lookup is acceptable only at an import/migration boundary. Missing or ambiguous metadata requires review, not invented rules.

## Current cleanup
- PR #264: fundamental rune transfer eligibility and vault rune state.
- PR #265: equipment source identity, imported traits/range/reload, consumable metadata, merchant categorization, valuation and encounter equipment usage.
- This branch: replaced the shared weapon-group substring list with exact catalog resolution; replaced creature Lore keyword lists with exact subjects and taxonomy; replaced loot substring matching with exact supply identities/labels; derive imported archetype/feat category from published traits and exported slot. Added rename and false-positive regressions.
- Continued in PR #267: deterministic character facts snapshot from pinned archive (54 ancestries, 29 classes); default size and vision, class HP and reviewed weapon-category starting ranks consume source facts. Class progression checks resolve exact identity instead of substring. Prepared spell access is persisted on new entries, with source-reviewed main-class capabilities and exact legacy entry migration. Snapshot regeneration/check plus isolated regression tests registered.
- Next name-list sweep: residual feat/special name filters on import, remaining ancestry heritage eligibility and special physiology, monster ability classifications, duplicate encounter attack proficiency and critical-specialization tables. Preserve exact, source-reviewed unique feature identities until the compiler owns their behavior.
- Prepared-list caveat: unreviewed archetype grants remain known-list until acquisition support is reviewed; old renamed or ambiguous entries without explicit access need migration/adjudication. Class progression levels and conditional doctrine grants are still reviewed tables, not inferred from raw category facts.
- Follow-up migrations: existing custom creature statblocks need authored Lore subjects for context-dependent subjects; unresolved loot needs exact IDs/aliases; do not restore fuzzy guesses. Wire supply IDs through authored loot/settlement paths when inventory work resumes.

## Deferred engine work
- Item activation: shared action cost, manipulate/concentrate traits, targets, range, saves, effects, duration and atomic inventory consumption. Replace legacy fixed ranges, single-action costs and category-wide effects (e.g. talisman temporary HP).
- Bomb attack statistics: actual item proficiency category, Dexterity, item bonus, MAP, range increments, cover, traits, splash, and item-level scaling; do not borrow a different weapon's attack total.
- Property runes: compile published effect records, applicability predicates, capacities, material exceptions, transfer and swap mechanics. No name-to-damage guesses.
- Inventory ownership: durable per-instance IDs, worn/held state, expenditure receipts, migration of existing name-based session receipts, no duplicated ownership or lost items.
- Armor identity: persist actual equipped source and category, distinguish worn from carried, use resolved hands/armor metadata.
- Class capabilities: consolidate duplicate progression tables; derive critical specialization from acquired feature predicates and weapon group, and spell preparation access from the casting entry's acquisition. Avoid treating archetype casting as main-class casting.
- Creature lore: structured subject/faction relationships, exact taxonomy, explicit adjudication where applicability is uncertain; distinguish universal Lore features and their DC rules.
- Architecture regression: AST-based detection of new mechanical name comparisons, separate legacy import aliases and intentional exact rule identities from unsafe substring classification; add rename-invariance and negative tests.
- Remaining importer audit: preserve unresolved input, distinguish no data from explicit empty fields, resolve ambiguous sources conservatively. Verify low-level character imports, old saves, and combat before merging.

## Verification
Do not label changes verified until tests execute. Resolve shared lockfile and module/export build failures identified on PR #264, then run type checks and targeted tests as well as the complete installable build.
