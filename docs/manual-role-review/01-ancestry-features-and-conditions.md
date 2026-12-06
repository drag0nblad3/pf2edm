# Manual mechanical-role census — batch 01

Source revision: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Source files: data/pf2e-source/ancestry-features-001.jsonl and conditions-001.jsonl. Human/agent-authored interpretation of source records, not a classifier or executable translation. IDs below are suffixes of the indicated pack-qualified source IDs. Retain the original source and structured rules as authority; these are routing and component review decisions, not runtime enablement.

## Results

56/56 ancestry-feature records have passive source action type. 43/43 condition records are state definitions. None of these 99 parent records should be counted as an unresolved standalone combat action. This does NOT imply all their mechanics are implemented, or that all 99 currently appear in the unresolved-prose census. Inline activities and granted actions still require their own implementation/verification. Structured evidence below indicates the source declares a relevant rule family; it does not certify equivalence of all predicates, runtime binding, or automation.

Existing registry evidence (main inspected 2026-12-06): effect.check-modifier, damage.iwr, movement.fall, vitality.healing, condition.apply, condition.restrictions, condition.frightened-decay, condition.retch, condition.confused-recovery are marked integrated; modifier.typed-stacking, condition.modifiers, condition.inheritance, condition.disruption, condition.fascinated-break, sense.consequences are marked implemented. composition.grant, composition.choice, composition.roll-option, composition.derived-mutation, composition.event-trigger, composition.action-restriction, composition.time-cost, sense.illumination and sense.precise-imprecise are marked defined. A defined primitive must not be counted as operational merely because its name exists.

## Ancestry features (56)

Route codes: BUILD = acquisition/choice/derived character data; MOD = persistent or conditional modifier; PATCH = existing action/check/targeting modification; STATE = condition/health/eligibility policy; CLOCK = world/encounter lifecycle; EXP = exploration/social; GRANT = referenced action/item or available Strike; SENSE = detection/light; ACTIVITY = separately callable activity, not parent action; GM = contextual adjudication. Multiple routes are deliberate.

