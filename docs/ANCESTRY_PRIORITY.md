# Ancestry priority list

Ancestries and versatile heritages, each with its heritages and ancestry feats. Work from the top. For what is and isn't done, run `node scripts/query-ancestries.mjs` instead of reading feats; see [token-efficient work](TOKEN_EFFICIENT_WORK.md).

Order (proposed 2027-01-02; the user may reorder it): the level 1–4 party's ancestries, then the other common ones, Player Core 2, other remastered books, rare remastered ones, OGL ones, and those built around swimming last. Keep every name on the list exactly once; the script checks.

1. Human
2. Gnome
3. Leshy
4. Minotaur
5. Orc
6. Dromaar
7. Aiuvarin
8. Elf
9. Dwarf
10. Goblin
11. Halfling
12. Nephilim
13. Dragonblood
14. Kobold
15. Catfolk
16. Tengu
17. Lizardfolk
18. Ratfolk
19. Hobgoblin
20. Kholo
21. Tripkee
22. Changeling
23. Dhampir
24. Duskwalker
25. Centaur
26. Bugbear
27. Fetchling
28. Samsaran
29. Wayang
30. Tanuki
31. Nymph
32. Faun
33. Ardande
34. Talos
35. Hungerseed
36. Fadrim
37. Automaton
38. Awakened Animal
39. Dragonet
40. Jotunborn
41. Yaksha
42. Sprite
43. Yaoguai
44. Sarangay
45. Surki
46. Strix
47. Gremlin
48. Reflection
49. Kitsune
50. Nagaji
51. Vanara
52. Suli
53. Naari
54. Oread
55. Sylph
56. Skeleton
57. Android
58. Poppet
59. Fleshwarp
60. Beastkin
61. Vishkanya
62. Kashrishi
63. Anadi
64. Conrasu
65. Ghoran
66. Goloma
67. Shisk
68. Shoony
69. Undine
70. Merfolk
71. Athamaru
72. Azarketi

## Shared rules to build

Most of what did nothing in play through level 9 when this was written, grouped by the rule it needs, so each rule is built once for every ancestry. Groupings come from the printed text; check [the 4.4 ancestry checkpoints](ENGINE_CONSOLIDATION_TRACKER.md) and query concepts before building. Prefer a batch to single feats when it helps the ancestry being worked on. `node scripts/query-ancestries.mjs --batch all` shows live progress and `--batch 3` one batch. `--batch none --max-level 9` lists the single entries that share no rule. Statuses are not written here.

### Batch 1: Start of a fight
Move, draw or reroll as initiative is rolled.
Entries: Recognize Ambush; Scurry!; Scurry! (Gremlin); Sense for Trouble

### Batch 2: More uses or a wider effect for a power already owned
Changes the limit, area or trigger of an earlier feat.
Entries: Guiding Luck; Luck of the Clowder; Luckless; Extraplanar Cloud; Wind God's Fan; Energy Blessed; Tetraelemental Assault; Offensive Subroutine; Renewing Quills; Ceremony of Fortification; Hypnotic Gaze; Really Itchy Lice

### Batch 3: Innate spells the player picks
Once-a-day spells with a choice or a changed effect. Only spells that play count.
Entries: Evolved Spellhorn; Dracomancer; Core Attunement; Speaker's Defense; Spiritual Echo; Anarchic Arcana; Mask of Power; Forge-Blessed Dwarf; Terrorize; Mocking Invisibility; Ferocious Gust; Build the First Walls; Dragon Prince

### Batch 4: A second heritage, feat or skill
Builder choices that reuse grants the builder already knows.
Entries: Ancient Elf; Multitalented; Runtsage; Expert Longevity; Endless Memories; Scion of Many Planes; Late Awakener; Ascended Dragonet Heritage; Awakened Yaoguai Heritage; Secondary Adaptation; Grand Metamorphosis; Lesser Augmentation; Adaptable Performer; Lorekeeper Shisk; Newly Minted Automaton; Warrior Android

### Batch 5: Grabs and escapes
Entries: Shed Tail; Slip the Grasp; Telekinetic Slip; Fierce Grasp; Arcane Slam; Defensive Needles

### Batch 6: Moving allies, foes or yourself through them
Throws, pushes, clinging and passing through creatures or stone.
Entries: Friendly Fling; Jotun's Boost; Stone Passage; Bodily Disintegration; Boulder Roll; Life Leap; Cling; Roll with It; Shadow Tempo; Hopping Stride; Pounding Leap; Rolling White Bottle Form; Ricocheting Leap

### Batch 7: Sharing a space and tumbling
Entries: Close Quarters; Overcrowd; Dance Underfoot; Tough Tumbler; Shadowplay

