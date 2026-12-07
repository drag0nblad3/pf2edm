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

Current checkpoint: 69 batches; 49,645/79,739 reviewed, 16,687 low priority. Levels -1 and 0 complete. Level 1: 4,981/6,223 reviewed; 1,177 description and 65 outside adapter pending. Continue ordinal 10000. Exact selected anchors, fingerprints, levels and membership checked locally. Full historical expansion and exact-head CI unverified. No activation promotions. See summary-through-batch-069.json and source-level-queue-through-batch-069.json.
