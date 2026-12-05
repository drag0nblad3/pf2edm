# Content import fidelity

The archive is the source authority; the compact compendium is a display/runtime projection, not a complete rule representation.

Run from the repo root:

- `node --test tests/content-fidelity.test.mjs tests/bestiary-generator.test.mjs`
- `node scripts/audit-content-fidelity.mjs content-fidelity.json`
- `node scripts/build-creature-fidelity-candidate.mjs creatures-candidate.json`

The audit verifies compact snapshot hashes and counts and source shard hashes/counts. For each of the seven compact datasets it reports source-ID matches, name/publication review candidates, ambiguous and unmatched entries, source coverage and field-level comparisons. Exact equality is the only preserved-field status; partial/derived and archive-only are conservative projection findings, not assertions that no other runtime catalog handles the field. Fields are inspected at source-system key level and at mapped nested paths. It does not recursively verify every predicate/overlay/embedded item path yet. Name/publication candidates are never authoritative, even if unique. Five legacy snapshot revision pins remain unknown; do not relabel them with the archive revision.

Creature generator now retains all published ability modifiers, alternate speeds, languages, and mechanical actor/embedded item systems with known actor lore fields stripped. Unsupported strikes and conditional defenses remain in raw source even if not executable. The archive-backed candidate enriches only existing creature IDs, without replacing manual projection fields or claiming runtime support. No snapshot is overwritten by CI. Review size, licensing and parity before adoption; the full raw payload may be better shipped as a lazy mechanics sidecar than bundled in the default client.

Next: use the candidate evidence to adopt source IDs in all display projections, choose a compact mechanical sidecar strategy, classify nested paths recursively with reviewed mappings, resolve dependencies using the unified compiler, and add native consumers. Do not enable mechanics from unreviewed prose or duplicate universal rules. 
