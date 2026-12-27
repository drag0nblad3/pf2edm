# Campaign enemy completion

Follow [AGENTS.md](../AGENTS.md) and the [composition quick reference](COMPOSITION_QUICK_REF.md). Finish ordinary-play blockers by actual session order, starting at Session 0; then advance. Use the live placements and pinned identities, not substitute creatures, invented encounters, or balance/XP changes.

Sessions 3–4 were closed for Stage 1 ordinary gameplay by user approval on 2026-12-19 (not full whole-enemy census certification). Session 5 ordinary enemy gameplay was completed on PR #1159’s audited branch (not full census certification); recheck integrated evidence before advancing in session order through 9. Sessions 6–8 ordinary enemy combat was completed on 2026-12-24 (not full census certification); the tracker lists what was left out. Do not reopen working mechanics for rare permutations.

```sh
bun run census
node scripts/run-session-enemy-audit.mjs session-enemy-1-9.json --through-session-9
node scripts/run-session-enemy-audit.mjs --enemy-level 3 session-enemy-level-3.json --through-session-9
node scripts/run-session-enemy-audit.mjs --enemy-sessions 4,5 session-enemy-4-5.json
```

- Use `--enemy-sessions` to execute scoped enemy turns, Strikes, abilities, statblock and checkpoint probes without running the player census. This is ordinary-play evidence, not whole-entry certification.
- Retain the sessions 1–6 census baseline and separate opening tutorial evidence; report actual whole placements and ability/Strike occurrences distinctly, with exact-head results and unresolved eligible clauses.
- Fix shared native action admission, legal AI/targeting, owned defenses, named abilities, source statblock and checkpoint behavior. Reuse common primitives for weak/elite profiles, movement, effects, holds, reactions, spell ownership and damage; no enemy-only executors.
- DNI exclusions are explicit, not working automation; omit without replacement, keep eligible mixed clauses. Enemy ammo and throws follow AGENTS.md.
- Ordinary path and meaningful rejection evidence suffice for Stage 1; defer rare cross-route/terrain and lifecycle permutations. Do not claim full automation from partial or skipped evidence.

[Historical session audit and implementation batches](archive/SESSION_ENEMY_COMPLETION.md).
