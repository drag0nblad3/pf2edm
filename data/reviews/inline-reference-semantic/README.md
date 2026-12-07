# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 11,206 groups, 34,691 occurrences (43.5%), 12,456 low-priority occurrences. The unique definition union was 6,730 through batch 011; later per-batch definition counts are recorded in the cumulative summary without adding overlapping definitions. Batches 015–016 add 1,122 occurrences (545 low-priority) covering explicit condition applications, scoped immunities and exceptions, subordinate actions, spell access, item activations and translated corroboration. Standalone child-effect links are deferred for separate parent/child equivalence review; first unreviewed ordinal 501. Subtract all 16 disjoint packet selections, not a contiguous prefix. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. All 16 selections checked for overlap and exact decision coverage; new packet anchors, target fingerprints, membership digests and counts checked against the pinned artifact. Full committed-packet expansion and exact-head CI not verified. See summary-through-batch-016.json. No engine edits or activation/completion promotions. Issue remains incomplete.
