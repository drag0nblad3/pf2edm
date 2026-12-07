# Handoff: classify inline UUID reference intent

Independent workstream. Read AGENTS.md and the existing prose semantic rules before changing code or review data. Coordinate with PR #351; do not alter its execution sweeps or introduce a parallel rule engine.

## Exact input already available
- Baseline: commit 660df8899f0f5df9f67a0eac8d0c7adc98e81e1b, pinned archive revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
- Completed [workflow](https://github.com/drag0nblad3/pf2edm/actions/runs/47747126218), [full artifact](https://github.com/drag0nblad3/pf2edm/actions/runs/47747126218/artifacts/16028063087). Artifact contains canonical-references.jsonl, content.jsonl and mechanical-definitions.jsonl.
- Exact filter: kind=inline-uuid, stage=canonical-identity-bound, owner.stage=semantic-review, owner.code=inline-reference-intent.
- Baseline 79,739 occurrences across 26,264 canonical definitions. These are not 79,739 missing mechanics. They exclude the separate unresolved-identity and explicit owner queues.

Run from the branch rules/catalog-wiring-sweep (or merged successor) after extracting the artifact:

```sh
node scripts/primitive-inline-reference-handoff.mjs \
  /path/to/artifact/canonical-references.jsonl \
  /path/to/artifact/content.jsonl /tmp/inline-reference-handoff
```

The workflow also exports a separate inline-reference-handoff artifact with manifest.json and 250-definition JSONL batches ordered low-level first. Each occurrence retains exact source and target fingerprints, IDs, source file, reference path and string offset. The source file points into the pinned archive; recover the containing raw string by exact document ID and path (last path element is a character offset), and examine full surrounding paragraph, rule, branch and linked target. Do not assume the link alone conveys meaning. Canonical grouping helps allocate work but does not prove identical surrounding context across aliases.

## Classification goal

Review large batches by meaning, not simply by target type. Record exactly one of:
- descriptive-reference: flavor, example, glossary/navigation or illustrative link that makes no rule claim.
- corroborating-rule-reference: points to a rule already represented by structured data or another translated clause; record the matching evidence/operation.
- mechanical-dependency: the source actually requires, grants, applies, replaces, modifies or invokes the referenced content; retain trigger, actor/target, scope, timing and dependent rule.
- mechanical-constraint: restriction, prerequisite, exception or eligibility reference; retain the condition and effect it constrains.
- unresolved-intent: ambiguous, mixed, variant-specific or insufficient evidence; retain blocker and reasoning.

Use exact occurrence ID, sourceFingerprint, targetFingerprint, disposition, evidence path/span, concise rationale, and where relevant canonical operation/owner or needed primitive. Preserve distinct references in different contexts; do not assume duplicate canonical definitions have identical intent. Only propagate reviewed classifications across verified equivalent context. Do not suppress a whole mechanical clause because one link is descriptive; never mark activation, source completion or independent review merely from a reference classification.

## Deliverables

Persist review decisions as bounded, machine-readable batches (no wholesale archive duplication); a deterministic validator must reject stale hashes, unknown or duplicate IDs, missing reasoning and invalid dispositions. Aggregate reviewed/pending counts, low-level impact and mechanical dependency/constraint backlogs by family. Integrate results with existing prose semantic/canonical blocker accounting after verification; preserve source evidence and unrelated blockers. Work in large batches and report exact coverage. No new native runtime implementation required for the first classification pass.
