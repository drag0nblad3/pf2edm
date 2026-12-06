# Content import fidelity

The archive is the source authority; the compact compendium is a display/runtime projection, not a complete rule representation.

Run from the repo root:

- `node --test tests/content-fidelity.test.mjs tests/bestiary-generator.test.mjs`
- `node scripts/audit-content-fidelity.mjs content-fidelity.json`
- `node scripts/build-creature-fidelity-candidate.mjs creatures-candidate.json`

The audit verifies compact snapshot hashes and counts and source shard hashes/counts. For each of the seven compact datasets it reports source-ID matches, name/publication review candidates, ambiguous and unmatched entries, source coverage and field-level comparisons. Exact equality is the only preserved-field status; partial/derived and archive-only are conservative projection findings, not assertions that no other runtime catalog handles the field. Fields are inspected at source-system key level and at mapped nested paths. It does not recursively verify every predicate/overlay/embedded item path yet. Name/publication candidates are never authoritative, even if unique. Five legacy snapshot revision pins remain unknown; do not relabel them with the archive revision.

Creature generator now retains all published ability modifiers, alternate speeds, languages, and mechanical actor/embedded item systems with known actor lore fields stripped. Unsupported strikes and conditional defenses remain in raw source even if not executable. The archive-backed candidate enriches only existing creature IDs, without replacing manual projection fields or claiming runtime support. No snapshot is overwritten by CI. Review size, licensing and parity before adoption; the full raw payload may be better shipped as a lazy mechanics sidecar than bundled in the default client.

Next: use the candidate evidence to adopt source IDs in all display projections, choose a compact mechanical sidecar strategy, classify nested paths recursively with reviewed mappings, resolve dependencies using the unified compiler, and add native consumers. Do not enable mechanics from unreviewed prose or duplicate universal rules. 

## Stable identities and complete source retrieval

Future compact refreshes carry `sourceId` for feats, spells, familiar abilities, staves and tactics (existing creatures/equipment already use stable IDs). Name collisions are deterministic and logged; optional `--collision-report <file>` records every omitted identity and why. The name-keyed view still selects one printing for display; do not use it to discard the source record. `--output-dir <dir>` allows a non-destructive candidate refresh. Existing reviewed feat printing comparisons treat a supplied ID as an additional constraint, not a replacement for exact projection comparison.

`node scripts/build-mechanical-source-index.mjs data/pf2e-source mechanical-source-index.json` indexes every archived root and embedded item by stable ID, with a byte range and child path into the original shard. The lookup verifies the shard digest and exact identity, retaining all structured fields (including spell overlays, heightening, damage component IDs, equipment activation and predicates) without duplicating them in a new database. This is an offline retrieval/indexing layer, not yet a browser runtime loader or a proof of rule execution.

## Adopted creature supplements

All 1,205 current creature IDs have a checked-in source-facts entry, joined into the bestiary at load time and exposed on instantiated enemies where appropriate. The original compact file remains unchanged; the separate source defense objects are not applied as unconditional defenses. `node scripts/build-creature-facts.mjs --check` compares every supplement byte-for-byte with the verified archive. The maintainer refresh regenerates the supplement only when the archive and creature snapshot have the same pinned revision. Source shard coverage and hashes were checked during the initial backfill. Raw embedded item systems still live in the archive; the full raw candidate is not used by the installed client.

## Adopted structured spell database

All 2,036 archived spells, including rituals and alternate printings, now have a source-ID-keyed structured record. The sidecar retains every original system field except the top-level description (original enriched text remains in the archive). Damage IDs, variants, heightening, targeting, defenses, costs, duration, rules and ritual data are preserved without translating them to executable behavior. `lookupArchivedSpellMechanics` retrieves only an explicit source ID. The separate legacy candidate table records name/publication matches for review and must not authorize mechanics by itself. `node scripts/build-spell-facts.mjs --check` enforces exact source parity.

## Adopted equipment source supplements

