# Class feats at levels 1 and 2

Scope at ecbc035d: 400 class-category records in the three pinned feats/class/ shards. Excluding six DNI IDs leaves 217 level-one and 177 level-two records. Count shared feats once. Check archetype-only options separately.

The automation-reports snapshot (report input 44d1f5578b) matched 393 normalized names to baseline-pass-needs-case and one to a failed test path. Name matches and materialization do not establish gameplay coverage. No verified remaining total follows from these numbers.

| Feat | Evidence and next work |
| --- | --- |
| Bardic Lore | Shared builder projection and combat Recall Knowledge in #1093. Check simultaneous Occultism advancement and restrictions on ordinary Lore increases. |
| Raging Intimidation | #1093 adds the second conditional child grant. Verify rage permission and action resolution separately. |
| Lunge | Existing extended Strike has a regression in the fighter suite. #1093 points verification to its runnable parent. Add disarm, shove and trip alternatives gated by the matching weapon trait. |
| Haunt Ingenuity | Trace campaign callers of hazardChecks before changing admission. Check passive discovery and the trained/master exceptions for master/legendary disable checks. Keep actual modifiers unchanged. |
| Death Speaker | Social bonuses exist in classFeatSocialChecks. Trace caster ownership into immunity checks for undead. Preserve unrelated immunities. |
| Voice of Elements | Matching active-aura skill bonus exists in creatureContextClassFeats. Check language and mindless elemental interaction gates. |

Continue by comparing each remaining owned source with production callers, including builder choices, grants, active actions and reactions. Record confirmed gaps by shared mechanic. Keep the report separate from runtime authorization.