| Source ID suffix | Entry | Routes | Interpreted components and review remainder |
|---|---|---|---|
| 0qHN69NF7JBWKO8v | Awakened Mind | EXP, STATE | Speak/question animals of own kind and use Diplomacy; optional animal eligibility for effects. No activation or target damage. |
| 8sxtjVsk9HBY5yAv | Glowing Horn | SENSE, CLOCK | After qualifying ancestral occult action, innate occult spell or mental Cast a Spell, emit dim 10-ft emanation through start of next turn; bind provenance and event, not new casting action. |
| AUlPRySCqE6o6LHH | Eyes in Back | PATCH | Seek allows two areas instead of one; two 30-ft cones or 15-ft bursts within line of sight when precise areas needed. |
| AzGJN1wwLFaLJIeo | Aquatic Adaptation | GRANT | Grant Breath Control feat; GrantItem evidence; inspect referenced feat separately. |
| BHPDeqQHqi7ukCUW | Constructed (Poppet) | MOD, STATE | +1 circumstance saves vs death, disease, poison or drained/paralyzed/sickened effects; FlatModifier evidence; living/vitality/void policy separate. |
| BgHrucbZ9TH92RDv | Sunlight Healing | ACTIVITY, CLOCK | 10-min direct sunlight activity; heal ceil(level/2)d8, minimum 1d8; 1-day reuse immunity. Exploration clock and healing, not combat cast. |
| D6AjSg0JOYtn7Coa | Wanderer's Soul | PATCH, STATE | Resurrection ritual primary caster outcome +1 degree; return as samsaran even when reincarnation would change ancestry. |
| DPPFBUk0l9KfRN8h | Iivlar Weaving | SENSE, PATCH | Dim 10-ft light; Sustain extinguishes/reactivates/changes color; RollOption and TokenLight evidence; bind light state and Sustain interaction. |
| DWNRIgt3f92fSTBM | Hydration (Merfolk) | CLOCK, STATE | 24h outside water: -1 status Fortitude; 48h: suffocate until return to water; link Dehydrated effect. |
| E28a45fUC2OkXZXY | Constructed Body | CLOCK, STATE | No food/drink/sleep; daily 2h conscious standby; overdue rest imposes fatigued until standby. |
| Eyuqu6eIaoGCjnMv | Clan Dagger | BUILD, GRANT, GM | Birth equipment grant, structured ChoiceSet/RollOption/GrantItem; selling taboo is social adjudication, not attack mechanic. |
| HYefFkddD9lOhFM8 | Head Gem | GRANT, PATCH, STATE, ACTIVITY, GM | Grant head gem; intact gem substitutes for corpse in resurrection; removal/destruction restrictions and GM exceptions; day ritual regrows it and destroys old remnants. |
| IXyXCMBldrU5G60e | Innate Venom | GRANT, PATCH | Grant Envenom via GrantItem; venom DC=max(class DC,spell DC). Execute referenced action, not parent. |
| ItQDbIiqpb50Zbtm | Awakened Form | STATE, GM | Speech, bipedal form, humanoid two-hand interaction capability; physical limb presentation GM choice. |
| LhgVj9GhPsXGfwAM | Horns (Sarangay) | GRANT | 1d6 piercing horns, shove, brawling unarmed Strike; Strike/ItemAlteration evidence. |
| N0zhJ0whkDJPlftl | Photosynthesis | CLOCK, EXP | Food exemption; 1 week without sunlight starts starvation; substitute alchemical sunlight costs 40 sp. |
| NfkxFWUeG6g41e8w | Claws | GRANT | 1d4 slashing agile finesse unarmed claw; Strike/ItemAlteration evidence. |
| PCLnnWPbiiSzrxEo | Big Sharp Teeth | GRANT | 1d4 piercing finesse unarmed jaws, brawling; Strike evidence. |
| PtvzTm2gjdCKao4I | Prehensile Tail | PATCH | Interact free-hand requirement override with both hands occupied; no fingers/dexterity/check-required actions or holding items. |
| QLSvmOid6gAdzBYi | Cryptomnesia | MOD | +1 circumstance to untrained skill checks; FlatModifier evidence. |
| QyBfftocP1i43Qrp | Empathic Sense | SENSE, MOD, GM | 15-ft imprecise non-mindless presence/emotion sense; +2 circumstance Sense Motive within area (FlatModifier); relationship/touch emotion detail adjudicated. |
| RYrY7o0i6s7KW9io | Automaton Core | STATE | Living eligibility, no typical construct immunities, vitality healing, standard dying at 0 HP rather than destruction. |
| RjWv5oPKZtNQgEiK | Wings (Dragonet) | PATCH | Falling damage immunity, no independent flight grant. |
| S5XriNcxiVvqZEu0 | Robust | BUILD | +2 both encumbered and maximum Bulk limits; two ActiveEffectLike rules. |
| SAbzItAI4uwbdnQk | Basic Undead Benefits | BUILD, SENSE, STATE, MOD, CLOCK, GM | Necril; low-light or upgrade to darkvision; void-healing polarity, undead dying/destruction/recovery restrictions; death-effect immunity limited to death component; +1 circumstance disease/poison defenses; dietary restrictions and 4h quiescence. ActiveEffectLike/FlatModifier/Immunity cover only portions. |
| Sm3tKetM6kddTio3 | Plant Nourishment | CLOCK, EXP | Nutrition depends on body; no ordinary food costs; photosynthetic only: 1 week without sunlight starts starvation; 40 sp replacement. |
| TRw4oBZBFZG96jKO | Magical Strikes | PATCH | All weapon and unarmed Strikes magical; AdjustStrike evidence. |
| UR8qLQdU9UOoZxXB | Draconic Benefactor | BUILD, PATCH, GM | Deferred exemplar choice until required; table binds tradition, movement, breath shape/type/save to consumers; ChoiceSet/RollOption evidence; table isn't a list of attacks granted by feature. |
| VX267tc1uwocRu39 | Mount | PATCH | PC can ride centaur one size smaller instead of usual two. Mount eligibility override, not a new attack. |
| YGk41WV42aTM7CQV | Advanced Undead Benefits | SENSE, MOD, STATE | Darkvision; disease/poison bonus rises to +2; poison resistance floor(level/2); +1 circumstance paralysis/sleep defenses. Sense/FlatModifier/Resistance evidence; avoid stacking old disease/poison bonus. |
| bHUrm79wJCcI7L3A | Sunlight | CLOCK, STATE | Direct sunlight causes slowed 1 immediately; +1 at each end-turn exposure; destruction if all actions lost this way. No shadows/reflection presentation. |
| d5TYEND07kwWRBIq | Aquatic Grace | PATCH | Water-effect save success becomes critical success; AdjustDegreeOfSuccess evidence. |
| dCp517IUFJk8JvQc | Fangs | GRANT | 1d6 piercing finesse unarmed brawling fangs; Strike/ItemAlteration evidence. |
| dkZ8RxdQFJrdxwQo | Revulsion | STATE, PATCH, CLOCK, ACTIVITY | Voluntary approach prohibited within 10 ft of brandished garlic/non-evil religious symbol; brandishing is Interact for 1 round; involuntary entry grants fleeing until action ends outside 10 ft; after round of exposure optional 1-action concentrate Will DC25, success suppresses 1d6 rounds, critical success 1h. Separate granted/inline activities from passive aura-like restriction. |
| dtNsRAhCRfteA1ev | Blunt Snout | PATCH | Inhaled and olfactory threat saves improve one degree; AdjustDegreeOfSuccess evidence. |
| egpiSWBrNBb1Fmig | Draconic Exemplar | BUILD, PATCH, GM | Choose chromatic/metallic exemplar; table maps breath shape/damage/save for dependent feats; ChoiceSet/ActiveEffectLike/ItemAlteration evidence; social resemblance contextual. |
| gZvgt5n5OYO3av2V | Natural Climber | MOD | +2 circumstance Athletics to Climb; FlatModifier evidence. |
| hUpYTsbLcBg4UcVp | Horns (Minotaur) | GRANT | 1d8 piercing brawling unarmed horns; Strike evidence. |
| jS8GamSTl8yMLL4F | Fangs (Nagaji) | GRANT | 1d6 piercing finesse unarmed brawling fangs; Strike evidence. |
| jatezR4bENwhC6GL | Bite | GRANT | 1d6 piercing brawling jaws; Strike evidence. |
| kMgyOI4kBIEtFvhb | Swim | BUILD | Base Swim Speed 30; BaseSpeed evidence, not the Swim action itself. |
| knaVRiZ2QNteat1P | Change Shape | GRANT | Grant referenced Change Shape action; GrantItem evidence. |
| mEDTJi7d1bTEiwUD | Unusual Anatomy | MOD | +1 circumstance saves against disease and poison; FlatModifier evidence. |
| mnhmhOKWLiOD0lev | Constructed | MOD | +1 circumstance saves against disease, poison and radiation; FlatModifier evidence. |
| oCIO7UJqbpTkI62l | Wings | PATCH | Horizontal Leap +5 ft; waive automatic jump failure for absent 10-ft Stride; Long Jump distance up to result+10 ft capped by Speed; no fall damage. |
| oQ5478uONrGAWRgF | Magiphage | BUILD, CLOCK, STATE | Choose consumed magic tradition; changes all surki spells and magical actions to chosen tradition; no food/drink except magic-poor environment. ChoiceSet evidence; bind consumers. |
| oj532l4YXqzedBBn | Animal Attack | BUILD, GRANT | Choose one heritage-appropriate replacement unarmed Strike, brawling; table defines 11 alternatives; ChoiceSet/Strike evidence. Do not grant all alternatives or execute a strike on acquisition. |
| qJD3PJdoSXFrZEwr | Sharp Beak | GRANT | 1d6 piercing finesse unarmed brawling beak; Strike evidence. |
| qKh6MxgE0cwde6mC | Flammable | MOD | Fire weakness one-third level minimum 1; Weakness evidence; preserve source rounding formula. |
| sL1hHxrHdMNIZVAd | Land on Your Feet | PATCH | Half normal fall damage and no landing prone. |
| sW4ObB8wyLPPYvGj | Sharp Teeth | GRANT | 1d4 piercing agile finesse unarmed brawling jaws; Strike evidence. |
| uSAYmU7PO2QoOWhB | Emotionally Unaware | MOD | -1 circumstance Diplomacy, Performance, and Perception to Sense Motive; two FlatModifier rules. |
| vPhPgzpRjYDMT9Kq | Greater Darkvision | SENSE | See through darkness including magical darkness that defeats ordinary darkvision; grayscale in darkness. |
| vt67b8uoNEbskcBv | Hydration | CLOCK, STATE | Submerge within 24h; -1 status Fortitude after 24h; suffocation after 48h until return; share hydration mechanism, retain distinct source ID. |
| wLsDIpW04D85IEGk | Bonded Item | STATE, CLOCK, ACTIVITY | Lost/destroyed bonded object imposes drained 1, removable only by 24h replacement ritual; inventory event and recovery policy. |
| y1EmCv2cEb5hXBwx | Keen Eyes | MOD, PATCH | +2 circumstance Seek hidden/undetected within 30 ft; concealed target flat DC3, hidden DC9; FlatModifier evidence covers Seek, not necessarily targeting change. |

