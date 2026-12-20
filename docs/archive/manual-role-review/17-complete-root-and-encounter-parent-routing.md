# Whole-pack parent routing — batch 17: complete root census and encounter-owned source inventory

Pinned Foundry revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. This document gives manually authored root/child routing decisions over exact source-type inventories. The five sibling JSON files contain measured metadata, not a semantic translator. No individual clause completion is claimed.

## Coverage

The remaining 73 source files across 63 encounter packs contain 7,725 previously unrouted roots:

| Root type | New roots | Mechanical parent |
|---|---:|---|
| npc | 6,521 | Actor/statblock |
| hazard | 1,187 | Hazard encounter object |
| character | 14 | Built character/profile |
| vehicle | 3 | Vehicle profile |
| Total | 7,725 | |

The 14 character roots occur in Kingmaker, and the three vehicle roots occur in Myth-Speaker, The Dead God's Hand, and Vaultlines. Do not assign every bestiary pack record the NPC role solely because of pack name. Exact source type is authoritative for this parent-role decision.

All 78 encounter files, including five previously root-routed files, were retrieved for embedded metadata. They contain 7,951 encounter roots and 93,647 immediate embedded items, with zero additional nested items and zero mismatching immediate parent IDs in the census. The count of embedded items reconciles exactly with the manifest's 123,624 total documents less 29,977 root documents.

The root parent-role census is now complete for the pinned archive:
- Prior individually reviewed roots: 1,393.
- Batch 15: 3,623 new roots.
- Batch 16: 17,236 new roots.
- Batch 17: 7,725 new roots.
- Total: 29,977 distinct root records.

The number of individually interpreted records does not become 29,977. All metadata-based cohorts require detailed component interpretation and verification, and sample-level semantic notes are not a complete translation of their cohorts.

## Encounter root decisions

**NPC**: a creature instance/profile, with attributes, level, HP, armor class, saves, perception, skills, speed, senses, immunities/resistances/weaknesses, resources and owned children. The root is not an action. Imported values may already include modifiers; preserve stat provenance and avoid applying them twice. Reuse existing actor/turn systems. Child attacks, spell entries and abilities belong to the actor and may depend on its specific values, variant, traits and state.

**Hazard**: a physical/environmental encounter object with detection, disable, defenses, trigger(s), routine, reset and damage/Hardness where relevant. A trap can be simple and reactive, or complex and initiative-driven. Its embedded passive documents may be afflictions, ongoing effects or routines. Preserve trigger conditions and disabled/destroyed state; do not model the hazard root as an attack button. Source fields such as details.description, routine, reset and disable must be read, not ignored because the actor lacks system.description.value.

**Character**: a built character rather than a monster statblock. Own ancestry/heritage/class/background/deity, skill proficiency, feats, spells, inventory and resources. Preserve selected options and already-applied stats. Do not automatically install default grants a second time from its build profile. Distinguish prebuilt character snapshot from editable character progression.

**Vehicle**: a vehicle with dimensions, speed, defenses, crew/piloting requirements, passengers, collision, operation and owned actions. Its controls use the vehicle's role and action requirements; do not expose every operating action to a random PC. Vehicle root movement and crew activities are different objects.

## Embedded census and interpretation obligations

The table covers all 93,647 immediate embedded records from the pinned archive. Counts are source types and action metadata, not completed semantic work.

| Embedded type / metadata | Count | Manual routing decision |
|---|---:|---|
| spell | 31,252 | CAST_INSTANCE: owned spell definition and casting-entry membership |
| action/passive | 17,308 | UNCosted_ABILITY: modifier/state/event/uncosted-activity review |
| melee | 13,375 | STRIKE_PROFILE: reusable attack roll, damage and traits |
| action/action | 11,249 | COSTED_ABILITY: action composition candidate |
| action/reaction | 4,555 | REACTION_ABILITY: trigger, requirements, cost, effect |
| weapon | 3,925 | ITEM_PROFILE: inventory weapon, not duplicate attack |
| spellcastingEntry | 3,534 | CASTING_ENTRY: tradition, mode, DC, slot/use resource and spell ownership |
| lore | 1,871 | SKILL_PROFILE: actor-specific proficiency/modifier |
| equipment | 1,822 | ITEM_PROFILE |
| armor | 1,476 | ITEM_PROFILE |
| action/free | 912 | FREE_ABILITY: trigger/requirement and frequency |
| consumable | 783 | ITEM_PROFILE |
| ammo | 716 | ITEM_PROFILE |
| feat/passive | 217 | FEATURE_PROFILE: acquisition and component obligations |
| shield | 184 | ITEM_PROFILE |
| treasure | 173 | ITEM_PROFILE |
| condition | 77 | CONDITION_INSTANCE: applied state |
| backpack | 67 | ITEM_PROFILE |
| effect | 66 | EFFECT_INSTANCE: owned, timed state |
| ancestry | 14 | BUILD_PROFILE |
| background | 14 | BUILD_PROFILE |
| class | 14 | BUILD_PROFILE |
| heritage | 14 | BUILD_PROFILE |
| feat/action | 13 | FEATURE_PROFILE with costed activation |
| feat/reaction | 8 | FEATURE_PROFILE with reaction activation |
| feat/free | 4 | FEATURE_PROFILE with free activation |
| deity | 4 | PATRON_PROFILE |
| **Total** | **93,647** | |

