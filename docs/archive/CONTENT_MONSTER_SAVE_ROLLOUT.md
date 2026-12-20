# Content rollout 02 — monster effect-save modifiers

Base main: 68a17ece2b936c97a78565cbe03dcc0e3b3038a6. Archive revision: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. This is a content-only projection through existing effect-trait predicates, typed stacking and actual-save execution, not a general embedded rule interpreter.

- 83 exact embedded passive save occurrences on 83 distinct playable creatures; 23 occurrences on 23 creatures at level 6 or below. 76 status and 7 circumstance modifiers. No complete monster automation claims.
- Scope: all three published playable bestiary packs. Only single literal typed FlatModifier save rules, explicit positive effect-trait predicates, empty source prose (no omitted sibling mechanics), exact unique archive-to-playable match. Verify archive shard hashes and reproduce the compact catalog offline. Exact parent/embedded occurrence identity is retained; generic shared slugs are not interpreted as mechanics.
- New compendium instantiations attach an optional exact source ID. Existing full statblocks, saved encounters without identity, custom creatures, and malformed or duplicate sources receive no inferred modifiers. Static DCs, base published saves, source text, and original compendium snapshots remain unchanged.
- Actual spell and ability saves use the existing shared resolver; explicit trait context is required. No conversion from damage type, creature trait or tradition guess. Same-type bonuses/penalties compete in the existing numerical stack.
- Archive source verification and per-occurrence runtime regressions are in the existing integrated workflow. Browser/AI/simulator parity is not claimed; build and integrated CI pending when authored.

## Deferred

- Generic magic resistance: item:magical is broader than an explicit effect trait. Needs verified magical effect context; do not infer from names or damage. Likewise only explicit tradition traits currently bind; spellcasting provenance not inferred.
- Origin traits (unholy creatures, traps), action-specific maneuver defenses, AC/other static defenses, controlled/forced movement predicates, formation, regeneration, and Fast Healing: require distinct engine context or lifecycle integrations. Existing audited behavior remains untouched.
- Mixed or multi-rule source records, conditional prose, ambiguous untyped labels, and missing explicit trait domains are excluded; re-review when capabilities land.
- Source ID is only bound on fresh compendium instantiation, not silently reconstructed in old encounter saves. Future compatible migration requires verified source identity and audit.
- No engine changes beyond calling existing save pipeline with reviewed source contributions. No source snapshot replacements, automatic rune progression, or balance tuning.

Batch 01 PR #82 passed all checks; PR #83 overlaps its check catalog and must be reconciled semantically before merge. Main #81 added scoped effect projection; #84 is open at this checkpoint. This batch deliberately does not edit class or ancestry save catalogs.
