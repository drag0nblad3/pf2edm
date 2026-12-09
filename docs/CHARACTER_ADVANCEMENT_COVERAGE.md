# Character advancement coverage — all published classes

Generated inventory from the pinned character source facts at revision `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`. Scope is levels 2–20 (19 transitions per class); creation at level 1 is a separate obligation. **This is an acquisition census, not an execution or verification claim.** Direct parent records can be recorded by the explicit draft path, but their mechanics, choices outside ChoiceSet, and effects still require verification. Conditional features, resource budgets, subclass state, and independent feat grants must also settle before claiming any level is complete.

| Class | Direct parents | ChoiceSet parents | GrantItem parents | Direct proficiency parents | Explicit spell advancement |
|---|---:|---:|---:|---:|---|
| Alchemist | 17 | 0 | 4 | 10 | Focus/innate/archetype if owned; pending |
| Animist | 12 | 0 | 0 | 8 | Apparition preparation pending |
| Barbarian | 16 | 0 | 0 | 11 | Focus/innate/archetype if owned; pending |
| Bard | 13 | 0 | 0 | 10 | Repertoire/signatures pending |
| Champion | 17 | 1 | 1 | 11 | Focus/innate/archetype if owned; pending |
| Cleric | 11 | 0 | 5 | 4 | 2–3 only; full-list prepared |
| Commander | 14 | 3 | 3 | 11 | Focus/innate/archetype if owned; pending |
| Druid | 11 | 0 | 0 | 9 | 2–3 only; full-list prepared |
| Exemplar | 17 | 3 | 3 | 12 | Focus/innate/archetype if owned; pending |
| Fighter | 14 | 2 | 0 | 9 | Focus/innate/archetype if owned; pending |
| Guardian | 14 | 0 | 1 | 11 | Focus/innate/archetype if owned; pending |
| Gunslinger | 15 | 0 | 2 | 11 | Focus/innate/archetype if owned; pending |
| Inventor | 21 | 3 | 2 | 10 | Focus/innate/archetype if owned; pending |
| Investigator | 17 | 0 | 0 | 12 | Focus/innate/archetype if owned; pending |
| Kineticist | 20 | 4 | 5 | 11 | Focus/innate/archetype if owned; pending |
| Magus | 14 | 0 | 1 | 10 | Bounded spellbook pending |
| Monk | 16 | 3 | 0 | 6 | Focus/innate/archetype if owned; pending |
| Necromancer | 13 | 0 | 1 | 10 | Class casting pending |
| Oracle | 16 | 0 | 0 | 10 | Repertoire/signatures pending |
| Psychic | 14 | 0 | 0 | 10 | Repertoire/signatures pending |
| Ranger | 18 | 0 | 1 | 12 | Focus/innate/archetype if owned; pending |
| Rogue | 17 | 0 | 2 | 12 | Focus/innate/archetype if owned; pending |
| Runesmith | 14 | 0 | 1 | 10 | Focus/innate/archetype if owned; pending |
| Sorcerer | 12 | 0 | 0 | 9 | Repertoire/signatures pending |
| Summoner | 19 | 0 | 0 | 8 | Bounded repertoire pending |
| Swashbuckler | 19 | 0 | 1 | 11 | Focus/innate/archetype if owned; pending |
| Thaumaturge | 20 | 5 | 6 | 11 | Focus/innate/archetype if owned; pending |
| Witch | 11 | 0 | 0 | 9 | Familiar spellbook pending |
| Wizard | 11 | 0 | 0 | 9 | Spellbook/curriculum pending |

## Source obligations requiring a dedicated settlement path

- **Alchemist** — 5 Field Discovery; 11 Advanced Vials; 13 (Choice) Greater Field Discovery; 17 Abundant Vials.
- **Champion** — 3 Blessing of the Devoted.
- **Cleric** — 3 Second Doctrine; 7 Third Doctrine; 11 Fourth Doctrine; 15 Fifth Doctrine; 19 Final Doctrine.
- **Commander** — 7 Expert Tactician; 15 Master Tactician; 19 Legendary Tactician.
- **Exemplar** — 3 Root Epithet; 7 Dominion Epithet; 15 Sovereignty Epithet.
- **Fighter** — 5 Fighter Weapon Mastery; 13 Weapon Legend.
- **Guardian** — 3 Tough To Kill.
- **Gunslinger** — 9 Advanced Deed; 15 Greater Deed.
- **Inventor** — 7 Breakthrough Innovation; 9 Offensive Boost; 15 Revolutionary Innovation.
- **Kineticist** — 3 Extract Element; 5 Gate's Threshold; 9 Second Gate's Threshold; 13 Third Gate's Threshold; 17 Fourth Gate's Threshold.
- **Magus** — 19 Double Spellstrike.
- **Monk** — 7 Path to Perfection; 11 Second Path to Perfection; 15 Third Path to Perfection.
- **Necromancer** — 3 Inevitable Return.
- **Ranger** — 17 Masterful Hunter.
- **Rogue** — 9 Debilitating Strikes; 19 Master Strike.
- **Runesmith** — 2 Runic Crafter.
- **Swashbuckler** — 3 Opportune Riposte.
- **Thaumaturge** — 5 Second Implement; 7 Implement Adept; 9 Intensify Vulnerability; 11 Second Adept; 15 Third Implement; 17 Implement Paragon.

## Integration work

- Source-derived proficiency floors now cover every published class and level. Explicit save and Perception progression uses these floors; weapon, armor, class DC, spell ranks, conditional rank changes and old-save rank baselines still require a consistent projection and tests. Fighter weapon-group choices at 5 and 13 and all-group rank growth at 19 are implemented in the draft path, pending verification.
- Cleric's literal subclass GrantItem mappings are compiled for both doctrines. Early prepared full-list Cleric/Druid advancement preserves spent slots and leaves new slots empty. Higher levels and other spellcasting modes remain unverified.
- Parent records with neither ChoiceSet nor GrantItem are eligible for staged identity acquisition, not proof of mechanical implementation. Class-specific resources, focus spells, feats and prose obligations are still required.
- Next: generic source-backed weapon/armor/class DC projection; literal GrantItem targets including action and feat packs; finite choice validation, including Monk and nested subclass selections; spells; UI and campaign authorization. Add a real settlement test for each supported transition, rather than class labels alone.
- Do not use this inventory to promote campaign automation census entries. Keep unresolved feature obligations fail-closed in the explicit transaction. No automatic rune progression.

### Literal class action grants

Source-derived unconditional GrantItem references now cover seven post-creation parent edges: Magus Double Spellstrike; Rogue Debilitating Strikes and Master Strike; Kineticist Extract Element; Swashbuckler Opportune Riposte; Necromancer Inevitable Return; Thaumaturge Intensify Vulnerability. These acquire exact action records with source-defined action cost and traits; execution remains independently verified. Conditional Gunslinger deeds and Ranger edge-specific grants, feat grants with extra formula/retraining obligations, and dynamic choice references remain outside this slice.
