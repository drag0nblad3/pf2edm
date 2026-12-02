# Ancestry audit — first pass

Reference: [Foundry PF2e ancestry packs](https://github.com/foundryvtt/pf2e/tree/master/packs/pf2e/ancestries), [heritage packs](https://github.com/foundryvtt/pf2e/tree/master/packs/pf2e/heritages), and Player Core / Player Core 2.

## Corrected
- Separate ancestry identity and heritage from incidental words in feature names; mixed-heritage feat access uses exact traits, not substring matching.
- Builder and Pathbuilder share a vision resolver; conditional sight upgrades preserve already-stronger vision.
- Starting language names for the existing builder ancestries come from the upstream ancestry records; additional Intelligence-based language choices remain unimplemented.
- Duplicate/fixed ancestry free boost selections cannot grant extra modifiers; completion blocks invalid ancestry boosts or known ineligible ancestry feats.
- Ancestry feats keep their category and source level; this is not a full feat-slot validator.

## Outstanding (not automated yet)
- Replace the ten-entry hard-coded builder catalog with generated ancestry/heritage data through the existing Foundry snapshot/refresh pipeline; retain publication, traits, rarity, languages, speeds, size, rules and choice data.
- Distinguish legacy and remastered heritage entries, enable all eligible versatile heritages, and support campaign access/rarity rules.
- Add level 1/5/9/13/17 ancestry feat slots, heritage bonus feat and skill choices, lineage constraints, adopted ancestry choice, and prerequisite chronology.
- Implement heritage-granted attacks, resistance, skill rank upgrades, innate spells, sense types, movement modes, recovery/Diehard, and remaining conditional features. Do not label notes as executable effects.
- Audit imported builds and existing saves without retroactively changing player selections. Expand the shared vision table and verified vision-granting feat list for non-core content.
- Regression fixtures for all core ancestry/heritage combinations and supported tactical effects.

Run `bun tests/ancestry-rules.test.ts` for focused checks.

## Batch 2: source snapshot and importer

Committed bootstrap data: 10 ORC ancestries and 19 selected ORC heritages (7 versatile). Full ORC pack import is wired to `npm run ancestry:generate` and the explicit workflow; it has not yet been run against a full checkout. The builder uses source base statistics, starting languages, unconditional/known conditional vision, numeric ancestry HP overrides, rarity and reference text. All other raw rule elements, choices, special abilities, UUID links and publication fields are retained for later implementation, not treated as automated. Legacy hard-coded choices remain while the snapshot is incomplete; legacy licensing and unusual ancestry restrictions require review. Full ORC import enables additional options with a supported boost schema and native heritage; mechanical completeness remains a separate audit.

## Batch 3: heritage mechanics and feat progression

Ancestry feat picks fill level 1/5/9/13/17 slots in selection order, reject known wrong-ancestry, duplicate, over-level and late-lineage picks, and block incomplete native creation. Heritage choice UI supports Versatile Human's level-1 general feat and Skilled Human's selected skill (expert at 5). Battle-Ready Orc grants Intimidation and Intimidating Glare; Hold-Scarred Orc and Nine Lives Catfolk grant Diehard. Combat damage and recovery use Diehard's death threshold and Nine Lives' fixed recovery DC, with Toughness adjustment. Razortooth Goblin, Clawed Catfolk, Cactus Leshy and Strongjaw Kobold get natural strikes without inheriting held weapon runes. Remaining caveats: complex feat prerequisite chronology, repeatable choices, skill collisions, Handwraps and exact class-specific unarmed proficiency progression require further audit. Imported characters retain their original selections; recovery uses existing feats/heritage where available. Source bootstrap remains partial. Tests added, execution pending CI.

## Batch 4: defenses and innate cantrips

Added twelve pinned ORC heritage records (41 total entries: 10 ancestries and 31 heritages). Corrected Remaster Dragonscaled Kobold HP (10, not elemental resistance) and Spellhorn naming. Damage-type resistance reads only known unconditional numerical or exact half-level source rules; applies to native and imported PCs at encounter initialization. Charhide Goblin recovers from persistent fire at DC 10. Gutsy Halfling and Dragonblood degree upgrades use explicit fear/emotion metadata when present in the spell-save path; not all enemy ability/save paths expose this information. Battle-Ready Orc's Intimidating Glare now suppresses the Demoralize language penalty. Seer Elf, Liminal Catfolk, Fey-Touched Gnome, Wellspring Gnome and Spellhorn Kobold get distinct at-will Charisma-based innate cantrip casting; choices are validated against common tradition cantrips. Existing Pathbuilder caster profiles remain untouched, and same-name cantrips from separate casters remain selectable. Not yet automated: Dhampir void healing, poison affliction stages, environmental effects, Rock Dwarf forced movement, Dragonscaled conditional saves, choice-dependent resistances, innate ranked-spell uses, Fey-Touched meditation and Wellspring conversion of other ancestry spells. No full build/test execution confirmed.

## Batch 5: physical and sensory heritage effects

Snapshot: 53 entries (10 ancestries, 43 heritages); twelve further ORC records, including the previously hardcoded Nine Lives and Strongjaw. Leaf Leshy falling immunity, Unbreakable Goblin half fall damage, Rock Dwarf forced displacement and maneuver DCs, Vine Leshy climb success upgrade, and Rainfall Orc climb modifier wired into existing board paths. Whisper Elf's reduced visibility flat-check DCs and Seek bonus are applied unless hearing is disabled; Sensate Gnome's conditional Seek bonus and scent range are preserved. Seek distinguishes hidden/undetected and observer scope; the engine still lacks full sensing modalities, wind/scent obstructions and area search selection. Aquatic Elf and Seaweed Leshy swim speeds are retained as alternate movement metadata; Seaweed Leshy land penalty applies to native builds only (imports already include Speed). Actual swimming, oxygen and underwater rest remain manual. Dhampir and Skeleton void-healing flag prevents void damage; Heal against a void-healing PC uses vitality damage with basic Fortitude, Harm can heal eligible allied PCs, and explicitly vitality healing is blocked. General spell target semantics, full 3-action Harm, consumables with vitality, persistent combat resume migration and all other undead benefits still require review. No enemy data changed. Regression tests added; no full run confirmed.

## Batch 6: first-level ancestry feats

Eight ancestry Lore feats grant their two skills and scaling Additional Lore (3/7/15), with replacement skill picks for collisions. Natural Ambition, General Training, Otherworldly Magic and First World Magic have dedicated bonus choices. Nimble Elf, Dwarven Doughtiness, Unburdened Iron (encumbrance only), Forlorn, Sure Feet (Climb), Tusks, Saber Teeth, Seedpod, Iron Fists, Elven/Catfolk Weapon Familiarity (critical specialization only) wired. Fist baseline corrected and available to every native builder character. Remaining: exact historical prerequisite reconstruction, repeated General Training, Seedpod critical speed penalty, armor speed penalties, weapon category ranks, full reaction feats. Added regression tests; execution pending.

### Batch 6 continued: innate frequencies and weapon familiarity

Ranked innate spells now have independent daily-use pools, with explicit at-will support and once-daily fallback for old data. Casting consumes the selected innate spell only; rest resets uses and session reload preserves them. Imported Pathbuilder duplicate spells and unambiguous single-spell rank pools inform use counts; ambiguous mixed-rank pools need GM review. Leveling no longer grants class spell slots or curated spells to innate casters. Otherworldly Acumen supported for the verified Otherworldly Magic path. Critical specialization at level 5 extended to Dwarven, Orc, Goblin, Halfling, Gnome and Kobold weapon familiarity; category proficiency still needs separate integration. Tests added, execution pending.

### Batch 6 continued: Adopted Ancestry and Ancestral Paragon

Native builder supports common-ancestry adoption with explicit per-feat GM approval, no lineage access, no biological traits, and acquisition-level gating (level 1 through an eligible grant, otherwise level 3). Browser reads the adopted ancestry from the feat's extra field, including compatible imported characters. Ancestral Paragon adds a level-3 slot restricted to level-1 non-lineage feats. Current name-based builder does not model every legal later general-feat acquisition, rare ancestry access, repeated feats or variant-rule paragon schedules. Regression tests added; no run confirmed.

## Batch 7: limited ancestry reactions

Orc Ferocity, Halfling Luck and Cat's Luck use explicit per-combat player opt-in, a normal reaction and persistent once-daily use records; resting refreshes the daily pool. Ferocity checks HP after resistance/temp HP, avoids immediately lethal cases, keeps 1 HP and adds Wounded without initiative shift. Luck uses the second roll for Halfling Luck, better roll for Cat's Luck, and only a Reflex save for Cat's Luck. Public tactical skill, movement, medicine, spell and enemy ability saves use the reroll helper; secret checks, additional healing/crit-specialization saves, full reactive decision menus, advanced reaction-feat upgrades and exploration remain manual. Corrected Frightened decay because generic condition merge kept the larger existing value. Enemy ability data unchanged; only player save handling adjusted. Tests added; not yet run.

### Batch 7 continued: damage and Speed

Source verification corrected both Luck feats to triggered free actions, not reactions. Burn It! uses rank/item-level bonuses for single-type fire damage and +1 on supported persistent fire formulas; no stacking with an existing status bonus. Mixed-damage formulas and unknown alchemical item levels remain limited (minimum guaranteed bonus). Seedpod crit imposes -10-foot circumstance Speed until the attacker's next turn and suppresses ordinary crit specialization, including compatible imported Strikes. All persistent damage types now tick and recover separately. Unburdened Iron reduces one of the modeled Speed penalties by 5 feet. Tests committed, no successful run confirmed.

### Batch 7 continued: Scuttle and language choices

Goblin Scuttle now offers a separate reaction dialog with an adjacent direction grid after a PC ally completes a normal move. Valid Step destinations use ordinary reachability; acceptance consumes the reaction, but no action; declining is free. Mounted, prone, stunned and incapacitated users are excluded. Chained reactions, other special movement entry points, and hazardous/downward Steps remain manual. Source starting languages now include fixed languages plus additional choices from positive Intelligence and the ancestry's extra count (Human gets one even with no Intelligence bonus). Other languages require explicit GM approval in the builder. Duplicate/automatic languages cannot consume multiple slots; imports retain their existing language list. Broader multilingual feats and post-level-up language choices remain manual. Tests committed but not executed.

## Batch 8: core level-1 heritage completion

Pinned twelve additional ORC Player Core heritage records (65 total, 10 ancestries and 55 heritages). Arctic Elf and Grave Orc resistances, Root Leshy HP and maneuver DC, Winter Orc Survival training, Hillock Halfling nightly recovery and optional snack-assisted Treat Wounds, Nomadic Halfling bonus starting languages, and Dragonblood Draconic language access are wired. Jinxed Halfling cannot select Halfling Luck (Jinx action not automated yet). Shared explicit save context supports Death Warden Dwarf, Grave Orc, Rainfall Orc, Dragonscaled Kobold, Root Leshy, Rock Dwarf, and Irongut Goblin with matching traits/conditions; origin undead traits are used for existing enemy abilities, but unknown traits are never inferred from damage type. Environmental benefits, Chameleon action, ingestible item legality, Jinx, and full affliction stages remain manual. No enemy records changed. Tests added; execution pending.

### Batch 8 continued: weapon familiarity and native progression

Source-audited level-1–5 class weapon categories and implemented ancestry familiarity as category substitution (never reduces an existing higher rank), with level-5 Fighter group selection. Added 12 verified common and ancestry weapons, displayed proficiency labels and gated uncommon access behind matching feat or explicit GM approval. Untrained attack totals omit level. Native builder starts with ordinary unrune-enhanced weapons/armor; new native weapon metadata preserves actual damage dice and adjusts proficiency and specialization when leveling rather than adding runes. Old unarmed weapons no longer receive automatic weapon potency/striking in the fallback leveling path. Existing generic armor/save/rune fallback paths and broader equipment integration are being handled separately; advanced class feat weapon grants, deity-specific training, high-level proficiency schedules and individual weapon mechanics still require review. Ancestry Lore now scales during normal level-up. Tests added, no run confirmed.

### Batch 8 continued: additional level-one feat effects

Cooperative Nature applies +4 to the actual Aid roll, Undaunted shares the emotion-only save upgrade, Illusion Sense applies +1 to Will saves with explicit illusion traits, and Unwavering Mien improves sleep saves and shortens modeled mental spell conditions of at least two rounds. Titan Slinger increases sling damage dice only against explicitly Large-or-larger targets (enemy size metadata is not yet broadly present). Primary PC size now follows pinned ancestry source instead of always Medium. Illusion proximity/disbelief checks and optional refusal of mental duration shortening remain manual. No new enemy content. Regression tests added; no run confirmed.

## Batch 9: core ancestry choices

Natural Skill now has two distinct otherwise untrained skill choices, separate from ordinary skill picks. Gnome Obsession records its selected Lore, grants Additional Lore and matching Assurance, and the existing level-up Lore progression reads the stored choice. Adapted Cantrip selects a common cantrip outside the class tradition: prepared casters add it to their pool; spontaneous casters replace an existing repertoire cantrip. Ancient Elf has a dedicated multiclass dedication choice, excludes the character's class, records the level-1 heritage grant, and uses the existing prerequisite checker with level waived; full dedication effects and age adjudication remain manual. Choice validation remains limited by current builder's lack of chronological level-1 attributes. Tests added, not run.
