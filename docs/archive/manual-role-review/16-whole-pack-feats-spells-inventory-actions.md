# Whole-pack parent routing — batch 16: feats, inventory, casting and other gameplay roots

Pinned upstream revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Source JSONL files and exact ranges are recorded in the companion JSON. This is a manually authored set of cohort decisions based on a complete source-type/action-metadata census. It is not an individual semantic translation of every description, and does not assert runtime support.

## Scope: 17,236 additional roots

| Cohort | Records | Source evidence | Parent route |
|---|---:|---|---|
| Feats, remaining | 6,426 | 4,064 passive; 1,652 action; 488 reaction; 222 free | Feature acquisition with optional activation component |
| Equipment | 6,005 | All physical item types; no actionType | Inventory profile and optional item activation(s) |
| Spells | 2,036 | All spell; 174 rituals, 118 long casts, 1,737 short/free/reaction casts, 7 variable multiround | Casting profile, not necessarily combat |
| Actions | 592 | 355 action; 111 reaction; 52 free; 74 passive metadata | Explicit activation or uncosted activity/feature review |
| Adventure-specific actions | 208 | 87 action; 12 reaction; 8 free; 101 passive metadata | Scenario-scoped activity/feature |
| Bestiary effects | 720 | All effects | Applied state profile |
| Bestiary family ability glossary | 487 | 157 action; 26 reaction; 20 free; 284 passive metadata | Reusable creature-family ability template |
| Boons and curses | 247 | 240 passive feats; 7 effects | Patron-granted feature/curse or applied state |
| Kingmaker features | 132 | 98 passive; 15 action; 2 reaction; 17 effects | Separate kingdom/army domain |
| Pathfinder Society boons | 157 | 143 passive; 4 action; 5 reaction; 5 free | Organized-play entitlement and optional activity |
| Hazards | 53 | All hazard | Encounter object with triggered behavior |
| Vehicles | 100 | All vehicle | Vehicle profile with movement/operation |
| Dark Archive | 31 | 20 hazard; 11 NPC | Encounter object / actor |
| Fall of Plaguestone | 24 | 3 hazard; 21 NPC | Encounter object / actor |
| Standalone Adventures | 18 | 1 hazard; 17 NPC | Encounter object / actor |
| **Total** | **17,236** | | |

Together with batch 15 and the previous 1,393 individually reviewed roots, this brings **parent-route census coverage to 22,252 root records**. These are distinct roots, not embedded documents. Do not sum action metadata across spells, item profiles and features as if they represent equally callable combat actions.

## Feat acquisition versus activation

Every feat is acquired/owned before any activated behavior is offered. For all remaining feat roots, the source type was feat and actionType was one of passive/action/reaction/free. The action label identifies a candidate activation branch, not a replacement for the feat's acquisition, level, traits, prerequisites, grants or persistent components. Passive feats may grant a separate action, contain inline actions, or patch an existing one; they are not necessarily inert. Explicit metadata can include exploration activities or reactions whose cost is not always fixed by the parent.

- Familiar Foe (feats:0UzxiSrTfVs0jvBa): +1 circumstance RK checks about undead; crit fail becomes fail. Modifier and degree adjustment, not a new RK action.
- Pact of Fey Glamour (feats:0VsrXyQYdluGRfsY): chosen persistent appearance bound to hospitality obligations; hourly primal innate Illusory Disguise using higher class/spell DC; separate grant and contextual oath; do not discard the oath as mere flavor or turn the feat into a repeated disguise action.
- Statue Form (feats:0WPoejtMjqsahdyW): extends Change Shape target form to object up to Large; +4 status disguise, level if untrained; use higher class/spell DC vs forced movement, cannot attack/cast/move, speech allowed. Form choice and restrictions.
- Army of One (feats:0UhZ3UtSXx9qyoiZ): active nimbus and Mythic Point cost; armament returns to hand, Strike each enemy in bright nimbus, MAP accrues after all Strikes; use grouped Strike composition and delayed MAP advancement.
- Eclectic Obsession (feats:0ihK3qYItmi8eVZs): daily activation gives selected Lore trained for 10 min or until critical failure; temporary training cannot satisfy permanent prerequisites.
- Vengeful Strike (feats:0kkiE74cyHyxdPe6): triggering successful attack within reach while Come and Get Me active; melee Strike against source; triggering critical success permits free action instead. Action budget selected by trigger.
- Define “Report” (feats:0lHhrYVe4VXbdSkh): failed Deception reroll using Diplomacy modifier; success prevents attitude worsening, critical success permits another Deception attempt without consequences. Social check resolution, not a combat attack.

## Physical items: inventory is not a list of actions

