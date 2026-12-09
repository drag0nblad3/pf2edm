# Session 0 / iconic level-one audit

User direction: new Starstone playthroughs begin at level 1; a short Absalom and Society orientation teaches ordinary exploration, dialogue, combat, and recovery. "I know my way around" goes to the same debrief with no route XP. The next authored chapter is level 2, independent of tutorial XP. Existing playthroughs without Session 0 must not acquire it retroactively.

## Source
Paizo Remastered pregenerated character sheets (Player Core 2023 and Player Core 2 2024):
- https://paizo.com/pathfinder/2e/freeresources
- Level-one sheet mirror inspected: https://riversidegames.us/roleplay/docs/Pathfinder/Level1Pregens-Remaster/

The thirteen published iconics were compared with page 1 of their individual sheets. Talia is an original campaign summoner, not a published iconic. Her level-one profile is a campaign adaptation. The old level-two authored data remains accessible through an explicit factory argument for compatibility and source comparison; do not use it to start Session 0.

| Hero | HP | AC | Perception | F/R/W | Major correction |
| --- | ---: | ---: | ---: | --- | --- |
| Valeros | 20 | 18 | 5 | 7/7/3 | Skilled Human, mundane longsword, wooden shield and boss, Double Slice and Reactive Shield |
| Kyra | 16 | 16 | 7 | 3/4/9 | Cloistered cleric, chain shirt, no shield, healing font and Fire Ray |
| Ezren | 16 | 15 | 4 | 5/5/6 | Skilled Human merchant, Unified Magical Theory, Experimental Spellshaping |
| Merisiel | 15 | 18 | 7 | 4/9/7 | Whisper elf criminal, Trap Finder and low-light vision |
| Harsk | 22 | 18 | 7 | 7/8/5 | Strong-blooded dwarf, Monster Hunter, no animal companion |
| Amiri | 22 | 18 | 5 | 7/5/5 | Hunter, giant weapon clumsy penalty not included in printed baseline |
| Seelah | 20 | 17 | 3 | 7/4/5 | Skilled Human, scale mail, Nimble Reprisal |
| Lem | 15 | 17 | 6 | 4/6/6 | Gutsy halfling, padded armor, maestro repertoire |
| Lini | 18 | 16 | 7 | 5/5/9 | Sensate gnome herbalist, buckler and Droogami |
| Seoni | 15 | 15 | 4 | 4/5/6 | Skilled Human, revised spell repertoire |
| Sajan | 19 | 19 | 5 | 6/9/7 | Tiger Stance, temple sword and darts |
| Fumbus | 15 | 17 | 3 | 6/8/3 | Pathfinder Hopeful, Goblin Weapon Familiarity, leather armor |
| Feiya | 15 | 15 | 5 | 4/5/7 | The Resentment patron, occult preparation, Daji |

## Remaining fidelity and integration gates
- Source sheet review is not runtime verification. Verify exact spell preparations and book/repertoire distinctions, selected feat parameters, granted class features, coin/bulk details, gear quantities and ammunition, source IDs, alchemical formulas, companion/familiar source stats, and native execution of each owned feature.
- Unsupported supply catalog matches must remain explicit inventory, never invent a consumable implementation.
- Class default quick creation uses existing draft and review path. Check all supported classes for required subclass, feat, skill and spell choices; no claim of complete legal defaults until verified.
- Reconcile milestone PR #453 (including old saves without Session 0) and explicit advancement PRs #460/#464; level choice UI still needs all three methods and per-character transactional authorization. Do not silently auto-select at session launch.
- Run campaign and iconic regression suites, full typecheck/build, and update the campaign census to include Session 0 and new level-one party ownership. No local checkout available; CI is required.


## Session 0 content and boundaries briefing

Reviewed the authored narrative node modules for Sessions 1–26 and encounter modules (including early split encounter parts) on this branch. This is a spoiler-light qualitative content scan, not a full visual-asset or imported monster/spell-description audit. Examples below are developer-facing and should not be surfaced as plot spoilers in the briefing.

| Disclosure | Authored evidence |
| --- | --- |
| Armed violence, death, prisoners, threats to civilians and children | S1 Puddles pier child evacuation, prisoner decisions; S4 refugees and displaced wildlife; S23 civilian evacuation ahead of S24 siege. |
| Debt coercion, blackmail, forced labor/slavery references | S2 Milo Fenwick letter: his brother's purchased debt and threatened removal aboard a Chelish galley; S3 debt-broker investigation. Slavery is mentioned as setting history/context, not asserted as a separate campaign encounter. |
| Dangerous wildlife and swarms, disease, poison, being swallowed | S3 bilge-rat swarm and Putrid Plague; S6 venom and predator encounters; S7 and S13 large aquatic predators; S8 plague-struck dockhands. |
| Firearms, industrial hazards and explosions | S9–12 Alkenstar foundries, rail and Mana Wastes encounters. |
| Undead, tombs, fiends, soul imprisonment, frightening supernatural imagery | S8 contract devils; S9 sulfur zombies and demons; S14 Wati undead choir and soul-binding censer; S21 and S24 fiends. |
| Manipulation of minds, memories and bodies | S9 mutated chimera; S14 pharaoh compulsion; S17 memory pearls; S18 frozen memory echoes; S19 telepathic intrusion and S20 psychic relays. |
| Water, drowning risk, confinement, natural disasters and mass danger | S6–8 tidal caves and submerged ruins; S17–20 storms, flooded structures, abyssal pressure; S21–26 siege, planar faults and threat to Absalom. |

No explicit sexual violence or deliberate self-harm scene was identified in this authored-text scan. That is not an exhaustive guarantee about future content, imported creature text or artwork.

Implementation: Valsin's opening turn contains the warnings before either orientation or tutorial skip; an optional no-roll discussion returns to the same choice. The introductory narration explains lines, veils, private discussion and the ability to stop or revise boundaries. No reasons or personal preferences are stored, and no response implies agreement or affects rewards or progression. This is a conversation aid, not an implemented content filter or alternate-scene system. Both routes preserve their existing level milestone and XP semantics. Regression assertions check warning placement, discussion return, absence of flags/skill gates, and the zero-XP tutorial bypass. Execution remains unverified until CI/local tests run.
