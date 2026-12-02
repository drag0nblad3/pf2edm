# Agent F — Wave 1 translation preflight

Reviewed the proposed A-core contract at commit 33a010b990d43fef220524b38df749dedb09df08 (PR #34). The preflight emits compatible Predicate and RuleModifier shapes without importing an unmerged module. It is a maintainer diagnostic, not a second resolver. A and C must approve the final integration.

## Pinned upstream inspection

Checked Foundry PF2e at 7d3884d3ef447afbb4434ec4d0802cceaa615ac7: src/module/system/predication.ts, src/module/rules/rule-element/base.ts and flat-modifier.ts, plus these ten level-one feats. This is a focused source sample, **not** a comprehensive inventory.

| Feat | Rule element keys | Capability gap |
| --- | --- | --- |
| Incredible Initiative | FlatModifier | Initiative selector and acquired-feat lifecycle |
| Fleet | FlatModifier | Land-speed selector and movement |
| Toughness | FlatModifier, ActiveEffectLike | Actor level formula and dying recovery DC |
| Diehard | ActiveEffectLike | Dying maximum |
| Canny Acumen | ChoiceSet, ActiveEffectLike | Selected proficiency and level formula |
| Weapon Proficiency | ActiveEffectLike | Numeric predicate and proficiency rank |
| Assurance | ChoiceSet, SubstituteRoll, AdjustModifier | Dynamic selector, substitution, modifier suppression |
| Dubious Knowledge | Note | Failure outcome and knowledge adjudication |
| Shield Block | none | Reaction logic must be authored or inherited |
| Battle Medicine | none | Action, healing and target immunity must be authored or inherited |

Sample: 12 rule elements across eight feats; two feats have no elements. Key counts: FlatModifier 3, ActiveEffectLike 4, ChoiceSet 2, SubstituteRoll 1, AdjustModifier 1, Note 1. No-rule content is explicitly not evidence of automation.

## Translation behavior

- Logical predicates: and/or/not/nand/nor/xor/if-then/iff, plus literal equality and numeric equality represented as an exact mapped option. Verified against pinned upstream semantics. Numeric ordering comparisons are rejected because A's initial contract has no equivalent for Foundry's multi-valued option comparison.
- Every roll option needs a caller-supplied authoritative mapping, including under negation. Dynamic injected properties and unknown operators are rejected wholesale; never drop a child clause. Size/depth guards limit expansion.
- FlatModifier: single literal selector with explicit mapping, finite literal value, known modifier type, standalone passive feat. Any extra fields (including slug, forced stacking, priority or equipped/invested requirements) block translation. No dynamic values, multiple selectors, physical-item gating or automatic rune progression.
- Output remains a candidate with provenance and integration requirements. No handler registration, actual modifier application, or claims of full automation. The initial code deliberately avoids duplicating C's stacking rules.

Run `node --test tests/foundry-rule-preflight.test.mjs`. Tests cover logical truth tables, unsupported nested predicates, Incredible Initiative source data, rule-field rejection and empty-rule documents. Full source inventory and contract-backed integration remain next milestones. For integration, use A's RuleSource and RuleModifier types and ensure runtime occurrence IDs distinguish actors and instances.

## Source reference audit (next batch)

`scripts/foundry-source-references.mjs` builds an exact index of the snapshot's root and NPC-embedded records. It distinguishes Item and Actor UUIDs and scopes embedded IDs by parent. Supply a verified mapping from pack directory names to Foundry collection names (from the pinned upstream manifest); these names are not inferred from directory names. The current environment could not retrieve that manifest, so no production mapping or full inventory count is asserted.

Run:

```sh
node scripts/audit-foundry-rule-references.mjs /tmp/pf2e-rule-sources.json /tmp/pack-collections.json /tmp/grant-reference-audit.json
node --test tests/foundry-source-references.test.mjs
```

The report distinguishes resolved source identities, missing/excluded targets, unmapped collections, invalid and dynamic references, disabled rules, and Actor targets that cannot be granted as Items. It rejects duplicate identities and collection aliases rather than guessing by name or slug. Legacy UUID syntax, source-reference aliases, relative/world UUIDs, and dynamic ChoiceSet lookups remain unsupported. The mapping must be reviewed; a syntactically valid mapping is not proof of provenance.

A resolved target is **not** an implemented grant. GrantItem lifecycle, choice bindings, duplicate and deletion policies, alterations, predicates, and runtime source-instance identity still require A/D integration. Do not count this report as automated rules coverage. No generated game data or runtime files are changed.
