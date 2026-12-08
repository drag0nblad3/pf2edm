# Rust Belt Rumble activation blockers

Audit baseline: main `42ef21ffa34e9f7a5407342e8277a6380ba89f3c`, pinned source revision `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`. Scope: draft first region, not the existing Starstone census. The first region remains non-selectable. Source template identities are valid but neither full class builds nor verified autonomous actors.

## Shared integration gaps (observed)
- `src/lib/rules/integration/encounterSettlement.ts`: battle outcome is active/victory/defeat and payload is boolean victory. HP is clamped to at least one at settlement. This cannot faithfully distinguish draw, both withdrawals, referee medical resolution or unresolved dying/death. Extend authoritative settlement and campaign continuation rather than mapping a draw to victory or bypassing restricted spell/resource validation.
- `src/types/pf2e/combat.ts`: objective kinds are interact_check, morale_surrender and survive_rounds, with optional end-combat-on-complete as victory. This is not bilateral scoring. Draft objectiveScoring.mjs consumes authoritative snapshots only; actual board must produce them through native round boundaries and legal Interact transactions. It does not validate positions, carried objects, reach, active participant state, minion ownership, action cost or referee events. Those belong to existing rules and ownership contracts.
- `src/lib/campaigns/sessionSettlement.ts`: existing completed-session idempotency is useful, but pending XP advancement and focus/HP conventions are not equivalent to the tournament's milestone and recovery policies. Integrate with existing settlement and clock rather than duplicating purse/resources.
- `src/lib/campaigns/sessionProgress.ts`: save keys scoped by playthrough/session; no tournament objective receipt ledger. Bind new typed data to native combat checkpoint and parent campaign settlement with versioned validation and atomic receipts. Standalone draft modules are not persistence authority.
- Combat sides and multi-faction support require further review; three-way matches remain later work. Existing AI tactics enum is coarse and cannot be treated as evidence of rival team coordination.

## First-region source census
Read imported creature records and hazard record at baseline. All 14 templates contain imported special abilities marked reference-only in source notes; some individual abilities may have supported runtime handlers, but no whole-profile automation is certified. Do not remove abilities to manufacture coverage. Prioritize by actual roster usage and mechanical impact:
| Profile | Source evidence needing review |
|---|---|
| Dockhand | Heft Crate, Swig, omitted Bottle strike |
| Miner | Piton Pin |
| Apprentice | Apprentice's Ambition, dagger strike variant |
| Dwarf Smith | Crack the Shell, Temper Armament, Blacksmithing Specialist, Light Hammer variant |
| Fisher | Fishhooked, conditional Perception, Spear/Fishing Line variant |
| Drover | Lasso, Hogtie, Whistling, whip maneuvers/reload |
| Servant | Protective Platter, Quick Catch, Raise a Shield, conditional AC/save, Cutlery variant |
| Urchin | Collaborative Thievery, Pickpocket, omitted Rock strike |
| Guard | Reactive Strike, conditional Perception and reload (review actual supported path) |
| Bodyguard | Bodyguard's Reprisal and Bodyguard's Defense |
| Dancer | Fascinating Dance, Dance Specialist and dagger variant |
| Prisoner | Sneak Attack, Surprise Attack, You're Next |
| Wolf | Pack Attack, Knockdown and jaws rider |
| Giant Rat | Putrid Plague, jaws disease rider, alternate movement |
| Slamming Door | Exact published trigger, disable and effect; validate native hazard behavior and placement |

None of these labels assert unsupported or supported handler coverage absent runtime inspection and regression evidence. All source strike IDs were retained in the draft data; use existing compendium translator, never duplicate stat blocks. The first region is still blocked on legal class-derived rival profiles as well as manual content review. Replace inappropriate placeholder NPC roles (especially warpriest, alchemist, kineticist, oracle) with legal builds or source-derived NPC profiles before exposing playable content.

## Tested isolated scope
Competition primitives and objective scoring have focused tests for idempotence, conflicts, deterministic ranking, qualification, contest scoring, bounded draws, unique relic deposits and timeout. They do not exercise native combat, saving, rewards, or browser UI. The standalone test files can be run together with `node --test tests/tournament-competition.test.mjs tests/tournament-objectives.test.mjs`. Existing full campaign and rules checks still required. Final seed tiebreak is now explicit; double withdrawal allows no champion.

Next integration slice requires coordination with shared rules/board owners: generalize terminal outcome/settlement receipt, validate existing defeat continuation and saved resource states, then bind one objective format end-to-end before building the full tournament selector. Keep all unfinished routes fail closed.
