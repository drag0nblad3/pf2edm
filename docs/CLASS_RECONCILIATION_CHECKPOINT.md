# Incomplete class integration checkpoint — do not merge

Source branch snapshot: #565 at c324fab538f655bde6c9e8d3c71b3c4847dc05d5.
Main snapshot: 9d6f2d0be5d9d270ee1607c3e15a8838fa0bf101.
This checkpoint has only the source branch as an ancestor; main MUST NOT be marked merged until all conflicts are resolved and integrated checks pass. Do not replace the active worker branch with this checkpoint.

The three-way comparison identified 229 class-branch paths, 217 upstream paths, 66 shared paths. Applied 151 nonoverlapping upstream blobs and nonconflicting exact line edits in 65 overlapping files; 20 overlapping files required no manual resolution. One large test patch was unavailable. Seven additional file conflicts were mechanically reconciled. 208 upstream paths differ from the original branch checkpoint; no unrelated source paths were introduced. This is not a passing build or proof of playability.

## Remaining reconciliation

- Character construction: CharacterBuilder, CharacterBuilderClassStep, DailyPreparationResources, DailyPreparationsPanel, FighterWeaponMasteryField, characterBuilderDefaults, characterBuilderDraft, characterBuilderChoices, characterBuildRecord, pf2eBuilderData, data/characterBuilder/classes, pf2eClassProgression, sourceClassProgression. Unify tagged class choices with #509 Commander folio, Necromancer dirge, Gunslinger way, class rank floors, avoid redundant UI or duplicate grants.
- Animist: both branches added incompatible `animist-apparitions.json` schemas. Reconcile the two consumers and generator against pinned source IDs; do not simply choose a JSON blob.
- Advancement and spellcasting: buildNativeSpellcasting, levelAdvancementDraft, preparedBookAdvancement. Preserve new Magus schedule and Studious book grants, Necromancer spell rank/Harm evidence, tagged/literal feature children, skill floors and choice validation.
- Encounter state: useTacticalEncounterState, encounterInitialization, encounterPartyFacts, tests/integration-checkpoint-authority. Preserve paid aura checkpoint authority and construct ownership; verify the actual checkpoint argument contracts.
- Runtime: dailyResources and types/pf2e/spells (Commander folio and squadmate ID compatibility); reachability, statistics, waterMovement, ownedDamageDefenses, runtimeModifiers, basicCombatActions, basicCombatState, combatDamage, dyingState, spellChecks, strikeChanges, strikeDamage, strikeDefensiveReactions, strikeWindows. Retain mutagen and timed consumable rules, kineticist and guardian changes, construct movement/damage/companion authorities. Resolve competing guardian intercept/redirect and dying protection implementations into one owner, not both. 
- Tests: integration-weapon-slot-progression.test.ts and rules-atomic-strike.test.ts. Preserve both suites and reconcile import order; no assertion removal. Finalize all tests and CI workflow after main is incorporated.

Before publication compare all original and upstream paths against resolved tree; incorporate any newer commits from either branch using expected-head compare-and-swap. Remove this checkpoint note from the final production tree. Run full compiler, typecheck, native action, character advancement, campaign and build checks. No tests executed locally, no census promotion.
