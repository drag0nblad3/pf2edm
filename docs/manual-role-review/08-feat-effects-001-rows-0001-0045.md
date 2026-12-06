# Manual mechanical-role census — batch 08: feat effects rows 1–45

Pinned source revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7; data/pf2e-source/feat-effects-001.jsonl lines1–45. All 45 records effect definitions. Directly authored routing, not runtime implementation. IDs suffix feat-effects:<id>. Source-owned durations, formulas, choices, parent and origin bindings remain authoritative; one activation must apply one owned effect, not execute its description again. Source descriptions may repeat upstream feat/action mechanics; separate application from ongoing modifier/state.

| ID | Effect | Route | Interpretation and remaining binding |
|---|---|---|---|
| 00gozjbtueYWop0w | Hell's Bane | MOD | +4 status damage vs marked creature; TokenMark/FlatModifier. |
| 06oOr07YORG2km9C | Meddling Futures | STATE, PATCH, MOD | d4 spirit choice: warrior Strike +1 status attack,+2 damage (+6 cursebound>=3); adept Perception/skill +1 (+2 at high cursebound); sage Cast a Spell status damage/healing bonus rank (+3 high cursebound); wanderer eligible movement +10 status Speed (+20 high cursebound). Different action requires DC6 flat or lost; notes not executable gate. Bind parent badge and action attempt, not separate Strike/spell. |
| 09oP0FBBAhXOS4JW | Earth Impulse Junction | MOD | +1 circumstance AC while effect active. |
| 0AD7BiKjT8a6Uh92 | Energetic Meltdown | STATE, MOD, EVENT | Upstream backlash: mild untyped damage=level; moderate weakness floor(level/3) to chosen energy and suppress immunity until prep; severe 30-ft emanation level d6 untyped basic Fort vs higher class/spell DC, self full no save. Structured Weakness covers persistent portion only; parent action must own immediate damage, not replay on effect attachment/load. |
| 0Ai0u9kNJrEudPnN | Forcible Energy | MOD | Selected acid/cold/electricity/fire/sonic weakness5. |
| 0BNGjyW5WigX1FIs | Boaster's Challenge | MOD | Mark foe; Strike status damage +2/+4/+6 by selected Deception/Diplomacy/Intimidation rank (master/legendary thresholds). |
| 0JrHvdUgJBl631En | Juvenile Flight | BUILD, MOD | Fly Speed derived from land while wings unfurled; Fledgling Flight +10 status fly, not cumulative with inherited land status bonus. |
| 0JvxhEv83bAD5PGv | Familiar of Balanced Luck | MOD | Selected +1 or -1 status AC; child of hex-triggered familiar ability reviewed in batch02. |
| 0LnK5bvmRoy3AR5Z | Invoke Blessing | PATCH | Roll triggering save twice keep higher, context-scoped. |
| 0b8l2a8FE7TasOiQ | Wild Stride | MOD | +5 circumstance Speed one free hand, +10 two free; replacement, not additive. |
| 0h6dhuMU0fOr1OS5 | Invoke Offense | GRANT, STATE | While trance, grant brawling 1d8 spirit unarmed agile/finesse/magical; explicit striking progression5/12/20, not general automatic rune progression. |
| 0jKdU1YdER9dLBdx | Rejuvenating Touch | STATE, CLOCK | 10 temp HP immediately and start own turns; refresh per temp HP rules, no accumulating pool. |
| 0kO3M46aK64a8ru8 | Pistolero's Challenge | MOD | Reciprocal marked opponents' Strike status damage +2/+3/+4 by initiator's selected skill proficiency; bind both directions to one challenge. |
| 0nkzRcjN9iOSFUf9 | Pass Vengeful Judgment | MOD, EXP | +2 status Intimidation vs creatures within10-mile region of activation; geographic origin, not current aura around actor. |
| 0o21uiVJUpYCO7Zj | Vengeful Remnant | MOD | Resistance10 all except force/ghost touch/spirit/vitality; double vs nonmagical sources; damage-component predicate. |
| 0pq3MPLH0C9z4tj3 | Victorious Vigor | STATE, CLOCK | Temp HP=Con modifier until end next turn. |
| 0q1sI5pgZs0eHydw | Mineral Deposits | BUILD, PATCH | Empty prose but structured choices: cold iron/silver/adamantine(level>=17), selected claw/jaws/tail; AdjustStrike adds chosen material to selected attack. Not flavor or missing action. |
| 0v30plBl9TuuJQ5F | Shared Sight | SENSE | Grant spiritsense; use structured sense fields. |
| 17ZH6LgktXgcaqiK | Sibilant Whispers | BUILD, MOD | Read/understand Sakvroth; +2 status Deception/Diplomacy/Intimidation to influence serpentfolk. |
| 18FHJoazfEmgNkfk | Aura of Preservation | MOD, STATE | Allies within15 ft +1 status Fort/Will saves vs aberration-origin effects; child membership of Aura of Determination. |
| 1Azz9TSWXrX4aNX4 | Harrow-Chosen | BUILD, MOD, STATE | Card match determines one branch,1min: true +1 circumstance chosen save; partial resistance=level chosen acid/cold/electricity/fire/sonic; unmatched temp HP2*level; misaligned +5 circumstance Speeds. Legacy alignment inputs, not four simultaneous grants. |
| 1FIje7Y5zIbf9V0p | Abjure Harm | MOD | Physical resistance=level. |
| 1TsRE7J3BZrcyogi | Hunter's Aim | PATCH | Ignore target's lesser cover for origin's ranged attack only; ephemeral defense adjustment, do not remove cover globally. |
| 1VwsQa7SyUviSoFA | Protective Cycle | MOD | +2 circumstance AC. |
| 1WqXbwhfT1f6OrPU | Thermal Nimbus | MOD | Aura child cold/fire resistance=item level; additional conditional rule actor level+item level for fire resistance junction and kinetic aura; check nonstacking. |
| 1XlJ9xLzL19GHoOL | Overdrive | MOD, STATE | Outcome-bound Strike damage: failure1 fire, success floor(origin Int/2), crit success origin Int; structured successful damage adds1/2/3 at origin levels3/7/15; use origin rather than recipient stats, do not reroll Overdrive for child. |
| 1aMjsd08O2v5TNG2 | Fluttering Distraction | PATCH | Enemy triggering attack roll twice keep lower. |
| 1bnJJb4hsnMOw9cQ | Stymie the Gods | MOD | Selected status +2/+4 AC and saves against divine spells or extraplanar creature spells/Strikes/abilities; choice qualification from parent feat. |
| 1bzFIIEw2K1CAUe9 | Crystal Luminescence | SENSE | Increase existing bright/dim light radii10 ft each; derived light state, not independent light source. |
| 1dxD3xsTzak6GNj5 | Monastic Archer Stance | STATE, PATCH | Restrict Strikes to longbow/shortbow/monk bows; permit Flurry with them; other unarmed-dependent monk abilities eligible within half first range increment unless require specific Strike. Structured RollOptions narrower explicit range predicates require reconciliation with prose. |
| 1nCwQErK6hpkNvfw | Dueling Parry | MOD | +2 circumstance AC. |
| 1ssTlwNcRRkatmPC | Phenom Verve | MOD | +1 status attacks with one-handed firearms/melee weapons. |
| 21P9Xc6DslCjfq0Y | Pale Horse | MOD | Resistance10 selected fire/poison/void. |
| 21pCT4n3Aixyvp4h | Guiding Shot | MOD | Marked target Strike attack +1 circumstance (+2 if origin crit hit). |
| 263Cd5JMj8Lgc9yz | Radiant Circuitry | SENSE | Bright20/dim additional20. |
| 2CJwgnCsYtk4R5sO | Path of the Tempest | MOD, PATCH | +10 status Speed through end own turn; Stride doesn't trigger reactions, waive Long Jump run-up. FlatModifier covers speed; child of familiar action already reviewed; other patches need binding once. |
| 2EMak2C8x6pFwoUi | Thermal Nimbus stance | STATE, MOD | Choose cold/fire; self/allies in kinetic aura resistance=level; emitter and previous child effect are linked, not duplicated. |
| 2GWZgsvMJF9DN0DO | Fresh Produce | MOD | Void resistance2*(1+floor((origin level-1)/2)); structured scaling. |
| 2JnREGOAqZCZPfdK | The Proud | MOD | Bearer -1 status attacks/damage/skills vs others, +1 against exemplar; opposing identity predicate. |
| 2MIn8qyPTmz4ZyO1 | Smite Good | MOD, CLOCK, EVENT | Strikes vs marked holy foe with blade ally weapon +4 spirit (+6 master); through start next turn, extend through enemy next turn if enemy attacks bearer before expiry, repeat on each qualifying turn. Event extension not repeated activation. |
| 2O1MmFvLdGZodvVc | Enter Spirit Trance | STATE, MOD | Temp HP level+Con, +1 status Fort/Will, melee extra1 spirit damage. |
| 2Qpt0CHuOMeL48rN | Cobra Stance (Cobra Envenom) | STATE, GRANT, MOD | Only cobra fang Strikes:1d4 poison brawling agile/deadly d10/finesse/nonlethal/poison/unarmed; +2 circumstance Fort save/DC, poison resistance floor(level/2); this is enhanced stance variant, not both variants active. |
| 2XEYQNZTCGpdkyR6 | Battle Medicine Immunity | STATE, CLOCK | Immunity keyed to healer, not global Battle Medicine prohibition; use source lifetime/feat exceptions. No structured rules, still mechanical. |
| 2a6fuugiPpICe3Li | Champion's Extra Damage | MOD | Extra spirit Strike damage vs marked triggering creature; structured base1/2/3 at9/16, iniquity adjustment2; retain exact adjustment mode and source cause. |
| 2b8aYfrhbdT0QXOH | Soothing Song | STATE, MOD | Suppress fatigued (do not delete underlying condition), +1 status Will; aura ownership. |

## Consolidation and review gaps

All 45 are effect parents, no independent combat action. Reuse source-owned timed modifiers, opposing actor marks, stance restrictions, grant ownership, contextual roll substitution, aura membership, immunity, derived speed and temp HP lifecycle. Empty descriptions can be fully mechanical (Mineral Deposits). Notes and description alteration are not execution (Meddling Futures). Several records include immediate parent action effects (Energetic Meltdown) that must not fire twice. Thermal Nimbus and Familiar of Balanced Luck demonstrate explicit parent/child linkage across already reviewed packs. No runtime code or coverage metrics changed; exact predicate/variant reconciliation still needed.
