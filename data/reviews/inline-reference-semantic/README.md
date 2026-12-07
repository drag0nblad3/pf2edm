# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 14,109 groups, 46,987 occurrences (58.9%), 14,155 low-priority occurrences. The unique definition union was 6,730 through batch 011; batches 045–047 contain 175 distinct source definitions jointly, not necessarily new to the cumulative union. Batches 045–047 add 567 occurrences across 553 exact contexts (191 low-priority), covering Infused Items, Alchemical Formulas, Coven, Staff of Imperious Echo, Hunt Prey, Stench and Drain Life. Staff of the Magi confirmed previously selected. Preserve inventory quantities/expiry, already-applied poison, formula versus inventory, coven spell/ritual eligibility, actual marked prey and exact action/skill modifiers, aura trigger and immunity boundaries, dependent condition lifetimes, and attacker temporary HP origin. First unreviewed ordinal remains 1123 (deferred standalone effect); contiguous queues 1598 and 18993 after subtracting all 47 selections. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. Reconstructed pinned inventory, verified new exact anchors, target fingerprints, weighted counts and membership digests. All 44 earlier selections checked against candidates; new committed packets have complete coverage, matching ordinal checksums and no overlap. Full historical validator expansion and exact-head CI remain unverified. See summary-through-batch-047.json. No runtime edits or activation/completion promotions. Issue remains incomplete.
