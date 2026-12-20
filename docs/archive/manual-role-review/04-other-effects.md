# Manual mechanical-role census — batch 04: other effects

Pinned source revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7; data/pf2e-source/other-effects-001.jsonl. All 53 source records are effect definitions, not player-activated actions. Each row is a directly authored routing decision. Retain source duration, badge, choice, predicate and origin fields, even where the summary below does not repeat them. This is not executable code or proof of implemented coverage. IDs are suffixes of other-effects:<id>.

| ID | Effect | Route | Manual interpretation |
|---|---|---|---|
| 0r8MznJe5UugViee | Land Speed penalty 15 | MOD | -15 ft status land Speed; FlatModifier. Deck-origin effect. |
| 1FrAlPeNseApVrX3 | Treat Poison | MOD, EVENT | Choice-bound circumstance adjustment to next save against treated poison; consume on matching save, not any save; ChoiceSet/FlatModifier. |
| 2u26bmArDPuoCljc | Remaining Air | STATE, CLOCK | Initialize 5+Con rounds; end-turn decrement1 or2 if attacked/cast; lose1 per critical hit or critical failed damaging save; speaking exhausts remaining air. ActiveEffectLike/badge evidence; Notes are not event execution. Reuse suffocation lifecycle. |
| 5Su0OWWN5VLL3fsw | Press On | PATCH | Suppress condition-origin check/DC penalties, not conditions or unrelated penalties; AdjustModifier. |
| 5gX3PZztMecmWxX9 | Attack penalty 2 | MOD | -2 circumstance attack rolls; FlatModifier. |
| 63ia9YXlCIX7PXyp | Called Foe | MOD, STATE | Mark designated foe; +2 status attacks vs marked foe, -4 status vs others; TokenMark/FlatModifier/AdjustModifier. |
| 9c93NfZpENofiGUp | Mounted | MOD | -2 circumstance Reflex saves while mounted; state-conditioned FlatModifier. |
| A81HpA9cBUgGRsqx | Catch your Breath | STATE | Temporary HP twice origin level; TempHP; apply on effect acquisition, not every render. |
| AHMUpMbaVkZ5A1KX | Aid | MOD, EVENT | Circumstance bonus to aided check from ally Aid outcome; bind selected value/check identity and consume once. |
| B09MScCT7fhtBW5S | Rage and Fury | MOD | +2 melee Strike damage, -1 AC; two FlatModifiers; preserve source modifier types. |
| BjkhK1nFUw3vNKg2 | Spell attack/DC penalty | MOD | -2 circumstance spell attack and spell DC; two FlatModifiers. |
| Bjwlrq0mF64nZJjK | Desperate Swing | PATCH | Ignore MAP for bound Strike; critical success becomes success; AdjustModifier/AdjustDegreeOfSuccess. |
| Ck0MQP9og75AWix7 | Attack penalty until healed | MOD, EVENT | -2 circumstance attack until healing clears effect; exact healing condition to bind from deck source. |
| EBE2Oid75GC4n5vG | Class Might | MOD | +2 status checks based on class key attribute; choice/binding. |
| EMqGwUi3VMhCjTlF | Scout | MOD, EXP | +1 circumstance initiative; applied by Scout, no duplicate exploration action. |
| EpvyTaklBQAOr1eT | Disarm (Bonus) | MOD | +2 circumstance Disarm; ephemeral target-context binding. |
| HLBhINtyRcHk6d7h | Attack bonus 2 | MOD | +2 circumstance attack rolls; FlatModifier. |
| HTwG0F0LDu5ihBUm | Land Speed penalty 5 | MOD | -5 ft status land Speed; FlatModifier. |
| HgWSyf7jULisWIlG | Impossible Shot | PATCH | Double selected weapon/unarmed attack range increment; AdjustStrike. |
| I9lfZUiCwMiGogVi | Cover | MOD, PATCH, STATE | Lesser +1 circumstance AC only; standard +2 AC/area Reflex/detection Stealth; greater +4; standard/greater permit Hide, lesser not. Prone-specific greater cover scoped to ranged AC. ChoiceSet/RollOption/FlatModifier evidence; structured selectors require checking against prose (including lesser-cover scope). |
| IUvO6CatanKAgmNr | Attack bonus with off-guard | MOD, STATE | +1 circumstance attack3 rounds, off-guard concurrently; FlatModifier only evidence for bonus; verify condition grant separately. |
| J3beTsJS9DBkJuVJ | Aura of Protection | MOD | All-damage resistance equal to rank of just-cast spell; bind cast rank not actor maximum rank. |
| NU5wAbJLZO6T86eB | Land Speed penalty 10 circumstance | MOD | -10 ft circumstance land Speed; FlatModifier. |
| NyUWMdcABrlVsSBy | Critical Moment | PATCH, STATE | Reroll check twice, take best reroll; if still fail doomed1. RollTwice/Note; failure consequence needs actual event binding. |
| PaS2kwv4vueI4PC7 | Save bonus vs spells | MOD | +2 status saves against spells1 minute. |
| PuDS0DEq0CnaSIFV | Disarm (Success) | MOD, PATCH | -2 circumstance attacks using selected item; further Disarm attempts +2 circumstance; item identity and opposing actor context. |
| QGTMOcJ1Dq5bk0GG | AC bonus | MOD | +2 circumstance AC. |
| QjvNcjLMaDJ0ig0D | Fluid Motion | BUILD, STATE | Temporary climb/swim speeds half Speed; BaseSpeed rules, do not persist after expiry. |
| RcMZr0wSjrir1AnS | Land Speed penalty 5 circumstance | MOD | -5 ft circumstance land Speed. |
| ScZGg91ri19H4IIc | All Speeds penalty 10 | MOD | -10 ft circumstance all Speeds. |
| TGGdM7XnjQkkijK7 | Treat Disease | MOD, EVENT | Circumstance adjustment to next save against bound disease; consume on matching save. |
| TPbr1kErAAJKBi3V | Aquatic Combat | STATE, PATCH, MOD | Off-guard absent swim Speed, resistance5 acid/fire, -2 circumstance bludgeoning/slashing attacks through water, half ranged increment when either end underwater, fire-trait actions/spells barred underwater and unrelated nonfire components still work. Source rules include NPC/rune/impulse exceptions; verify exact predicates and water-boundary geometry. Remaining Air referenced separately. |
| UZabiyynJWuUblMk | Weapon attack penalty | MOD | -2 circumstance attacks with chosen weapon only. |
| VCSpuc3Tf3XWMkd3 | Follow The Expert | MOD, EXP | Selected skill: level proficiency even untrained, circumstance +2/+3/+4 from ally expert/master/legendary; don't double proficiency. |
| W2OF7VeLHqc7p3DO | Deafened | STATE, CLOCK | Grant deafened until end next turn; expiry removes only owned grant. |
| WqgtMWgM9nUjwQiI | All damage resistance5 | MOD | Resistance5 all damage. |
| ZXUOdZqUW22OX3ge | Avert Gaze | MOD | +2 circumstance saves against visual effects requiring looking at creature/object; not all visual effects. |
| c6cwOc4Zri6QiqsR | Checks/saves penalty until healed | MOD, EVENT | -2 circumstance checks/saves until healing condition. |
| datPIlarC3SudOSd | Endure the Onslaught | MOD | All-damage resistance5/10/15 at origin levels below7/7+/12+; source formula; one round turn-start expiry. |
| fqk0ESqJACXqz21k | Attack penalty until crit | MOD, EVENT | -1 circumstance attacks until bearer scores critical hit; event-based removal. |
| i5WccD9u62QPRZI8 | Selected attack penalty until healed | MOD, EVENT | -2 circumstance selected attack until healed; item choice. |
| l9bMRAoKnFP8vb3D | Strike True | PATCH, MOD | Bound Strike roll twice keep higher; +1 extra damage die if attacker below half HP, +2 instead below quarter; only on hit; RollTwice/DamageDice. |
| lTwF7aCtQ6napqYu | Status attack bonus | MOD | +2 status attack rolls. |
| nwSZL6EgG8KarNOT | Spark of Courage | MOD | +2 status attacks and skills. |
| pbKvPM4cnmGTkDiZ | Enhanced cover against ranged | PATCH, MOD | Cover provides +4 circumstance AC against affected actor's ranged attacks; attacker/target context matters, not global AC. |
| qKS1TilScX0SmesO | Ancestral Might | MOD | +2 status checks based on ancestry fixed boosted attributes; if free-only choose one; bind ancestry source choice. |
| sq8lhVfn0pl5WJ4t | AC/save status bonus | MOD | +2 status AC and all saves. |
| uwYGEeqvt8pwjhXa | Dazzled | STATE, CLOCK | Grant dazzled until end next turn. |
| w0kwwWC7QTmytbVt | Daring Attempt | BUILD, STATE | Selected untrained skill temporarily trained; revert owned change on expiry, don't downgrade later permanent training. |
| wHWWHkjDXmJl4Ia6 | Adverse Subsist Situation | MOD, EXP | -2 circumstance Subsist checks. |
| wVGSlZEGxsg1s8AZ | Ranged attack penalty | MOD | -2 circumstance ranged attacks. |
| y1GwyXv7iOf8DhBg | Off-Guard | STATE, CLOCK | Grant off-guard until end next turn. |
| zDV1wo2ytNTbyTB0 | Land Speed penalty 10 status | MOD | -10 ft status land Speed. |

## Reuse and open gaps

All 53 are non-action effect parents. The deck and journal links identify origin/application, not a second action to run. Many repeated penalty/bonus descriptions are direct evidence of structured modifiers; check selector, type, amount, lifetime and scope before marking redundancy. Optional critical-hit/fumble deck effects should not inflate baseline PF2e action readiness. Effects of the same number but different modifier type or origin must retain independent ownership. Remaining Air and Aquatic Combat are genuine environmental policy requirements, not individual action translations. Effects that expire on healing, critical hit or the next qualifying check require event-owned removal; do not assume a prose note implements it. No runtime or census changes in this batch.