## Conditions (43)

Conditions are reusable state contracts. Application is a primitive invoked by another action. A condition's side effects, action grants, event hooks, and removal policies are not standalone combat actions. An action such as Escape, Retch, Stand, or Seek is independently catalogued. The condition reference must not replay all its text on each turn.

| Source ID suffix | Entry | Routes | Interpreted components and review remainder |
|---|---|---|---|
| 1wQY3JYyhMYeeV2G | Observed | SENSE | Observer-relative visibility baseline; transitions via detection/Stealth. |
| 3uh1r86TzbQvosxv | Doomed | STATE, CLOCK | Death threshold reduced by value; immediate death if threshold zero; clear on death; full-night rest decrements. |
| 4D2KBtexWXa6oUMR | Drained | MOD, STATE, CLOCK | Constitution-based status penalty; HP/max HP reduction level(min1)*value, not damage; night rest reduces value and restores max only. FlatModifier/LoseHitPoints evidence. |
| 6dNUvdb1dhToNDj3 | Broken | STATE, MOD | Object HP threshold; unusable/no bonuses except armor; armor status AC penalty -1/-2/-3 by category; normal item penalties remain; forced break clamps HP to threshold. |
| 6uEgoh53GbXuHpTF | Paralyzed | STATE, PATCH | Off-guard; prohibit actions except Recall Knowledge and mental-only GM-approved actions; no Seek; stationary senses; structured grant and mutation evidence. |
| 9PR9y0bi4JPKnHPR | Deafened | SENSE, MOD, PATCH | No hearing; auditory-only Perception auto critical failure; -2 status mixed sound/initiative Perception; auditory action DC5 flat after spending before effects; auditory immunity. Structured evidence multiple families, notes not execution. |
| 9evPzg9E6muFcoSk | Unnoticed | SENSE, STATE | Observer unaware of presence; implies undetected; eligibility for abilities against unaware creatures. |
| 9qGBRpbX9NEwtAAr | Controlled | STATE, PATCH, GM | Controller dictates actor actions/reactions, including Delay; bind control owner and specific effect costs/limits. |
| AJh5ex99aV6VTggg | Off-Guard | MOD | -2 circumstance AC; global or specified attacker/attack predicate; FlatModifier evidence. |
| AdPVz7rbaVSRxHFg | Fascinated | MOD, PATCH, CLOCK, GM | -2 status Perception/skill; concentrate only related to subject; end on hostile action against bearer or ally; FlatModifier evidence. |
| D5mg6Tc7Jzrj6ro7 | Encumbered | MOD, STATE | Clumsy 1; -10 ft all Speeds minimum 5 ft; FlatModifier/GrantItem evidence. |
| DmAIPqOBomZ7H95W | Concealed | SENSE, PATCH | Observer-relative concealment; DC5 flat when directly targeted; failure means no effect; areas exempt. |
| HL2l2VRSaQHu9lUw | Fatigued | MOD, CLOCK, EXP | -1 status AC/saves; no travel exploration activities; full-night rest clears; FlatModifier evidence. |
| I1ffBVISxLr2gC4u | Unfriendly | EXP, STATE | Observer/character-relative social disposition; reject Request; supernatural effects only can impose on PC. |
| MIRkyAjyBeXivMa7 | Enfeebled | MOD | Status penalty equal to value on Strength-based rolls/DCs including damage; FlatModifier evidence. |
| TBSHQspnbcqxsmjL | Frightened | MOD, CLOCK | Status penalty equal to value all checks/DCs; end-turn decay by 1 unless overridden; FlatModifier evidence; registry lists frightened decay integrated. |
| TkIyaNPgTZFBCCuh | Dazzled | SENSE | If vision is sole precise sense, all creatures/objects concealed from bearer. |
| VRSef5y1LmL2Hkjf | Undetected | SENSE, PATCH | Observer lacks location; target by guessing square, secret DC11 flat and attack; areas exempt; observer off-guard to hidden actor; Seek transition. |
| VcDeM8A5oI6VqhbM | Restrained | STATE, PATCH | Off-guard + immobilized; no attack/manipulate except Escape/Force Open; overrides grabbed; structured grant/mutation evidence, presentation notes insufficient. |
| XgEqL1kFApUbl5Z2 | Blinded | SENSE, MOD, PATCH | No vision; normal terrain difficult; sight-required Perception auto crit fail; -4 status Perception if sole precise sense is vision; visual immunity; overrides dazzled. FlatModifier/Immunity evidence. |
| Yl48xTdMh3aeQYL2 | Wounded | STATE, CLOCK | On losing dying gain/increment wounded; add wounded when acquiring dying; clear via successful Treat Wounds healing or full HP plus 10min rest. |
| dTwPJuKgBQCMxixg | Petrified | STATE, PATCH, CLOCK | Cannot act/sense; object Bulk x2 AC9 Hardness8 current HP preserved, no BT; HP carries back; destruction means death; stasis. |
| dfCMdR4wnpbYNTix | Stunned | STATE, PATCH, CLOCK | Cannot act; value consumes future action grants and decrements by lost count; duration form suppresses actions; overrides slowed, avoid double-counting overlapping loss. |
| e1XGnhKNSQIm5IXg | Stupefied | MOD, PATCH | Value penalty mental attribute rolls/DCs; spell disruption flat DC5+value. FlatModifier and presentation ItemAlteration evidence. |
| eIcWbB5o3pP6OIMe | Immobilized | STATE, PATCH | No move-trait actions; forced removal from physical restraint requires check vs effect DC or appropriate defense. |
| fBnFDH2MTzgFijKf | Unconscious | STATE, MOD, CLOCK, GM | No actions; -4 status AC/Perception/Reflex; blinded/off-guard/prone, drop held items on entry with exceptions; waking depends on HP/dying/damage/heal/Interact/noise/rest and source restrictions. FlatModifier/GrantItem evidence. |
| fesd1n5eVhpCSS18 | Sickened | MOD, PATCH, ACTIVITY | Localized text requires exact pinned locale inspection; FlatModifier and ItemAlteration evidence; route to existing sickened/retch policy, do not mark localization resolved. |
| fuG8dgthlDWfWjIA | Indifferent | EXP, STATE | Default relative social attitude; supernatural-only imposition on PCs. |
| i3OJZU2nk64Df3xm | Clumsy | MOD | Value status penalty Dex-based rolls/DCs including AC/Reflex/ranged and Dex skills; FlatModifier evidence. |
| iU0fEDdBp3rXpTMC | Hidden | SENSE, PATCH | Observer knows square, not precise location; DC11 flat direct targeting, area exempt; observer off-guard to hidden actor; imprecise Seek cannot promote to observed. |
| j91X7x0XSomq8d60 | Prone | MOD, STATE, PATCH | Off-guard, -2 circumstance attack; only Crawl/Stand move; Stand ends; Take Cover gives +4 circumstance ranged AC; climbing/flying fall, swimming immune to prone. FlatModifier/GrantItem evidence. |
| kWc1fhmv9LBiTuei | Grabbed | STATE, PATCH | Off-guard + immobilized; manipulate DC5 flat after spend before effects; GrantItem/ItemAlteration evidence. |
| lDVqvLKA6eF3Df60 | Persistent Damage | STATE, CLOCK | Store typed formula and degree adjustment; roll anew at end of bearer turn; then flat DC15 recovery; success removes. No immediate damage upon application. |
| nlCjDvLMf2EkV2dl | Quickened | STATE, PATCH, CLOCK | One extra action on start turn; union of allowed uses across sources, never multiple actions; no midturn grant. |
| sDPxOjQ9kx2RZE8D | Fleeing | STATE, PATCH, GM | Spend actions escaping source as efficiently as possible; no Delay/Ready; route to actor behavior/validation. |
| ud7gTLwPeklzYSXG | Hostile | EXP, STATE | Relative attitude, seeks harm, need not attack, rejects Request; supernatural-only imposition on PCs. |
| v44P3WUcU1j0115l | Helpful | EXP, STATE, GM | Reasonable Requests unless harmful to goals/welfare; hostile actions worsen attitude at GM discretion; PC restriction. |
| v66R7FdOf11l94im | Friendly | EXP, STATE, GM | Accept simple/safe/low-cost requests; hostile actions worsen attitude at GM discretion; PC restriction. |
| xYTAsEpcJE1Ccni3 | Slowed | STATE, PATCH, CLOCK | Subtract value on action regain; no immediate midturn loss. |
| yZRUzMqrMmfLu0V1 | Dying | STATE, CLOCK | Unconscious; death threshold normally 4; start-turn recovery; damage +1 or +2 critical hit/critical failed save; HP recovery clears; wounded on removal; GrantItem evidence. |
| yblD8fOR1J8rDwEQ | Confused | STATE, PATCH, GM | Off-guard; no allies for bearer, Delay/Ready/reactions blocked; attack/cantrip with random targets or self automatic noncrit; facilitate attacks or waste actions; on attack/spell damage optional DC11 flat recovery. Structured evidence and native confused recovery candidate reuse. |
| zJxUflt9np0q4yML | Invisible | SENSE, STATE | Generally undetected; observed at onset becomes hidden; Seek makes hidden, Sneak restores undetected; observed requires exception. |
| zXZjC8HLaRoLR17U | Cursebound | STATE, CLOCK | Oracle-only valued condition; mystery defines effects; only Refocus removes. Bind mystery-specific rule separately. |

