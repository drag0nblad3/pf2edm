# Rust Belt Rumble — levels 1–2 authoring handoff

The region has eight match drafts, six arena layouts, fourteen distinct pinned NPC/creature source templates, and one pinned simple hazard. See `rust-belt-rumble.json`. Source IDs and levels were read directly from the repository's pinned compendium at main 42ef21ffa34e9f7a5407342e8277a6380ba89f3c. Rival source templates are temporary combat-profile stand-ins (not equivalent to their declared class themes); do not label them fully automated or expose them as finished characters. Replace with legal source-backed profiles as available; do not silently remove source abilities to simplify runtime.

## Play sequence
Day 1: opening registration and low-threat fight. Day 2: relic scramble. Day 3: foundry match (simple Slamming Door hazard, published level 1). All three resolved appearances yield level 2, including losses and withdrawals. Day 4 is recovery/training and shopping. Days 5–6: two group bouts; day 7 optional beast exhibition; day 8 final or placement match, followed by awards and travel to region two. Each day uses existing campaign elapsed time, rest, and preparations, not automatic heals. Qualifiers are exhibitions for license and training; group results decide local placement. All results persist; no payout on replay.

| Match | PC level | Budget | Format |
|---|---:|---:|---|
| Opening Bell | 1 | 60 | elimination |
| Scrap Scramble | 1 | 80 | relic-scramble |
| Furnace Floor | 1 | 88 | elimination |
| Hold the Line | 2 | 75 | territory |
| Saints' Challenge | 2 | 75 | elimination |
| Beast Exhibition | 2 | 75 | elimination |
| Pit Championship | 2 | 120 | elimination |
| Placement Bout | 2 | 80 | elimination |

Budgets use four-PC encounter XP, including simple hazard one-fifth XP. Four level-0 opponents at party level 2 = 80 XP; current Iron Wall/Saints template rosters include one level −1 seat, so they are 75 XP. The beast exhibition is 75 XP. Actual objective difficulty and arena geometry still need playtests. All source attacks, reactions, passives and skill actions must be reviewed against the existing rules census. Use natural nonlethal strikes where available; ordinary lethal attacks use the published nonlethal penalty where legal. Source ability support has not been certified. Published stats are not copied or overridden.

## Required runtime contracts before activation
- Shared match settlement must accept victory, defeat, draw, surrender and withdrawal exactly once; preserve resources and injury state; no loss-to-retry coercion. Simultaneous outcomes and final ties need explicit rules.
- Board objective tracker needs authoritative round-end event, registered competitor eligibility, carried object ownership and drop/deposit interactions. Positions and score persisted atomically with match checkpoints. No separate combat engine.
- Offscreen results, group pairing, deterministic seed and ranking must persist; only two local rounds are intentionally scheduled. The group schedule and pair selection are now authored; deterministic offscreen result simulation and seed persistence remain unimplemented. The regional 16-team format remains a later contract.
- Map points are draft zero-based cells; walls block, cover cells require geometry review. Static cardinal connectivity and cell bounds pass the content check. Actual board map translation, cover/elevation, hazard triggers, artwork and AI remain unverified.
- Referee/medical intervention requires existing rule authority; no free resurrection or implicit nonlethal conversion. Withdrawal before initiative remains distinct from in-combat surrender. Final tied result may use one non-paying replay; higher group seed decides persistent ties.
- Payouts now have a GM Core-based party budget and standalone projections; exact contract opportunities, item access and actual expenditure remain unverified, set transaction keys and verify victory/loss routes. No automatic rune progression.
- Campaign selector must remain unmodified until this region passes its tests and save isolation gates.

## Next slice
Pure competition and objective scoring drafts are committed. See ACTIVATION_BLOCKERS.md for native settlement, authoritative round/deposit receipts, recovery, state and source automation blockers. Content checks now cover pinned IDs/levels, XP, variants, schedule and static geometry. Coordinate shared integration before registry activation.

## Group pairing and final variants checkpoint
The two-round local schedule is now explicit in the region data. The standings ledger uses 3/1/0, capped differential and persisted tie order, not the later full-round-robin head-to-head policy. Six opponent/route variants cover all possible opponents in championship (120 XP) and placement (80 XP); the original static Red Tide and local-placement drafts are examples only. Every variant still uses provisional NPC templates. Replaced provisional cash amounts with the shared level budget and bounded performance/sponsorship pools; actual equipment availability and optional contract encounter authoring remain outstanding. Final ties now use one optional non-paying replay, then higher completed group seed; double withdrawal awards no title. This policy must be disclosed before registration.
