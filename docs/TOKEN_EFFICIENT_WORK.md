# Token-efficient repository work

Read relevant modules and ranges, not entire screen files or database shards. Prefer 200–500-line responsibility-based modules. The 24 KB source budget is a guardrail, not a reason to create tiny files. Existing oversized files are grandfathered at their current byte count and should shrink over time. Update the baseline downward after extraction; never increase it to hide growth.

- `node scripts/audit-source-size.mjs` lists largest modules and estimated token counts.
- `node scripts/audit-source-size.mjs --check` rejects new oversized modules and growth beyond existing limits.
- `node scripts/query-source.mjs --name "Frightful Presence" --type action --limit 5` searches source data without printing entire shards.
- `node scripts/query-source.mjs --pack feats --rule GrantItem --level 1 --limit 10` filters by mechanical concept.
- `node scripts/query-source.mjs --id EXACT_ID --full` returns an exact complete source document, including embedded items.

Query output is JSONL. It streams archive records; it does not yet use a persistent index or validate archive digests. Use the existing integrity checks for authoritative imports.

Refactor priorities: TacticalCombatBoard (move rule execution to shared engine, extract UI and state), SessionRunner, CharacterBuilder, large test suites, builder materialization, CampaignHub, basic combat actions. Preserve public exports and tests. Avoid splitting tightly coupled functions mechanically; extract explicit dependencies first.
