# Spell save outcome content wave 03

Base main: 67f64d344510ffc3dba470bbd995afbb9a9899dc (effect group lifecycle #90). Pinned source archive: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Prior waves #83 (ancestry, successful CI as of its current head) and #85 (equipment, 13 reviewed worn sources) are separate open PRs. No duplicate modifications to those catalogs.

This wave uses existing explicit four-degree outcomes, damage packets, persistent riders and condition expiry. It adds four exact published sources and 35 rank-specific reviewed tables (all legal cast ranks 1–10 for each base rank). No new rule primitive or special spell-name branch. The lookup matches publication/edition, normalized exact name, base rank, save, action cost, focus and area. Unreviewed spells retain the prior manual gate. The source IDs and publication are preserved in the catalog; tests compare against the pinned archive. All entries are **partial runtime coverage**: the generic PC save path supports these outcomes, but overlapping conditions, elapsed-time expiry outside combat, and monster area targeting remain unresolved. Do not equate rank rows with 35 distinct spells. No changes to previous audited legacy definitions or import archives.

| Source | Base rank | New runtime behavior |
| --- | ---: | --- |
| Ignite Fireworks (spells:3GXU3ugrwLv0P7AH) | 2 | Separate fire and sonic damage; Dazzled 1/3/10 rounds; heightened critical-failure persistent fire |
| Spray of Stars (spells:mlNYROcFrUF8nFgk) | 1 | Heightened fire damage; Dazzled 1/3/10 rounds |
| Glass Sand (spells:dgMauNKWeRIu8pMN) | 3 | Heightened slashing; fixed persistent bleed 1/2 on failure/critical failure |
| Agonizing Despair (spells:nplNt08TvokZUxtR) | 3 | Heightened mental damage; Frightened 1/2/3 |

Durations stated in rounds use the caster's start boundary; a minute is represented as ten encounter rounds, not an authoritative elapsed clock. The catalog is deliberately explicit per rank, so no upstream expression is evaluated at runtime. Damage scaling uses the merged numerical rule (including minimum-one half-damage); general multi-component rounding and IWR parity remain engine-level concerns. Generic PC targeting of single-creature hostile effects is narrower than unrestricted RAW creature choice; monster area geometry is not yet migrated. No claim of full automation.

## Revisited blockers

Reviewed the pinned spell archive's remastered non-basic two-action saves at rank 1–3, and matching legacy candidates. The following are deliberately not activated by this wave:

- Enfeeble, Stupefy, Noise Blast, Befuddle, Phantom Pain: older #11 audit owns overlapping work; reconcile its definitions with the newer explicit outcome contract before replacing them. Befuddle additionally needs Confused.
- Puff of Poison and Combustion: exact doubled persistent dice roll cannot be expressed by the current formula whitelist without changing the roll distribution.
- Blindness and Deafness: unconditional temporary immunity for one minute; needs exact elapsed duration and cross-encounter lifecycle before binding.
- Ashen Wind: Sickened recovery/retch action not verified in live combat.
- Grim Tendrils: living-only targets; do not grant bleed to ineligible creatures.
- Crisis of Faith and Spray of Salt: target-dependent damage/riders.
- Thunderburst: one-hour Deafened expiry and heightened area.
- Eagle's Cry: auditory eligibility and Fleeing behavior need live verification.
- Unraveling Blast: Off-Guard not in explicit outcome validator.
- Horrific Visage: enemies-only emanation and heightened fleeing.
- Slime Spit, Dazzling Flash: Interact-based removal and compound linked durations.
- Spider Sting: affliction lifecycle; source damage and save branches cannot be represented by one multiplier.
- Phantom Pain and Blood Runs Cold: linked persistent/condition removal; #90 adds a registry contract but explicitly does not settle live condition occurrences.
- Grouped spell effects, heritages, equipment activation: only activate after verified ownership and settlement.

Regression suite: tests/rules-published-spell-outcomes.test.ts (wired into merged foundation CI). Tests cover exact archived provenance, all rank/degree combinations, fixed and heightened persistent riders, duration boundary ownership, multi-packet types, refreshed heightened casts, source mismatch rejection and legacy unchanged. Local checkout unavailable; CI required before merge.
