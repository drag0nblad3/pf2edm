# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 14,776 groups, 47,663 occurrences (59.8%), 14,706 low-priority occurrences. Unique cumulative definition union last verified through batch 011; per-packet counts are not additive. Batches 054–055 add 110 level 0 references across 110 exact contexts, including deviant backlash recovery, feat eligibility, stance and equipment modifiers, and army-specific conditions. Level -1 remains complete (414/414). Level 0: 568/759 description-path references reviewed, 191 remain; one additional Muscle Slicer rule-note reference is pending adapter validation. Continue ascending effective source level (priorityLevel, fallback level; unknown last), preserving exact group ordinals and memberships. Resume `source-level-queue-through-batch-055.json` and `summary-through-batch-055.json`, first pending group 11853. Local pinned inventory checks of exact anchors, target fingerprints, membership hashes and actual weights passed for new packets. Committed selections read back and verified against the pending queue through 053, with complete unique decisions and disjoint selections. Full historical validator expansion and exact-head CI remain unverified. No runtime changes or activation/completion promotions. Issue remains incomplete.
