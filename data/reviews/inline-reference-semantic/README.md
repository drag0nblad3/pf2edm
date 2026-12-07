# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 9,696 groups, 29,934 occurrences, 6,730 canonical source definitions, 10,388 low-priority-level occurrences. First unreviewed ordinal 340; batches 005–011 use disjoint selections, so subtract every reviewed ordinal from the pinned manifest before resuming. No overlap across eleven committed packet selections. The context grouping is restricted to exact anchored system.description.value text; 564 remaining occurrences outside that path need separate evidence retrieval. Source intent was reviewed using fingerprinted artifact prose, linked target operations, the pinned reciprocal reference graph, and anchor-specific stage-clause template review, not a fresh upstream extraction. Eight local fixture tests passed; reconstructed selection manifest digests, exact source anchors and target fingerprints replayed for all eleven packets against the pinned artifact. Committed decision arrays were checked separately for coverage and overlap; exact end-to-end committed packet validation and CI have not been verified. See summary-through-batch-011.json. No engine files changed. Issue remains incomplete.