All 4,274 playable equipment entries have a corresponding source-ID-keyed record containing structured fields not already projected into the compact database, including rule arrays, ammo compatibility, specific item data, embedded spells, staff data, crafting information, and preserved source references from enriched text. No previously projected values are replaced. `lookupEquipmentSourceMechanics` exposes these fields through the equipment module; the shared engine must still translate and bind them before activation. Full raw text and publication objects remain in the archive. `node scripts/build-equipment-facts.mjs --check` enforces exact parity.

## Adopted feat supplements

All 6,486 archived feats now have structured mechanics keyed by source ID, including original rules, prerequisites, action fields, frequency, self-effect UUIDs, subfeatures and acquisition restrictions. Basic display identity, level/category/traits, publication and full text remain in the source archive. The legacy display index has 6,422 unique name/publication review candidates; these are not proof of historical import identity. `node scripts/build-feat-facts.mjs --check` enforces exact parity.

## Exact source adoption

Unique complete display projection matches now link existing spell/feat entries to pinned source IDs. This adopts a canonical current source, not proof of historical import provenance or rule execution. Any ambiguous or changed projection is left unlinked and recorded for review; no display values are overwritten. The runtime compendium lookup exposes the source IDs, and the source mechanics accessors remain explicit. `node scripts/build-compact-source-links.mjs --check` enforces parity.

## Legacy spell heightening correction

The earlier compact spell generator used raw damage component IDs in heightening maps, but the runtime indexes damage components by position. The corrected loader accepts a migration only if every other display field and the complete reconstructed legacy heightening map equal the pinned source projection. 257 corrections were proved. The raw archive/structured spell facts still retain fixed-rank new components, overrides and other mechanics that the compact positional model cannot represent; those require native execution support, not guessed substitutions.

## Packaging

The native mechanical supplements have dedicated Vite chunk groups, separate from the main app and from the compact display data. This avoids exceeding the existing 6 MiB Workbox per-file offline precache limit. Do not raise the cap to hide a monolithic bundle regression.

The regular maintainer refresh regenerates spell, feat and equipment supplements and exact source links as appropriate. Full raw creature systems are opt-in candidate data, not duplicated into the compact creature snapshot during ordinary refresh. The fidelity report now evaluates actual supplemented spell/feat/equipment records and source links instead of only their old display projections.

## Dedicated remaining source databases

`node scripts/build-source-databases.mjs` materializes the 24 committed source-pack databases into `src/data/compendium/source-databases`, keyed by exact archive IDs with a revision/count index. Every retained archived field and embedded item is copied, including original UUID references, descriptions, rules, and publication metadata. Source hashes/counts are checked by `readSourcePacks`. Use `--check` to compare the actual committed scope with the pinned archive without generating files first. Normal rules/equipment refresh targets this same scope. These databases are source evidence, not proof of character creation or combat execution.

The full dedicated raw scope additionally contains feats, spells, and equipment. Those three packs duplicate substantial structured supplements and are not generated into the client tree. For offline review only:

```sh
node scripts/build-source-databases.mjs --full --out /tmp/pf2e-full-review
node scripts/build-source-databases.mjs --full --out /tmp/pf2e-full-review --check
node scripts/build-actor-mechanics.mjs --out /tmp/pf2e-actor-review
node scripts/build-actor-mechanics.mjs --out /tmp/pf2e-actor-review --check
```

Use separate dedicated empty directories outside the repository (and not an ancestor containing it). Generation refuses occupied review directories rather than overwriting their contents. `--check` is read-only and verifies an existing export. The full actor review export preserves actor roots, exact nested owners, embedded item records and glossaries without loading them in the normal app. It is not part of routine creature refresh. Existing source supplements and exact identity links remain in place; commander tactics belong to actions and staff source data belongs to equipment, so neither needs another independent full archive copy. The unified compiler joins committed records and available supplements to the verified pinned archive by exact identities and fingerprints. Director/G coordinate CI generation and independent parity; old commands assuming default full/raw actor output require migration.
