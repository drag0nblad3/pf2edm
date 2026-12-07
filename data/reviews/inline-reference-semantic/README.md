# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 12,517 groups, 45,211 occurrences (56.7%), 13,384 low-priority occurrences. The unique definition union was 6,730 through batch 011; batches 036–039 contain 193 distinct definitions jointly, not necessarily new to the cumulative union. Batches 036–039 add 575 occurrences (127 low-priority), including spell inheritance, source-specific condition ownership, observer scope, reaction timing, item spell access and 23 direct parent/child effect comparisons. First unreviewed ordinal remains 1123 (deferred standalone effect); continue beyond 1480 and 18903 after subtracting all 39 selections, and inspect the deferred child-effect links. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. Reconstructed pinned 45,244-group inventory; new exact anchors, target fingerprints, membership digests, coverage and actual per-group weights verified. All 35 earlier selections checked in new ordinal ranges, no overlap. Full historical expansion and exact-head CI remain unverified. See summary-through-batch-039.json. No engine edits or activation/completion promotions. Issue remains incomplete.
