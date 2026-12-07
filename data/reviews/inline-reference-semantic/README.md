# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

Current checkpoint: 13,556 groups, 46,420 occurrences (58.2%), 13,964 low-priority occurrences. The unique definition union was 6,730 through batch 011; batches 043 and 044 contain 446 and 149 source definitions respectively, not necessarily new to the cumulative union. Batches 043–044 add 866 occurrences across 857 exact contexts (482 low-priority). Full Sneak Attack, Deny Advantage, Surprise Attack, Keen Eyes and Smoke Vision source-name families are now covered; Magic Immunity was confirmed previously reviewed. Shared source clause forms were compared against structured selectors, predicates, damage amounts, thresholds and cause/observer scope; variant discrepancies have distinct decisions. First unreviewed ordinal remains 1123 (deferred standalone effect); contiguous queues resume at 1598 and 18993 after subtracting all 44 selections. Exact description-path adapter covers 79,175 occurrences; 564 need other evidence retrieval. New exact anchors, fingerprints, membership digests and weights verified against reconstructed pinned archive; all prior selections checked for overlap and committed ordinal checksums match local selections. Full historical expansion and exact-head CI remain unverified. See summary-through-batch-044.json. No runtime edits or activation/completion promotions. Issue remains incomplete.
