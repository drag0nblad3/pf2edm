# Campaign packs and modular rules

Campaign save-slot IDs identify playthroughs; `campaignDefinitionId` identifies the authored content pack. Missing IDs are legacy Starstone Echoes; unknown explicit IDs preserve their saved content and never inherit Starstone. Custom campaigns can import session modules independently. Only the Starstone pack uses its current specialized roadmap generator.

## Layout and extension
- `src/data/campaigns/definitions.ts`: metadata, roadmap, world-flag registry and isolation helpers.
- `src/data/campaigns/factory.ts`: initial state construction; register a new pack initializer here before adding a selectable pack.
- `src/data/campaigns/starstone/`: Starstone roadmap and flags; remaining authored session and NPC files can migrate incrementally behind compatibility exports.
- `src/lib/campaigns/saveMigration.ts`: save-slot upgrades and isolation, independent of React.
- `src/data/characterBuilder/`: independent authored ancestry, background, class, gear and spell-pool data.
- `src/lib/rules/combat/gridGeometry.ts`: shared geometry, re-exported by the existing combat engine.
- `src/lib/rules/`: preserve existing runtime context, imports, effects, resolution, composition and compiler contracts.

Keep session IDs and save keys stable; never inject another pack's NPCs, flags or authored sessions. Keep mechanically compiled data separate from campaign narrative data. Future generated compendium sharding must preserve stable IDs, generator reproducibility, and the current snapshot integrity checks. Add cross-pack migration and backup fixtures before expanding the registry.

Run `bun run campaign:test`, `bun run lint`, existing rules regressions and the normal build.

## Authored story library
The player first chooses an authored campaign story, then one of that story's independent playthrough saves. Register stories in AUTHORED_CAMPAIGN_DEFINITIONS and provide an initializer in factory.ts. Stories with no saves appear in the library too. The underlying save store remains flat for backward compatibility, grouped by campaign definition ID in library.ts. Custom and unknown imported saves remain readable but are not offered as authored new-playthrough choices. No placeholder campaign is presented as playable.

## File boundaries (second pass)
Starstone's six session graphs and their encounter data live under `src/data/campaigns/starstone/`; initial state, artwork lookup and standalone arena encounter selection are separate. Original source paths re-export unchanged names. Shared domain types live under `src/types/pf2e/`, and combat condition state, visibility, movement reachability and area geometry are independent modules. Iconic leveling priorities are in individual hero files under `src/data/characterBuilder/iconics/`. Do not edit compatibility facades for new content. Generated compendium snapshots are not rewritten in this pass.

## Cohesive module size target
Aim for 200–500 lines of hand-authored code or story content. Short facades and small standalone utilities are fine; do not pad them. Session node groups retain original order and stable node IDs, and encounters are divided at declaration boundaries. Tests consume an explicit source inventory rather than relying on legacy facade contents. Larger transactional functions may remain intact until their ownership boundaries are proven. Generated compendium JSON is governed by reproducible data generation and snapshot integrity, not the hand-authored line limit.

### Character data and spellcasting
Each iconic's initial sheet is created independently from `src/data/characterBuilder/iconics/roster/<hero>.ts`, with a separate starter/extended registry. The progression priorities remain separate. Spellcasting preparation/heightening and cast option/resource expenditure live under `src/lib/rules/spellcasting/`. Keep existing imports stable through compatibility exports.

### Screen and session boundaries
The campaign framework facade re-exports independent roadmap, downtime/vault and chronicle panels. Tactical token presentation is isolated in CombatBoardTokens; the scene error boundary is independent of SessionRunner. Session progress serialization, validation, transcript initialization and checkpoint pruning live in `src/lib/campaigns/sessionProgress.ts`. Keep scoped save-slot keys and prune obsolete combat checkpoints only after a successful parent write. Compendium cache, character rule inference and spell resolution are separated under `src/lib/compendium/`; the original compendium module remains a compatibility facade. Larger stateful screen controllers are deliberately retained until their dependencies can be extracted safely.

### Rule and generation boundaries
Enemy deduction, Recall Knowledge answer construction and check resolution now have distinct modules in `src/lib/rules/combat/`, with `enemyIntel.ts` preserving the old entry point. Compendium search vocabulary, feat eligibility and spell/action filtering live under `src/lib/compendium/`. Gear/rune level ceilings and expected wealth share `rules/progression/gearEconomics.ts`. Generated encounter geometry and scaling are separated from the Starstone-specific themes and rewards in `data/campaigns/starstone/generationTheme.ts`; the existing campaign guard still prevents other stories from inheriting these themes. Generated session assembly remains intact.

