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

## Level-1 alternate-path validation

The separate packet binds 65 non-description occurrences (60 ItemAlteration description fragments, three presentation Notes, two GM description references) by exact occurrence and structured/GM evidence digest. It does not alter description ordinals or activate linked effects. Validate against the pinned artifact and raw archive shards checked out at the pinned archive content:

```sh
python3 scripts/validate-inline-reference-level-one-alternates.py /path/to/archive.zip data/reviews/inline-reference-semantic/level-one-alternate-paths-001.json --source-root data/pf2e-source
```

Local supplemental validation passed with exact GM strings retrieved from the pinned archive records; full CLI raw-shard replay, historical expansion and exact-head CI remain unverified. No activation promotions.

Current checkpoint: 83 description batches and supplemental alternate-path packets; 52298/79,739 reviewed. Levels -1, 0, 1 and 2 complete in recorded queue. Level 2: 2,941/2,941 (2,924 description and 17 alternate-path occurrences). No source activation promotion. Batch 083 selected membership, fingerprints, anchors and digest checked locally; level-two alternate packet membership, structured evidence, GM text anchors, decision digest and negative tests checked locally. Previous head published-gameplay sweep failed before semantic reconciliation; full historical replay, supplemental CLI raw-shard replay and exact-head CI unverified. Next level 3 after recomputing exact pending membership. See summary-through-level-two.json and source-level-queue-through-level-two.json.
