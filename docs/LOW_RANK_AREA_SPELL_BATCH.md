# Low-rank area spell batch

Four source-reviewed programs: Noxious Metals, Spray of Salt, Threatening Mimicry, and Sudden Blight. They reuse native area saves, shared damage, recipient predicates and conditions. Living-only gating is independent of a persistent damage rider and native-only to prevent fallback from discarding the predicate. No new executor was added.

Follow-up: shared damage can carry a recipient-trait-disjunction persistent rider and expose that exact application as a lifetime producer. Spray of Salt uses rank-scaled spirit damage on ooze, unholy or water recipients. Noxious Metals uses fixed degree-dependent poison on plant or wood recipients, and a Sickened grant linked to the exact poison application. Missing authoritative recipient traits fail closed; the display save table does not advertise unconditional riders. Metal anathema without those traits and Sickened reduction/recovery interactions remain unresolved. Spray of Salt has no remaining declared source clause, pending runtime verification.

Remaining primitive candidates:
- Authoritative anathema facts and predicate extension.
- Source-relative damage-event history and conditional end-turn condition decay (Threatening Mimicry).
- Disease-aware save modifiers and optional counteract/terrain mutation (Sudden Blight).
- Authoritative breathing eligibility (Fungal Exhalation).

Verify the real generator, typecheck, existing atomic area tests, and census at the exact branch head before merging. No new workflow or regression command.
