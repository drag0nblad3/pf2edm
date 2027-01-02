# Player automation coverage

Generated from input revision [`9879f4b8c3`](https://github.com/drag0nblad3/pf2edm/commit/9879f4b8c352eda56af4f9818eed792287be62b8). Do not edit this report; update the evidence ledger or runtime code.

Scope: playable feat catalog through level 5, spell catalog through rank 3, familiar abilities, and separate archived class/ancestry roots. Includes legacy and expansion sources; availability is not proof of legal acquisition. Archive printings are not added to the playable total.

Engine/legacy require reviewed whole-entry evidence, partial means a reviewed or detected mechanical slice (including structured acquisition), manual means a reviewed mechanical adjudication requirement, unimplemented means an explicit reviewed missing implementation. Unverified includes generic manual-fallback metadata where alternate native routes may exist. A player target/choice prompt is not GM adjudication. Test references are not a claim of full RAW verification.

## Playable catalog by category
| Group | Total | Engine | Legacy | Partial | Manual | Unimplemented | Unverified |
|---|---:|---:|---:|---:|---:|---:|---:|
| All playable | 3370 | 33 | 0 | 366 | 3 | 20 | 2948 |
| familiar/familiar | 79 | 0 | 0 | 0 | 0 | 0 | 79 |
| familiar/master | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| feat/ancestry | 941 | 0 | 0 | 98 | 0 | 0 | 843 |
| feat/archetype | 624 | 0 | 0 | 77 | 0 | 18 | 529 |
| feat/class | 640 | 32 | 0 | 20 | 0 | 2 | 586 |
| feat/general | 25 | 1 | 0 | 2 | 0 | 0 | 22 |
| feat/skill | 124 | 0 | 0 | 5 | 0 | 0 | 119 |
| spell/cantrip | 106 | 0 | 0 | 14 | 0 | 0 | 92 |
| spell/focus | 287 | 0 | 0 | 60 | 3 | 0 | 224 |
| spell/ranked | 538 | 0 | 0 | 90 | 0 | 0 | 448 |

## Production implementation discovery (independent of verification)

Scoped source/route bindings, not complete mechanical clauses or verification. Catalog membership is not runtime execution. Undiscovered is not unimplemented.

DNI excluded from implementation groups: 2794 exact source IDs, 22 additional rows and 4 source/route bindings. Runtime catalog inventory below is raw.

| Group | Total | Integrated slice | Code-linked only | Catalogued only | Undiscovered | Whole reviewed | Prior credited | Any evidence | Newly discovered | Source/route bindings |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Archive / All | 976 | 181 | 122 | 1 | 672 | 0 | 0 | 304 | 304 | 648 |
| Archive / ancestries | 54 | 0 | 54 | 0 | 0 | 0 | 0 | 54 | 54 | 324 |
| Archive / ancestries / group anadi | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group android | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group athamaru | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group automaton | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group awakened-animal | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group azarketi | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group bugbear | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group catfolk | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group centaur | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group conrasu | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group dwarf | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group elf | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group faun | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group fetchling | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group ghoran | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group gnome | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group goblin | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group goloma | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group gremlin | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group halfling | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group hobgoblin | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group human | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group jotunborn | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group kashrishi | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group kholo | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group kitsune | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group kobold | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group leshy | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group lizardfolk | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group merfolk | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group minotaur | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group nagaji | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group nymph | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group orc | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group ratfolk | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group samsaran | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group sarangay | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group shisk | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group shoony | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group skeleton | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group sprite | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group strix | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group surki | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group tanuki | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group tengu | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group tripkee | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group vanara | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group vishkanya | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group wayang | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group yaksha | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / group yaoguai | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 1 | 6 |
| Archive / ancestries / level unlevelled | 54 | 0 | 54 | 0 | 0 | 0 | 0 | 54 | 54 | 324 |
| Archive / ancestry-features | 56 | 14 | 0 | 0 | 42 | 0 | 0 | 14 | 14 | 14 |
| Archive / ancestry-features / group anadi | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group android | 2 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group automaton | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group azarketi | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group catfolk | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group centaur | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group conrasu | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group dragonet | 2 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group dwarf | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group fleshwarp | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group goloma | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group halfling | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group jotunborn | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group kholo | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group kobold | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group leshy | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group lizardfolk | 2 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group minotaur | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group nymph | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group poppet | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group ratfolk | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group samsaran | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group sarangay | 2 | 1 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group shoony | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / ancestry-features / group sprite | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / group strix | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / ancestry-features / level 0 | 39 | 11 | 0 | 0 | 28 | 0 | 0 | 11 | 11 | 11 |
| Archive / ancestry-features / level 1 | 17 | 3 | 0 | 0 | 14 | 0 | 0 | 3 | 3 | 3 |
| Archive / class-features | 509 | 24 | 47 | 1 | 437 | 0 | 0 | 72 | 72 | 109 |
| Archive / class-features / group alchemist | 19 | 2 | 0 | 0 | 17 | 0 | 0 | 2 | 2 | 2 |
| Archive / class-features / group animist | 23 | 3 | 0 | 0 | 20 | 0 | 0 | 3 | 3 | 3 |
| Archive / class-features / group barbarian | 16 | 2 | 2 | 0 | 12 | 0 | 0 | 4 | 4 | 9 |
| Archive / class-features / group bard | 13 | 2 | 0 | 0 | 11 | 0 | 0 | 2 | 2 | 2 |
| Archive / class-features / group champion | 21 | 3 | 1 | 0 | 17 | 0 | 0 | 4 | 4 | 9 |
| Archive / class-features / group cleric | 18 | 2 | 0 | 0 | 16 | 0 | 0 | 2 | 2 | 2 |
| Archive / class-features / group commander | 7 | 2 | 1 | 0 | 4 | 0 | 0 | 3 | 3 | 8 |
| Archive / class-features / group druid | 19 | 4 | 1 | 0 | 14 | 0 | 0 | 5 | 5 | 10 |
| Archive / class-features / group exemplar | 12 | 2 | 7 | 0 | 3 | 0 | 0 | 9 | 9 | 14 |
| Archive / class-features / group fighter | 5 | 1 | 3 | 0 | 1 | 0 | 0 | 4 | 4 | 8 |
| Archive / class-features / group guardian | 8 | 4 | 4 | 0 | 0 | 0 | 0 | 8 | 8 | 14 |
| Archive / class-features / group gunslinger | 10 | 2 | 0 | 0 | 8 | 0 | 0 | 2 | 2 | 5 |
| Archive / class-features / group inventor | 30 | 1 | 6 | 0 | 23 | 0 | 0 | 7 | 7 | 13 |
| Archive / class-features / group investigator | 13 | 3 | 2 | 0 | 8 | 0 | 0 | 5 | 5 | 9 |
| Archive / class-features / group kineticist | 9 | 3 | 2 | 0 | 4 | 0 | 0 | 5 | 5 | 8 |
| Archive / class-features / group magus | 18 | 2 | 9 | 0 | 7 | 0 | 0 | 11 | 11 | 14 |
| Archive / class-features / group monk | 6 | 2 | 0 | 1 | 3 | 0 | 0 | 3 | 3 | 5 |
| Archive / class-features / group necromancer | 15 | 2 | 2 | 0 | 11 | 0 | 0 | 4 | 4 | 8 |
| Archive / class-features / group oracle | 30 | 2 | 0 | 0 | 28 | 0 | 0 | 2 | 2 | 5 |
| Archive / class-features / group psychic | 21 | 3 | 1 | 0 | 17 | 0 | 0 | 4 | 4 | 7 |
| Archive / class-features / group ranger | 10 | 2 | 1 | 0 | 7 | 0 | 0 | 3 | 3 | 6 |
| Archive / class-features / group rogue | 11 | 1 | 0 | 0 | 10 | 0 | 0 | 1 | 1 | 4 |
| Archive / class-features / group runesmith | 5 | 1 | 3 | 0 | 1 | 0 | 0 | 4 | 4 | 10 |
| Archive / class-features / group sorcerer | 28 | 4 | 0 | 0 | 24 | 0 | 0 | 4 | 4 | 7 |
| Archive / class-features / group summoner | 24 | 1 | 1 | 0 | 22 | 0 | 0 | 2 | 2 | 3 |
| Archive / class-features / group swashbuckler | 16 | 3 | 2 | 0 | 11 | 0 | 0 | 5 | 5 | 8 |
| Archive / class-features / group thaumaturge | 28 | 2 | 1 | 0 | 25 | 0 | 0 | 3 | 3 | 6 |
| Archive / class-features / group witch | 33 | 4 | 0 | 0 | 29 | 0 | 0 | 4 | 4 | 7 |
| Archive / class-features / group wizard | 47 | 4 | 2 | 0 | 41 | 0 | 0 | 6 | 6 | 11 |
| Archive / class-features / level 0 | 15 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 0 |
| Archive / class-features / level 1 | 421 | 3 | 34 | 1 | 383 | 0 | 0 | 38 | 38 | 50 |
| Archive / class-features / level 2 | 8 | 0 | 1 | 0 | 7 | 0 | 0 | 1 | 1 | 1 |
| Archive / class-features / level 3 | 39 | 10 | 11 | 0 | 18 | 0 | 0 | 21 | 21 | 22 |
| Archive / class-features / level 5 | 26 | 11 | 1 | 0 | 14 | 0 | 0 | 12 | 12 | 36 |
| Archive / heritages | 357 | 143 | 21 | 0 | 193 | 0 | 0 | 164 | 164 | 201 |
| Archive / heritages / group aiuvarin | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Anadi | 5 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | 1 | 2 |
| Archive / heritages / group Android | 5 | 3 | 0 | 0 | 2 | 0 | 0 | 3 | 3 | 4 |
| Archive / heritages / group ardande | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Athamaru | 5 | 2 | 0 | 0 | 3 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Automaton | 6 | 1 | 1 | 0 | 4 | 0 | 0 | 2 | 2 | 3 |
| Archive / heritages / group Awakened Animal | 4 | 3 | 0 | 0 | 1 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group Azarketi | 9 | 4 | 0 | 0 | 5 | 0 | 0 | 4 | 4 | 4 |
| Archive / heritages / group beastkin | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Bugbear | 6 | 3 | 0 | 0 | 3 | 0 | 0 | 3 | 3 | 4 |
| Archive / heritages / group Catfolk | 8 | 3 | 1 | 0 | 4 | 0 | 0 | 4 | 4 | 4 |
| Archive / heritages / group Centaur | 6 | 3 | 1 | 0 | 2 | 0 | 0 | 4 | 4 | 5 |
| Archive / heritages / group changeling | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Conrasu | 5 | 0 | 1 | 0 | 4 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group dhampir | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group dragonblood | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Dragonet | 5 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group dromaar | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group duskwalker | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Dwarf | 9 | 5 | 0 | 0 | 4 | 0 | 0 | 5 | 5 | 5 |
| Archive / heritages / group Elf | 8 | 2 | 1 | 0 | 5 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group fadrim | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Faun | 7 | 3 | 0 | 0 | 4 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group Fetchling | 5 | 2 | 1 | 0 | 2 | 0 | 0 | 3 | 3 | 5 |
| Archive / heritages / group Fleshwarp | 7 | 5 | 0 | 0 | 2 | 0 | 0 | 5 | 5 | 6 |
| Archive / heritages / group Ghoran | 4 | 2 | 0 | 0 | 2 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Gnome | 7 | 1 | 3 | 0 | 3 | 0 | 0 | 4 | 4 | 5 |
| Archive / heritages / group Goblin | 8 | 7 | 0 | 0 | 1 | 0 | 0 | 7 | 7 | 9 |
| Archive / heritages / group Goloma | 5 | 2 | 1 | 0 | 2 | 0 | 0 | 3 | 3 | 4 |
| Archive / heritages / group Gremlin | 6 | 3 | 0 | 0 | 3 | 0 | 0 | 3 | 3 | 5 |
| Archive / heritages / group Halfling | 7 | 1 | 0 | 0 | 6 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Hobgoblin | 7 | 3 | 0 | 0 | 4 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group Human | 6 | 1 | 0 | 0 | 5 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Jotunborn | 5 | 4 | 0 | 0 | 1 | 0 | 0 | 4 | 4 | 6 |
| Archive / heritages / group Kashrishi | 5 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Kholo | 7 | 4 | 1 | 0 | 2 | 0 | 0 | 5 | 5 | 6 |
| Archive / heritages / group Kitsune | 6 | 3 | 0 | 0 | 3 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group Kobold | 10 | 4 | 1 | 0 | 5 | 0 | 0 | 5 | 5 | 6 |
| Archive / heritages / group Leshy | 12 | 4 | 0 | 0 | 8 | 0 | 0 | 4 | 4 | 6 |
| Archive / heritages / group Lizardfolk | 9 | 2 | 0 | 0 | 7 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Merfolk | 6 | 2 | 0 | 0 | 4 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Minotaur | 6 | 5 | 0 | 0 | 1 | 0 | 0 | 5 | 5 | 5 |
| Archive / heritages / group naari | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Nagaji | 6 | 2 | 0 | 0 | 4 | 0 | 0 | 2 | 2 | 4 |
| Archive / heritages / group nephilim | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Nymph | 6 | 1 | 0 | 0 | 5 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Orc | 7 | 6 | 0 | 0 | 1 | 0 | 0 | 6 | 6 | 9 |
| Archive / heritages / group oread | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Poppet | 6 | 3 | 0 | 0 | 3 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / group Ratfolk | 7 | 4 | 0 | 0 | 3 | 0 | 0 | 4 | 4 | 5 |
| Archive / heritages / group reflection | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Samsaran | 5 | 3 | 1 | 0 | 1 | 0 | 0 | 4 | 4 | 4 |
| Archive / heritages / group Sarangay | 5 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | 1 | 2 |
| Archive / heritages / group Shisk | 5 | 0 | 1 | 0 | 4 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group Shoony | 4 | 2 | 0 | 0 | 2 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Skeleton | 5 | 4 | 0 | 0 | 1 | 0 | 0 | 4 | 4 | 6 |
| Archive / heritages / group Sprite | 13 | 5 | 1 | 0 | 7 | 0 | 0 | 6 | 6 | 6 |
| Archive / heritages / group Strix | 5 | 3 | 0 | 0 | 2 | 0 | 0 | 3 | 3 | 5 |
| Archive / heritages / group suli | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Surki | 4 | 1 | 0 | 0 | 3 | 0 | 0 | 1 | 1 | 1 |
| Archive / heritages / group sylph | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group talos | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 2 |
| Archive / heritages / group Tanuki | 5 | 2 | 0 | 0 | 3 | 0 | 0 | 2 | 2 | 3 |
| Archive / heritages / group Tengu | 7 | 3 | 1 | 0 | 3 | 0 | 0 | 4 | 4 | 4 |
| Archive / heritages / group Tripkee | 7 | 1 | 0 | 0 | 6 | 0 | 0 | 1 | 1 | 2 |
| Archive / heritages / group undine | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Archive / heritages / group Vanara | 4 | 2 | 1 | 0 | 1 | 0 | 0 | 3 | 3 | 4 |
| Archive / heritages / group Vishkanya | 6 | 2 | 0 | 0 | 4 | 0 | 0 | 2 | 2 | 3 |
| Archive / heritages / group Wayang | 5 | 1 | 1 | 0 | 3 | 0 | 0 | 2 | 2 | 2 |
| Archive / heritages / group Yaksha | 6 | 3 | 1 | 0 | 2 | 0 | 0 | 4 | 4 | 5 |
| Archive / heritages / group Yaoguai | 5 | 1 | 2 | 0 | 2 | 0 | 0 | 3 | 3 | 3 |
| Archive / heritages / level unlevelled | 357 | 143 | 21 | 0 | 193 | 0 | 0 | 164 | 164 | 201 |
| Playable / All | 3370 | 236 | 631 | 395 | 2108 | 33 | 399 | 1346 | 947 | 4890 |
| Playable / ancestry | 941 | 152 | 195 | 84 | 510 | 0 | 98 | 486 | 388 | 636 |
| Playable / ancestry / group aiuvarin | 6 | 1 | 3 | 0 | 2 | 0 | 0 | 4 | 4 | 6 |
| Playable / ancestry / group anadi | 9 | 2 | 1 | 1 | 5 | 0 | 0 | 4 | 4 | 5 |
| Playable / ancestry / group android | 12 | 1 | 4 | 3 | 4 | 0 | 0 | 8 | 8 | 12 |
| Playable / ancestry / group ardande | 13 | 3 | 2 | 2 | 6 | 0 | 0 | 7 | 7 | 9 |
| Playable / ancestry / group athamaru | 15 | 2 | 1 | 2 | 10 | 0 | 0 | 5 | 5 | 7 |
| Playable / ancestry / group automaton | 17 | 5 | 1 | 2 | 9 | 0 | 0 | 8 | 8 | 10 |
| Playable / ancestry / group awakened-animal | 17 | 3 | 2 | 1 | 11 | 0 | 0 | 6 | 6 | 8 |
| Playable / ancestry / group azarketi | 15 | 2 | 3 | 1 | 9 | 0 | 1 | 7 | 6 | 8 |
| Playable / ancestry / group beastkin | 5 | 0 | 2 | 1 | 2 | 0 | 0 | 3 | 3 | 5 |
| Playable / ancestry / group bugbear | 14 | 6 | 3 | 1 | 4 | 0 | 2 | 12 | 10 | 14 |
| Playable / ancestry / group catfolk | 16 | 1 | 7 | 0 | 8 | 0 | 6 | 8 | 2 | 15 |
| Playable / ancestry / group centaur | 9 | 3 | 0 | 2 | 4 | 0 | 0 | 5 | 5 | 6 |
| Playable / ancestry / group changeling | 16 | 0 | 6 | 0 | 10 | 0 | 0 | 6 | 6 | 9 |
| Playable / ancestry / group conrasu | 7 | 3 | 1 | 1 | 2 | 0 | 0 | 5 | 5 | 6 |
| Playable / ancestry / group dhampir | 18 | 1 | 6 | 2 | 9 | 0 | 2 | 11 | 9 | 14 |
| Playable / ancestry / group dragonblood | 21 | 0 | 6 | 0 | 15 | 0 | 0 | 6 | 6 | 11 |
| Playable / ancestry / group dragonet | 11 | 1 | 1 | 1 | 8 | 0 | 1 | 4 | 3 | 4 |
| Playable / ancestry / group dromaar | 4 | 0 | 2 | 0 | 2 | 0 | 1 | 3 | 2 | 2 |
| Playable / ancestry / group duskwalker | 12 | 2 | 2 | 0 | 8 | 0 | 0 | 4 | 4 | 8 |
| Playable / ancestry / group dwarf | 27 | 3 | 6 | 1 | 17 | 0 | 9 | 14 | 5 | 16 |
| Playable / ancestry / group elf | 32 | 7 | 3 | 3 | 19 | 0 | 7 | 16 | 9 | 18 |
| Playable / ancestry / group fadrim | 7 | 3 | 2 | 0 | 2 | 0 | 0 | 5 | 5 | 8 |
| Playable / ancestry / group faun | 9 | 2 | 3 | 1 | 3 | 0 | 2 | 8 | 6 | 10 |
| Playable / ancestry / group fetchling | 9 | 3 | 0 | 1 | 5 | 0 | 0 | 4 | 4 | 5 |
| Playable / ancestry / group fleshwarp | 12 | 3 | 1 | 1 | 7 | 0 | 0 | 5 | 5 | 7 |
| Playable / ancestry / group ghoran | 9 | 2 | 1 | 2 | 4 | 0 | 0 | 5 | 5 | 5 |
| Playable / ancestry / group gnome | 23 | 2 | 11 | 1 | 9 | 0 | 6 | 19 | 13 | 25 |
| Playable / ancestry / group goblin | 25 | 2 | 11 | 1 | 11 | 0 | 9 | 17 | 8 | 26 |
| Playable / ancestry / group goloma | 7 | 1 | 1 | 2 | 3 | 0 | 1 | 4 | 3 | 6 |
| Playable / ancestry / group gremlin | 12 | 2 | 1 | 1 | 8 | 0 | 1 | 5 | 4 | 5 |
| Playable / ancestry / group halfling | 17 | 1 | 5 | 2 | 9 | 0 | 6 | 10 | 4 | 10 |
| Playable / ancestry / group hobgoblin | 14 | 2 | 2 | 2 | 8 | 0 | 0 | 6 | 6 | 10 |
| Playable / ancestry / group human | 25 | 5 | 2 | 1 | 17 | 0 | 3 | 10 | 7 | 10 |
| Playable / ancestry / group hungerseed | 6 | 2 | 1 | 0 | 3 | 0 | 0 | 3 | 3 | 6 |
| Playable / ancestry / group jotunborn | 11 | 2 | 5 | 1 | 3 | 0 | 1 | 9 | 8 | 13 |
| Playable / ancestry / group kashrishi | 13 | 3 | 3 | 2 | 5 | 0 | 0 | 8 | 8 | 11 |
| Playable / ancestry / group kholo | 14 | 2 | 3 | 1 | 8 | 0 | 0 | 6 | 6 | 10 |
| Playable / ancestry / group kitsune | 13 | 3 | 0 | 2 | 8 | 0 | 0 | 5 | 5 | 5 |
| Playable / ancestry / group kobold | 21 | 2 | 4 | 1 | 14 | 0 | 8 | 10 | 2 | 14 |
| Playable / ancestry / group leshy | 15 | 1 | 7 | 1 | 6 | 0 | 7 | 10 | 3 | 15 |
| Playable / ancestry / group lizardfolk | 18 | 4 | 4 | 0 | 10 | 0 | 0 | 8 | 8 | 11 |
| Playable / ancestry / group merfolk | 13 | 4 | 0 | 2 | 7 | 0 | 1 | 7 | 6 | 9 |
| Playable / ancestry / group minotaur | 14 | 3 | 3 | 1 | 7 | 0 | 0 | 7 | 7 | 10 |
| Playable / ancestry / group naari | 14 | 3 | 1 | 1 | 9 | 0 | 0 | 5 | 5 | 6 |
| Playable / ancestry / group nagaji | 12 | 3 | 2 | 2 | 5 | 0 | 0 | 7 | 7 | 9 |
| Playable / ancestry / group nephilim | 46 | 6 | 15 | 6 | 19 | 0 | 0 | 27 | 27 | 37 |
| Playable / ancestry / group nymph | 11 | 3 | 2 | 1 | 5 | 0 | 0 | 6 | 6 | 8 |
| Playable / ancestry / group orc | 18 | 1 | 7 | 1 | 9 | 0 | 6 | 11 | 5 | 12 |
| Playable / ancestry / group oread | 13 | 4 | 5 | 1 | 3 | 0 | 0 | 10 | 10 | 15 |
| Playable / ancestry / group poppet | 16 | 4 | 2 | 1 | 9 | 0 | 0 | 7 | 7 | 8 |
| Playable / ancestry / group ratfolk | 14 | 1 | 2 | 1 | 10 | 0 | 0 | 4 | 4 | 5 |
| Playable / ancestry / group reflection | 8 | 1 | 3 | 0 | 4 | 0 | 1 | 5 | 4 | 8 |
| Playable / ancestry / group samsaran | 10 | 1 | 1 | 1 | 7 | 0 | 2 | 5 | 3 | 4 |
| Playable / ancestry / group sarangay | 10 | 2 | 3 | 1 | 4 | 0 | 1 | 7 | 6 | 8 |
| Playable / ancestry / group shisk | 7 | 1 | 1 | 2 | 3 | 0 | 0 | 4 | 4 | 5 |
| Playable / ancestry / group shoony | 9 | 0 | 2 | 1 | 6 | 0 | 4 | 7 | 3 | 5 |
| Playable / ancestry / group skeleton | 6 | 1 | 2 | 0 | 3 | 0 | 2 | 5 | 3 | 5 |
| Playable / ancestry / group sprite | 14 | 1 | 2 | 1 | 10 | 0 | 2 | 6 | 4 | 6 |
| Playable / ancestry / group strix | 8 | 2 | 1 | 2 | 3 | 0 | 0 | 5 | 5 | 7 |
| Playable / ancestry / group suli | 11 | 3 | 3 | 1 | 4 | 0 | 0 | 7 | 7 | 10 |
| Playable / ancestry / group surki | 6 | 2 | 0 | 1 | 3 | 0 | 0 | 3 | 3 | 4 |
| Playable / ancestry / group sylph | 13 | 2 | 1 | 2 | 8 | 0 | 0 | 5 | 5 | 5 |
| Playable / ancestry / group talos | 11 | 1 | 2 | 1 | 7 | 0 | 0 | 4 | 4 | 4 |
| Playable / ancestry / group tanuki | 8 | 0 | 1 | 2 | 5 | 0 | 0 | 3 | 3 | 4 |
| Playable / ancestry / group tengu | 14 | 4 | 1 | 2 | 7 | 0 | 0 | 7 | 7 | 9 |
| Playable / ancestry / group tripkee | 16 | 1 | 3 | 1 | 11 | 0 | 3 | 8 | 5 | 9 |
| Playable / ancestry / group undine | 13 | 1 | 1 | 1 | 10 | 0 | 0 | 3 | 3 | 3 |
| Playable / ancestry / group vanara | 12 | 3 | 1 | 1 | 7 | 0 | 0 | 5 | 5 | 7 |
| Playable / ancestry / group vishkanya | 8 | 1 | 0 | 1 | 6 | 0 | 0 | 2 | 2 | 2 |
| Playable / ancestry / group wayang | 8 | 2 | 2 | 2 | 2 | 0 | 1 | 7 | 6 | 11 |
| Playable / ancestry / group yaksha | 12 | 3 | 1 | 2 | 6 | 0 | 1 | 7 | 6 | 8 |
| Playable / ancestry / group yaoguai | 11 | 0 | 2 | 1 | 8 | 0 | 0 | 3 | 3 | 5 |
| Playable / ancestry / level 1 | 593 | 109 | 143 | 76 | 265 | 0 | 84 | 370 | 286 | 479 |
| Playable / ancestry / level 5 | 348 | 43 | 52 | 8 | 245 | 0 | 14 | 116 | 102 | 157 |
| Playable / archetype | 624 | 31 | 200 | 0 | 393 | 0 | 77 | 231 | 154 | 468 |
| Playable / archetype / level 2 | 197 | 8 | 81 | 0 | 108 | 0 | 74 | 89 | 15 | 238 |
| Playable / archetype / level 3 | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Playable / archetype / level 4 | 424 | 23 | 119 | 0 | 282 | 0 | 3 | 142 | 139 | 230 |
| Playable / archetype / level 5 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Playable / cantrip | 106 | 0 | 3 | 39 | 64 | 0 | 14 | 42 | 28 | 492 |
| Playable / cantrip / group arcane | 48 | 0 | 0 | 18 | 30 | 0 | 9 | 18 | 9 | 245 |
| Playable / cantrip / group divine | 29 | 0 | 0 | 12 | 17 | 0 | 4 | 12 | 8 | 149 |
| Playable / cantrip / group occult | 34 | 0 | 0 | 11 | 23 | 0 | 3 | 11 | 8 | 138 |
| Playable / cantrip / group primal | 38 | 0 | 0 | 17 | 21 | 0 | 8 | 17 | 9 | 222 |
| Playable / cantrip / level 0 | 106 | 0 | 3 | 39 | 64 | 0 | 14 | 42 | 28 | 492 |
| Playable / class | 640 | 28 | 189 | 11 | 412 | 32 | 52 | 245 | 193 | 448 |
| Playable / class / group alchemist | 23 | 0 | 4 | 0 | 19 | 7 | 7 | 9 | 2 | 14 |
| Playable / class / group animist | 13 | 0 | 5 | 0 | 8 | 0 | 0 | 5 | 5 | 10 |
| Playable / class / group barbarian | 28 | 1 | 9 | 0 | 18 | 0 | 0 | 10 | 10 | 18 |
| Playable / class / group bard | 30 | 7 | 5 | 0 | 18 | 0 | 0 | 12 | 12 | 17 |
| Playable / class / group champion | 36 | 2 | 10 | 0 | 24 | 0 | 0 | 12 | 12 | 21 |
| Playable / class / group cleric | 29 | 0 | 4 | 0 | 25 | 0 | 0 | 4 | 4 | 7 |
| Playable / class / group commander | 17 | 2 | 7 | 0 | 8 | 9 | 10 | 14 | 4 | 19 |
| Playable / class / group druid | 31 | 0 | 9 | 0 | 22 | 1 | 1 | 9 | 8 | 16 |
| Playable / class / group exemplar | 13 | 0 | 2 | 0 | 11 | 0 | 0 | 2 | 2 | 4 |
| Playable / class / group fighter | 40 | 0 | 27 | 1 | 12 | 2 | 6 | 28 | 22 | 60 |
| Playable / class / group guardian | 23 | 0 | 13 | 0 | 10 | 13 | 13 | 19 | 6 | 25 |
| Playable / class / group gunslinger | 20 | 2 | 7 | 0 | 11 | 0 | 0 | 9 | 9 | 19 |
| Playable / class / group inventor | 19 | 1 | 8 | 1 | 9 | 0 | 0 | 10 | 10 | 25 |
| Playable / class / group investigator | 21 | 1 | 4 | 1 | 15 | 0 | 0 | 6 | 6 | 10 |
| Playable / class / group kineticist | 49 | 0 | 18 | 0 | 31 | 0 | 0 | 18 | 18 | 46 |
| Playable / class / group magus | 25 | 2 | 5 | 0 | 18 | 0 | 0 | 7 | 7 | 11 |
| Playable / class / group monk | 35 | 2 | 21 | 0 | 12 | 0 | 15 | 23 | 8 | 46 |
| Playable / class / group necromancer | 23 | 0 | 2 | 0 | 21 | 0 | 0 | 2 | 2 | 4 |
| Playable / class / group oracle | 17 | 0 | 3 | 0 | 14 | 0 | 0 | 3 | 3 | 6 |
| Playable / class / group psychic | 13 | 0 | 3 | 1 | 9 | 0 | 0 | 4 | 4 | 7 |
| Playable / class / group ranger | 31 | 4 | 5 | 3 | 19 | 2 | 2 | 13 | 11 | 19 |
| Playable / class / group rogue | 31 | 0 | 8 | 2 | 21 | 1 | 1 | 10 | 9 | 17 |
| Playable / class / group runesmith | 19 | 0 | 1 | 0 | 18 | 0 | 0 | 1 | 1 | 1 |
| Playable / class / group sorcerer | 21 | 1 | 3 | 0 | 17 | 0 | 0 | 4 | 4 | 7 |
| Playable / class / group summoner | 23 | 4 | 5 | 0 | 14 | 0 | 0 | 9 | 9 | 16 |
| Playable / class / group swashbuckler | 30 | 1 | 13 | 0 | 16 | 0 | 0 | 14 | 14 | 26 |
| Playable / class / group thaumaturge | 16 | 1 | 6 | 1 | 8 | 0 | 0 | 8 | 8 | 15 |
| Playable / class / group witch | 17 | 0 | 2 | 1 | 14 | 0 | 0 | 3 | 3 | 5 |
| Playable / class / group wizard | 17 | 2 | 3 | 0 | 12 | 0 | 0 | 5 | 5 | 11 |
| Playable / class / level 1 | 222 | 12 | 58 | 6 | 146 | 8 | 21 | 82 | 61 | 144 |
| Playable / class / level 2 | 172 | 9 | 51 | 1 | 111 | 13 | 18 | 65 | 47 | 120 |
| Playable / class / level 4 | 246 | 7 | 80 | 4 | 155 | 11 | 13 | 98 | 85 | 184 |
| Playable / familiar | 79 | 3 | 0 | 0 | 76 | 0 | 0 | 3 | 3 | 3 |
| Playable / familiar / level unlevelled | 79 | 3 | 0 | 0 | 76 | 0 | 0 | 3 | 3 | 3 |
| Playable / focus | 287 | 0 | 12 | 93 | 182 | 0 | 60 | 108 | 48 | 1011 |
| Playable / focus / level 1 | 200 | 0 | 12 | 63 | 125 | 0 | 41 | 78 | 37 | 737 |
| Playable / focus / level 2 | 21 | 0 | 0 | 3 | 18 | 0 | 0 | 3 | 3 | 30 |
| Playable / focus / level 3 | 66 | 0 | 0 | 27 | 39 | 0 | 19 | 27 | 8 | 244 |
| Playable / general | 25 | 0 | 2 | 4 | 19 | 1 | 3 | 8 | 5 | 8 |
| Playable / general / level 1 | 15 | 0 | 0 | 4 | 11 | 1 | 2 | 6 | 4 | 5 |
| Playable / general / level 3 | 10 | 0 | 2 | 0 | 8 | 0 | 1 | 2 | 1 | 3 |
| Playable / master | 6 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| Playable / master / level unlevelled | 6 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| Playable / ranked | 538 | 0 | 1 | 159 | 378 | 0 | 90 | 162 | 72 | 1723 |
| Playable / ranked / group arcane | 377 | 0 | 1 | 111 | 265 | 0 | 70 | 114 | 44 | 1253 |
| Playable / ranked / group divine | 195 | 0 | 0 | 50 | 145 | 0 | 26 | 50 | 24 | 551 |
| Playable / ranked / group occult | 300 | 0 | 0 | 84 | 216 | 0 | 51 | 86 | 35 | 904 |
| Playable / ranked / group primal | 317 | 0 | 1 | 94 | 222 | 0 | 51 | 95 | 44 | 1011 |
| Playable / ranked / level 1 | 176 | 0 | 0 | 59 | 117 | 0 | 30 | 61 | 31 | 700 |
| Playable / ranked / level 2 | 194 | 0 | 1 | 56 | 137 | 0 | 29 | 57 | 28 | 585 |
| Playable / ranked / level 3 | 168 | 0 | 0 | 44 | 124 | 0 | 31 | 44 | 13 | 438 |
| Playable / skill | 124 | 22 | 29 | 5 | 68 | 0 | 5 | 61 | 56 | 101 |
| Playable / skill / level 1 | 71 | 17 | 19 | 2 | 33 | 0 | 4 | 42 | 38 | 67 |
| Playable / skill / level 2 | 48 | 5 | 10 | 2 | 31 | 0 | 1 | 18 | 17 | 33 |
| Playable / skill / level 3 | 2 | 0 | 0 | 1 | 1 | 0 | 0 | 1 | 1 | 1 |
| Playable / skill / level 4 | 3 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |

Mechanical concept ledger (exclusive stages; not content counts): defined 56, implemented 106, integrated 353, exclusive 0, verified 0.

### Generated runtime catalogs (overlapping; do not sum)
| Catalog | Records | Exact source IDs | Parent sources | Rank profiles |
|---|---:|---:|---:|---:|
| primitive-spell-actions | 400 | 400 | 0 | 3436 |
| runtime-creature-action-rules | 1127 | 1127 | 777 | 0 |
| runtime-monster-save-rules | 87 | 87 | 87 | 0 |
| runtime-monster-maneuvers | 179 | 174 | 166 | 0 |
| runtime-monster-physical-modes | 44 | 0 | 44 | 0 |
| runtime-monster-reload | 38 | 0 | 38 | 0 |
| runtime-monster-standalone-thrown | 29 | 0 | 29 | 0 |
| runtime-feat-rules | 7 | 7 | 0 | 0 |
| runtime-check-feat-rules | 24 | 24 | 0 | 0 |
| runtime-contextual-feat-rules | 10 | 10 | 0 | 0 |
| runtime-resistance-feat-rules | 3 | 3 | 0 | 0 |
| runtime-strike-feat-rules | 5 | 5 | 0 | 0 |
| runtime-strike-rider-rules | 7 | 7 | 0 | 0 |
| runtime-owned-statistic-rules | 7 | 7 | 0 | 0 |
| runtime-spell-save-rules | 33 | 33 | 0 | 0 |
| runtime-class-grants | 17 | 17 | 0 | 0 |
| ancestry-fixed-strikes | 10 | 10 | 0 | 0 |
| ancestry-fixed-lore-grants | 40 | 40 | 0 | 0 |
| reviewed-direct-save-admission | 24 | 24 | 0 | 173 |
| reviewed-enemy-strike-riders | 11 | 11 | 11 | 0 |
| reviewed-enemy-strike-save-riders | 7 | 7 | 7 | 0 |
| reviewed-formula-grants | 13 | 13 | 0 | 0 |

## Per-class and ancestry/heritage groups (non-additive)
| Group | Total | Engine | Legacy | Partial | Manual | Unimplemented | Unverified |
|---|---:|---:|---:|---:|---:|---:|---:|
| ancestry/aiuvarin | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| ancestry/anadi | 9 | 0 | 0 | 0 | 0 | 0 | 9 |
| ancestry/android | 12 | 0 | 0 | 0 | 0 | 0 | 12 |
| ancestry/ardande | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/athamaru | 15 | 0 | 0 | 0 | 0 | 0 | 15 |
| ancestry/automaton | 17 | 0 | 0 | 0 | 0 | 0 | 17 |
| ancestry/awakened-animal | 17 | 0 | 0 | 0 | 0 | 0 | 17 |
| ancestry/azarketi | 15 | 0 | 0 | 1 | 0 | 0 | 14 |
| ancestry/beastkin | 5 | 0 | 0 | 0 | 0 | 0 | 5 |
| ancestry/bugbear | 14 | 0 | 0 | 2 | 0 | 0 | 12 |
| ancestry/catfolk | 16 | 0 | 0 | 6 | 0 | 0 | 10 |
| ancestry/centaur | 9 | 0 | 0 | 0 | 0 | 0 | 9 |
| ancestry/changeling | 16 | 0 | 0 | 0 | 0 | 0 | 16 |
| ancestry/conrasu | 7 | 0 | 0 | 0 | 0 | 0 | 7 |
| ancestry/dhampir | 18 | 0 | 0 | 2 | 0 | 0 | 16 |
| ancestry/dragonblood | 21 | 0 | 0 | 0 | 0 | 0 | 21 |
| ancestry/dragonet | 11 | 0 | 0 | 1 | 0 | 0 | 10 |
| ancestry/dromaar | 4 | 0 | 0 | 1 | 0 | 0 | 3 |
| ancestry/duskwalker | 12 | 0 | 0 | 0 | 0 | 0 | 12 |
| ancestry/dwarf | 27 | 0 | 0 | 9 | 0 | 0 | 18 |
| ancestry/elf | 32 | 0 | 0 | 7 | 0 | 0 | 25 |
| ancestry/fadrim | 7 | 0 | 0 | 0 | 0 | 0 | 7 |
| ancestry/faun | 9 | 0 | 0 | 2 | 0 | 0 | 7 |
| ancestry/fetchling | 9 | 0 | 0 | 0 | 0 | 0 | 9 |
| ancestry/fleshwarp | 12 | 0 | 0 | 0 | 0 | 0 | 12 |
| ancestry/ghoran | 9 | 0 | 0 | 0 | 0 | 0 | 9 |
| ancestry/gnome | 23 | 0 | 0 | 6 | 0 | 0 | 17 |
| ancestry/goblin | 25 | 0 | 0 | 9 | 0 | 0 | 16 |
| ancestry/goloma | 7 | 0 | 0 | 1 | 0 | 0 | 6 |
| ancestry/gremlin | 12 | 0 | 0 | 1 | 0 | 0 | 11 |
| ancestry/halfling | 17 | 0 | 0 | 6 | 0 | 0 | 11 |
| ancestry/hobgoblin | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/human | 25 | 0 | 0 | 3 | 0 | 0 | 22 |
| ancestry/hungerseed | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| ancestry/jotunborn | 11 | 0 | 0 | 1 | 0 | 0 | 10 |
| ancestry/kashrishi | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/kholo | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/kitsune | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/kobold | 21 | 0 | 0 | 8 | 0 | 0 | 13 |
| ancestry/leshy | 15 | 0 | 0 | 7 | 0 | 0 | 8 |
| ancestry/lizardfolk | 18 | 0 | 0 | 0 | 0 | 0 | 18 |
| ancestry/merfolk | 13 | 0 | 0 | 1 | 0 | 0 | 12 |
| ancestry/minotaur | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/naari | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/nagaji | 12 | 0 | 0 | 0 | 0 | 0 | 12 |
| ancestry/nephilim | 46 | 0 | 0 | 0 | 0 | 0 | 46 |
| ancestry/nymph | 11 | 0 | 0 | 0 | 0 | 0 | 11 |
| ancestry/orc | 18 | 0 | 0 | 6 | 0 | 0 | 12 |
| ancestry/oread | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/poppet | 16 | 0 | 0 | 0 | 0 | 0 | 16 |
| ancestry/ratfolk | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/reflection | 8 | 0 | 0 | 1 | 0 | 0 | 7 |
| ancestry/samsaran | 10 | 0 | 0 | 2 | 0 | 0 | 8 |
| ancestry/sarangay | 10 | 0 | 0 | 1 | 0 | 0 | 9 |
| ancestry/shisk | 7 | 0 | 0 | 0 | 0 | 0 | 7 |
| ancestry/shoony | 9 | 0 | 0 | 4 | 0 | 0 | 5 |
| ancestry/skeleton | 6 | 0 | 0 | 2 | 0 | 0 | 4 |
| ancestry/sprite | 14 | 0 | 0 | 2 | 0 | 0 | 12 |
| ancestry/strix | 8 | 0 | 0 | 0 | 0 | 0 | 8 |
| ancestry/suli | 11 | 0 | 0 | 0 | 0 | 0 | 11 |
| ancestry/surki | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| ancestry/sylph | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/talos | 11 | 0 | 0 | 0 | 0 | 0 | 11 |
| ancestry/tanuki | 8 | 0 | 0 | 0 | 0 | 0 | 8 |
| ancestry/tengu | 14 | 0 | 0 | 0 | 0 | 0 | 14 |
| ancestry/tripkee | 16 | 0 | 0 | 3 | 0 | 0 | 13 |
| ancestry/undine | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| ancestry/vanara | 12 | 0 | 0 | 0 | 0 | 0 | 12 |
| ancestry/vishkanya | 8 | 0 | 0 | 0 | 0 | 0 | 8 |
| ancestry/wayang | 8 | 0 | 0 | 1 | 0 | 0 | 7 |
| ancestry/yaksha | 12 | 0 | 0 | 1 | 0 | 0 | 11 |
| ancestry/yaoguai | 11 | 0 | 0 | 0 | 0 | 0 | 11 |
| cantrip/arcane | 48 | 0 | 0 | 9 | 0 | 0 | 39 |
| cantrip/divine | 29 | 0 | 0 | 4 | 0 | 0 | 25 |
| cantrip/occult | 34 | 0 | 0 | 3 | 0 | 0 | 31 |
| cantrip/primal | 38 | 0 | 0 | 8 | 0 | 0 | 30 |
| class/alchemist | 23 | 7 | 0 | 0 | 0 | 0 | 16 |
| class/animist | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| class/barbarian | 28 | 0 | 0 | 0 | 0 | 2 | 26 |
| class/bard | 30 | 0 | 0 | 0 | 0 | 0 | 30 |
| class/champion | 36 | 0 | 0 | 0 | 0 | 0 | 36 |
| class/cleric | 29 | 0 | 0 | 0 | 0 | 0 | 29 |
| class/commander | 17 | 9 | 0 | 1 | 0 | 0 | 7 |
| class/druid | 31 | 1 | 0 | 0 | 0 | 0 | 30 |
| class/exemplar | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| class/fighter | 40 | 2 | 0 | 4 | 0 | 0 | 34 |
| class/guardian | 23 | 13 | 0 | 0 | 0 | 0 | 10 |
| class/gunslinger | 20 | 0 | 0 | 0 | 0 | 0 | 20 |
| class/inventor | 19 | 0 | 0 | 0 | 0 | 0 | 19 |
| class/investigator | 21 | 0 | 0 | 0 | 0 | 0 | 21 |
| class/kineticist | 49 | 0 | 0 | 0 | 0 | 0 | 49 |
| class/magus | 25 | 0 | 0 | 0 | 0 | 0 | 25 |
| class/monk | 35 | 0 | 0 | 15 | 0 | 0 | 20 |
| class/necromancer | 23 | 0 | 0 | 0 | 0 | 0 | 23 |
| class/oracle | 17 | 0 | 0 | 0 | 0 | 0 | 17 |
| class/psychic | 13 | 0 | 0 | 0 | 0 | 0 | 13 |
| class/ranger | 31 | 2 | 0 | 0 | 0 | 0 | 29 |
| class/rogue | 31 | 1 | 0 | 0 | 0 | 0 | 30 |
| class/runesmith | 19 | 0 | 0 | 0 | 0 | 0 | 19 |
| class/sorcerer | 21 | 0 | 0 | 0 | 0 | 0 | 21 |
| class/summoner | 23 | 0 | 0 | 0 | 0 | 0 | 23 |
| class/swashbuckler | 30 | 0 | 0 | 0 | 0 | 0 | 30 |
| class/thaumaturge | 16 | 0 | 0 | 0 | 0 | 0 | 16 |
| class/witch | 17 | 0 | 0 | 0 | 0 | 0 | 17 |
| class/wizard | 17 | 0 | 0 | 0 | 0 | 0 | 17 |
| ranked/arcane | 377 | 0 | 0 | 70 | 0 | 0 | 307 |
| ranked/divine | 195 | 0 | 0 | 26 | 0 | 0 | 169 |
| ranked/occult | 300 | 0 | 0 | 51 | 0 | 0 | 249 |
| ranked/primal | 317 | 0 | 0 | 51 | 0 | 0 | 266 |

## Ancestry choice depth — goal: three distinct options at each printed feat tier

Levels 1 and 5 first. Exact eligible source IDs only; whole reviewed is the strict target, scoped implementation is a planning signal, not proof of full playability. Prerequisites, prior picks and heritage-specific restrictions still require character-level validation. Lower-level options are intentionally not counted as new tier options. Source shortages are separate from implementation gaps.

| Ancestry / versatile heritage | Feat level | Eligible sources | Whole reviewed | Scoped options | Missing whole | Missing scoped | Source shortfall |
|---|---:|---:|---:|---:|---:|---:|---:|
| Tanuki | 1 | 5 | 0 | 0 | 3 | 3 | 0 |
| Shisk | 1 | 4 | 0 | 1 | 3 | 2 | 0 |
| Sprite | 1 | 7 | 0 | 1 | 3 | 2 | 0 |
| Strix | 1 | 4 | 0 | 1 | 3 | 2 | 0 |
| Vishkanya | 1 | 5 | 0 | 1 | 3 | 2 | 0 |
| Beastkin | 1 | 3 | 0 | 2 | 3 | 1 | 0 |
| Centaur | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Fetchling | 1 | 6 | 0 | 2 | 3 | 1 | 0 |
| Ghoran | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Goloma | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Gremlin | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Hungerseed | 1 | 3 | 0 | 2 | 3 | 1 | 0 |
| Kholo | 1 | 7 | 0 | 2 | 3 | 1 | 0 |
| Kitsune | 1 | 7 | 0 | 2 | 3 | 1 | 0 |
| Nymph | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Samsaran | 1 | 6 | 0 | 2 | 3 | 1 | 0 |
| Surki | 1 | 5 | 0 | 2 | 3 | 1 | 0 |
| Undine | 1 | 9 | 0 | 2 | 3 | 1 | 0 |
| Yaoguai | 1 | 6 | 0 | 2 | 3 | 1 | 0 |
| Aiuvarin | 1 | 4 | 0 | 3 | 3 | 0 | 0 |
| Anadi | 1 | 6 | 0 | 3 | 3 | 0 | 0 |
| Android | 1 | 8 | 0 | 3 | 3 | 0 | 0 |
| Ardande | 1 | 10 | 0 | 5 | 3 | 0 | 0 |
| Athamaru | 1 | 10 | 0 | 3 | 3 | 0 | 0 |
| Automaton | 1 | 10 | 0 | 4 | 3 | 0 | 0 |
| Awakened Animal | 1 | 10 | 0 | 4 | 3 | 0 | 0 |
| Azarketi | 1 | 10 | 0 | 4 | 3 | 0 | 0 |
| Bugbear | 1 | 8 | 0 | 6 | 3 | 0 | 0 |
| Catfolk | 1 | 8 | 0 | 6 | 3 | 0 | 0 |
| Changeling | 1 | 12 | 0 | 6 | 3 | 0 | 0 |
| Conrasu | 1 | 4 | 0 | 3 | 3 | 0 | 0 |
| Dhampir | 1 | 11 | 0 | 6 | 3 | 0 | 0 |
| Dragonblood | 1 | 13 | 0 | 6 | 3 | 0 | 0 |
| Dragonet | 1 | 7 | 0 | 3 | 3 | 0 | 0 |
| Dromaar | 1 | 4 | 0 | 3 | 3 | 0 | 0 |
| Duskwalker | 1 | 8 | 0 | 3 | 3 | 0 | 0 |
| Dwarf | 1 | 19 | 0 | 14 | 3 | 0 | 0 |
| Elf | 1 | 22 | 0 | 12 | 3 | 0 | 0 |
| Fadrim | 1 | 5 | 0 | 4 | 3 | 0 | 0 |
| Faun | 1 | 7 | 0 | 5 | 3 | 0 | 0 |
| Fleshwarp | 1 | 5 | 0 | 3 | 3 | 0 | 0 |
| Gnome | 1 | 18 | 0 | 13 | 3 | 0 | 0 |
| Goblin | 1 | 16 | 0 | 10 | 3 | 0 | 0 |
| Halfling | 1 | 13 | 0 | 8 | 3 | 0 | 0 |
| Hobgoblin | 1 | 9 | 0 | 4 | 3 | 0 | 0 |
| Human | 1 | 19 | 0 | 8 | 3 | 0 | 0 |
| Jotunborn | 1 | 7 | 0 | 6 | 3 | 0 | 0 |
| Kashrishi | 1 | 8 | 0 | 3 | 3 | 0 | 0 |
| Kobold | 1 | 12 | 0 | 8 | 3 | 0 | 0 |
| Leshy | 1 | 10 | 0 | 8 | 3 | 0 | 0 |
| Lizardfolk | 1 | 11 | 0 | 5 | 3 | 0 | 0 |
| Merfolk | 1 | 8 | 0 | 3 | 3 | 0 | 0 |
| Minotaur | 1 | 8 | 0 | 4 | 3 | 0 | 0 |
| Naari | 1 | 10 | 0 | 4 | 3 | 0 | 0 |
| Nagaji | 1 | 7 | 0 | 3 | 3 | 0 | 0 |
| Nephilim | 1 | 29 | 0 | 15 | 3 | 0 | 0 |
| Orc | 1 | 9 | 0 | 8 | 3 | 0 | 0 |
| Oread | 1 | 9 | 0 | 7 | 3 | 0 | 0 |
| Poppet | 1 | 8 | 0 | 4 | 3 | 0 | 0 |
| Ratfolk | 1 | 9 | 0 | 3 | 3 | 0 | 0 |
| Reflection | 1 | 5 | 0 | 3 | 3 | 0 | 0 |
| Sarangay | 1 | 5 | 0 | 3 | 3 | 0 | 0 |
| Shoony | 1 | 6 | 0 | 4 | 3 | 0 | 0 |
| Skeleton | 1 | 4 | 0 | 3 | 3 | 0 | 0 |
| Suli | 1 | 8 | 0 | 6 | 3 | 0 | 0 |
| Sylph | 1 | 9 | 0 | 3 | 3 | 0 | 0 |
| Talos | 1 | 7 | 0 | 3 | 3 | 0 | 0 |
| Tengu | 1 | 9 | 0 | 5 | 3 | 0 | 0 |
| Tripkee | 1 | 9 | 0 | 5 | 3 | 0 | 0 |
| Vanara | 1 | 6 | 0 | 3 | 3 | 0 | 0 |
| Wayang | 1 | 6 | 0 | 4 | 3 | 0 | 0 |
| Yaksha | 1 | 8 | 0 | 3 | 3 | 0 | 0 |
| Anadi | 5 | 3 | 0 | 0 | 3 | 3 | 0 |
| Ardande | 5 | 3 | 0 | 0 | 3 | 3 | 0 |
| Athamaru | 5 | 5 | 0 | 0 | 3 | 3 | 0 |
| Beastkin | 5 | 2 | 0 | 0 | 3 | 3 | 1 |
| Changeling | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Dragonblood | 5 | 8 | 0 | 0 | 3 | 3 | 0 |
| Dragonet | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Dromaar | 5 | 0 | 0 | 0 | 3 | 3 | 3 |
| Dwarf | 5 | 8 | 0 | 0 | 3 | 3 | 0 |
| Halfling | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Hobgoblin | 5 | 5 | 0 | 0 | 3 | 3 | 0 |
| Naari | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Ratfolk | 5 | 5 | 0 | 0 | 3 | 3 | 0 |
| Suli | 5 | 3 | 0 | 0 | 3 | 3 | 0 |
| Surki | 5 | 1 | 0 | 0 | 3 | 3 | 2 |
| Sylph | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Talos | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Tengu | 5 | 5 | 0 | 0 | 3 | 3 | 0 |
| Undine | 5 | 4 | 0 | 0 | 3 | 3 | 0 |
| Vishkanya | 5 | 3 | 0 | 0 | 3 | 3 | 0 |
| Yaoguai | 5 | 5 | 0 | 0 | 3 | 3 | 0 |
| Aiuvarin | 5 | 2 | 0 | 1 | 3 | 2 | 1 |
| Awakened Animal | 5 | 7 | 0 | 1 | 3 | 2 | 0 |
| Centaur | 5 | 4 | 0 | 1 | 3 | 2 | 0 |
| Conrasu | 5 | 3 | 0 | 1 | 3 | 2 | 0 |
| Duskwalker | 5 | 4 | 0 | 1 | 3 | 2 | 0 |
| Fadrim | 5 | 2 | 0 | 1 | 3 | 2 | 1 |
| Fetchling | 5 | 3 | 0 | 1 | 3 | 2 | 0 |
| Fleshwarp | 5 | 7 | 0 | 1 | 3 | 2 | 0 |
| Ghoran | 5 | 4 | 0 | 1 | 3 | 2 | 0 |
| Goloma | 5 | 2 | 0 | 1 | 3 | 2 | 1 |
| Hungerseed | 5 | 3 | 0 | 1 | 3 | 2 | 0 |
| Kitsune | 5 | 6 | 0 | 1 | 3 | 2 | 0 |
| Kobold | 5 | 9 | 0 | 1 | 3 | 2 | 0 |
| Shisk | 5 | 3 | 0 | 1 | 3 | 2 | 0 |
| Tanuki | 5 | 3 | 0 | 1 | 3 | 2 | 0 |
| Vanara | 5 | 6 | 0 | 1 | 3 | 2 | 0 |
| Wayang | 5 | 2 | 0 | 1 | 3 | 2 | 1 |
| Android | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Automaton | 5 | 7 | 0 | 2 | 3 | 1 | 0 |
| Azarketi | 5 | 5 | 0 | 2 | 3 | 1 | 0 |
| Catfolk | 5 | 8 | 0 | 2 | 3 | 1 | 0 |
| Faun | 5 | 2 | 0 | 2 | 3 | 1 | 1 |
| Gremlin | 5 | 7 | 0 | 2 | 3 | 1 | 0 |
| Human | 5 | 6 | 0 | 2 | 3 | 1 | 0 |
| Jotunborn | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Leshy | 5 | 5 | 0 | 2 | 3 | 1 | 0 |
| Merfolk | 5 | 5 | 0 | 2 | 3 | 1 | 0 |
| Minotaur | 5 | 6 | 0 | 2 | 3 | 1 | 0 |
| Nagaji | 5 | 5 | 0 | 2 | 3 | 1 | 0 |
| Orc | 5 | 9 | 0 | 2 | 3 | 1 | 0 |
| Oread | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Poppet | 5 | 8 | 0 | 2 | 3 | 1 | 0 |
| Reflection | 5 | 3 | 0 | 2 | 3 | 1 | 0 |
| Samsaran | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Shoony | 5 | 3 | 0 | 2 | 3 | 1 | 0 |
| Skeleton | 5 | 2 | 0 | 2 | 3 | 1 | 1 |
| Strix | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Tripkee | 5 | 7 | 0 | 2 | 3 | 1 | 0 |
| Yaksha | 5 | 4 | 0 | 2 | 3 | 1 | 0 |
| Bugbear | 5 | 6 | 0 | 5 | 3 | 0 | 0 |
| Dhampir | 5 | 7 | 0 | 3 | 3 | 0 | 0 |
| Elf | 5 | 10 | 0 | 3 | 3 | 0 | 0 |
| Gnome | 5 | 5 | 0 | 5 | 3 | 0 | 0 |
| Goblin | 5 | 9 | 0 | 6 | 3 | 0 | 0 |
| Kashrishi | 5 | 5 | 0 | 3 | 3 | 0 | 0 |
| Kholo | 5 | 7 | 0 | 3 | 3 | 0 | 0 |
| Lizardfolk | 5 | 7 | 0 | 3 | 3 | 0 | 0 |
| Nephilim | 5 | 17 | 0 | 6 | 3 | 0 | 0 |
| Nymph | 5 | 6 | 0 | 3 | 3 | 0 | 0 |
| Sarangay | 5 | 5 | 0 | 3 | 3 | 0 | 0 |
| Sprite | 5 | 7 | 0 | 4 | 3 | 0 | 0 |

The JSON includes candidate source IDs for each tier; start with low scoped depth and finish partial choices before expanding groups with adequate depth.

## Archive roots (separate denominator, not playable coverage)
| Group | Total | Engine | Legacy | Partial | Manual | Unimplemented | Unverified |
|---|---:|---:|---:|---:|---:|---:|---:|
| All archive roots | 998 | 0 | 0 | 0 | 0 | 0 | 998 |
| ancestries | 54 | 0 | 0 | 0 | 0 | 0 | 54 |
| ancestry-features | 56 | 0 | 0 | 0 | 0 | 0 | 56 |
| class-features | 531 | 0 | 0 | 0 | 0 | 0 | 531 |
| heritages | 357 | 0 | 0 | 0 | 0 | 0 | 357 |

## Runtime metadata signals (not coverage)
- action:agile_shield_grip: 1
- action:anoint_ally: 1
- action:assisting_shot: 1
- action:battle_medicine: 1
- action:bespell_strikes: 1
- action:bleed_out: 1
- action:bon_mot: 1
- action:brutish_shove: 1
- action:catfolk_dance: 1
- action:class_stance: 18
- action:combat_assessment: 1
- action:combat_grab: 1
- action:conceal_spell: 1
- action:custom_active: 553
- action:desperate_prayer: 1
- action:devoted_guardian: 1
- action:dirty_trick: 1
- action:divine_infusion: 1
- action:double_shot: 1
- action:double_slice: 1
- action:dragging_strike: 1
- action:dual_handed_assault: 1
- action:dueling_parry: 1
- action:elaborate_flourish: 1
- action:elemental_defense: 1
- action:energy_ablation: 1
- action:even_the_odds: 1
- action:everstand_stance: 1
- action:exacting_strike: 1
- action:expansive_spellstrike: 1
- action:extravagant_parry: 1
- action:fascinating_performance: 1
- action:furious_finish: 1
- action:goblin_song: 1
- action:grasping_reach: 1
- action:grasping_spirits_spell: 1
- action:head_stomp: 1
- action:hunted_shot: 2
- action:hunters_aim: 1
- action:impaling_finisher: 1
- action:in_tune: 1
- action:intimidating_strike: 1
- action:knowledge_of_shapes: 1
- action:lightning_swap: 1
- action:lunge_strike: 1
- action:melodious_spell: 1
- action:moment_of_clarity: 1
- action:monk_defense: 1
- action:nimble_dodge: 1
- action:no_cause_for_alarm: 1
- action:nonlethal_spell: 1
- action:oversized_throw: 1
- action:person_of_interest: 1
- action:point_blank_stance: 1
- action:poison_weapon: 1
- action:quick_reversal: 1
- action:raise_symbol: 1
- action:reach_spell: 1
- action:rebounding_toss: 1
- action:regurgitate_mutagen: 1
- action:restorative_strike: 1
- action:retreating_finisher: 1
- action:revivifying_mutagen: 1
- action:scamper: 1
- action:shake_it_off: 1
- action:shield_block: 1
- action:slam_down: 1
- action:sleek_reposition: 1
- action:snagging_strike: 1
- action:snowdrift_spell: 1
- action:split_shot: 1
- action:sudden_charge: 1
- action:swipe: 1
- action:sympathetic_strike: 1
- action:tender_ministrations: 1
- action:twin_feint: 1
- action:twin_parry: 1
- action:twirling_throw: 1
- action:unbalancing_finisher: 1
- action:united_assault: 1
- action:vampiric_spell: 1
- action:vicious_swing: 1
- action:widen_spell: 2
- dedication-reminder: 28
- import:automated: 87
- import:resolved: 2267
- manual-fallback: 1045
- mixed-manual-fallback: 4
- rank-1:automated: 82
- rank-1:manual-fallback: 232
- rank-1:resolved: 400
- rank-1:reviewed-atomic-direct-save: 4
- rank-1:save-outcomes: 83
- rank-2:automated: 102
- rank-2:manual-fallback: 356
- rank-2:resolved: 595
- rank-2:reviewed-atomic-direct-save: 10
- rank-2:save-outcomes: 112
- rank-3:automated: 110
- rank-3:manual-fallback: 494
- rank-3:resolved: 821
- rank-3:reviewed-atomic-direct-save: 16
- rank-3:save-outcomes: 161
- registered-stance: 17
- scoped-spell-evidence: 162
- structured-dedication: 75

## Catalog-wide rule registry structural readiness (not coverage)

Pinned rule-bearing roots: 4964; shape-admissible 75; shape-blocked 4889. 10861 active declarative elements. Runtime ownership and actual execution evidence remain separate.

| Rule key | Registered | Roots | Shape-admissible roots | Sole blocking key roots |
|---|---|---:|---:|---:|
| ItemAlteration | no | 924 | 0 | 365 |
| GrantItem | yes | 945 | 2 | 284 |
| ActiveEffectLike | yes | 846 | 11 | 206 |
| FlatModifier | yes | 1673 | 38 | 185 |
| Note | yes | 426 | 0 | 77 |
| AdjustDegreeOfSuccess | yes | 230 | 15 | 75 |
| BaseSpeed | no | 142 | 0 | 59 |
| Resistance | yes | 266 | 16 | 27 |
| AdjustModifier | yes | 171 | 2 | 24 |
| Strike | no | 121 | 0 | 23 |
| DamageDice | yes | 227 | 2 | 20 |
| CriticalSpecialization | no | 89 | 0 | 19 |
| Aura | no | 88 | 0 | 18 |
| ChoiceSet | no | 440 | 0 | 17 |
| RollOption | yes | 998 | 0 | 15 |
| AdjustStrike | no | 78 | 0 | 14 |
| Sense | no | 74 | 0 | 13 |
| CraftingAbility | no | 21 | 0 | 10 |
| MartialProficiency | no | 66 | 0 | 7 |
| ActorTraits | no | 50 | 0 | 7 |
| Weakness | yes | 20 | 1 | 3 |
| RollTwice | no | 7 | 0 | 3 |
| FastHealing | no | 6 | 0 | 3 |
| MultipleAttackPenalty | no | 5 | 0 | 3 |
| DamageAlteration | no | 69 | 0 | 2 |
| EphemeralEffect | yes | 26 | 4 | 2 |
| SpecialStatistic | no | 12 | 0 | 2 |
| CreatureSize | no | 24 | 0 | 1 |
| Immunity | yes | 22 | 0 | 1 |
| SpecialResource | no | 6 | 0 | 1 |
| SubstituteRoll | no | 6 | 0 | 1 |
| TokenLight | no | 91 | 0 | 0 |
| TokenEffectIcon | no | 55 | 0 | 0 |
| DexterityModifierCap | no | 12 | 0 | 0 |
| TempHP | no | 2 | 0 | 0 |

The CI artifact owned-rule-readiness.json includes exact source IDs and preflight issues. A sole blocking key is a prioritization hint, not a guaranteed whole-entry unlock.

## Mechanical dependency priorities (independent of coverage status)

Explicit requirements: 66 / 4368 source rows. Requirements not declared are review gaps, not proof of absent mechanics. Provisional declarations are incomplete. Counts rank low-level dependency opportunities; do not sum them into coverage totals.

| Concept | Stage | Reviewed sources | Provisional sources | Low-level sources |
|---|---|---:|---:|---:|
| modifier.proficiency | implemented | 0 | 19 | 19 |
| damage.weapon | implemented | 0 | 8 | 8 |
| effect.check-modifier | integrated | 0 | 8 | 8 |
| modifier.typed-stacking | implemented | 0 | 8 | 8 |
| resource.frequency | implemented | 0 | 8 | 8 |
| effect.duration | implemented | 0 | 7 | 7 |
| action.strike | implemented | 0 | 5 | 5 |
| check.degree-adjustment | implemented | 0 | 5 | 5 |
| check.roll | implemented | 0 | 5 | 5 |
| condition.apply | integrated | 0 | 5 | 5 |
| action.reaction-window | integrated | 0 | 4 | 4 |
| movement.ground-plan | integrated | 0 | 4 | 4 |
| action.reaction-debit | integrated | 0 | 3 | 3 |
| equipment.hands | implemented | 0 | 3 | 3 |
| target.reach | implemented | 0 | 3 | 3 |
| action.balance | defined | 0 | 2 | 2 |
| action.spend | integrated | 0 | 2 | 2 |
| check.degree | implemented | 0 | 2 | 2 |
| check.fortune-misfortune | implemented | 0 | 2 | 2 |
| damage.iwr | integrated | 0 | 2 | 2 |
| detection.observer-state | integrated | 0 | 2 | 2 |
| downtime.crafting | defined | 0 | 2 | 2 |
| movement.forced | integrated | 0 | 2 | 2 |
| movement.squeeze | defined | 0 | 2 | 2 |
| sense.precise-imprecise | integrated | 0 | 2 | 2 |
| spell.cast | defined | 0 | 2 | 2 |
| vitality.healing | integrated | 0 | 2 | 2 |
| action.aid | defined | 0 | 1 | 1 |
| action.demoralize | defined | 0 | 1 | 1 |
| action.disarm | defined | 0 | 1 | 1 |
| action.grapple | defined | 0 | 1 | 1 |
| action.recall-knowledge | defined | 0 | 1 | 1 |
| action.shove | defined | 0 | 1 | 1 |
| action.subordinate | defined | 0 | 1 | 1 |
| action.treat-wounds | defined | 0 | 1 | 1 |
| action.trip | defined | 0 | 1 | 1 |
| action.tumble-through | defined | 0 | 1 | 1 |
| check.secret | integrated | 0 | 1 | 1 |
| condition.escape | integrated | 0 | 1 | 1 |
| condition.frightened-decay | integrated | 0 | 1 | 1 |
| condition.modifiers | integrated | 0 | 1 | 1 |
| condition.value | implemented | 0 | 1 | 1 |
| damage.basic-save | implemented | 0 | 1 | 1 |
| damage.combat-application | implemented | 0 | 1 | 1 |
| damage.massive | integrated | 0 | 1 | 1 |
| damage.persistent-apply | implemented | 0 | 1 | 1 |
| damage.persistent-tick | integrated | 0 | 1 | 1 |
| detection.seek | implemented | 0 | 1 | 1 |
| detection.sneak | integrated | 0 | 1 | 1 |
| effect.aura | defined | 0 | 1 | 1 |

The JSON report includes every declared dependency and source identity. No mechanical inventory entry overrides player automation classifications.

## Reviewed options and remaining work
| Option | Category | Status | Evidence / limitation | Verification |
|---|---|---|---|---|
| Acute Scent | class | unimplemented | Imprecise scent detection not implemented in reviewed handoff. ([code](../docs/LOW_LEVEL_BARBARIAN_HANDOFF.md)) | Unverified |
| Adaptive Stratagem | class | engine | Optional initiative-triggered replacement of one eligible prepared tactic with another genuinely acquired tactic in the folio; no new grant, duplicate, or capacity increase. Revalidated against live daily projection. Reviewed for level 1–4 folios. ([code](../src/lib/rules/integration/initiativeFreeActions.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4.cases.ts) |
| Adopted Ancestry | general | partial | Feat access implemented; physiological requirements need judgment. ([code](../src/lib/ancestryFeatSlots.ts)) | Unverified |
| Ageless Spirit | ancestry | partial | Owned daily untrained ordinary skill choice uses shared temporary trained proficiency and actual authored check settlement; permanent rank unchanged. Exact-head verification and fixed-check coverage pending. ([code](../src/lib/ancestryPreparedChoices.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Ambush Awareness | ancestry | partial | Actual equal-initiative encounter tie priority over opponents regardless of initiative statistic; existing imported FlatModifier handles Perception initiative. Exact-head verification pending. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Animal Elocutionist | ancestry | partial | Source-owned animal communication in authored animal opportunities plus existing impression modifier. Campaign authoring and CI pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Animal Speaker | ancestry | partial | Owned level-five feat permits authored animal conversation; typed impression bonus stacks normally with existing specializations. Acquisition prerequisite and campaign adoption unverified. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Aquatic Conversationalist | ancestry | partial | Source-owned communication and typed +1 impression on explicitly aquatic/amphibious animals using existing authored animal opportunity. Campaign authoring and CI pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Arcane Sense | skill | partial | Builder and staged advancement grant fixed-rank at-will Detect Magic (rank 1, 3 at master, 4 at legendary Arcana), usable for authored utility tasks and repeated exploration without slots. Tactical aura localization and legacy imported pool reconciliation remain incomplete. ([code](../src/lib/rules/spellcasting/arcaneSense.ts)) | [test reference](../tests/campaign-exploration.test.ts) |
| Area Armor | class | engine | Medium or heavy armor and exact acquired feat grant adjacent allies +1 circumstance to Reflex saves against geometric areas (+2 at master). Typed stacking, true area ownership, footprint adjacency and line of effect apply on native spell, reviewed creature/save activities and geometrically resolved hazards. Abstract mapless hazards do not establish adjacency. ([code](../src/lib/rules/combat/classFeatPassives.ts)) | [test reference](../tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| Armored Regiment Training | class | engine | Native party travel uses the ordinary unpenalized armor Speed baseline with an exact owning Commander; normal travel uses the source-worn armor Speed with Strength relief. Encumbrance remains independent. Shared inventory and rest owners reduce heavy armor Bulk and waive armor sleep fatigue. Legacy imported totals are not rewritten where their baseline is ambiguous. ([code](../src/lib/campaigns/explorationTime.ts)) | [test reference](../tests/campaign-exploration.test.ts) |
| Artillerist Dedication | archetype | unimplemented | Acquisition is accepted with no effect: the feat is on the sheet and nothing in play reads it. ([code](../src/lib/archetypeCombatUtilityBatch.ts)) | Unverified |
| Assisting Shot | class | partial | Native Strike follow-up modifier; other attack routes not fully migrated. ([code](../src/lib/compendium/characterRules.ts)) | Unverified |
| Banner's Inspiration | class | partial | Native paid Brandish Flourish requires the held banner; visual allied aura, frightened reduction, choice of one mental effect with original save and recipient-owned all-casters 10-minute immunity after retry. Failed-save consequence replay and compiled mental effects remain incomplete. ([code](../src/lib/rules/integration/l4ClassFeatActions.ts)) | [test reference](../tests/l4-class-feat-actions.test.ts) |
| Barbarian Dedication | archetype | partial | Rage base damage and AC penalty integrated; instinct anathema contextual. ([code](../src/lib/rules/integration/dedicationCombatEffects.ts)) | [test reference](../tests/archetype-dedications.test.ts) |
| Blood Calls Blood | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Blood Like Water | ancestry | partial | Owned Samsaran level-five feat sets ordinary persistent bleed recovery DC to 10 and reduces the successful native Stop Bleeding First Aid recovery check to DC 5. Other assisted-recovery adapters remain unverified. ([code](../src/lib/ancestryHeritageRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Bouncy Goblin | ancestry | partial | Native Acrobatics grant and duplicate replacement; reviewed contextual Tumble Through bonus. Exact heritage acquisition now tested. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Break Things! | ancestry | partial | Level-scaled hardness bypass for admitted melee Strikes against published restraint objects, through shared object durability arithmetic. Other object strike routes not newly verified. ([code](../src/lib/ancestryCombatPassives.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Brutish Shove | class | partial | Strike and off-guard implemented; optional forced displacement manual. ([code](../src/lib/compendium/characterRules.ts)) | Unverified |
| Burn It! | ancestry | partial | Fire spell, persistent fire and alchemical Strike slice; live Strike scaling consumes explicit source item level, with minimum fallback for unknown levels. Equipment-catalog projection, import format parity and all persistent/status stacking remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Cat's Luck | ancestry | partial | Daily fortune choice; alternate check routes and day settlement need verification. ([code](../src/lib/ancestryReactions.ts)) | Unverified |
| Catfolk Dance | ancestry | partial | Adjacent target check, typed Reflex penalty and critical off-guard; persistence and overlapping effects need review. ([code](../src/lib/rules/integration/ancestryActions.ts)) | [test reference](../tests/player-verification/catfolk-dance.test.ts) |
| Catfolk Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Catfolk Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Chemical Purification | class | engine | Exact acquired alchemist feat selects the qualifying lower-tier Alchemist's Fire or Ghost Charge, pays the ordinary vial and action, and shares one total additive per round. A hit adds persistent vitality only to undead or void-healed creatures; a critical hit doubles the dice. Existing bomb effects are preserved and Quick Vials reject additives. ([code](../src/lib/rules/integration/alchemistActions.ts)) | [test reference](../tests/alchemist-oracle.test.ts) |
| Childlike Plant | ancestry | partial | Deception grant; heritage prerequisite and Impersonate mechanics need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Clawdancer Dedication | archetype | unimplemented | Acquisition only adds two stance names to the sheet; nothing in play reads it. ([code](../src/lib/archetypeCombatUtilityBatch.ts)) | Unverified |
| Clotting Elixirs | class | engine | Actual source-owned infused healing elixir grants an immediate DC 10 flat check against persistent bleed through the paid native drink. The creator, not the recipient, must own the feat. Both prepared and Quick Alchemy doses use this path; unrelated persistent damage, living eligibility and failed attempts preserve normal rules. ([code](../src/lib/rules/integration/healingConsumableAdmission.ts)) | [test reference](../tests/rules-alchemical-healing-doses.cases.ts) |
| Cobra Stance | class | partial | Native stance, attack, Fortitude bonus and poison resistance; imported attack and venomous trait coverage not established. ([code](../src/lib/rules/integration/classStanceActions.ts)) | [test reference](../tests/level4-class-feats.test.ts) |
| Combat Assessment | class | engine | Owned Fighter or Commander (or exact acquired feat) paid melee Strike; hit offers immediate optional Recall Knowledge, critical hit gives +2 circumstance. Shared recipient-owned all-casters elapsed 24-hour immunity on use, including missed attacks; trusted encounter clock required. ([code](../src/data/compendium/authored-programs.json)) | [test reference](../tests/rules-atomic-strike.fighter-activities.cases.ts) |
| Combat Grab | class | partial | Native hold; overlapping holds and broader Escape integration remain partial. ([code](../src/lib/compendium/characterRules.ts)) | Unverified |
| Communal Crafting | skill | partial | Native downtime project accepts trained Crafting helpers when leader or helper owns feat; reserves each actual duration and discounts only the leader's successful project using Earn Income. Alternate GM-approved skills are not yet automated. ([code](../src/lib/campaigns/crafting.ts)) | [test reference](../tests/campaign-crafting.cases.ts) |
| Cooperative Nature | ancestry | partial | Existing compiled typed Aid bonus; actual skill-check regression added; other Aid paths need whole-entry review. ([code](../src/lib/rules/imports/runtimeModifiers.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Cringe | ancestry | partial | Critical Strike reaction and reduction; 24-hour immunity persistence needs review. ([code](../src/lib/ancestryReactions.ts)) | [test reference](../tests/player-verification/cringe.test.ts) |
| Demonbane Warrior | ancestry | partial | Existing compiled demon-target damage scaling; sin vulnerability secondary clause remains open. ([code](../src/lib/rules/imports/strikeFeatModifiers.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Dousing Spell | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Draconic Sycophant | ancestry | partial | Typed Perception and save bonus against explicit dragon source; immediate Make an Impression social route not implemented. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Dragon's Presence | ancestry | partial | Fear save degrees with Dragonscaled heritage; Demoralize helper requires live-call verification. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Dread Striker | class | engine | Shared attacker-specific off-guard against frightened targets. ([code](../src/lib/playerRules.ts)) | [test reference](../tests/level4-class-feats.test.ts) |
| Dwarven Doughtiness | ancestry | partial | Frightened decay helper; encounter variants need testing. ([code](../src/lib/ancestryFeatEffects.ts)) | Unverified |
| Dwarven Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Dwarven Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Efficient Alchemy (Alchemist) | class | engine | Exact acquired class feat raises Advanced Alchemy daily capacity to 6 + Intelligence and doubles ordinary alchemical consumable batches without additional setup or downtime per batch. Each dose has ordinary ingredient cost and subsequent crafting progress is unchanged; magical potions and other gear are unaffected. ([code](../src/lib/campaigns/crafting.ts)) | [test reference](../tests/campaign-crafting.cases.ts) |
| Elucidating Vision | ancestry | partial | Exact owned level-one Samsaran feat supplies darkvision to the live vision resolver independently of Rage. Character sheet presentation and other sight adapters not newly verified. ([code](../src/lib/playerBarbarianRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Elven Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Elven Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Empathy Incarnate | ancestry | partial | Actual DC reduction on authored Diplomacy impression/request including Assurance; rolled Gather Information critical failure upgrade and rolled success upgrade against explicit lower-level target. Fixed-result degree handling and campaign context adoption remain pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Esteemed Visitor | ancestry | partial | Critical failure to failure on rolled Diplomacy Gather Information and Make an Impression in explicitly authored settlement context. Dialogue shares context. Existing hotspot adoption and CI pending. ([code](../src/lib/rules/exploration/authoredSkillActions.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Everflowing Revelry | ancestry | partial | Existing inflicted-Sickened save modifier plus native potion/elixir exception and Retch recovery modifier. Other consumption routes and exact-head CI unverified. ([code](../src/lib/ancestrySaveRules.ts)) | [test reference](../tests/ancestry-faun-drink.cases.ts) |
| Extra Squishy | ancestry | partial | Native Acrobatics grant and duplicate replacement; Squeeze outcome and forced movement DC still manual. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Eye for Treasure | ancestry | partial | Native Crafting grant and Crafter's Appraisal grant; Recall Knowledge and Identify Magic routes require review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Fantastic Leaps | ancestry | partial | Horizontal Leap distance and legal landing preview use owned source bonus. Vertical Leap clause not implemented. ([code](../src/lib/rules/combat/jumping.ts)) | [test reference](../tests/rules-jumping.test.ts) |
| Far Lobber | class | engine | Shared bomb weapon profile upgrades the range increment of owned alchemical bomb throws to 30 ft without reducing a longer increment, including versatile vials; published divine splash items are separate. Incorrect source and absent ownership do not contribute. ([code](../src/lib/rules/integration/alchemistActions.ts)) | [test reference](../tests/alchemist-oracle.test.ts) |
| Far Shot | class | engine | Shared range increment affects range penalties and maximum range. ([code](../src/lib/playerRules.ts)) | [test reference](../tests/level4-class-feats.test.ts) |
| Fearsense | ancestry | partial | Live imprecise scent route supports 30 feet normally and 60 against Frightened targets; uses existing scent geometry, no automatic observed state. ([code](../src/lib/ancestryCombatPassives.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Feather Step | general | engine | Owned general feat enables the shared native Step into ordinary difficult ground; retains movement restrictions and ordinary Stride cost. ([code](../src/lib/rules/combat/movementTraversal.ts)) | [test reference](../tests/rules-ground-movement-consequences.cases.ts) |
| Fey Fellowship | ancestry | partial | Perception and saves against explicitly identified fey; social action remains manual. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Fire Savvy | ancestry | partial | Ordinary persistent fire recovery DC 10 and shared validated appropriate-assistance DC 5; smoke/ash suffocation success upgrade and fire assistance callers not newly verified. ([code](../src/lib/ancestryCombatPassives.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| First World Magic | ancestry | partial | Native cantrip choice and tradition; spell effects and heritage variants unverified. ([code](../src/lib/ancestryFeatEffects.ts)) | Unverified |
| Flexible Spellcaster Dedication | archetype | unimplemented | Acquisition only adds a text line to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Forlorn | ancestry | partial | Existing compiled emotion save bonus and degree adjustment; regression added against live save path. ([code](../src/lib/rules/imports/inheritedCheckEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Friend of Fear | ancestry | partial | New Frightened applications through shared recipient condition grants reduce value by one, independent of turn-end reduction; bypassing legacy grant paths not newly verified. ([code](../src/lib/ancestryCombatPassives.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Friend to All | ancestry | partial | Typed +2 circumstance modifier to modeled target-scoped Diplomacy activities with explicit non-fey/non-humanoid creature type. Unknown type and contradictory excluded traits receive no bonus. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| General Training | ancestry | partial | Prerequisite-free common general feat choices; other prerequisites remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/class-feats.test.ts) |
| Geomancer Dedication | archetype | unimplemented | Acquisition is accepted with no effect: the feat is on the sheet and nothing in play reads it. ([code](../src/lib/archetypeCombatUtilityBatch.ts)) | Unverified |
| Gnome Obsession | ancestry | partial | Lore choice, rank and Assurance helper; live Lore integration unverified. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/class-feats.test.ts) |
| Gnome Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Goblin Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Goblin Song | ancestry | partial | Resolver check, target scaling, condition, immunity and expiration. Full cross-session immunity and alternate checks not certified. ([code](../src/lib/rules/integration/ancestryActions.ts)) | [test reference](../tests/player-verification/goblin-song.test.ts) |
| Goblin Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Grasping Reach | ancestry | partial | Grip toggle, reach and damage die, equipment invalidation; manipulate reaction and all alternate weapon routes need review. ([code](../src/lib/rules/integration/ancestryActions.ts)) | [test reference](../tests/player-verification/grasping-reach.test.ts) |
| Guiding Shot | class | engine | Native ranged weapon Flourish Strike, +1 circumstance on hit or +2 on critical hit to the very next other creature’s attack against the target. The source shooter cannot consume it; it expires at the source’s next turn. Shared attack modifier/consumption and typed stacking. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4-books.cases.ts) |
| Halfling Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Halfling Luck | ancestry | partial | Daily fortune choice; alternate check routes and day settlement need verification. ([code](../src/lib/ancestryReactions.ts)) | Unverified |
| Halfling Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Hampering Stance | class | engine | Native stance grants dynamic five-foot difficult terrain to enemies only; current footprint, elevation and line of effect apply, no effect after stance ends or owner is defeated. The shared path search and paid movement traversal double cost and prevent Step. ([code](../src/lib/rules/combat/hamperingStanceTerrain.ts)) | [test reference](../tests/l4-hampering-and-hurl.test.ts) |
| Handy with your Paws | ancestry | partial | Typed +1 Crafting for exact source-owned nonmagical shield on native Quick Repair path. Junk-backed kit exemption and ordinary recovery repair pending. ([code](../src/lib/rules/exploration/repairFeats.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Harmlessly Cute | ancestry | partial | Shameless Request grant; Deception initiative helper and social skill feat need verification. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Healing Bomb | class | engine | An exact owned infused Elixir of Life additive uses the ordinary held-dosage native Interact action. Target any creature within 20 feet and line of effect; the living primary receives its ordinary drink effect, living adjacent creatures on either side receive the number of healing dice in HP. Source, held stock, reach, creator and physical admission are checked. ([code](../src/lib/rules/integration/nativeHealingConsumable.ts)) | [test reference](../tests/rules-native-mutagen-bestial.cases.ts) |
| Illusion Sense | ancestry | partial | Explicit illusion Perception/Will check adapter; automatic secret disbelief trigger and all callers not verified. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Improvised Repair | general | partial | Native three-action patch on possessed broken shields, recovery, shoddy AC, Shield Block, damage and normal Repair lifecycle, save state. Non-shield equipment lacks durability and related shoddy checks. ([code](../src/lib/rules/integration/combatRepair.ts)) | [test reference](../tests/rules-atomic-strike.manipulate-sequence.cases.ts) |
| Iron Fists | ancestry | partial | Native fist trait mutation; imported and alternate unarmed attacks need review. ([code](../src/lib/pf2eBuilderData.ts)) | Unverified |
| Jotun's Eyes | ancestry | partial | Source-owned Jotunborn feat projects darkvision in existing visibility resolver; sheet display and other sight routes not newly verified. ([code](../src/lib/playerBarbarianRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Kobold Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Kobold Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Larger Than Life (Guardian) | class | engine | Heavy armor projects one-size-larger for source-owned ordinary Athletics maneuver comparisons on either side, native Disarm, maneuver Strike follow-ups, monster Grab, Knockdown and Swallow Whole admission. Actual footprint, reach, creature size and unrelated checks unchanged. ([code](../src/lib/rules/combat/athleticsManeuvers.ts)) | [test reference](../tests/rules-athletics-maneuvers.cases.ts) |
| Leshy Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Long-Distance Taunt | class | engine | Owned feat changes the ordinary Taunt targeting radius to 120 ft, not its action cost, senses or expiration; native dispatch rejects non-owning and out-of-range actors. ([code](../src/lib/rules/integration/guardianActions.ts)) | [test reference](../tests/rules-atomic-strike.guardian-taunt.cases.ts) |
| Lunge | class | partial | Native extended-reach Strike; maneuver alternatives manual. ([code](../src/lib/compendium/characterRules.ts)) | [test reference](../tests/rules-atomic-strike.test.ts) |
| Mage's Field Dressing | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Marshal Dedication | archetype | partial | Position-derived fear save aura; whole entry not exhaustively verified. ([code](../src/lib/rules/integration/dedicationCombatEffects.ts)) | Unverified |
| Medic Dedication | archetype | partial | Healing and immunity override implemented; hourly master cooldown approximated by encounter. ([code](../src/lib/rules/integration/dedicationCombatEffects.ts)) | [test reference](../tests/archetype-dedications.test.ts) |
| Mighty Dragonet | ancestry | partial | Permanent Tiny-to-Small upgrade through native sheet creation, ancestry advancement and initial tactical placement. No retraining implementation; exact-head verification pending. ([code](../src/lib/ancestryMovement.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Morph-Risen | ancestry | partial | Existing +1 circumstance against morph/polymorph plus success upgrade on explicitly enemy-origin spell saves. Other hostile effect routes and ambiguous allegiance not inferred. ([code](../src/lib/ancestrySaveRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Mountain Strategy | ancestry | partial | Existing trait-scoped Strike damage and retaliation mark; live damage regression added; complete triggering paths need review. ([code](../src/lib/rules/imports/strikeFeatModifiers.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Natural Skill | ancestry | partial | Distinct skill choices; imported advancement parity unverified. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/class-feats.test.ts) |
| No Escape | class | unimplemented | Reactive pursuit requires a movement trigger and legal reaction path. ([code](../docs/LOW_LEVEL_BARBARIAN_HANDOFF.md)) | Unverified |
| Nocturnal Charm | ancestry | partial | Typed Lie, Gather Information and Make an Impression modifiers for source-verified humanoid owner and humanoid target; alternate owner creature type not implemented. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Nocturnal Tripkee | ancestry | partial | Exact level-one Tripkee acquisition supplies darkvision to the live vision resolver. First-level-only acquisition and retraining prohibition not newly verified. ([code](../src/lib/playerBarbarianRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Not So Fast! | class | engine | Active Hampering Stance, exact feat, reach, departure of a provoking move and unused reaction authorize the ordinary melee reaction Strike. Critical hit interrupts; success/failure reduce only the triggering move’s allowable distance by 10/5 ft; critical failure no penalty. Native continuation and replay verified. ([code](../src/lib/rules/integration/legacyReactiveStrike.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4.cases.ts) |
| Orc Ferocity | ancestry | partial | Transactional damage survival and daily use; alternate damage routes unverified. ([code](../src/lib/rules/effects/survivalReaction.ts)) | [test reference](../tests/rules-atomic-strike.monster-and-press-actions.cases.ts) |
| Orc Lore | ancestry | partial | Native Lore rank progression, two skills and duplicate replacement budget; imported parity and granted feat inventory need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Orc Sight | ancestry | partial | Vision projection; full source eligibility and import parity need review. ([code](../src/lib/ancestryFeatSlots.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Orc Weapon Familiarity | ancestry | partial | Native weapon category and rank projection; access and imported totals remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Otherworldly Magic | ancestry | partial | Native cantrip selection and spell profile; spell effects not certified. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/class-feats.test.ts) |
| Palatine Detective Dedication | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeDomainInnateFollowups.ts)) | Unverified |
| Past Life | ancestry | partial | Manual native advancement requires explicit untrained skill and new specific Lore in existing custom choice field. Grants trained proficiency and actual Additional Lore child with progression. Initial high-level builder choice and UI discoverability pending. ([code](../src/lib/advancementFeatParameters.ts)) | [test reference](../tests/foundry-compat-ancestry-advancement.test.ts) |
| Phalanx Formation | class | engine | The shared AC geometry suppresses only the intervening feat owner’s lesser cover against allied attacks on an enemy, not standard cover, enemies’ attacks, or other geometry. ([code](../src/lib/rules/combat/defensiveGeometry.ts)) | [test reference](../tests/rules-atomic-strike.guardian-taunt.cases.ts) |
| Pilgrim's Token | skill | partial | Free exact wooden symbol granted at creation and advancement; possession changes opposing initiative ties. Replacement attunement and legacy token import not yet implemented. ([code](../src/lib/rules/exploration/pilgrimToken.ts)) | [test reference](../tests/campaign-exploration.test.ts) |
| Poison Resistance | class | engine | Both eligible classes gain floor(level/2) poison resistance on actual damage packets plus +1 status against poison saves, using shared typed stacking and source ownership. ([code](../src/lib/playerRules.ts)) | [test reference](../tests/integration-early-class-progression.druid.cases.ts) |
| Practiced Paddler | ancestry | partial | Existing 15-foot Swim Speed now requires Paddler Shoony heritage and exact level-five feat ownership. CI pending. ([code](../src/lib/rules/combat/waterMovement.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Prairie Rider | ancestry | partial | Nature grant; traditional mount check remains open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Proud Nail | class | engine | The paid melee Flourish is selectable through the same Strike variants as other feats. It requires an active owned Taunt and its exact source-owned Off-Guard application from ignoring that Taunt; one/two/three extra weapon dice scale at levels 4/10/18. The native Strike handles MAP, hit/critical damage, and Flourish debit. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.guardian-taunt.cases.ts) |
| Punishing Shove | class | engine | Source-owned Shove damage now settles in the shared native paid Athletics transaction as well as the existing board route. Strength plus permanent rank-based bonus, doubled on critical success, no damage on failures, and independent of whether the movement is blocked. Shared damage/IWR and recorded dice. ([code](../src/lib/rules/integration/ordinaryAthleticsActions.ts)) | [test reference](../tests/rules-athletics-maneuvers.cases.ts) |
| Raise Haft | class | engine | Source-owned two-handed weapon held in its required grip grants ordinary paid Parry, +1 circumstance if the trait is newly granted or +2 if intrinsic. Unheld, one-handed and unowned weapons do not gain the feat bonus; the active effect ends on grip or duration loss. ([code](../src/lib/rules/combat/classFeatPassives.ts)) | [test reference](../tests/early-class-feat-grants.cases.ts) |
| Rapid Assessment | class | engine | Optional free initiative-triggered Recall Knowledge against one observed enemy, checked with live line and senses; shared skill selection and question resolution, no action debit. Invalid target or blocked line rejects. ([code](../src/lib/rules/integration/initiativeFreeActions.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4.cases.ts) |
| Reanimator Dedication | archetype | unimplemented | Acquisition is accepted with no effect: the feat is on the sheet and nothing in play reads it. ([code](../src/lib/archetypeCombatUtilityBatch.ts)) | Unverified |
| Recognize Spell | skill | partial | Visible, single-entry published enemy spell receivers use the actual casting tradition, secret rank DC check, common-spell identification floor and reaction debit; critical success gives +1 circumstance on the triggering native save. Attack AC, non-target observers, traps, multi-entry casters and recognition/misinformation display remain unsupported. ([code](../src/lib/rules/integration/spellRecognition.ts)) | [test reference](../tests/monster-rules.innate-save-spells.cases.ts) |
| Refined Motion in Darkness | ancestry | partial | Owned Wayang Sneak movement allowance increases by five feet, capped at Speed, through native reachability. Chained Sneak visibility exception pending. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Revivifying Mutagen | class | engine | Source-owned Alchemist or exact granted Concoction child pays one Concentrate action to heal floor(level/2)d6 and immediately ends the live mutagen via shared healing and expiry. Wrong class/source/no active mutagen reject. Grabbed does not create an erroneous manipulate flat check. ([code](../src/lib/rules/integration/revivifyingMutagen.ts)) | [test reference](../tests/rules-native-mutagen-bestial.cases.ts) |
| Rock Runner | ancestry | partial | Explicit stone terrain and Balance slice; map authoring and off-guard exception need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Rough Rider | ancestry | partial | Ride grant; mount targeting and wolf companion remain open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Saber Teeth | ancestry | partial | Native unarmed attack generation; source-specific traits and import parity require review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Scamper | ancestry | partial | Composed Stride, adjacency, Speed and Reactive Strike modifier; all movement variants need review. ([code](../src/lib/rules/integration/ancestryActions.ts)) | [test reference](../tests/player-verification/scamper.test.ts) |
| Scamper Underfoot | ancestry | partial | Scoped Acrobatics bonus and enemy-space surcharge relief in native Tumble Through; exact-head CI pending. ([code](../src/lib/ancestryMovement.ts)) | [test reference](../tests/rules-ground-movement-consequences.cases.ts) |
| Scar-Thick Skin | ancestry | partial | Ordinary persistent bleed recovery DC 10 and existing validated native Stop Bleeding assistance DC 5; other assistance adapters unverified. ([code](../src/lib/ancestryHeritageRules.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Seedpod | ancestry | partial | Native unarmed attack generation; source-specific traits and import parity require review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Set-Up Strike | class | engine | Native paid one-action Flourish Strike against an enemy; on hit grants scoped off-guard to the next allied attack, spent even on a miss and expires at the start of the source owner’s next turn. Other sides and the source attacker do not qualify. Shared Strike and spell attack consumers. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4-books.cases.ts) |
| Shield Spell Reinforcement | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Shield Warfare | class | engine | Wielded source-identified shield bash, boss, and spikes upgrade one weapon damage die using the shared weapon adjustment owner; other attacks, stowed shields and unowned/incorrect feat records are excluded. ([code](../src/lib/rules/integration/equipmentModeState.ts)) | [test reference](../tests/rules-atomic-strike.fighter-activities.cases.ts) |
| Shielded Recovery | class | engine | Source-owned shield hand counts only for Medicine toolkit use, not unrelated free-hand actions or a two-handed grip. Ordinary exploration treatment uses the existing owned toolkit authority; paid Battle Medicine on an adjacent ally applies typed +1 circumstance AC and Reflex even on failed treatment, expiring at source turn start or loss of adjacency. ([code](../src/lib/rules/integration/combatToolkits.ts)) | [test reference](../tests/character-inventory-combat.cases.ts) |
| Shielding Taunt | class | engine | One action and one Flourish; shield must be wielded. Raise Shield first, then source-owned auditory Taunt; deafened actor rolls the subordinate DC 5 flat check, which does not undo the raised shield. Target hearing, range and line are enforced; Taunt and shield use their normal clocks. ([code](../src/lib/rules/integration/guardianFollowups.ts)) | [test reference](../tests/noncore-priority-feats.test.ts) |
| Shoulder Check | class | engine | Native medium/heavy-armor one-action fist Strike even with occupied hands, or an actually worn eligible Gauntlet/Spiked Gauntlet. Scoped next melee off-guard on success, lasting until end of next source turn on critical success, and reciprocal scoped melee off-guard on critical failure. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4-books.cases.ts) |
| Siege Ritualist | archetype | unimplemented | Acquisition only adds a text line to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Slither | ancestry | partial | Grants Quick Squeeze without requiring Acrobatics training; Squeeze resolution remains manual. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Smoke Through Bamboo | ancestry | partial | Native Step allowance and difficult-ground cost gated by New Moon Sarangay heritage and exact level-five acquisition. Exact-head CI pending. ([code](../src/lib/ancestryMovement.ts)) | [test reference](../tests/rules-ground-movement-consequences.cases.ts) |
| Snare Setter | ancestry | partial | Crafting training and Snare Crafting grant; uncommon formula access and acquisition prerequisite unresolved. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Sniping Duo Dedication | archetype | unimplemented | Acquisition is accepted with no effect: the feat is on the sheet and nothing in play reads it. ([code](../src/lib/archetypeCombatUtilityBatch.ts)) | Unverified |
| Speak with Bats | ancestry | partial | Authored bat conversation, +2 typed impression/request gated by Nyktera heritage. CI pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Spell-Woven Shot | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Starlit Sentinel Dedication | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeDomainInnateFollowups.ts)) | Unverified |
| Stone Brawler Dedication | archetype | unimplemented | Acquisition only adds an action card to the sheet; nothing in play reads it. ([code](../src/lib/archetypeDomainInnateFollowups.ts)) | Unverified |
| Stonemason's Eye | ancestry | partial | Crafting training and Specialty Crafting fallback; unusual stonework detection remains open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Strong Tail | ancestry | partial | Native builder advancement raises Merfolk ancestry land Speed base to 15 while preserving existing modifiers; imported and independently staged character routes not newly verified. ([code](../src/lib/ancestryMovement.ts)) | [test reference](../tests/foundry-compat-ancestry-advancement.test.ts) |
| Sure Feet | ancestry | partial | Climb and Balance degree/off-guard helpers; live contexts need review. ([code](../src/lib/ancestryHeritageRules.ts)) | Unverified |
| Tactical Expansion | class | engine | Native builder persists each acquired level slot and two distinct eligible tactics; advancement supports repeating with a distinct pair; the actual folio grows, prepared capacity does not. Rejects duplicate pairs and over-budget slots. Legacy one-pair drafts remain readable. ([code](../src/lib/pf2eBuilderData.ts)) | [test reference](../tests/integration-early-class-progression.commander.cases.ts) |
| Tandem Onslaught | archetype | unimplemented | Acquisition only adds a text line to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Taunting Strike | class | engine | Paid native Flourish Strike, on either hit or miss it attempts the subordinate visual Taunt on the same target, with actual perception and duration. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.guardian-taunt.cases.ts) |
| Terrain Stalker | skill | partial | Explicit choice in native creation/advancement; a paid 5-ft Sneak within chosen difficult terrain while undetected by all enemies and outside 10 ft avoids the secret check. Campaign rubble and existing temporary snow supported; exploration approach-distance remains incomplete. ([code](../src/lib/rules/combat/terrainStalker.ts)) | [test reference](../tests/rules-ground-movement-consequences.cases.ts) |
| Titan Slinger | ancestry | partial | Sling-group damage die against Large+ targets; critical and imported weapon variants need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/player-verification/titan-slinger.test.ts) |
| Tusks (Orc) | ancestry | partial | Native unarmed attack generation; source-specific traits and import parity require review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/ancestry-passive-batch.test.ts) |
| Twin Parry | class | engine | Native action and typed AC; expires and invalidates on loss of equipment. ([code](../src/lib/playerRules.ts)) | [test reference](../tests/level4-class-feats.test.ts) |
| Unburdened Iron | ancestry | partial | Nonarmor speed penalty reduction; armor and selection not complete. ([code](../src/lib/ancestryFeatEffects.ts)) | Unverified |
| Undaunted | ancestry | partial | Existing compiled emotion save bonus and degree adjustment; regression added against live save path. ([code](../src/lib/rules/imports/inheritedCheckEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Undead Empathy | ancestry | partial | Explicit willing mindless undead context, simple request gate, higher-level controller requires critical success on actual outcome. Campaign authoring and CI pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Unsteadying Strike | class | engine | A paid melee Flourish Strike against an enemy on hit lowers the Fortitude DC for Grapple, Reposition, Shove and Reflex DC for Disarm by 2 circumstance until the source’s next turn. No Trip penalty, no rider on a miss, and ordinary typed stacking. ([code](../src/lib/rules/integration/publishedStrikeVariants.ts)) | [test reference](../tests/rules-atomic-strike.class-feats-l4-books.cases.ts) |
| Unwavering Guide | ancestry | partial | Owned Yaksha Scout grants every party member +2 circumstance initiative, nonstacking with other scouting; group Hustle clause not modeled. ([code](../src/lib/rules/combat/encounterExplorationSetup.ts)) | [test reference](../tests/integration-early-class-progression.ranks-speed-and-initiative.cases.ts) |
| Unwavering Mien | ancestry | partial | Sleep degree and mental-duration helper; live duration choice and all saves need review. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Vandal | ancestry | partial | Ignore first five Hardness for existing published restraint trap melee strike adapter; training and other unattended-object/Strike routes not yet wired. ([code](../src/lib/ancestryCombatPassives.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Very Sneaky | ancestry | partial | Sneak distance increase; chained Sneak visibility exception remains open. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Vigilante Dedication | archetype | unimplemented | Acquisition is accepted with no effect: the feat is on the sheet and nothing in play reads it. ([code](../src/lib/archetypeDomainInnateFollowups.ts)) | Unverified |
| Vindicator Dedication | archetype | unimplemented | Acquisition only adds a text line to the sheet; nothing in play reads it. ([code](../src/lib/archetypeClassArchetypes.ts)) | Unverified |
| Voice of the Night | ancestry | partial | Authored animal conversation permission for explicitly identified bats, rats and wolves, plus existing impression bonus. CI pending. ([code](../src/lib/ancestrySocialPassives.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Waterweave Tripkee | ancestry | partial | Source-owned amphibious breathing and trait projected at encounter setup, in addition to the existing Riverside swim speed. Sheet display and retraining not verified. ([code](../src/lib/rules/combat/aquaticPhysiology.ts)) | [test reference](../tests/ancestry-resistance-choices.cases.ts) |
| Well-Met Traveler | ancestry | partial | Diplomacy training and Hobnobber grant; granted social feat not certified. ([code](../src/lib/ancestryFeatEffects.ts)) | [test reference](../tests/level1-ancestry-rules.test.ts) |
| Woodcraft | ancestry | partial | Rolled forest Sense Direction degree adjustments; Subsist, Cover Tracks and separately tagged jungle context pending. ([code](../src/lib/rules/exploration/authoredSkillActions.ts)) | [test reference](../tests/campaign-ancestry-skill-access.cases.ts) |
| Cornucopia | focus | manual | Explicit manual druid order spell path; resource acquisition alone is not effect automation. ([code](../src/lib/compendium/basicDruidOrderSpell.ts)) | Unverified |
| Gravity Weapon | focus | partial | First weapon Strike ledger and spell effect; full cast routes not established. ([code](../src/lib/compendium/spellRules.ts)) | [test reference](../tests/rules-atomic-strike.ranger-and-sustain.cases.ts) |
| Heal Animal | focus | partial | One/two-action heal variants; complete targeting/cast paths not established. ([code](../src/lib/compendium/basicDruidOrderSpell.ts)) | Unverified |
| Tempest Surge | focus | partial | Explicit four-degree outcomes; full variant/ownership coverage not established. ([code](../src/lib/compendium/basicDruidOrderSpell.ts)) | Unverified |
| Untamed Form | focus | manual | Explicit manual druid order spell path; resource acquisition alone is not effect automation. ([code](../src/lib/compendium/basicDruidOrderSpell.ts)) | Unverified |
| Untamed Shift | focus | manual | Explicit manual druid order spell path; resource acquisition alone is not effect automation. ([code](../src/lib/compendium/basicDruidOrderSpell.ts)) | Unverified |

## Unmatched evidence entries
- feat:Root Magic (Pathfinder Player Core)
- feat:Dragging Strike (Pathfinder Player Core)
- feat:Bashing Charge (Pathfinder Player Core 2)
- spell:Wildfire (Pathfinder Player Core)
- spell:Crushing Ground (Pathfinder Player Core)
- spell:Rising Surf (Pathfinder Player Core)

See [machine-readable source rows](player-automation-report.json) and [methodology](PLAYER_AUTOMATION.md).

## Incremental verification

See [current verification freshness and test outcomes](PLAYER_VERIFICATION.md). Automation classification and test freshness are independent.
