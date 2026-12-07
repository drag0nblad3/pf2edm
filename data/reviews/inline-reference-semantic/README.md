# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 14,666 groups, 47,553 occurrences (59.6%), 14,596 low-priority occurrences. Unique cumulative definition union last verified through batch 011; per-packet counts are not additive. Batches 052–053 add 140 level 0 references across 140 exact contexts. Level -1 remains complete (414/414). Level 0: 458/759 description-path references reviewed, 301 remain; one additional Muscle Slicer rule-note reference is pending adapter validation. Review continues in ascending effective source level (priorityLevel, fallback level; unknown last), preserving existing group ordinals and full exact membership. Continue with `source-level-queue-through-batch-053.json` and `summary-through-batch-053.json`; first deferred group 2826. New anchors, target fingerprints, group weights and membership digests verified locally against pinned inventory; committed decisions read back with full coverage and disjoint selections from explicit pending queue. Full historical validator expansion and exact-head CI remain unverified. No runtime changes or activation/completion promotions. Issue remains incomplete.