### Batch 8: Unarmed attacks that change
Damage dice, weapon traits, precious materials and new attacks.
Entries: Draconic Paragon; Mineral Deposits; Energize Bite; Precious Alloys; Dogtooth Tengu; Warrior Automaton; Warrior Jotunborn; Snaring Anadi; Fighting Horn; Hooded Nagaji; Scalding Spit; Elemental Spark; Strand Strider

### Batch 9: After a Strike lands
Extra effects on a hit or critical hit, and weapons charged for the next Strike.
Entries: Shame the Sin; Demon Hunter; Glory and Valor!; Blood and Spirit; Goblin Club; Spark Fist; Returning Throw; Favorable Winds; Fox Arson; Demonblood Frenzy; Serpentcoil Slam; Conductor's Redirection

### Batch 10: Hiding and scouting
Hiding without cover in some terrain, scouting while avoiding notice, and answers to finding or losing a foe.
Entries: Wary Skulker; Ambush Hunter; Pack Stalker; Predator's Growl; Fox Trick; Camouflage Tripkee; Unseen Lizardfolk; Woodstalker Lizardfolk

### Batch 11: Aiding
Entries: Group Aid; Inspire Imitation; Fierce Competitor

### Batch 12: Ground, falling and gliding
Ignoring some difficult ground, and gliding down. Gliding shares one rule across two ancestries.
Entries: Unbridled Faun; Smoke Through Bamboo; Cloudleaper Lizardfolk; Tripkee Glide; Iruxi Glide; Bandaagee Vanara; Rite of Passage; Stonestep Shisk

### Batch 13: Natural armor
The body is medium plate that cannot be taken off.
Entries: Bakuwa Lizardfolk; Titan Nagaji; Coral Athamaru; Rite of Reinforcement

### Batch 14: Reactions and actions a heritage gives
The heritage names an action that is printed elsewhere.
Entries: Elemental Heart Dwarf; Slabsoul Minotaur; Frilled Lizardfolk; Poisonhide Tripkee; Elfbane Hobgoblin; Kardan Bugbear; Pugwampi Gremlin; Sharpshooter Automaton; Dark Fields Kitsune; Celestial Envoy Kitsune; Whipfang Nagaji; Thorned Rose; Quillcoat Shisk

### Batch 15: Healing, dying and sharing harm
Entries: Call to Battle; Healer's Halo; Absorb Strength; Right-Hand Blood; Nourishing Symbiosis; Soothing Song; Ride On; Mother's Mindfulness; Rekindled Light; Healing Flesh

### Batch 16: Cancelling or blunting an effect
Counteract checks and extra saves against what is landing or already there.
Entries: Resilient Physiology; Eat Fortune; Absorb Toxin; Consume Magic; Arcane Safeguards; Kneel for No God; Defiance Unto Death; Coral Detoxification

### Batch 17: Venom on weapons
Entries: Venomous Anadi; Disorienting Venom; Keen-Venom Vishkanya; Debilitating Venom; Moderate Enhance Venom; Swift Application; Restoring Blood; Envenom Strike; Venom Gulp

### Batch 18: Animal, hybrid and larger shapes
Entries: Vulpine Scamper; Hybrid Form; Hybrid Shape; Bold Defiance; Unleash Yaoguai Might; Four-Armed Aspect; Fickle Form; Shifting Skeleton

### Batch 19: Companions and minions
Entries: Undead Companion; Fell Rider; Bond Companion; Spark of Independence

### Batch 20: Water
Lowest, because climbing and swimming are deprioritized (user, 2026-12-26).
Entries: Frog Geyser; Submerged Stillness; Mud Boat's Passage; Lotus Leshy; Shadow of the Sailor; Steam Spell; Steal for the Depths; Pelagic Merfolk; Drag Down; Riptide; Marine Ally; Swimming Charge; Coerce the Current; Riptide Mount; Growing Eel Friend; Moray Eel Mount

### Batch 21: Possible DNI, awaiting the user
Disguises, divination, objects and life outside a fight, or spells that are already DNI. Do not build these, and do not record them as DNI until the user confirms.
Entries: Brightness Seeker; Sense Thoughts; Grandmother's Wisdom; Stonewalker; One With the Earth; Mirror Refuge; Guarded Thoughts; Witness of Earth; Devil in Plain Sight; Shifting Faces; Many Guises (Kitsune); Myriad Forms; Many Faces; False Priest Form; Among Humanity; Forever Among Humanity; Accomplished Shapechanger; Unyielding Disguise; Friendform; Shore Gift; Rat Form; Internal Respirator; Inner Breath; Plague Sniffer; Gnaw; Demolitionist; Miraculous Repair; Solidarity; Cunning Hair; Hefting Shadow; Sculpt Shadows; Big Mouth; Dangle; Dangle (Vanara); No Evidence; Azarketi Purification