The 6,005 items consist of 2,454 equipment, 1,753 consumables, 1,031 weapons, 222 armor, 218 ammunition, 126 shields, 153 treasure, 46 backpacks and 2 kits. Source types are inventory categories. Item descriptions can have several separately activated modes despite missing actionType. A single generic Activate button is insufficient for all item types; activation identity, cost, traits, frequency, prerequisites, resources and outcomes belong to each mode. Wield/wear/affix/invest/load state, slots and rune ownership belong to the inventory parent. Price/quantity/Bulk/rarity/access are not damage or action rules.

- Olfactory Stimulators (equipment:00gDg8WcPv3TKC9N): wearing restores species-appropriate smell precision and scent if typical; companion variant eligibility. No action.
- Perfection's First Step (equipment:00p14e3pfEMBB1Xq): ten-minute manuscript preparation precedes one-action concentrate activation; casts Unbreaking Wave Advance with DC19, then same-item-family immunity until daily preparations. Prep, consumable use, spell cast and immunity are separate components.
- Staff of Summoning (Major) (equipment:027hHaJojFz1qJBG): weapon statistics plus staff spell list, charge expenditure and summon temp HP equal to spell rank. Spell list entries are granted choices, not free spells or multiple independent inventory items.
- Hematite (equipment:02sF1QlxEx6H6zEP): treasure profile, no prose/rules. Absence of activation is expected.
- Rite of Reinforcement Exoskeleton (equipment:0KHgAaDi3tmu32Hq): Conrasu heritage-only armor, cannot remove or wear other armor, +4 item AC/Dex cap+1/check-2/Speed-5/Str+3/comfort; rune support. Character and item eligibility, not an activation.
- Godrending Ammunition (equipment:0PGauxNX76JaaREG): activated ammunition on hit replaces normal damage with save-dependent 10d8 slashing; Fort DC30, -2 circumstance on critical Strike; crit success normal ammunition damage, success half, fail full+sickened1, crit fail double+sickened2; 0 HP death. Preserve ammunition consumption, substitution and save outcome separate from attack damage, not a second unrelated attack.

## Casting profiles and elapsed time

All 2,036 spell roots use type spell; their activation metadata lives in system.time and ritual, not system.actionType. Ritual objects are present on 174 records. The nonritual time distribution is:

- Fixed action cast: 252 one-action, 1,121 two-action, 215 three-action.
- Selectable cost: 6 "1 or 2", 31 "1 to 3", 6 "2 or 3".
- Reactions: 95 lowercase reaction, 1 uppercase Reaction. Normalize spelling without changing trigger.
- Free: 10.
- Multiround variants: 7 literal "2 to 2 rounds".
- Long casts: 64 one minute, 48 ten minutes, 4 one hour, 1 five minutes, 1 thirty minutes.
- Rituals: 174, including two ten-minute rituals. A timed activity is not necessarily a ritual, and a ritual is not simply a long spell-slot cast.

Manual decisions: use a cast profile with the source time, selectable action cost, range, target, area, defense, damage, duration, scaling, overlays, requirements and resource type. Determine access and resource spending from the owning spellcasting entry (cantrip, focus, innate, prepared/spontaneous, item, ritual). A granted spell is not cast merely because it was acquired. Sustaining a spell schedules a separate action and lifecycle event. Long casts use exploration/world time; they must not silently resolve as a one-action combat spell. Retain conditions and consequences attached to the original casting instance and avoid duplicating linked spell-effect state.

All seven multiround profiles were identified:
| ID | Spell |
|---|---|
| spells:8Uzc9WKqRr755S5d | Horizon Thunder Sphere |
| spells:IV76q50T2pZemxAl | Weapon Tide |
| spells:NyxQAazFBdBAqZGX | Elemental Annihilation Wave |
| spells:Y1glh4WNHAlpTwH3 | Psychic Outburst |
| spells:eSEmqOBuywoJ6tYd | Inner Radiance Torrent |
| spells:moTWtlU84IScjnCh | Metallic Meteorite Glyph |
| spells:sbhjhvWaqyXJKvpH | Vampiric Revelry |

The literal timing string is not a fixed two-round duration. These profiles have alternate immediate action counts and extended casts, e.g. Weapon Tide begins with three actions and can continue with two next turn. Preserve source variant-specific targeting, areas and damage; stage the casting rather than immediately resolving the extended effect. Full individual spell variant review remains open.

