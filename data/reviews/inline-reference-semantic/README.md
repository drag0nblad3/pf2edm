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

Current checkpoint: 15,256 exact description groups, 48,145 total reviewed occurrences (60.4%), including 48,144 description occurrences and one validated supplemental note; 15,187 low-priority occurrences. Unique cumulative definition union last verified through batch 011. Level -1 complete (414/414) and level 0 complete (760/760). Batch 061 adds 91 level 1 references in 36 distinct source definitions, including psychic cantrips, investigator actions, thaumaturge implements, druidic orders, champion causes, witch patrons, and stance-specific action costs. All 60 prior manifests checked in ordinal window 2750–2999; all remaining 91 level 1 groups classified, exact anchors, target fingerprints, membership digest and weighted counts verified locally against pinned archive; committed packet read back. Resume level 1 from ordinal search start 3000, subtract all 61 selections, preserve exact group numbering. Level 1 baseline is 6,158 description occurrences plus 65 outside original adapter; prior reviewed total not recomputed. See `source-level-queue-through-batch-061.json` and `summary-through-batch-061.json`. Full historical validator replay and exact-head CI remain unverified. No runtime changes or activation/completion promotions. Issue remains incomplete.
