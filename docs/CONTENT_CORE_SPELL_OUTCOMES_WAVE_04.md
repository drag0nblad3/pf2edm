# Content wave 04 — Player Core spell audit reconciliation

Stacked on wave 03 (#92), refreshed with main through #97 (2b8cfadd86d6f18c90f2df356a0ba02d15778d49). Archive revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Wave 03's prior head passed both CI workflows; refreshed head requires rerun. This branch deliberately targets the wave 03 branch, not main, to avoid competing edits to the same reviewed catalog. Merge in order.

| Reviewed source | Rank | Behavior |
| --- | --- | --- |
| Enfeeble, spells:J7Y7tl0bbdz7TcCc | 1 | Fortitude: success Enfeebled 1 until caster's next start; failure/critical failure Enfeebled 2/3 for one minute |
| Stupefy, spells:CQb8HtQ1BPeZmu9h | 2 | Will: success Stupefied 1 until caster's next start; failure/critical failure Stupefied 2/3 for one minute |
| Noise Blast, spells:wzLkNU3AAqOSKFPR | 2 | Fortitude: 2d10 sonic at rank 2, +1d10 per rank; Deafened for one round on failure, one minute and Stunned 1 on critical failure |

Adds 3 exact source rows and 28 rank tables (112 degree combinations); cumulative spell catalog 7 sources, 63 tables. These are not three new discoveries: the earlier audit #11 reviewed these effects using an alternative saveEffects/saveDamage schema. This batch ports that audited content into the merged explicit outcomes engine rather than introducing the older parallel engine. Noise Blast previously executed damage-only with excessive damage (rank+1 dice); its published remaster now uses the corrected table. Legacy Sound Burst stays on its prior resolver. Reconcile #11 when merging; do not overlay its old save fields or discard unrelated audit work. Conditions without damage roll no dice. All durations use caster start for round-based countdown; exact elapsed time and independently overlapping applications remain outstanding. All three entries are partial runtime coverage, not certification of complete RAW. Existing generic hostile targeting restriction, area geometry and monster area limitations apply.

## Capability recheck

- Shared targeting #91, disruption/sensory immunity #95, authoritative resource checks #93, explicit cast variants #94/#96, and distinct target counts #97 are now merged. Wave 03 branch includes them.
- Concordant Choir: full damage/geometry variants are expressible, but its one-action mode lacks manipulate while two/three-action modes add it. Variant contract inherits traits, so no activation until variant-specific traits are supported.
- Disorienting Flash and Force Rain: one-square area mode not supported by current burst geometry; Force Rain additionally has a no-save automatic damage mode.
- Blazing Bolt and Splinter Volley: separate attack rolls with delayed MAP, action-specific attack counts; current save target selection does not establish their attack settlement.
- Heal Companion / Heal Animal: target restrictions and variable traits; Heal/Harm remain special mixed modes.
- Qi Blast, Gravitational Pull, Kinetic Ram, Boneshaker: degree-specific forced movement or chosen movement; do not simulate damage-only.
- Eagle's Cry: sensory immunity now supported, but Fleeing only produces an advisory in the current turn handler; no source-relative forced action execution.
- Information Overload: focus hex cantrip has sustained duration, not a fixed one-minute effect.
- Coral Symbiotes, Goloma Courage, Dragon's Presence, Eldritch Calm and Irrepressible (Halfling) still require additional conditional mechanics; no partial benefits that ignore drawbacks or heritage requirements.
- Equipment #85 covers 13 additional worn skill sources; no duplicate changes. Pack Hunter and Scamper Underfoot still require full Aid attack/target-size and movement context.

Regression assertions added to the existing wave 03 suite; no new engine primitives. Local test execution unavailable. CI must pass after the refreshed base.