Additional inspected cases:
- Helpful Reload: reaction to allied eligible ranged Strike, consumes available mundane ammunition from ally's inventory and reloads that weapon; heightened benefit separate.
- Cry of Destruction: same-turn previous damage enables larger die; heightening adds its stated d8 dice, not automatically all d12.
- Champion's Sacrifice: redirect all hit/failed-save effects to caster at original outcome; source bypass rules must be honored, not recalculate as fresh target save.
- Pied Piping: initial and first aura-entry Will saves, target immunity1 day, Sustain grows radius5 once/turn, Dismiss; preserve target-specific immunity and emitter lifecycle.
- Ward Domain: ritual with primary/secondary caster skill checks, one-day elapsed time, durable location-bound protections; not encounter casting.
- Lay on Hands: willing living healing branch, other-target +2 status AC; undead basic Fort vitality damage branch with source AC penalty. Shared target-polarity primitive.

## Mixed action packs: the important counterexample

Do not equate an action document whose actionType is passive with a passive character feature. The source uses passive metadata for genuine activities with elapsed-time costs. Treat Wounds (actions:1kGNdIIhuglAjIp9) requires healer's toolkit, injured living target, ten minutes, Medicine check with proficiency-gated DC options, and one-hour target immunity measured from treatment start. It is callable outside combat, despite passive metadata. Its outcomes and conditional exceptions belong to the existing activity primitive. The 74 such roots in the actions pack and 101 in adventure-specific actions need a separate uncosted-activity-vs-feature review; do not bulk-close them.

- Mutagenic Flashback (actions:00LNVSCbwJ8pszwE): once daily free action choosing a mutagen consumed since preparations; reuse effect for one minute, no consume second item.
- Fling Magic (actions:04VQuQih77pxX06q): held implement, target60, basic Reflex vs class DC, level-scaled dice, chosen damage trait, optional d6 boost instead of d4 with next-turn-end recharge. Shared resource state and outcome composition.
- Dazzle Seeker (actions:0LwQufKtXfRda0BR): reaction to targeting flat check from concealment; roll twice lower on that check only.
- Play the Fool (adventure-specific-actions:02pkkhes1AlItIit): scenario-specific fey card game and suit-dependent skill checks; separate activity context, not generic combat attack.
- Flickering Figure (adventure-specific-actions:0HChyDaXdpXN11q4): daily activation grants concealment permitting Hide, ten minutes; scenario/deity access.
- Family glossary Competitive Taunt: compose Demoralize; on success target off-guard through its next turn end, +2 circumstance damage for combatant against that target; preserve template DC and caller identity.
- Family glossary Empty Save for Dust: passive contact event, living target Reflex save, source template has blank DC, must bind consuming creature's DC. No fake zero DC.
- Family glossary Mythic Power: passive three-point pool, actions spend it; not an activation by itself.

## Campaign-domain and state cohorts

Bestiary effects: child state profiles, not independent monster actions. Drain Blood grants rolled 4d4 temporary HP; Triumphant Roar scales HP per Demoralize success (4, crit8); Alchemical Strike binds loaded bomb damage type to fist extra1d6 and ten successful hits. Separate one-shot, modifier, and hit-budget components.

Boons/curses: conditional divine entitlement or owned effect. Hei Feng's major boon suppresses weather penalties and visibility effects; Besmara's moderate curse imposes sickened2 while sea visible/on boat and prevents reduction until source condition ends. These are environmental predicates, not standalone actions.

Kingmaker: army-war actions, kingdom activities, tactics, feats, progression and effects use a distinct actor/domain and clock. Passive kingdom activity metadata does not imply no activity. Ruin Resistance adds2 to selected threshold at5 and every3 levels and resets selected penalty. Defensive Stance is an army maneuver, not a creature Raise a Shield. Keep army/kingdom stats and action economy separate from PC combat.

Pathfinder Society boons: campaign entitlement, AcP costs, limited-use boxes and scenario boundaries. Seasoned Diplomat applies at start of adventure and changes training for that adventure; Naturalist choice is an accessible common item at level or below with a crafting benefit. These are optional organized-play rules, not default campaign grants.

Hazard/vehicle/NPC roots: profiles with owned embedded actions, attacks, spellcasting entries and state. A hazard itself is not its trigger. Detection, initiative, disable/reset/routine, damage/Hardness and triggered activities belong to the hazard instance. Vehicle crew/control, dimensions, movement and collision are domain-specific; do not treat vehicle speed as a PC buff. Embedded IDs must preserve parent scope. Imported statblocks can already contain bonuses; do not apply imported modifiers twice. The separately reviewed embedded abilities will need their own per-component interpretation.

## Completion and restrictions

All source-type/action-time histograms were counted from the pinned JSONL records; route decisions and examples were authored manually. The JSON is static review data, not an automated semantic translator. The 17,236-record parent census is not 17,236 full prose translations. Source metadata is insufficient to close unresolved rule clauses. In particular, passive action documents, campaign activity metadata, equipment activation modes, and multiround spell profiles remain component-review targets. No runtime changes, verified execution, or reduction to the compiler's unresolved metric is claimed.
