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

## Stage 1–2: review deduplication and bounded prose lowering

The generator now emits `review-groups.jsonl`: exact canonical source-system review groups with a preferred standalone representative and every alias's parent, root, source hash, location and reference. Only the simple instance spellcasting locator is excluded from the review key. Names, publication/remaster, traits, values, predicates, slugs, source prose and all other fields remain significant. This is conservative review sharing, not a claim of contextual runtime equivalence; distinct source records and their rank/mode profiles remain in content.jsonl. Embedded spells with different spell rank or actor-specific rules are not coalesced. Identical text alone does not make different spells equivalent.

The second output `prose-clause-backlog.jsonl` groups repeated clauses with counts of distinct review groups and low-level groups. Every base description is scanned with source offsets, raw spans, degree/heightening/section context and candidate or unresolved disposition. Exact complete paragraph grammar covers literal damage/healing, inline literal damage, explicit saves, typed modifiers, damage resistance/weakness, temporary HP, temporary immunity, explicit condition UUIDs, movement outcomes, and simple subordinate actions. Unmatched prose, localization macros, nested markup and nontrivial clauses remain unresolved; no guessed conditional clauses are accepted. Full materialized variant descriptions retain rank/mode association and use the same clause translator; materialization failures are explicit. Bounded compound outcomes and fully matched explicit sequences preserve order, while any unrecognized qualifier rejects the whole paragraph. These candidates are separate from previously compiled structured steps so they cannot cause duplicate execution.

The report includes generated review-group counts, repeated records, candidate and unresolved clause counts, and matched/unmatched base text metrics. All base spans matched means grammar coverage only, not a complete translation or approved execution. Full-context binding, unmatched variant prose, actor-specific fields, dependency closure and independent source review remain required. Next expand the bounded grammar using high-impact unresolved groups and resolve localization references from pinned source evidence. Do not promote an entry by matching a keyword or merely removing a generic blocker.

## Stage 2 batch: localized glossary and common mechanics

The archive contains standalone NPC ability descriptions that consist of localization macros. The exact pinned upstream revision has a glossary in static/lang/en.json (Git blob 110a42f8b38884ed8552b406d276944e2eec031c). CI fetches that single pinned source; the compiler independently verifies its Git blob and archive revision and consumes only the NPC ability glossary namespace. The optional local `--localization <pinned-en.json>` argument keeps generation offline; without it macros remain unresolved. Source text is not added to the application bundle. Foundry upstream licensing and Paizo content notices are at https://github.com/foundryvtt/pf2e/blob/7d3884d3ef447afbb4434ec4d0802cceaa615ac7/README.md.

Standalone exact macro references now link to a separate `localized-sources.jsonl` record, preserving original actor prose, source offsets and separate glossary offsets. Expanded paragraphs enter the same candidate/unresolved backlog. Inline, unknown, recursively localized or branch-scoped macros remain blocked. A resolved localization reference does not bind the monster-specific DC, radius, damage, attack or trigger; review is still mandatory.

Additional full-clause patterns cover frequency, persistent damage, explicit no-effect outcomes, end/start-of-turn condition and modifier lifetimes, source-linked condition candidates (unique name resolution explicitly unapproved), periodic healing, subordinate Strikes and explicit save-or-condition branches. Unknown qualifiers remain unresolved. CI reports the top 30 unresolved clause examples by distinct low-level review groups, providing an actionable next-batch queue without retrieving the full artifact.

## Stage 1–2 batch: embedded spell profile links and Strike source translation

Embedded spell instances may link to the canonical source profile only after an exact source UUID and full field comparison. The narrow plain spellcasting locator and a generated literal slug (only when canonical slug is absent and both rule lists are empty) are retained as instance bindings, not used to assert execution equivalence. Changed rank, publication, text, rules, traits, other location fields, or unknown references remain explicit review blockers. Candidate profile requirements are counted for linked instances without duplicating the root profile. The report includes the count of links by outcome.

NPC melee documents now carry a review-only Strike descriptor with a source-total attack bonus, traits, raw range, bounded literal damage packets and attack-effect dependency candidates. Packet categories, unknown formulas and unrecognized fields stay explicit. Exact sibling action/feat/effect names or slugs are only review links, not automatic on-hit instructions. Never add a source-total attack bonus to the runtime total or execute raw damage strings. The engine's common Strike, damage and check primitives remain authoritative.

The inventory now counts distinct review groups in addition to distinct source roots. Low-level priority counts are corrected: standalone spells use rank <=3; embedded spells use their actor's encounter level <=6, as do other embedded records. Earlier low-level totals are not directly comparable because the embedded spell cohort was too narrow. No execution or source completeness is claimed.

## Stage 2 batch: highest-frequency unresolved clause patterns

The verified glossary run reported 7,529 resolved macro occurrences (53 of 56 available keys), 20,206 candidate clause occurrences and 81,385 distinct unresolved clauses. Its top backlog included bare list markup, item activation glyphs, maximum duration, declared affliction saves, multi-minute frequencies, heightening and compound conditions. The next batch lowers those recurring declarations. Pure balanced list boundaries are recorded as structural, not mechanical prose; items retain list identity and ordinal context, and list composition remains an explicit review blocker. Unknown markup stays unresolved.

