# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 10,978 groups, 33,569 occurrences, 11,911 low-priority-level occurrences. The unique definition union was 6,730 through batch 011; additional batches cover 400, 71, and 208 definitions respectively, with overlap not yet recomputed. First unreviewed ordinal 500; batches 005–014 use disjoint selections, so subtract every reviewed ordinal from the pinned manifest before resuming. No overlap across fourteen committed packet selections. Exact anchored system.description.value is the current evidence adapter; 564 occurrences outside that path need separate evidence retrieval. Batches 012–014 add manually reviewed variants, class spell lists, spell-effect inheritance, magic-immunity exceptions and crafting gates. Source anchors, target fingerprints, selection digests and counts checked against reconstructed pinned artifact; full committed-packet replay and exact-head CI not verified. See summary-through-batch-014.json. No engine files changed. Issue remains incomplete.
