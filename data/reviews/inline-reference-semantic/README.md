# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 12,699 groups, 45,554 occurrences (57.1%), 13,482 low-priority occurrences. The unique definition union was 6,730 through batch 011; batches 040–042 contain 134 distinct source definitions jointly, not necessarily new to the cumulative union. Batches 040–042 add 343 occurrences (98 low-priority), including action scope, creature triggers, coven access, resurrection exceptions, and 29 direct parent/child or linked-definition comparisons. First unreviewed ordinal remains 1123 (deferred standalone effect); low-level queue resumes at 1598, high-multiplicity queue at 18993 after subtracting all 42 selections. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. New exact anchors, target fingerprints, membership digests and weighted counts checked against reconstructed pinned archive; all 39 earlier selections inspected in relevant ranges and committed new decisions read back with complete coverage. Full historical expansion and exact-head CI remain unverified. See summary-through-batch-042.json. No engine edits or activation/completion promotions. Issue remains incomplete.