### Session recovery and encounter settlement
Session recovery actions (Treat Wounds, Repair, Refocus, fatigue, daily rest and preparations) live in `lib/campaigns/sessionRecovery.ts` with explicit inputs and setters; the screen continues to own state and persistence. Debrief record and reflection construction are in `lib/campaigns/sessionDebrief.ts`. Starstone relationship rewards are scoped to the Starstone definition, so other stories do not automatically gain its NPC ties. Encounter settlement in `lib/rules/integration/encounterSettlement.ts` validates restricted spell resources before creating the same completion payload; the board retains its input guards and warning display.

### Tactical camera and session presentation
`useTacticalCamera.ts` owns pan, zoom, gesture handling, animation frames, fit-to-map and camera cleanup without access to combat rules. The tactical board retains movement transactions and token effects. `useSessionTrialClock.ts` owns foreground trial timing; session progress retains its saved counters. `sessionPresentation.ts` resolves campaign NPC artwork and shopping access: only Starstone uses its authored fallback portraits and specific shopping node IDs; other stories retain their own NPC portraits and generic later-session merchant access.

### Combat targeting and movement projections
`rules/integration/combatTargetingPreview.ts` calculates spell targeting, movement reachability (including staged Sudden Charge and Running Reload), and lighting previews without screen state. `rules/combat/legacyBoardMovement.ts` centralizes existing forced-movement collision and placement rules, including mounted riders and grapple release. `enemyDeductionUpdates.ts` applies shared public-outcome deductions. The board continues to own transaction dispatch, prompts, and animation. Legacy movement semantics are deliberately preserved rather than expanding supported resolver actions in this refactor.

### Board action execution boundaries
`boardMovementActions.ts` owns the selected destination execution pipeline (resolver-first Stride/Step, staged Sudden Charge, Running Reload, and legacy skill movement, falling, hazards and reaction dispatch). Tile selection and target inspection remain in the board. `boardCompanionActions.ts` owns companion command, free actions, Act Together, support and mounting. `boardCheckActions.ts` owns sequential Hero Point prompts and prepared Aid. These are explicit adapters over existing state update and transaction ports, not new implementations of the resolver; existing execution order and rule coverage are retained.

### Spell entry and shared combat effects
`boardSpellEntry.ts` handles cast-option validation, spellstrike entry, variable action choices, target selection and aura sustain; spell execution still uses the existing board callback. `boardEffectActions.ts` centralizes legacy damage, healing and action-debit adapters over the shared resolvers, preserving pending Magic Shield reactions, dying initiative shifts and presentation callbacks. The remaining spell resolution pipeline is not duplicated or moved in this batch.

### Consumable execution and turn lifecycle
`boardConsumableActions.ts` owns the legacy offensive and restorative consumable paths, their targeting, condition effects, action expenditure and inventory ledger. `boardTurnLifecycle.ts` owns persistent-damage ticks, summon expiration, initiative progression, action refresh, linked companion resets, duration ticks and recovery checks. Screen-specific selection resets and pending prompt/transaction guards remain in TacticalCombatBoard. Existing ordering and mechanics are intentionally preserved; this extraction does not increase automation coverage.

### Active class features and secret checks
`boardClassActions.ts` owns active class feat execution, including kinetic blasts, rage, Battle Medicine, paired strikes and class action selection. Resolver-supported activities retain their existing transaction dispatch. `boardSecretChecks.ts` owns Recall Knowledge, Hide and Seek, including the separation between public log text and GM detail. Board state and UI prompts remain under the original screen's control.


### Tactical skill action execution
`boardUtilitySkillActions.ts` handles Escape, Aid preparation, Take Cover and Regrip. `boardManeuverActions.ts` handles Demoralize, Trip, Shove, Grapple, Disarm and Feint, retaining the existing Hero Point decision timing, action costs, check modifiers, deductions and consequences. The screen still checks active actor eligibility and restrained-action restrictions before dispatch. This is an extraction of existing behavior, not a new maneuver rules implementation.

### Strike resolution boundary
`boardStrikeActions.ts` owns resolver-first Strike routing and the legacy fallback, including attack checks, weapon attempt history, defensive reaction prompts, Hero Point rerolls and damage delivery. `boardCriticalSpecialization.ts` owns legacy weapon-group critical specialization effects; class actions now share the Strike options contract rather than defining a duplicate. Screen callbacks remain responsible for state publication, transaction dispatch and presentation. No intentional changes to attack or reaction timing.
