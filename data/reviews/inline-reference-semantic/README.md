# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 14,526 groups, 47,413 occurrences (59.5%), 14,456 low-priority occurrences. Unique cumulative definition union last verified through batch 011; subsequent per-packet distinct definition counts are not additive. Batches 049–051 add 254 references across 253 exact contexts, all within low-priority inventory. New priority is ascending effective source level (`priorityLevel`, fallback `level`; unknown last), using the minimum known level among group members and preserving stable baseline ordinals and full exact group membership. Level -1 is fully classified: 414/414 occurrences, no outside-adapter cases. Level 0: 318/759 description-path references reviewed, 441 remaining; one additional rule-note reference has provisional corroborating classification and verified evidence but still awaits adapter validation. Continue with `source-level-queue-through-batch-051.json`, subtract all later selections, then advance level by level. Source anchor, target fingerprint, membership digest and counts verified locally for batches 049–051; all prior selections checked against these level candidates. Full historical expansion and exact-head CI remain unverified. See `summary-through-batch-051.json`. No runtime changes or activation/completion promotions. Issue remains incomplete.