### Important non-duplication boundaries

1. A melee record can describe a ranged or melee Strike profile; the type name alone does not prove range. Use the actual traits, range, attack bonus, damage instances, reach and source context. Do not count every attack as an independent handwritten action implementation.
2. A weapon in inventory and a matching statblock melee attack may be two representations of the same underlying equipment and attack. Preserve both source IDs and ownership; validate their relationship rather than generating two attack choices or double-applying runes/stat modifiers. Natural attacks may lack inventory weapons.
3. An embedded spell belongs to a particular casting entry and may have rank, uses, signature, prepared-slot or innate overrides. Resolve source compendium references without discarding actor-specific modifications. A named spell existing in 100 actors is 100 owned spell instances, not 100 distinct spell implementations. Do not merge distinct source variants solely by name.
4. Passive action metadata does not prove a feature is purely declarative. Creature auras, reactive automatic abilities, contact effects, regeneration, condition gates, constant spells and uncosted activities are examples requiring event/clock/state primitives.
5. Explicit action, free and reaction metadata is a candidate activation role. Some free actions have triggers, some action prose permits alternate costs; inspect source mechanics before declaring runtime support.
6. The actor/item parent IDs match structurally, but that does not verify grant dependencies, spellcasting location references, sourceIdReference, linked weapons, target selectors, DC bindings or runtime ownership.

## Representative manually inspected actor examples

Yamaraj (pathfinder-monster-core:00uNOPsU5VognIcB) has embedded Call Spirit spell, Lifesense 240 feet, Frightful Presence, Lightning Drinker and Jaws. The spell is a casting-entry member, Lifesense is a sensory capability, Frightful Presence/Lightning Drinker require source event/trait interpretation, and Jaws is an attack profile. These should not be five competing standalone actions.

Akhana (pathfinder-monster-core:085JMzkQqhNEWWWL) includes Fist, Grab, Void Warp, Envisioning and Sprout Life. Fist is a Strike profile; Grab is a linked maneuver activity with creature-specific prerequisites; Void Warp is a cast instance; Envisioning has passive metadata requiring component review; Sprout Life has explicit action metadata. The exact event and targeting semantics remain in the source until individually interpreted.

Awakened Tree (pathfinder-monster-core:0Dsy2I3mu86Czjm0) includes Branch and Root attack profiles. The actor's stats, resistances and weaknesses are independent of those two attack choices.

Tor Linnorm (pathfinder-monster-core:0H54u83vZ1w3xHcD) includes Jaws, Improved Grab (free metadata), Reactive Strike (Tail Only), Slashing Claws and Constant Spells (passive metadata). The reactive Strike must retain its tail restriction; improved maneuvers reuse general maneuver composition; constant spells should not require repeated ordinary casts. Full prose review remains necessary.

Web Lurker Deadfall (hazards:0dg9YrjsDi6Ap3jF) is a tripwire/boulder hazard with an owned Deadfall reaction; the square-area target selection belongs to the triggered effect. Sportlebore (hazards:1egK7HFAFdHxMS9N) contains a Mimic Food reaction and a passive infestation document, so root hazard, trigger and ongoing affliction are distinct. Fireball Rune contains a triggered Fireball ability rather than an automatically acquired PC spell slot.

## Status and next work

The root census is complete for the pinned archive. Embedded type/activation metadata is fully inventoried, not semantically translated. The parent/child routing decisions and numerical evidence are intended to split the backlog into unique rule definitions, instance bindings, passive components, actual actions and uncosted activities, rather than inflating the direct-action translation queue. No parser/compiler/runtime was changed, no tests were run against the game, and no claim is made that any additional source rule is executable or that the original unresolved count changed. Resolve the detailed component backlog by mechanical family and source-specific variant, preserving all source rules.
