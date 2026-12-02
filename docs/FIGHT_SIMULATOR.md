# Headless fight simulator (developer-only)

The harness under tools/fight-sim runs locally in Bun, without React, browser rendering, Gemini, remote data, or deployment. It imports the real encounter initializer, map/visibility/condition/attack/save/MAP helpers and actual cognition-aware enemy decision function. Normal game builds do not invoke or bundle the simulator.

## Quick start

    bun install --frozen-lockfile
    bun run fight:test
    bun run fight:sim -- --list
    bun run fight:sim -- --runs 100 --seed 42 --json fight-report.json
    bun run fight:sim -- --encounter <id> --difficulty standard --runs 500
    bun run fight:sim -- --encounter <id> --difficulty challenging --runs 1 --seed 42 --trace

Default matrix: all nine built-in encounters, all three enemy difficulty settings, 100 independent fights per cell, fresh copies of the four default level-2 heroes, tactical policy, 30-round cap. Same sequence of seeds for each difficulty (not identical random streams after actions diverge). --list prints encounter and character IDs. --party accepts comma-separated roster IDs; --party-file takes a JSON array of complete CharacterSheet objects. --encounter-file takes a CombatEncounterData object, including supported bestiary references. --flags selects conditional spawns and other flag effects; --template none/weak/elite applies the production template. --policy basic uses basic weapons/movement; tactical adds supported healing, spells, shields and medicine. --no-hero-points disables the benchmark's first-Strike reroll policy. --rounds changes the cap.

Results show victory/defeat/timeout counts separately, win rate (timeouts in denominator), Wilson 95% interval, mean rounds, downs, deaths, HP fractions, damage, resources spent and per-side action frequencies. JSON records seeds and configuration. One-fight trace records decisions and outcomes; replay a trial with --runs 1 --seed <base+i> and identical options. CI runs tests and a small report, and the manual workflow can run a larger matrix and upload JSON. Use a few hundred trials per cell for tuning, compare across seeds and party policies, and inspect anomalous fights rather than automatically targeting a fixed win percentage.

## Fidelity and limitations

This is a balance model, not an exact headless copy of the React combat executor. The enemy policy and core calculations are production code; action execution is a deliberately bounded simulation of Strikes, reload, Stride, Stand, Escape, Seek, Take Cover, supported enemy areas/debuffs, selected damage/healing spells, basic saves, dying/recovery, persistent damage, shield block, basic reactive strikes, and common weapon traits. It does not implement full feat/class action automation, all spell variants, focus spells, summons, companion/shared turns, advanced reactions, all movement hazards, tactical maneuvers, exact initiative repositioning on knockout, or the full board's special-case adjudication. Companion-bearing parties are rejected explicitly rather than receiving illegal independent turns. Prepared spell pools without prepared slots use the available rank pool and emit a warning. Imported reference-only abilities cannot be silently executed; the report flags them. Tactical player policy is a benchmark bot, not a human player, and uses target defenses to evaluate options. Spells are restricted to recognized numeric formulas and supported targeting; complex spells are omitted. No claim of exact RAW or real-world win rates. Compare results within this model; use gameplay checks for final balance.

The synchronous seeded RNG scopes Math.random around each isolated simulation so production dice and initiative use the same stream; never run concurrent asynchronous fights in the same JS process. For parallelism use independent processes. A capped round count and progress assertion prevent infinite loops.
