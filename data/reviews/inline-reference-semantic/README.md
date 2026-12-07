# Inline-reference semantic review (#352)

Independent from engine integration PR #351. Read the handoff first. Pinned baseline commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, archive 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, workflow 47747126218 artifact 16028063087.

The packets contain manual source-context decisions, compressed across identical full prose/operation contexts, not rules inferred from UUID target type. Membership digests bind the exact occurrence IDs and fingerprints. The validator reconstructs and expands those decisions from the pinned artifact; it rejects changed membership, duplicate IDs, stale target fingerprints, unknown dispositions, missing rationales, and nonexact anchors.

```sh
python3 scripts/test-inline-reference-semantic.py
python3 scripts/validate-inline-reference-semantic.py /path/to/archive.zip data/reviews/inline-reference-semantic/batch-*.json --out /tmp/inline-reference-reviewed
```

Review output is evidence, not an activation list. A corroborating reference must not remove a substantive source operation or unrelated blockers; mechanical dependencies/constraints need scoped execution; unresolved items stay blocked. Child effects may represent only part of the parent rule and may have differing defaults. Never apply their rules indiscriminately.

## Supplemental rule-note validation

Literal presentation-only Note references outside the description adapter are recorded separately in `note-path-*.json`. This narrow adapter validates a pinned note's exact text, anchor, canonical occurrence and target fingerprints, and its identical reviewed description. It never infers intent or promotes activation. Run:

```sh
python3 scripts/validate-inline-reference-note.py /path/to/archive.zip data/reviews/inline-reference-semantic/note-path-*.json --expanded-description-decisions /tmp/inline-reference-reviewed/decisions.jsonl
```

The expanded-description option checks the paired decision against the original validator's output; the separate note validation does not imply full historical description replay.

Current checkpoint: 15,420 exact description groups, 48,309 total reviewed occurrences (60.6%), including 48,308 description occurrences and one validated supplemental note; 15,351 low-priority occurrences. Unique cumulative definition union last verified through batch 011. Level -1 complete (414/414), level 0 complete (760/760). Batch 063 adds 57 level 1 references across 19 definitions; subclass grants and constraints, mandatory dedication slots, curriculum and deed progression, resource consumers and exclusive choices. All 62 prior selections checked for overlap in window 3300–3399; pinned inventory rebuilt and previous batch digest reproduced. Exact anchors, target fingerprints, membership digest, source levels and counts checked locally. Resume level 1 at ordinal 3400, subtract all 63 selections. See `source-level-queue-through-batch-063.json` and `summary-through-batch-063.json`. Full historical validator replay and exact-head CI unverified. No runtime changes or activation/completion promotions. Issue remains incomplete.