## Consolidated work queues

- Character acquisition: grant/choice ownership, replacement vs additive grants, selection-backed strike/rank/trait data. Treat redundant grant prose as source cross-check, not second action.
- Persistent modifiers: reuse typed stacking, selector/predicate evaluation, derived speed/Bulk, weakness and conditional degree changes. Verify source fields before removing overlapping prose from mechanical backlog.
- Existing action patches: free-hand alternatives, Seek geometry, mount size, jump distance and prerequisites, fall response, targeting DC, spell disruption. Compose into the existing action/condition entry points.
- Shared condition policy: reuse existing native condition registry and lifecycle, consolidate observer-relative conditions and action restrictions, and verify source-specific exceptions without creating duplicate condition engines.
- Exploration/calendar: hydration, nutrition, standby, rest, temporary immunity, replacement rituals, social disposition; separate from combat action translation.
- Explicit inline activities still to review: Sunlight Healing, Revulsion suppression/brandishing, Head Gem regrowth, Bonded Item replacement; Iivlar light uses existing Sustain. No parent combat action.
- Presentation/adjudication: body descriptions, ancestry appearance, clan taboo, GM judgment and emotional nuance retained as reference. Do not infer hidden mechanics.

This batch does not change runtime code, parser status, or verified coverage. A downstream census should consume these explicit judgments rather than invent another heuristic; exact structured equivalence and missing localized text must be checked before a clause is declared redundant. No new primitives are asserted solely on account of this review.