Activation costs use the pinned upstream glyph convention (src/util/misc.ts getActionGlyph maps 1/2/3, F and R); legacy A is retained as an unresolved glyph rather than silently charging one action. Cast a Spell activation delegates cost binding to the selected spell. Saving Throw headers are declarations, not autonomous save events. Heightening increments and target-count changes preserve rank scope and packet bindings. Conjoined condition duration scope remains review-required. Generic exact reaction trigger and subordinate attack/disruption clauses share event, predicate, MAP, branch and disruption primitives; generic condition-owned target selection with a basic save preserves instance-listed values rather than guessing them. All remain review candidates; no runtime routing changes.

## Stage 2 batch: rank/mode and conditional lifecycle declarations

From the verified backlog, translate full explicit rank inheritance, duration overrides (including removal of hostile-action termination), next daily preparation expiration, combined healing/damage increments with mode-specific extra healing, action-mode range and conditional healing, area-mode targeting, dismissal, hostile-action termination, attitude and spell awareness branches, source-only references and item-selected spell/charge costs. All are parameterized review IR; no spell-name runtime dispatch. Preserve conflicting source geometry wording, legacy component vocabulary, unbound spell costs and unknown source relationships. Add defined-only canonical concepts for observer knowledge state and directed attitude; these are not equivalent to global conditions or visibility. Existing action-restriction, event and duration concepts remain the shared foundation.

## Stage 2 batch: provisional fragments and retry/expiry contracts

A fully unrecognized paragraph can contain useful independent sentence candidates. Split only bounded flat text on top-level sentence punctuation outside balanced macros and parentheticals. Preserve every segment, source offsets and original paragraph; the paragraph remains unresolved, and candidates require full contextual review before any ordering or settlement. Exclude lists, heightening and non-effect metadata from fragment splitting. Report partial paragraph and fragment totals separately from full candidate counts. Discover nested primitive IDs recursively instead of relying only on the top-level operation, and expose partial requirements separately while counting demand. Add reusable explicit save requests, turn-boundary retry events, post-check expiry, success/all-degree immunity policies and basic-save damage. No runtime activation. The diagnostic summary now counts embedded spell differences by field and materialization failures by reason to guide the next source-profile fixes.

## Stage 2 batch: raw rank/overlay declaration and dependency census

The strict materializer reported 797 failed rank/mode rows (684 unsupported overlays). Preserve all explicit source rank patches, interval definitions and overlays in review-only rank declarations independently of the executable compiler. Description patches are translated in their own source layer, not substituted for the base spell. Unsupported fields, malformed overlays and ordering/binding questions remain explicit. A raw patch is never applied by this tool; successful materialization and executable readiness remain separate. 

The generator now emits source-dependency-edges.jsonl and source-dependency-targets.jsonl. Direct source UUIDs in raw structured rules, descriptions (including overlays) and instance source origins retain resolution, path, role and disabled state. The reverse target inventory counts distinct review groups and low-level groups for prioritization and identifies referenced records outside the selected database. Exact identity, name-review and missing references stay distinct; no inferred grant, on-hit execution, cycle expansion, or automatic runtime effect application. Localized text remains in its separate glossary source index.

## Stage 2 batch: common conditional compositions and creature policies

Additional full-sentence patterns express conditional living/undead healing or damage, prior amount binding, save bonuses conditioned on encounter history, healing with predicated modifiers, first-zone-entry saves, all-degree source immunity, compulsory next-turn actions, frequency exceptions, consecutive-hit requirements, repeated Strike damage, MAP/extra weapon dice, periodic healing with pre-damage suppression and a dying cap, at-will resource waiver, constant effect reacquisition, flanking and breathing-related restrictions, form replacement choices, observer-specific detection, and counteract/item suppression. These are shared primitive compositions, not content-name runtime dispatch. Instance-listed values, source relationships, timing authority, hostile action legality, perception, and unresolved paragraph context stay review-only. No change to the executable compiler or runtime engine.

## Dependency closure review

The offline database now separates source-origin provenance, disabled rules, name-only candidates and exact selected-source references. An iterative strongly connected component pass records cyclic source relationships and propagates finite sets of primitive requirements and unresolved blocker categories through the exact reference graph. The resulting source-dependency-closure.jsonl and source-dependency-cycles.jsonl are review evidence, not runtime grants or execution order. Name candidates never contribute transitive requirements. Direct primitive demand counts remain distinct from closure-derived requirements; no dependency is automatically activated.

## Embedded rank profile and field comparison

A literal spellcasting locator with only a valid explicit heightenedLevel and casting-entry ID can share the matching canonical rank review profile, provided every remaining source field and provenance matches. The locator is retained and only the requested rank contributes profile requirements; unknown location fields, invalid ranks, source changes or missing profiles remain blocked. Exact-source modified instances also get a per-field comparison of mechanical fields. A distinct provenance-only review status preserves name/publication/license differences and never waives changed remaster flags or grants profile authority. This is review sharing, not a runtime equivalence claim. Field matches and differences are counted independently for future focused translation.

