# Low-rank area spell batch

Four source-reviewed partial programs: Noxious Metals, Spray of Salt, Threatening Mimicry, and Sudden Blight. They reuse native area saves, shared damage, recipient predicates and conditions. Living-only gating is now independent of a persistent damage rider and is native-only to prevent fallback from discarding the predicate. No new executor was added.

Remaining primitive candidates:
- Trait/anathema predicates on individual save-outcome riders, including OR predicates and missing-fact semantics (Noxious Metals, Spray of Salt).
- Persistent-damage-owned condition lifetime (Noxious Metals: sickened while a specific persistent damage source remains).
- Source-relative damage-event history and conditional end-turn condition decay (Threatening Mimicry).
- Disease-aware save modifiers and optional counteract/terrain mutation (Sudden Blight).
- Authoritative breathing eligibility (Fungal Exhalation), rather than guessing from creature names.

All four remain partial until their manual followups are implemented and verified. Generated profiles were assembled from the same declared source data; run the real generator check, typecheck, existing atomic area tests and census before merging.
