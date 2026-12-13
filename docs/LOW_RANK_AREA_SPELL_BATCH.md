# Low-rank area spell batch

Four source-reviewed programs: Noxious Metals, Spray of Salt, Threatening Mimicry, and Sudden Blight. They reuse native area saves, shared damage, recipient predicates and conditions. Living-only gating is independent of a persistent damage rider and native-only to prevent fallback from discarding the predicate. No new executor was added.

Follow-up: shared damage can carry a recipient-trait-disjunction persistent rider and expose that exact application as a lifetime producer. Spray of Salt uses rank-scaled spirit damage on ooze, unholy or water recipients. Noxious Metals uses fixed degree-dependent poison on plant or wood recipients, and a Sickened grant linked to the exact poison application. Missing authoritative recipient traits fail closed; the display save table does not advertise unconditional riders. Metal anathema without those traits and Sickened reduction/recovery interactions remain unresolved. Spray of Salt has no remaining declared source clause, pending runtime verification.

Remaining primitive candidates:
- Authoritative anathema facts and predicate extension.
- Source-relative damage-event history and conditional end-turn condition decay (Threatening Mimicry).
- Disease-aware save modifiers and optional counteract/terrain mutation (Sudden Blight).
- Broader authoritative respiration coverage for actors whose physiology is unknown (the Fungal Exhalation gate is now wired).

Verify the real generator, typecheck, existing atomic area tests, and census at the exact branch head before merging. No new workflow or regression command.

## Larger continuation

Eight additional source-reviewed spell roots (73 rank profiles), bringing this branch to 151 reviewed roots, 12 new roots versus its base. Fungal Exhalation now uses the existing aquatic physiology model for authoritative respiration and a recipient predicate; unknown physiology fails closed, rather than applying damage to a possibly immune target. Its area damage and Sickened riders are bound, pending native verification.

Seven partial programs: Revealing Light (degree-based Dazzled, manual detection override), Noxious Vapors (initial caster-excluding poison and Sickened, manual smoke boundary), Iron Rain (piercing, persistent bleed, non-dismissible fixed ground zone, manual dagger pickup), The Night is Mine (ordinary one-action cast, manual Hide reaction), Piercing Jet (creature attack, manual Hardness and objects), Draw Blood (melee and persistent bleed, manual linked healing), Charged Javelin (attack and persistent electricity, manual source-relative attack/save modifiers). Preserve all source restrictions and partial classifications. New reusable compositions: fixed-duration area condition table with separately declared manual clauses; non-dismissible mixed damage/terrain; explicit creature-only attack slice; breathing-only recipient predicate. No new executor or new CI workflow. Focused existing area suite covers respiratory immunity/unknown facts and persistent damage plus terrain placement. Exact-head generator, native tests, typecheck and census remain unverified.