## Pinned source-name identity reuse

Use the existing foundry-reference-review.mjs authority for observed inline UUID names and recognized raw rule/self-effect fields, based on the pinned upstream build/lib/compendium-pack.ts LINK_PATTERNS.uuid and convertUUIDs contracts. Only complete Item packs with one exact name, valid ID, full source fingerprints, matching revision and no collision qualify. Preserve the original name-review status plus an independent identity disposition and evidence. Do not infer from display text, source-origin aliases, unknown fields, ignored rules or incomplete packs. Closure can now use pinned identities while keeping unresolved name candidates separate; this is dependency review, not authority to execute a grant or effect. Separate exact-ID and pinned-name counts expose the distinction.

## Shared structured rule review

All archived declarative rule occurrences are now reviewed through the existing unified compiler's exported syntax/reference inspectors and lowerReviewOperation. The primitive database retains the typed operation, predicate AST, contextual-number evidence, references, capability needs and exact issues alongside the source family mapping. Disabled, unsupported and blocked occurrences are separate from lowered-review, and the archive census must match the manifest. No second predicate language, selector grammar or rule runtime has been introduced. These are offline handoffs, not execution claims.

## Composition review plans

Each record now has a non-executable composition review plan grouping source clauses by original layer, section, list, heightening and explicit degree-of-success block. Four-degree coverage is counted only when all four are explicit recognized outcomes; missing outcomes and owning check bindings remain blocked. Nested operation IDs must exist in the master inventory. Unknown spans, provisional fragments, declared bindings, structured-rule failures, profile failures and cross-source duplicate-effect arbitration are reported separately. Recognized prose, rule elements and spell profiles are deliberately not concatenated as independent runtime effects. The coverage census reports record and distinct review-group counts and ranks gaps by low-level group demand. No RAW certification or runtime activation is implied.

## Structured composition supplements

Preserve shared compiler results and supplement blocked/unsupported rules with bounded source declarations for Aura geometry (including absent effect lists), aura recipient predicates and save policies, exact owning-item trait mutation with a typed unresolved source path, source-total NPC Strike definitions, item-predicate AdjustStrike changes and theater-of-the-mind roll-option toggles. Upstream pinned Aura, Strike and AdjustStrike schemas inform the accepted fields. Supplements are separately counted; no existing blocked result is relabeled lowered, and unsupported values/defaults remain review bindings. Geometry-only Aura is explicitly partial; an area is not itself a grant or automatic save. No runtime code or rule dispatch by content name.

## Roll-option state and presentation-only notes

Additional source declarations follow the pinned roll-option/rule-element.ts and roll-note.ts schemas. Keep finite choices, reference-valued alternatives, configuration providers, disabled predicates, source selection, mergeable families, counting, post-roll removal, equipment gates and preparation phase as explicit review bindings. Reject incompatible count/toggle and disable/selection combinations rather than invent defaults. Notes retain source selectors, degree filters, visibility, text and title without treating any descriptive mechanics as automatic effects. Presentation declarations, partial declarations and bounded mechanical declarations are reported separately from shared-compiler lowered counts.

## Typed item alteration properties and composition integration

Use the pinned item-alteration/rule-element.ts and handlers.ts property vocabulary for bounded numeric and literal changes, explicit owner IDs, grant/choice-selected item IDs, typed source paths, contextual number review, and source descriptions with predicates. Keep mode/property validation and native item lifecycle bindings unresolved; never apply arbitrary object paths. Description modifications remain presentation/source review, not mechanical effects. Supplements now participate in composition-plan requirements, binding inventories and cross-source arbitration, while partial declarations and presentation-only rules remain separately counted. A supplemental rule never upgrades the shared compiler status or makes a record executable.

## Canonical working catalog (schema 11)

`mechanical-definitions.jsonl` is the compact review working set; `content.jsonl` remains the full provenance and audit trail. One entry per existing exact review group, with fingerprint-pinned exact embedded spell aliases redirected to the canonical definition where available. Changed fields, unresolved references, different printings and provenance-only matches are not promoted. Instance rank, location, parent, fingerprint and context-specific Strike effect links stay with aliases. Distinct branches and repeated mechanical occurrences are not collapsed by textual similarity.

Source declarations, structured rule operations and scoped prose remain separate evidence lanes within one definition; raw duplicate rule declarations are omitted, inline helper copies are retained only in full provenance, and materialized ranks are checks rather than independent mechanical definitions. Exact source heightening and overlay declarations are retained once, with packet-specific corroborated scaling from the existing rank binder. Descriptive/structural text and disabled rows are not mechanical evidence obligations; profile rows are supporting checks. Unresolved spans, differing semantics and cross-lane ownership review remain visible. No new runtime or automatic whole-source approval. The summary counts definitions, aliases, outstanding unresolved definitions and capability demand per definition rather than per raw evidence row.
