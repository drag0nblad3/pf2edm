# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 12,306 groups, 44,636 occurrences (56.0%), 13,257 low-priority occurrences. The unique definition union was 6,730 through batch 011; batches 032–035 contain 388 distinct definitions jointly, without claiming they are all new to the cumulative union. Batches 032–035 add 2,049 occurrences (267 low-priority), including exact matching translated outcomes, possession, observer state, source-specific conditional recovery, and comparison of 21 high-multiplicity parent/child effect contexts. First unreviewed ordinal 1123 (standalone effect); review deferred children and remaining groups beyond 1330 and 18814 after subtracting all 35 selections. The exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. Reconstructed pinned 45,244-group inventory and verified new exact anchors, target fingerprints, membership digests, coverage and actual per-group weights. All 31 earlier selections checked against new packets for overlap; batch 017 and 023 hashes spot-replayed. Full historical expansion and exact-head CI remain unverified. See summary-through-batch-035.json. No engine edits or activation/completion promotions. Issue remains incomplete.
