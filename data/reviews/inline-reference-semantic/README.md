# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 14,273 groups, 47,159 occurrences (59.1%), 14,202 low-priority occurrences. Unique cumulative definition union last verified through batch 011 (6,730); batch 048 contains 57 distinct source definitions, not necessarily new to that union. Batch 048 adds 172 occurrences across 164 exact contexts (47 low-priority), covering the remaining Drink Blood, Tongue Grab and Inexorable variants; Ghoul Whispers was confirmed already reviewed. Preserve OR target requirements, source-specific checks and Drained/healing amounts, player versus NPC repeat-use behavior, exact tongue-owned restraint exceptions, incoming flat-check suppression versus turn-end recovery, and conditional Worm Form defenses. First unreviewed ordinal remains 1123 (deferred standalone effect); contiguous queues 1598 and 18993 after subtracting all 48 selections. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. Batch 048 source anchors, target fingerprints, membership digest and weights checked against pinned archive; all 47 prior manifests fetched and compared, complete new coverage and no overlap. Full historical expansion and exact-head CI remain unverified. See summary-through-batch-048.json. No runtime edits or activation/completion promotions. Issue remains incomplete.
