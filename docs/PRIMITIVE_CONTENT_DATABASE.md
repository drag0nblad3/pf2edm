# Spell and ability primitive database

This is a maintainer-side materialized review database, not a second resolver.
Build with `node scripts/build-primitive-content-database.mjs --out /tmp/pf2e-primitives`
(the output directory must not already exist). The workflow uploads the generated database and inventory rather than adding a large duplicate corpus to the mobile bundle.

## Inputs and outputs

The source is the pinned, integrity-checked Foundry archive. Source IDs, nested actor/item identity, source fingerprints, ranks and overlay IDs stay distinct. All archived spells are mandatory; root/embedded action, feat, effect, condition, melee, ability and affliction records plus rule-bearing/activation-bearing records are included. Ordinary nonactivated inventory is not automatically treated as an ability. All glossary/familiar ability records are included.

* `content.jsonl`: one record per eligible source, containing evidence-bearing primitive requirements, structured candidate operations, explicit rank/mode profiles, source identity, and blockers.
* `primitive-inventory.json`: counts by content type, required canonical primitive ID and master stage, distinct source roots, distinct low-level roots, examples, and blockers. Low-level means spell rank <=3 or inherited actor/item level <=6 where known. Unknown-level roots do not count as low-level. Distinct roots avoid multiplying the apparent impact by rank or embedded actions.

The master mechanical inventory remains `src/lib/rules/diagnostics/mechanicalConcepts.json`. The composition IDs added there are **defined**, not implemented. No parallel coverage registry. Use the generated demand rankings to choose which native primitive contracts to implement next. Record new concepts there before using them in translation; the generator rejects unknown IDs.

## Translation policy

Structured spell rank/mode candidates come from the existing Foundry spell compiler, preserving explicit damage, checks, four-degree branches, conditions, costs and target evidence. Source rule families become candidate operation bundles, retaining original fields, predicates, provenance and additional requirements. Unknown rule families and compiler blockers are surfaced. Inline helpers and UUIDs are evidence; text signals are hypotheses, not runnable effects. No expression evaluation, implicit target eligibility, invented ordering, auto-approval or content-name switches. All rows require complete source review and actual native runtime proof.

## Implementation priorities

1. Sequence and branch with explicit inputs, typed outcomes, scoped recipients and existing atomic transaction authority.
2. Target eligibility, fan-out, shared rolls, rank/mode and contextual values; native check/damage/heal/condition APIs only.
3. Ownership, event trigger, duration, counters, target history, source removal, immunity, zone membership and grants.
4. Predicate and option binding, modifiers, derived and item mutation, choice acquisition.
5. Remaining movement, spawning, transformation, time, resources and other requirements ordered by distinct low-level source roots.
6. Review prose and dependencies; add bounded grammar or reviewed declarations for each remaining clause. Reuse the same primitives for spells, feats, hazards and monsters. Promote only with source-specific and production evidence.

The generated data is intentionally incomplete as an execution program: unrecognized or ambiguous prose must be reviewed, linked references are not recursively executed, rule bundles are unbound, and a candidate spell profile is not a guarantee of RAW. No production activation or coverage credit follows from this database. Existing native execution contracts remain authoritative.
