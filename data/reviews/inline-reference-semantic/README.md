# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 11,643 groups, 41,210 occurrences (51.7%), 12,722 low-priority occurrences. The unique definition union was 6,730 through batch 011; later per-batch definition counts are recorded without summing overlapping definitions. Batches 023–025 add 1,224 occurrences (92 low-priority), including condition layers, randomized outcomes, zone and reaction triggers, and direct parent/child effect comparisons. First unreviewed ordinal 930; high-multiplicity queue resumes at 18410 after subtracting all 25 selections. The exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. New packet hashes, source anchors and target fingerprints were verified against the pinned artifact, committed selections read back for coverage and checked against all earlier batches for overlap. Full committed-packet expansion and exact-head CI remain unverified. See summary-through-batch-025.json. No engine edits or activation/completion promotions. Issue remains incomplete.
