# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 11,460 groups, 39,986 occurrences (50.1%), 12,630 low-priority occurrences. The unique definition union was 6,730 through batch 011; later per-batch definition counts are recorded without summing overlapping definitions. Batches 020–022 add 1,229 occurrences (64 low-priority), including spell outcomes, recovery restrictions, transformed actor state and child-effect scope mismatches. A prospective overlap with batch 009 was detected at ordinal 18178 and removed from batch 020 before handoff. First unreviewed ordinal 854; high-multiplicity queue resumes at 18265 after subtracting all 22 selections. The exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. New selections checked against pinned artifact anchors, target fingerprints, membership digests and counts, with coverage and non-overlap checked against merged packets. Full committed-packet expansion and new exact-head CI remain unverified. See summary-through-batch-022.json. No engine edits or activation/completion promotions. Issue remains incomplete.
