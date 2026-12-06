# Manual mechanical-role census — batch 02: familiar abilities

Pinned source: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, data/pf2e-source/familiar-abilities-001.jsonl. All 117 source records individually reviewed for role. These are manually written source interpretations/routing decisions, not executable code or certified RAW equivalence. The source IDs below are suffixes of familiar-abilities:<id>.

105 source-passive records; 12 source-action records. A source-passive record can grant an inline action or reaction, including a free action; retain that capability as a separate child, not a parent action. Some source-action records are actually activations of modifiers or effects; they remain eligible for action review, not automatically a damage pipeline. Familiar vs master ownership is mandatory. Actor-level scaling is often the master's level, not the familiar's independent statistics. Preserve prerequisites and exact source fields.

Route vocabulary follows batch 01; EVENT = event subscriber; ACTION = source action activation; RESOURCE = pool/use counter. This table records semantic intent, not exact compiled operations; source remains authoritative for full predicates and restrictions. Explicit source rule families mentioned are evidence of overlap, not proof of complete implementation.

| ID | Name | Routes | Manual interpretation |
|---|---|---|---|
| 0R18Nd0CotPo9KD7 | Lightning Needles | ACTION, STATE | 1 action after master's air/electricity spell this turn; 5-ft emanation, Fort vs master's spell DC, failed save clumsy 1 until end next turn; soaked/in/on water additionally 1d4 persistent electricity. |
| 0Xrkk46IM43iI1Fv | Darkvision | SENSE | Grant familiar darkvision; Sense evidence. |
| 0rq3ufpxB9iHlIkd | Versatile Form | BUILD, ACTIVITY, RESOURCE | Construct familiar/master trained Crafting prerequisite; daily 10-min change one familiar/master ability. |
| 1fRkeUkPJFiBJ5u6 | Mass-Produced | CLOCK, STATE | Dead shikigami rebinds to replacement paper doll at next daily prep. |
| 2GMAPffXVayRFsLM | Seal-Bearer | BUILD, PATCH | Daily element choice; changes Kindling qualifying damage spell trait for that day. |
| 2fiQzoEKu6YUnrU9 | Independent | PATCH, CLOCK, GM | One familiar action in round without Command; exceptions Valet/command-dependent abilities, rideable familiar and similar cases; GM may direct it. Not an extra commanded action. |
| 3y6GGXQgyJ4Hq4Yt | Radiant | MOD | Evil and void resistance half master level; source explicitly notes cross-actor binding limitation. |
| 43xB5UnexISlfRa5 | Purify Air | EXP, MOD | Leshy Familiar Secrets; oxygen for one Medium creature; when familiar in inhaled/smell effect, +2 circumstance saves for creatures within 15 ft. |
| 5019hvUZcNe9dLEO | Elemental Familiar (Fire) | BUILD, SENSE, STATE | Fire elemental trait; bright20/dim20 light; 15-ft protection from severe environmental cold for creatures remaining nearby. ActorTraits/TokenLight evidence. |
| 57b8u8s3fV0UCrgJ | Plant Form | ACTIVITY, STATE | Plant prerequisite; grant 1-action Tiny plant transformation using One with Plants; not an immediate transform upon acquisition. |
| 5eqcXtPsYunphMOZ | Construct | BUILD, STATE | Tough prerequisite; replace animal with construct; source enumerated immunities, including healing/vitality/void. ActorTraits evidence only; immunity list needs binding. |
| 6ZmgkMHUGGb1mDhr | Familiar of Balanced Luck | EVENT, MOD | Cast/Sustain hex: choose creature within15 ft familiar, +/-1 status AC until master's next turn. |
| 6cwswBPHm1GWdx5j | Flatten | PATCH | Paper-width gap traversal without Squeeze; environmental geometry policy. |
| 7QosmRHlyLLhU1hX | Lab Assistant | GRANT, PATCH | Familiar in master's space with manual dexterity can use master's Quick Alchemy, same costs/requirements. |
| 7ZxPS0UU7pf7wjp0 | Ambassador | GRANT, PATCH, EXP | Restricted familiar Aid reaction for Make an Impression; prepare throughout; auto success, critical if master proficiency. |
| 8Z1UkLEWkFWIjOF8 | Poison Reservoir | RESOURCE, GRANT, PATCH | Homunculus only; master supplies poison via 2 consecutive Interacts, familiar applies injury poison to adjacent ally exposed weapon via 1 Interact. |
| 92lgSEPFIDLvKOCF | Accompanist | MOD | Nearby able familiar gives master +1 circumstance Performance, +2 at master proficiency. |
| 9PsptrEoCC4QdM23 | Valet | PATCH, RESOURCE | Command defers familiar action spending until end master turn; retrieve worn light/negligible item to free hand per action, not stowed items. |
| 9xTjRt8LkZPB42Vi | Familiar of Freezing Rime | EVENT, STATE | Hex Cast/Sustain creates optional familiar-centered 5-ft burst of difficult terrain until master's next turn. |
| 9ypX5ZMor6RMiFKv | Familiar of Flowing Script | EVENT, PATCH | Hex Cast/Sustain grants visual flanking capability with 5-ft reach for allies until master's next turn; not a Strike grant. |
| A0C86V3MUECpX5jd | Amphibious | BUILD, STATE | Amphibious trait and breathing; land/swim speeds equal larger existing speed; ActorTraits/BaseSpeed evidence. |
| Amzezp93MZckBYRZ | Wavesense | SENSE | Imprecise wavesense30; Sense evidence. |
| BXssJhTJjKrfojwG | Fast Movement | BUILD | Select one familiar speed currently25, increase to40; ChoiceSet/BaseSpeed evidence. |
| C16JgmeJJG249WXz | Mask Freeze | PATCH, EXP | Mask form passes casual glance without Impersonate; +4 circumstance Deception DC vs active scrutiny. |
| D0ltNUJnN7UjJpA1 | Innate Surge | RESOURCE, PATCH | Daily repeat an already cast ancestry innate spell; still cast normally and meet requirements. |
| FVTyfoJNPboqdtTe | Undead | BUILD, STATE | Undead/void healing, death/disease/poison/unconscious immunity, destruction at 0; ActiveEffectLike evidence. |
| FcQQLMAJMgOLjnSv | Resistance | BUILD, MOD | Choose two of acid/cold/electricity/fire/poison/sonic; resistance half master's level min1; structured ChoiceSet/Resistance evidence. |
| FeEts6s2ABVEi0H6 | Familiar of Stalking Night | EVENT, STATE | On hex Cast/Sustain, adjacent enemy to which familiar is concealed/hidden/undetected becomes frightened1. |
| FlRUb8U13Crj3NaA | Scent | SENSE | Imprecise scent30; Sense evidence. |
| Fouq5RMNS8P1CDzx | Familiar of Obscuring Snowfall | EVENT, STATE, CLOCK | Optional 5-ft burst after hex Cast/Sustain; enemies entering dazzled through master's next turn; zone expires then; preserve PFS corner rule separately. |
| G37IyH48C12qEXBM | Heads Will Roll | BUILD, GRANT, PATCH | Talking head rolls speed15 unless Flier; other creature 1-action kick/throw head30 ft, harmless collision; not an attack. |
| HNoR0D2sKQaDNh5Z | Familiar of Bolstering Aid | ACTION, EVENT, MOD | Source 1-action; hex Cast/Sustain condition and adjacent ally; +2 status next nonattack skill check before next master turn. Verify activation vs embedded trigger, not double apply. |
| J5Wyh1EPmk848ivR | Familiar of Parasitic Might | EVENT, STATE | Hex Cast/Sustain: creature within15 ft familiar below half max HP, Fort vs spell DC or sickened1. |
| JRP2bdkdCdj2JDrq | Master's Form | ACTIVITY, STATE | 1-action cosmetic humanoid transformation, fixed appearance, no capabilities gained; manual dexterity and speech required. |
| LUBS9csNNgRTui4p | Grasping Tendrils | BUILD | Leshy Familiar Secrets; reach15 ft, not new attack. |
| Le8UWr5BU8rV3iBf | Tough | BUILD | Familiar max HP +2 per level; FlatModifier evidence. |
| LrDnat1DsGJoAiKv | Tremorsense | SENSE | Imprecise tremorsense30; Sense evidence. |
| M16GPg79LHM1dMcJ | Polong Possession | ACTION, STATE, SENSE | 2 actions, adjacent corporeal Will vs higher class/spell DC; failure merges 1min, crit fail24h; observe not control, drained1 while merged; waive anchor range/line of effect, return bottle if out of range on end. |
| MGcVYSWZvaoEAISV | Soul Bond | STATE, PATCH | Two bodies count as one creature with normal familiar stats/actions; fortune roll twice keep higher on mental-effect saves. |
| ModT5b0jvnaitzJH | Extra Alchemy | RESOURCE, CLOCK | Advanced Alchemy prerequisite; one extra daily prep item. |
| Ms8EVO2mNbr4Zp1i | Item Delivery | PATCH, GRANT | Adjacent command substitutes take item light or less, move, pass/administer (one-action item); if delivery fails retain item until next command; manual dexterity. |
| O0XJIvMGK36yg9TJ | Path of the Tempest | ACTION, MOD, PATCH | 10-min frequency; +10-ft status speed through turn, Stride reaction suppression, waive Long Jump run-up that turn. |
| O5TIjqXAuta8iVSz | Focused Rejuvenation | EVENT, CLOCK | Each master Refocus heals familiar master level HP. |
| PFH7Y57hbdBvebvp | Kick Up Dust | ACTION, STATE | 2 actions hourly; 5-ft emanation Fort vs higher class/spell DC; failure slowed1 and no reactions for1 round; crit failure slowed2. Preserve precise outcome inheritance review. |
| Q42nrq9LwDdbeZM5 | Restorative Familiar | GRANT, RESOURCE | Daily 2-action familiar concentrate in master's space; heal master max(floor(level/2),1)d8. |
| REJfFezELjc5Gzsy | Recall Familiar | GRANT, RESOURCE | Daily 3-action concentrate master activity teleports familiar to master if within1 mile. |
| RIx6b1GvTEBh4ExW | Elemental Familiar (Air) | BUILD, CLOCK, STATE | Air elemental trait; completely still1 round -> invisible; any motion or action ends. ActorTraits evidence. |
| ReIgBsaM95BTvHpN | Medic | GRANT, RESOURCE | Daily familiar 1-action Heal on master only, rank highest slot minus2; master 3rd-rank slot prerequisite; GrantItem evidence. |
| Rv1KTRioaZOWyQI6 | Alchemical Gut | ACTIVITY, CLOCK, STATE | Familiar acts as Bomb Coagulant Alembic: two familiar Interacts plus one master Interact, regurgitate after1min; bomb above master level minus1 instead damages familiar as successful bomb hit. |
| SKIS1xexaOvrecdV | Verdant Burst | EVENT, STATE | Familiar death triggers 3-action Heal effect at highest slot minus1; plants extra status HP twice rank; Leshy Familiar Secrets. Not a manual spell cast. |
| WLqOwdUF41pjNAlo | Invisibility | GRANT, RESOURCE | Hourly familiar self-target rank2 divine innate Invisibility. |
| XCqYnlVbLGqEGPeX | Touch Telepathy | EXP, STATE | Touch telepathy with master; with speech ability also other shared-language creatures. |
| XYb2udoNGaE0M11Y | Elemental Familiar (Wood) | BUILD, CLOCK, STATE | Wood elemental; bright light for1 round grants fast healing half master level, ends outside bright light. ActorTraits evidence. |
| Xanjwv4YU0CBnsMw | Spell Battery | BUILD, RESOURCE | Additional slot at least3 ranks below highest; master 4th-rank slot prerequisite. |
| YptMhsztTS9dYGAY | Familiar of Insightful Observation | EVENT, GRANT | Hex Cast/Sustain permits free Recall Knowledge using master's trained-or-better skill/bonus; transmit result to master. |
| ZCze1FY3Rmnvd6Dx | Familiar of Restored Spirit | EVENT, STATE | Hex Cast/Sustain: willing creature within15 ft familiar temp HP2+half level until next master turn. |
| ZHSzNt3NxkXbj1mI | Flier | BUILD | Fly Speed25; BaseSpeed evidence. |
| ZJdMyCjRvUTtg90u | Elemental Familiar (Metal) | BUILD, MOD | Metal elemental; resistance half level vs physical damage from metal weapons. ActorTraits evidence. |
| ZV4J5YTZGrqh6cvY | Elemental Familiar (Earth) | BUILD, MOD | Earth elemental; physical resistance except adamantine half level. Resistance/ActorTraits evidence. |
| ZtKb89o1PPhwJ3Lx | Extra Vial | RESOURCE, GRANT | Daily adjacent Interact yields versatile vial; Versatile Vials prerequisite. |
| aEKA3YWekLhEhuV8 | Threat Display | PATCH | Able familiar within30 ft target removes Demoralize language penalty. |
| asOhEdyF8CWFbR96 | Spellcasting | BUILD, GRANT, RESOURCE | Choose daily prepared/repertoire spell at least5 ranks below highest slot; familiar casts daily with master tradition/attack/DC; drawback applies to both; 6th-rank slots prerequisite. |
| bhpa7DVdMsaNfodz | Familiar of Paired Perplexity | EVENT, STATE | Hex Cast/Sustain: chosen creature within20 ft familiar stupefied1 until next master turn; visual. |
| cT5octWchU4gjrhP | Manual Dexterity | STATE | Up to two limbs function as hands for manipulate. |
| ch6nFcRJO1fm8B4D | Elemental | BUILD, STATE | Resistance prerequisite; replace animal with elemental and chosen element; bleed/paralyzed/poison/sleep/chosen element immunity. ChoiceSet/ActorTraits/Immunity evidence. |
| cy7bdQqVANipyljS | Erudite | GRANT, PATCH | Restricted Aid reaction for Religion, prepare normally, auto success or crit at master proficiency. |
| dWTfO5WbLkD5mw2H | Climber | BUILD | Climb Speed25; BaseSpeed evidence. |
| deC1yIM2S5szGdzT | Lifelink | GRANT, EVENT, PATCH | Master's concentrate reaction if familiar damage would reduce it to0; redirect all damage to master, familiar no damage but damage-related special effects still apply. |
| dpjf1CyMEILpJWyp | Darkeater | CLOCK, STATE | After10 consecutive minutes dim/dark, heal familiar half master level; shadow familiar or Shadowcaster exception. |
| embGS7NjgydDw8KO | Dragon | BUILD | Dragon replaces animal trait; ActorTraits evidence. |
| fhyQ6uTSvfErTzyE | Jet | PATCH | Familiar Leap up to30 ft any direction ignoring normal limit, solid supporting start/end. |
| fmsVItn94FeY5Q3X | Snoop | GRANT, PATCH, EXP | Restricted Gather Information Diplomacy Aid reaction; participate throughout; auto success or crit at master proficiency. |
| gPceRQqO847lvSnb | Share Senses | GRANT, SENSE, CLOCK | 1-action concentrate per10min; master loses own sensory info, uses familiar senses up to1min; Dismiss ends. |
| gVPtUSEPZYGRIRyQ | Kindling | GRANT, EVENT, MOD, RESOURCE | Daily free action on fire damaging durationless spell (or Seal-Bearer override); kill familiar; status damage bonus twice spell rank. |
| hMrxiUPHXKpKu1Ha | Major Resistance | MOD | Replace Resistance ability's values with master level; level8 prerequisite; Resistance evidence. |
| iBZzOaRNodGtfMVJ | Absorb Familiar | ACTIVITY, STATE, SENSE | 1-min concentrate transform/revert body mark; no other actions, area immune, separate known-creature targeting, Seek Perception DC20, empathic link. |
| j1qZiH50Bl2SJ8vT | Shadow Step | GRANT | Grant linked Shadow Step action, level7 and shadow familiar or Shadowcaster. |
| j9vOSbF9kLibhSIf | Second Opinion | GRANT, PATCH | Skilled prerequisite; restricted Recall Knowledge Aid reaction for selected skill, prepare normally, auto success/crit at master proficiency. |
| jPvjeX1CsUZQSszu | Synchronize Spirit | ACTION, MOD, CLOCK | 1 action Sustain once/round; through next master turn replace Strike/durationless spell damage type with spirit. |
| jdlefpPcSCIe27vO | Familiar Focus | ACTION, RESOURCE | Daily familiar 2-action concentrate restore master's 1 Focus Point capped at max; focus pool required. |
| jevzf9JbJJibpqaI | Skilled | BUILD, MOD | Repeatable distinct skill other than Acrobatics/Stealth; familiar modifier master level+spellcasting attribute; ChoiceSet/FlatModifier evidence. |
| jew52aXGdNyR4N5B | Fungus | BUILD | Fungus replaces animal trait; ActorTraits evidence. |
| jfCmKk6pXcINVROk | Echolocation | SENSE | Precise hearing20 ft; Sense evidence. |
| kU3K78IQ1Y0Vk0QW | Lend a Hand | GRANT, PATCH | Restricted Aid reaction for ally attack sharing familiar space; prepare normally, auto success; shared reaction budget with similar abilities. |
| lLWkoGiNLNIEm5Sp | Plant | BUILD | Plant replaces animal trait; ActorTraits evidence. |
| lpyJAl5B4j2DC7mc | Gills | STATE | Water and air breathing. |
| m8wjlYnTAAfddWyA | Dazzling Show | ACTION, STATE | 2 actions per minute; 30-ft emanation Will vs higher class/spell DC or dazzled2 rounds. |
| mIl4YjbssQ5AERWS | Elemental Familiar (Water) | BUILD, PATCH | Water elemental trait; traverse2-inch gap without Squeeze, Squeeze1-inch gap. ActorTraits evidence. |
| mK3mAUWiRLZZYNdz | Damage Avoidance | BUILD, PATCH | Selected save type success negates damage only, not other effects; ChoiceSet/Note evidence, note alone not executable. |
| mKmBgQmPmiLOlEvw | Augury | GRANT, RESOURCE, EXP | Level8 prerequisite; daily familiar Augury using master tradition/DC. |
| mu9OL8v4rmr9311e | Familiar of Ongoing Misery | EVENT, CLOCK | Hex Cast/Sustain: choose timed negative condition on creature within15 ft, extend1 round once per instance; curse, other removals still valid. |
| nLrXleY20sESisoW | Vina Song | ACTION, STATE, CLOCK | 2 actions hourly; 30-ft emanation Will vs higher class/spell DC or fascinated1 round; repeat next round to make affected creatures retry, failure extends1 round. |
| nrPl3Dz7fbnmas7T | Spirit Touch | STATE, PATCH | Familiar can touch incorporeal; Spell Delivery gains Ghost Touch benefits. |
| o0fxDDUu2ZSWYDTr | Soul Sight | SENSE | Lifesense30; Sense evidence. |
| oOpppkBhLcfaKZN4 | Stunning Flare | ACTION, STATE, CLOCK | 1 action per10min; 15-ft emanation Fort vs higher class/spell DC or blinded1 round then dazzled2 rounds. |
| onye3PN84lmca11D | Familiar of Keen Senses | EVENT, SENSE, GRANT | Hex Cast/Sustain: choose imprecise scent/tremorsense/wavesense60 through next turn; immediate free Point Out. |
| ou91pzf9TlOnIjYn | Luminous | SENSE, GRANT | Bright30/dim30; 1-action concentrate suppress/resume; RollOption/TokenLight evidence. |
| pX73zPGaazVJ0lKO | Play Dead | PATCH, SENSE | Hide without cover/concealment vs observers unaware of life if plausible location; success mistaken for object, once per observer. |
| q9IXWngAOCpsXxsO | Levitator | BUILD, PATCH | Float up to3 ft over solid/liquid at25 speed; bypass surface difficult terrain/contact damage, typically pressure hazards; not unrestricted flight. |
| qTxH8mSOvc4PMzrP | Kinspeech | EXP, STATE | Speak/understand same-species animals; animal+speech and level6 prerequisite. |
| rs4Awf4k1e0Mj797 | Cantrip Connection | BUILD, RESOURCE | Extra prepared cantrip or fixed designated repertoire cantrip; retraining allowed, ordinary swapping not; cantrip access required. |
| t6nzeTpsTJDwAUFZ | Familiar of Swarm's Heart | EVENT, SENSE | Hex Cast/Sustain: concealment for master/allies sharing familiar space until next master turn. |
| tEWAHPPZULvPgHnT | Tattoo Transformation | ACTIVITY, STATE, SENSE | Same 1-min concentrate mark transform/revert mechanics as Absorb Familiar, preserve distinct source; area immune, known creature direct target, Seek DC20, empathic link. |
| tz9gBOM67mtrSKWv | Anchored Incorporeality | STATE, PATCH, ACTIVITY | Incorporeal creature pass-through and reciprocal Strength-check restrictions, max60 ft and line of effect to anchor; no generic all-damage resistance or precision immunity; one-week anchor transfer ritual. |
| u4Sp4K4WOi461xo1 | Pot of Tea | ACTIVITY, GRANT, CLOCK, RESOURCE | Daily uninterrupted10-min brew, ruined if other action; lasts1h. Three sequential 2-action servings, adjacent ally and familiar each drink: first heal half-level d8 min1d8 +4 circumstance next disease/poison save within24h; second d4 min1d4 +2; third temp HP=level for1h. |
| uFsWy6Ii1WxA0u0w | Familiar of Nimble Flight | EVENT, PATCH | Hex Cast/Sustain permits familiar Fly15 ft without reactions. |
| uUrsZ4WvhjKjFjnt | Toolbearer | PATCH, STATE | Familiar carries light toolkit; adjacent master draws/replaces as part of using action as worn; manual dexterity prerequisite. |
| uy15sDBuYNK48N3v | Burrower | BUILD | Burrow Speed5, Tiny holes; BaseSpeed evidence. |
| v7zE3tKQb9G6PaYU | Partner in Crime | GRANT, PATCH | Restricted prepared Aid reaction on Deception/Thievery, auto success/crit at master proficiency. |
| wOgvBymJOVQDSm1Q | Spell Delivery | PATCH, GRANT | In master's space accept touch spell and command; use familiar's two actions to move/touch selected target; spell fails if not delivered this turn. |
| wcFeaZ0TmoaLtpIQ | Animated | BUILD | Object familiar only, Speed25; BaseSpeed evidence. |
| xH7lvZkYYAAuxR62 | Familiar of Overwhelming Tides | EVENT, PATCH | Hex Cast/Sustain optional push creature within10 ft of familiar 5 ft away from familiar. |
| xXMPZXcwQgKRAu38 | Familiar of Enticing Negotiation | EVENT, STATE | Hex Cast/Sustain enemy within10 ft familiar off-guard through next master turn, one enemy per round. |
| yiIE9iWx6OLd61Qs | Shadow Projection | ACTION, PATCH | 1 action, reach10 ft for non-hostile Interact through end of turn. |
| zKTL9y9et0oTHEYS | Greater Resistance | MOD | Resistance prerequisite; replace values with3+half master level; Resistance evidence. |
| zwWgHjcU0iZ6gUDY | Lightning Armillary | ACTION, MOD, STATE | 1 action adjacent ally weapon/unarmed attack extra1d6 electricity (1d8 if master's air/electricity spell this turn) until next master turn; familiar cannot act/be targeted in ring form. |
| zyMRLQnFCQVpltiR | Speech | EXP, BUILD | Understand and speak one language master knows. |

## Shared work, not 105 new actions

- All 105 passive parent records route away from standalone combat-action completeness. Passive selection can grant an independently executable spell, command modification, activity, reaction or innate capability. Do not discard these.
- Hex-associated familiar effects share a single post-Cast/Sustain subscription and familiar-relative spatial predicates. Bind actor, optionality, target choice, duration and exact effects separately; do not manufacture a generic extra hex action.
- Ambassador, Erudite, Snoop, Second Opinion, Lend a Hand and Partner in Crime share a restricted reaction budget and Aid override. Keep preparation, proficiency, eligibility and ownership distinct.
- Resistance upgrades, speed/sense grants, actor traits, spell slots and learned skill values belong to derived state and acquisition; avoid double stacking.
- Spell Delivery, Valet, Item Delivery and Independent belong to the existing command/minion action lifecycle. Preserve action expenditure and delivery failure.
- Cross-actor references recur: master's level, spell DC, class DC, proficiency, spell slots, Focus Points. Resolve at the owning actor boundary rather than duplicating each familiar ability.
- Preserve exact active rows as candidates; the 12 actions still require normal action validation. Source action metadata on Bolstering Aid deserves reconciliation with its hex timing.
