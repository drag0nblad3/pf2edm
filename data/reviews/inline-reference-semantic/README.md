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

Current checkpoint: 15,025 exact description groups, 47,914 total reviewed occurrences (60.1%), including 47,913 description occurrences and one separately validated literal note; 14,956 low-priority occurrences. Unique cumulative definition union last verified through batch 011. Batches 056–059 add 250 description occurrences across 249 exact contexts, plus one validated note. Level -1 remains complete (414/414). Level 0 is fully classified (759 description occurrences + one Muscle Slicer presentation note, 760/760). Level 1 review began with batch 059: 58 level 1 references and one shared higher-level occurrence. Level 1 baseline has 6,158 description occurrences and 65 outside the original adapter; prior level 1 reviewed census not recomputed. Resume `source-level-queue-through-batch-059.json` and `summary-through-batch-059.json`, next level 1 candidate ordinal 2509, subtract all prior selections. Exact anchors, fingerprints, membership hashes and actual weights checked for new packets; committed selections read back and verified against prior queue and ordinal ranges. Supplemental note validator passed on pinned artifact and paired-expansion check on exact extracted fixture, with negative tests for stale fingerprint, anchor, text, missing pair and duplicate. Full historical description validator replay and exact-head CI remain unverified. No runtime changes or activation/completion promotions. Issue remains incomplete.
