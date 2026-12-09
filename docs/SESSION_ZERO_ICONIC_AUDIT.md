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
