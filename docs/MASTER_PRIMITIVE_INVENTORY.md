# Master primitive inventory

Generated from source; do not edit directly. Run `node scripts/build-master-primitive-inventory.mjs` after adding, changing, moving or retiring a primitive. See [AGENTS.md](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/AGENTS.md) and [mechanical concept contract](CORE_MECHANICAL_CONCEPTS.md).

The sections overlap and must not be summed. A registration or implementation is not proof of complete automation. Compiler-only operations and module candidates are not credited as built primitives.

## Summary

| Evidence | Count |
| --- | ---: |
| Canonical mechanical concepts | 381 |
| defined | 56 |
| implemented | 80 |
| integrated | 245 |
| exclusive | 0 |
| verified | 0 |
| Native spell operation IDs | 28 |
| Compiler output IDs | 34 |
| Native primitive factory modules | 28 |
| RuleRegistry constructor registrations | 9 |
| Recipient effect registrations | 2 |
| Basic combat factory registration names | 102 |
| Rules modules indexed for reuse review | 1066 |

## Native spell operation bindings

Source: [src/lib/rules/integration/primitiveSpellBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellBinding.ts). Registered contracts, not blanket approval for every input.

- `check.save`
- `check.skill-diversion`
- `check.spell-attack`
- `choice.select`
- `condition.apply`
- `condition.impalement`
- `condition.lodged-projectile`
- `context.predicate`
- `counteract.condition`
- `counteract.light`
- `damage.apply`
- `damage.weapon-strike`
- `defense.timed`
- `effect.armed-check-bonus`
- `effect.attack-ward`
- `effect.illumination`
- `effect.immunity-window`
- `effect.next-attack-fortune`
- `effect.weapon-rune-upgrade`
- `healing.recurring`
- `modifier.timed`
- `movement.forced`
- `roll.shared-amount`
- `target.select`
- `terrain.zone`
- `vitality.healing`
- `vitality.stabilize`
- `vitality.temporary-hp`

## Compiler output vocabulary

Sources: [src/lib/rules/core/primitiveCompositionCompiler.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveCompositionCompiler.mjs), [src/lib/rules/core/primitiveSourceContracts.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveSourceContracts.mjs), [src/lib/rules/core/primitiveMovementContracts.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveMovementContracts.mjs). An unmatched operation is not proof of absence elsewhere; consult the module index before building it.

| Operation | Spell binding match |
| --- | --- |
| `attack.environmental-strike` | No literal match at this site |
| `check.save` | Registered |
| `check.skill-diversion` | Registered |
| `check.spell-attack` | Registered |
| `choice.select` | Registered |
| `condition.apply` | Registered |
| `condition.environmental-hold` | No literal match at this site |
| `condition.impalement` | Registered |
| `condition.increase` | No literal match at this site |
| `condition.lodged-projectile` | Registered |
| `counteract.condition` | Registered |
| `counteract.light` | Registered |
| `damage.apply` | Registered |
| `damage.persistent` | No literal match at this site |
| `damage.scale-owning` | No literal match at this site |
| `damage.weapon-strike` | Registered |
| `defense.timed` | Registered |
| `effect.armed-check-bonus` | Registered |
| `effect.attack-ward` | Registered |
| `effect.illumination` | Registered |
| `effect.immunity-window` | Registered |
| `effect.next-attack-fortune` | Registered |
| `effect.remove-owning` | No literal match at this site |
| `effect.weapon-rune-upgrade` | Registered |
| `healing.recurring` | Registered |
| `modifier.timed` | Registered |
| `movement.forced` | Registered |
| `restriction.apply` | No literal match at this site |
| `roll.shared-amount` | Registered |
| `target.select` | Registered |
| `terrain.zone` | Registered |
| `vitality.healing` | Registered |
| `vitality.stabilize` | Registered |
| `vitality.temporary-hp` | Registered |

## Native primitive factories

Source-located modules; review callers and authority before promoting integration status.

- [src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts)
- [src/lib/rules/integration/nativePrimitiveAttackWard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveAttackWard.ts)
- [src/lib/rules/integration/nativePrimitiveCondition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveCondition.ts)
- [src/lib/rules/integration/nativePrimitiveConditionCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveConditionCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveDamage.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts)
- [src/lib/rules/integration/nativePrimitiveForcedMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveForcedMovement.ts)
- [src/lib/rules/integration/nativePrimitiveHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveHealing.ts)
- [src/lib/rules/integration/nativePrimitiveIllumination.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveIllumination.ts)
- [src/lib/rules/integration/nativePrimitiveImpalement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveImpalement.ts)
- [src/lib/rules/integration/nativePrimitiveLightCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveLightCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveLodgedProjectile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveLodgedProjectile.ts)
- [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts)
- [src/lib/rules/integration/nativePrimitivePredicate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitivePredicate.ts)
- [src/lib/rules/integration/nativePrimitiveRecurringHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveRecurringHealing.ts)
- [src/lib/rules/integration/nativePrimitiveSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSave.ts)
- [src/lib/rules/integration/nativePrimitiveSharedRoll.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSharedRoll.ts)
- [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSpellAttack.ts)
- [src/lib/rules/integration/nativePrimitiveSpellImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSpellImmunity.ts)
- [src/lib/rules/integration/nativePrimitiveStabilize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveStabilize.ts)
- [src/lib/rules/integration/nativePrimitiveTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTemporaryHp.ts)
- [src/lib/rules/integration/nativePrimitiveTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTerrain.ts)
- [src/lib/rules/integration/nativePrimitiveTimedDefense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTimedDefense.ts)
- [src/lib/rules/integration/nativePrimitiveTimedModifier.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTimedModifier.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts)

## Foundry RuleRegistry

Constructor registration expressions from [src/lib/rules/core/ruleRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ruleRegistry.ts):

- `actorValue`
- `damageDefense('resistance')`
- `damageDefense('weakness')`
- `damageDice`
- `degreeImprovement`
- `ephemeralOffGuard`
- `flatModifier`
- `itemGrant`
- `rollOption`

## Existing EffectRegistry routes

Recipient effect IDs from [src/lib/rules/integration/compiledRecipientEffect.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledRecipientEffect.ts):

- `recipient.compiled-effect`
- `recipient.eligibility`

Basic combat factory registrations from [src/lib/rules/integration/basicCombatResolver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatResolver.ts) (may be specialized or transitional):

- `createAbilitySpendHandler`
- `createAncestryLightToggleHandler`
- `createApplyPoisonHandler`
- `createAreaFireExtinguishHandler`
- `createAskTheBonesHandler`
- `createAstralPounceHandler`
- `createBattleMedicineHandler`
- `createBattlefieldObjectStrikeHandler`
- `createBespellStrikesHandler`
- `createBosunCommandHandler`
- `createBurrowHandler`
- `createChaliceHandler`
- `createCircleHandler`
- `createClearDebrisHandler`
- `createCombatRepairHandler`
- `createCommanderTacticHandler`
- `createConditionInteractHandler`
- `createConditionTransitionHandler`
- `createConditionTreatmentHandler`
- `createConsecutiveStrideHandler`
- `createConstructFirstAidHandler`
- `createContainmentActionHandler`
- `createDanceOfTheMousedeerHandler`
- `createDecomposeHandler`
- `createDiversionThenSneakHandler`
- `createElementalAssaultHandler`
- `createEmitDefensiveOdorHandler`
- `createEnemyEscapeActivity`
- `createEnemyRetchHandler`
- `createEntreatHandler`
- `createEquipmentHandler`
- `createEquipmentModeHandler`
- `createEvenTheOddsHandler`
- `createExemplarSparkHandler`
- `createExploitHandler`
- `createFanFeintHandler`
- `createFirstAidHandler`
- `createFocusGrantHandler`
- `createHeftCrateHandler`
- `createHeldTargetDamageHandler`
- `createHideHandler`
- `createHowlingAspectHandler`
- `createInnateSelfSizeHandler`
- `createInvigoratingMelodyHandler`
- `createJetHandler`
- `createL4ClassFeatHandler`
- `createManipulateSequenceHandler`
- `createMaskTransformHandler`
- `createMeddlingFuturesHandler`
- `createMinionCommandHandler`
- `createMonkPoisonRecoveryHandler`
- `createMoveThenActionHandler`
- `createNativeThrallHandler`
- `createObjectItemHandler`
- `createOniFormHandler`
- `createOrdinaryAthleticsHandler`
- `createOrdinaryTacticalHandler`
- `createOverdriveHandler`
- `createPackSeekHandler`
- `createPairedActivityHandler`
- `createPartingShotHandler`
- `createPenaltyRecoveryHandler`
- `createPlaneSteppingDashHandler`
- `createPlayDeadHandler`
- `createPoisonToothHandler`
- `createPoisonTreatmentHandler`
- `createQuickDrawHandler`
- `createRadialFollowupHandler`
- `createReloadingStrikeHandler`
- `createRestrictedFocusHandler`
- `createResuscitateHandler`
- `createRunUpJumpHandler`
- `createRunningReloadHandler`
- `createScamperHandler`
- `createScoutsChargeHandler`
- `createSkillDefenseHandler`
- `createSpiritCompanionHandler`
- `createStanceEnterHandler`
- `createStealShadowHandler`
- `createStrikeFollowupHandler`
- `createSuddenChargeHandler`
- `createSuddenTerrorHandler`
- `createSustainTerrainHandler`
- `createSwimTogetherHandler`
- `createTauntHandler`
- `createTeleportHandler`
- `createTerrifyingCroakHandler`
- `createUnderhandedAssaultHandler`
- `createUnstableHandler`
- `createUtilityHandler`
- `createWandHandler`
- `createWarpedReflectionHandler`
- `createWeaponParryHandler`
- `createWeaponReadyHandler`
- `createWingBounceHandler`
- `createWispGoDarkHandler`
- `creatureFormHandler`
- `mountHandler`
- `mutagenEndHandler`
- `recoveryHandler`
- `reviewedWornTimedModifier`
- `terrainConsumableHandler`

## Canonical mechanical concept ledger

Source: [src/lib/rules/diagnostics/mechanicalConcepts.json](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/mechanicalConcepts.json). Defined entries are audit targets, not claims of absence. Implemented means source-located; integrated means recorded production caller evidence. Test candidates are pointers, not passing results.

| Stable concept ID | Stage | Implementation | Candidate test |
| --- | --- | --- | --- |
| `action.administer-first-aid` | defined | — | — |
| `action.aid` | defined | — | — |
| `action.balance` | defined | — | — |
| `action.declared-free-actions` | integrated | [src/lib/rules/integration/declaredFreeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/declaredFreeActions.ts) · `isDeclaredFreeAction` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `action.delay` | defined | — | — |
| `action.delegated-child` | implemented | [src/lib/rules/core/delegatedChild.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/delegatedChild.ts) · `delegatedChildCost` | [tests/rules-core.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-core.test.ts) |
| `action.demoralize` | defined | — | — |
| `action.disable-device` | defined | — | — |
| `action.disarm` | defined | — | — |
| `action.disrupt` | defined | — | — |
| `action.end-mutagen-for-healing` | integrated | [src/lib/rules/integration/revivifyingMutagen.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/revivifyingMutagen.ts) · `revivifyingMutagenDefinition` | [tests/rules-native-mutagen-bestial.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-bestial.cases.ts) |
| `action.equipment` | implemented | [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts) · `equipmentRequest` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `action.escape` | integrated | [src/lib/rules/integration/conditionRecoveryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionRecoveryActions.ts) · `settleEscapeConditions` | — |
| `action.feat-primitive-program` | integrated | [src/lib/rules/integration/featSpellProgram.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/featSpellProgram.ts) · `executeFeatSpellProgram` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `action.feint` | defined | — | — |
| `action.grapple` | defined | — | — |
| `action.interact` | defined | — | — |
| `action.midturn-stun` | integrated | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `applyMidTurnStun` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `action.most-recent-action-record` | integrated | [src/lib/rules/integration/combatActionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatActionDebit.ts) · `settleActionStart` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `action.most-recent-spell-cast` | integrated | [src/lib/rules/integration/spellCastDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellCastDebit.ts) · `planSpellCastDebit` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `action.move` | implemented | [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts) · `moveRequest` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `action.parry-ac-panache-on-strike-miss` | integrated | [src/lib/playerRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/playerRules.ts) · `extravagantParryBonus` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `action.pick-lock` | defined | — | — |
| `action.quickened-permission` | integrated | [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts) · `liveQuickenedActions` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `action.raise-shield` | implemented | [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts) · `shieldRequest` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `action.reaction-debit` | integrated | [src/lib/rules/integration/combatReactionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatReactionDebit.ts) · `spendCombatReaction` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `action.reaction-recovery` | integrated | [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts) · `recoverLiveReaction` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `action.reaction-window` | integrated | [src/lib/rules/integration/nativeDamageWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeDamageWindows.ts) · `createDamageWindows` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `action.ready` | defined | — | — |
| `action.recall-knowledge` | defined | — | — |
| `action.repair` | defined | — | — |
| `action.reposition` | defined | — | — |
| `action.restricted-reaction-debit` | implemented | [src/lib/rules/integration/combatReactionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatReactionDebit.ts) · `spendRestrictedReaction` | [tests/rules-restricted-reaction.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-restricted-reaction.cases.ts) |
| `action.restricted-reaction-grant` | implemented | [src/lib/rules/integration/combatReactionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatReactionDebit.ts) · `grantRestrictedReaction` | [tests/rules-restricted-reaction.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-restricted-reaction.cases.ts) |
| `action.retch` | integrated | [src/lib/rules/integration/conditionRecoveryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionRecoveryActions.ts) · `planRetch` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `action.shove` | defined | — | — |
| `action.spend` | integrated | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `spendAction` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `action.stand` | integrated | [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts) · `standRequest` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `action.strike` | implemented | [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts) · `strikeRequest` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `action.subordinate` | defined | — | — |
| `action.sustain` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `planSustainDebit` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `action.transaction` | implemented | [src/lib/rules/core/actionResolver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/actionResolver.ts) · `ActionResolver` | [tests/rules-core.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-core.test.ts) |
| `action.treat-wounds` | defined | — | — |
| `action.trip` | defined | — | — |
| `action.tumble-through` | defined | — | — |
| `action.turn-budget` | integrated | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `recoverActions` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `activity.diversion-then-sneak` | integrated | [src/lib/rules/integration/diversionThenSneak.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/diversionThenSneak.ts) · `createDiversionThenSneakHandler` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `activity.draw-then-strike-or-finisher` | integrated | [src/lib/rules/integration/quickDraw.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/quickDraw.ts) · `brandishingDrawDefinition` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `activity.paired-save-rider` | integrated | [src/lib/rules/integration/pairedSaveRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedSaveRiders.ts) · `PAIRED_SAVE_RIDERS` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `activity.raise-shield-stride-optional-strike` | integrated | [src/lib/rules/integration/suddenCharge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/suddenCharge.ts) · `defensiveAdvanceDefinition` | [tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts) |
| `activity.sneak-as-hidden-then-strike` | integrated | [src/lib/rules/integration/underhandedAssault.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/underhandedAssault.ts) · `createUnderhandedAssaultHandler` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `activity.step-then-ranged-strike` | integrated | [src/lib/rules/integration/partingShot.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partingShot.ts) · `createPartingShotHandler` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `activity.thrown-rebound-second-target` | integrated | [src/lib/rules/integration/pairedActivities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedActivities.ts) · `createPairedActivityHandler` | [tests/rules-atomic-strike.fighter-activities.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.fighter-activities.cases.ts) |
| `affliction.area-exposure` | integrated | [src/lib/rules/integration/reviewedSaveAbilitySettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveAbilitySettlement.ts) · `settleReviewedSaveAbilityOutcome` | [tests/rules-effects-venom-damage.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-venom-damage.cases.ts) |
| `affliction.exposure` | implemented | [src/lib/rules/effects/afflictions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/afflictions.ts) · `exposeAffliction` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `affliction.poison-reservoir` | integrated | [src/lib/rules/integration/strikeAffliction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeAffliction.ts) · `reservoirWeapon` | [tests/rules-effects-venom-damage.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-venom-damage.cases.ts) |
| `affliction.repeat-poison` | implemented | [src/lib/rules/effects/afflictions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/afflictions.ts) · `repeatPoisonExposure` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `affliction.stage` | integrated | [src/lib/rules/effects/afflictions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/afflictions.ts) · `advanceAffliction` | [tests/foundry-compat-heritage-poison.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/foundry-compat-heritage-poison.test.ts) |
| `affliction.stage-damage` | integrated | [src/lib/rules/integration/afflictionComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/afflictionComposition.ts) · `rollAfflictionStageDamage` | [tests/rules-effects-venom-damage.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-venom-damage.cases.ts) |
| `aid.designated-ally-alternate-skill-bravado` | integrated | [src/lib/rules/integration/preparedAid.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/preparedAid.ts) · `oneForAllFor` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `alchemy.additive` | integrated | [src/lib/rules/integration/alchemistActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/alchemistActions.ts) · `availableAdditives` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `attack.map` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `multipleAttackPenalty` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `attack.object-strike-series` | implemented | [src/lib/rules/integration/objectStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/objectStrike.ts) · `resolveObjectStrikeSeries` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `attack.spirit-shield-any-attack` | integrated | [src/lib/rules/integration/spiritShieldRetaliation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spiritShieldRetaliation.ts) · `settleSpiritShieldDamage` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `check.athletics-stratagem-substitution` | integrated | [src/lib/rules/integration/ordinaryAthleticsActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ordinaryAthleticsActions.ts) · `athleticStrategistRoll` | [tests/rules-athletics-maneuvers.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-athletics-maneuvers.cases.ts) |
| `check.class-dc-save` | implemented | [src/lib/rules/integration/nativePrimitiveSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSave.ts) · `nativePrimitiveSave` | [tests/rules-primitive-class-save.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-primitive-class-save.cases.ts) |
| `check.class-luck-reroll` | integrated | [src/lib/ancestryReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/ancestryReactions.ts) · `payAncestryLuck` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `check.dc` | implemented | [src/lib/rules/resolution/modifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/modifiers.ts) · `resolveDC` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.degree` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `evaluateCheckDegree` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.degree-adjustment` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `applyDegreeAdjustments` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.flat` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `resolveFlatCheck` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.fortune-misfortune` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `resolveCheck` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.granted-condition-recovery-save` | integrated | [src/lib/rules/integration/conditionRecoveryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionRecoveryActions.ts) · `settleRetch` | [tests/rules-native-ordinary-doses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-ordinary-doses.cases.ts) |
| `check.hero-point` | defined | — | — |
| `check.movement-outcome-save-context` | integrated | [src/lib/rules/integration/deadweightMutagenRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/deadweightMutagenRules.ts) · `movementSaveContext` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `check.roll` | implemented | [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts) · `resolveCheck` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.secret` | integrated | [src/lib/pf2eRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/pf2eRules.ts) · `rollSecretCheck` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `check.skill-diversion` | integrated | [src/lib/rules/integration/skillDefenseEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/skillDefenseEffects.ts) · `resolvePaidSkillDefenseChild` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `check.social-feint-demoralize` | integrated | [src/lib/rules/integration/nativeSocialChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSocialChecks.ts) · `planSocialCheck` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `check.spell-attack` | integrated | [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSpellAttack.ts) · `nativePrimitiveSpellAttack` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `class.cleric-emblazon-armament` | integrated | [src/lib/rules/integration/emblazonArmament.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/emblazonArmament.ts) · `emblazonedWeaponDamage` | [tests/class-feats.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/class-feats.test.ts) |
| `class.sorcerer-anoint-ally-rune` | integrated | [src/lib/rules/integration/basicCombatRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatRegistry.ts) · `anointAllyReady` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `class.sorcerer-blood-magic-movement` | integrated | [src/lib/rules/integration/sorcererBloodMagic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sorcererBloodMagic.ts) · `bloodMoveIssue` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `class.sorcerer-tap-into-blood` | integrated | [src/lib/rules/integration/sorcererTapIntoBlood.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sorcererTapIntoBlood.ts) · `tapIntoBloodTradition` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `communication.active-aura-element-languages` | integrated | [src/lib/rules/combat/creatureContextClassFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/creatureContextClassFeats.ts) · `effectiveCreatureLanguages` | [tests/creature-context-class-feats.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/creature-context-class-feats.cases.ts) |
| `communication.telepathy` | integrated | [src/lib/rules/combat/enemyCombatBarks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyCombatBarks.ts) · `findTelepathicAllies` | [tests/enemy-ai-tactics-and-barks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/enemy-ai-tactics-and-barks.test.ts) |
| `companion.class-feat-mount-grant` | integrated | [src/lib/pf2eCompanions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/pf2eCompanions.ts) · `faithfulSteedTrait` | [tests/class-feats.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/class-feats.test.ts) |
| `composition.action-restriction` | defined | — | — |
| `composition.attitude` | defined | — | — |
| `composition.branch` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-primitive-native-binding.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-primitive-native-binding.test.ts) |
| `composition.chain-recipient-selection` | implemented | [src/lib/rules/core/nativeTargetSelection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/nativeTargetSelection.ts) · `nativeTargetSelection` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.check-adjustment` | defined | — | — |
| `composition.checkpoint` | implemented | [src/lib/rules/effects/effectComponentState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | — |
| `composition.choice` | integrated | [src/lib/rules/core/nativeActionChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/nativeActionChoice.ts) · `nativeActionChoice` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.counter` | defined | — | — |
| `composition.damage-adjustment` | integrated | [src/lib/rules/integration/strikeContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeContributions.ts) · `snapshotStrikeDamageContributions` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `composition.derived-mutation` | defined | — | — |
| `composition.event-trigger` | implemented | [src/lib/rules/core/lifecycleDispatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/lifecycleDispatch.ts) · `LifecycleDispatch` | [tests/rules-reviewed-lifecycle-effects.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-reviewed-lifecycle-effects.cases.ts) |
| `composition.grant` | defined | — | — |
| `composition.immunity-window` | implemented | [src/lib/rules/effects/temporaryImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/temporaryImmunity.ts) · `grantTemporaryImmunityFromTemplate` | [tests/rules-native-roll-immunity.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-roll-immunity.cases.ts) |
| `composition.independent-area-groups` | integrated | [src/lib/rules/integration/atomicSpellTargetPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellTargetPlan.ts) · `planAtomicSaveAreaGroups` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `composition.instance-state` | implemented | [src/lib/rules/effects/effectComponentState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | — |
| `composition.inventory-mutation` | defined | — | — |
| `composition.item-mutation` | defined | — | — |
| `composition.knowledge-state` | defined | — | — |
| `composition.predicate` | implemented | [src/lib/rules/core/runtimeOwnership.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/runtimeOwnership.ts) · `evaluateRuntimePredicate` | [tests/rules-primitive-interface.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-primitive-interface.cases.ts) |
| `composition.preview` | defined | — | — |
| `composition.prose-review` | defined | — | — |
| `composition.rank-mode` | defined | — | — |
| `composition.recipient-breathing-eligibility` | integrated | [src/lib/rules/integration/primitiveSpellBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellBinding.ts) · `recipientBreathing` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `composition.recipient-groups` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.recipient-selection` | integrated | [src/lib/rules/core/nativeTargetSelection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/nativeTargetSelection.ts) · `nativeTargetSelection` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.repeated-target-occurrences` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `effectOccurrenceKey` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.roll-option` | implemented | [src/lib/rules/core/runtimeRollOptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/runtimeRollOptions.ts) · `projectOwnedRollOptions` | — |
| `composition.sequence` | integrated | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-primitive-native-binding.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-primitive-native-binding.test.ts) |
| `composition.shared-roll` | implemented | [src/lib/rules/integration/saveOutcomeBatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/saveOutcomeBatch.ts) · `composeSaveBatch` | [tests/rules-native-roll-immunity.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-roll-immunity.cases.ts) |
| `composition.source-reference` | defined | — | — |
| `composition.spawn` | defined | — | — |
| `composition.suppression` | defined | — | — |
| `composition.target-eligibility` | defined | — | — |
| `composition.target-fanout` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `composition.target-history` | implemented | [src/lib/rules/effects/targetOutcomeEvidence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/targetOutcomeEvidence.ts) · `deriveTargetOutcomeState` | — |
| `composition.teleport` | integrated | [src/lib/rules/integration/astralBlink.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/astralBlink.ts) · `createTeleportHandler` | [tests/monster-rules.guard-watcher-and-stalker.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.guard-watcher-and-stalker.cases.ts) |
| `composition.time-cost` | defined | — | — |
| `composition.transform` | integrated | [src/lib/rules/combat/sizeEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/sizeEffects.ts) · `planSizeSpell` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `composition.unknown-rule` | defined | — | — |
| `composition.value-binding` | implemented | [src/lib/rules/integration/reviewedPrimitiveValues.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPrimitiveValues.ts) · `bindReviewedNumericValue` | [tests/rules-primitive-interface.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-primitive-interface.cases.ts) |
| `composition.zone` | defined | — | — |
| `condition.apply` | integrated | [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `condition.class-dc-recovery` | integrated | [src/lib/rules/integration/nativePrimitiveCondition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveCondition.ts) · `nativePrimitiveCondition` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `condition.confused-recovery` | integrated | [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts) · `resolveConfusionRecovery` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `condition.disruption` | implemented | [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts) · `actionDisruption` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `condition.effect-save-origin` | integrated | [src/lib/rules/effects/effectSaveOrigin.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectSaveOrigin.ts) · `withMentalEffectSave` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `condition.escape` | integrated | [src/lib/rules/effects/recovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/recovery.ts) · `resolveEscape` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `condition.fascinated-break` | implemented | [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts) · `breakFascination` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `condition.frightened-decay` | integrated | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `decayFrightened` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `condition.frightened-floor-until-hostile` | integrated | [src/lib/rules/integration/antagonize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/antagonize.ts) · `antagonizeEndOfTurn` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `condition.hostile-action-origin-end-expiry` | integrated | [src/lib/rules/integration/hostileConditionExpiry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/hostileConditionExpiry.ts) · `applyHostileConditionExpiry` | [tests/rules-atomic-strike.redirect.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.redirect.cases.ts) |
| `condition.inheritance` | implemented | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `effectiveConditions` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `condition.internal-containment` | integrated | [src/lib/rules/integration/internalContainment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/internalContainment.ts) · `enterContainment` | [tests/monster-rules.pack-animals-and-orc.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.pack-animals-and-orc.cases.ts) |
| `condition.modifiers` | integrated | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `conditionModifiers` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `condition.one-shot-next-start-save-retry` | integrated | [src/lib/rules/integration/reviewedSaveRetry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveRetry.ts) · `recoverControlSaveRetries` | [tests/rules-atomic-strike.save-batches-and-resources.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.save-batches-and-resources.cases.ts) |
| `condition.refresh-policy` | integrated | [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `condition.restrictions` | integrated | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `conditionRestrictions` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `condition.retch` | integrated | [src/lib/rules/effects/recovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/recovery.ts) · `resolveRetch` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `condition.self-marker-check-modifiers` | integrated | [src/lib/rules/integration/conditionTransitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionTransitions.ts) · `applyConditionTransition` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `condition.sickened-source` | integrated | [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `condition.stand` | integrated | [src/lib/rules/effects/recovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/recovery.ts) · `resolveStand` | [tests/rules-effects-recovery.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-recovery.test.ts) |
| `condition.sustain-grant` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `sustainConditionChoices` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `condition.value` | implemented | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `conditionValue` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `consumable.invigorating-elixir` | integrated | [src/lib/rules/integration/conditionCounteractDose.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionCounteractDose.ts) · `counteractDoseChoices` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `consumable.mutagenist-temporary-hp` | implemented | [src/lib/rules/integration/healingConsumableAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/healingConsumableAdmission.ts) · `mutagenistTempHp` | [tests/rules-native-mutagen-bestial.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-bestial.cases.ts) |
| `damage.automatic-shield-block` | integrated | [src/lib/rules/integration/automaticShieldBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/automaticShieldBlock.ts) · `prepareAutomaticShieldBlock` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `damage.basic-save` | implemented | [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts) · `basicSaveMultiplier` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `damage.combat-application` | implemented | [src/lib/rules/integration/combatDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamage.ts) · `applyCombatDamage` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.contact-retaliation` | integrated | [src/lib/rules/integration/retaliationPotions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/retaliationPotions.ts) · `planRetaliationDamage` | [tests/rules-retaliation-potions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-retaliation-potions.cases.ts) |
| `damage.corrosive-shield-critical` | integrated | [src/lib/rules/integration/propertyRuneRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/propertyRuneRiders.ts) · `corrosiveCriticalShieldDamage` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `damage.critical` | implemented | [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts) · `scaleStrikeComponents` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `damage.enemy-strike-rider` | integrated | [src/lib/rules/integration/lowLevelMonsterPassives.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/lowLevelMonsterPassives.ts) · `publishedEnemyStrikeDamage` | [tests/monster-rules.enemy-strike-riders.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.enemy-strike-riders.cases.ts) |
| `damage.held-item-vulnerability` | implemented | [src/lib/rules/integration/heldItemVulnerability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/heldItemVulnerability.ts) · `heldItemVulnerability` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `damage.immunity-suppression` | integrated | [src/lib/rules/effects/damageImmunitySuppression.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/damageImmunitySuppression.ts) · `projectDamageImmunities` | [tests/character-advancement-necromancer-grave-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-advancement-necromancer-grave-spells.cases.ts) |
| `damage.iwr` | integrated | [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts) · `mitigateDamage` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `damage.massive` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `isMassiveDamage` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.nonlethal` | integrated | [src/lib/rules/integration/combatDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamage.ts) · `applyCombatDamage` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.persistent-apply` | implemented | [src/lib/rules/effects/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/persistentDamage.ts) · `applyPersistentDamage` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `damage.persistent-assistance` | implemented | [src/lib/rules/effects/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/persistentDamage.ts) · `assistPersistentDamage` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `damage.persistent-rank-amount` | integrated | [scripts/primitive-spell-grouped.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/scripts/primitive-spell-grouped.mjs) · `groupedDamageProgram` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `damage.persistent-recipient-traits` | integrated | [src/lib/rules/integration/nativePrimitiveDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveDamage.ts) · `activePersistent` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `damage.persistent-recovery` | integrated | [src/lib/rules/effects/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/persistentDamage.ts) · `rollPersistentRecovery` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.persistent-speed-penalty` | integrated | [src/lib/rules/integration/conditionDependencies.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionDependencies.ts) · `conditionOwnedSpeedModifiers` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `damage.persistent-tick` | integrated | [src/lib/rules/effects/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/persistentDamage.ts) · `rollPersistentDamage` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.persistent-tick-resistance` | integrated | [src/lib/rules/integration/timedConsumableEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableEffects.ts) · `timedPersistentDamageResistance` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `damage.recipient-redirection` | implemented | [src/lib/rules/integration/damageRedirection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageRedirection.ts) · `redirectDamageRecipient` | [tests/rules-atomic-strike.redirect.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.redirect.cases.ts) |
| `damage.settled-type-evidence` | integrated | [src/lib/rules/integration/combatDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamage.ts) · `definiteSettledDamageTypes` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.shield-block` | implemented | [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts) · `resolveShieldBlock` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `damage.splash` | defined | — | — |
| `damage.temporary-hp` | integrated | [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts) · `absorbTemporaryHP` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `damage.weapon` | implemented | [src/lib/rules/resolution/weaponDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/weaponDamage.ts) · `rollWeaponDamage` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `defense.limited-target-effect-immunity` | integrated | [src/lib/rules/integration/creatureImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/creatureImmunity.ts) · `explicitEffectTraitImmunities` | [tests/rules-effects-venom-damage.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-venom-damage.cases.ts) |
| `detection.hide` | integrated | [src/lib/rules/combat/stealthDetection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/stealthDetection.ts) · `hideOutcome` | [tests/monster-rules.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.test.ts) |
| `detection.observer-state` | integrated | [src/lib/rules/combat/stealthDetection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/stealthDetection.ts) · `detectionFor` | [tests/stealth-detection.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/stealth-detection.test.ts) |
| `detection.seek` | implemented | [src/lib/rules/combat/stealthDetection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/stealthDetection.ts) · `seekOutcome` | [tests/stealth-detection.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/stealth-detection.test.ts) |
| `detection.sneak` | integrated | [src/lib/rules/combat/stealthDetection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/stealthDetection.ts) · `sneakOutcome` | [tests/monster-rules.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.test.ts) |
| `detection.sneak-cover-suppression` | integrated | [src/lib/rules/imports/wornItemModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/wornItemModifiers.ts) · `wornPerceptionDefense` | [tests/rules-worn-save-ownership.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-worn-save-ownership.test.ts) |
| `downtime.crafting` | defined | — | — |
| `downtime.earn-income` | integrated | [src/lib/rules/exploration/earnIncome.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/earnIncome.ts) · `resolveEarnIncomeTask` | [tests/earn-income.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/earn-income.test.ts) |
| `downtime.innovation-reconfigure` | integrated | [src/lib/campaigns/inventorReconfigure.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/campaigns/inventorReconfigure.ts) · `planInnovationReconfigure` | [tests/campaign-crafting.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-crafting.cases.ts) |
| `downtime.known-formulas` | integrated | [src/lib/campaigns/formulas.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/campaigns/formulas.ts) · `buyFormula` | [tests/campaign-crafting.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-crafting.cases.ts) |
| `effect.action-settlement` | implemented | [src/lib/rules/effects/effectActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectActions.ts) · `settleEffectAction` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `effect.attack-ward` | integrated | [src/lib/rules/integration/attackWard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/attackWard.ts) · `planAttackWardSave` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `effect.aura` | defined | — | — |
| `effect.bound-dose-expiry` | integrated | [src/lib/rules/integration/ownedDoseActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedDoseActivity.ts) · `applyBoundDoseExpiration` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `effect.check-modifier` | integrated | [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts) · `effectCheckModifiers` | [tests/rules-effects.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects.test.ts) |
| `effect.compiled-sustain` | integrated | [src/lib/rules/integration/liveCompiledEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/liveCompiledEffects.ts) · `settleLiveCompiledLifecycle` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `effect.component-checkpoint-inventory` | implemented | [src/lib/rules/effects/effectComponentState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | [tests/rules-paid-aura-cast.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-paid-aura-cast.cases.ts) |
| `effect.composition-branch` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `effect.composition-outcome` | implemented | [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effect-composition.test.ts) |
| `effect.consumable-fist-alteration` | integrated | [src/lib/rules/integration/timedConsumableEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableEffects.ts) · `timedConsumableStoneFist` | [tests/rules-native-ordinary-doses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-ordinary-doses.cases.ts) |
| `effect.consumable-fly-speed` | integrated | [src/lib/rules/integration/timedConsumableEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableEffects.ts) · `timedConsumableFlySpeed` | [tests/rules-native-ordinary-doses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-ordinary-doses.cases.ts) |
| `effect.consumable-water-breathing` | integrated | [src/lib/rules/integration/timedConsumableEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableEffects.ts) · `timedConsumableWaterBreathing` | [tests/rules-native-ordinary-doses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-ordinary-doses.cases.ts) |
| `effect.counteract` | integrated | [src/lib/rules/effects/counteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/counteract.ts) · `counteract` | [tests/rules-reviewed-effect-aura.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-reviewed-effect-aura.test.ts) |
| `effect.counteract-origin` | integrated | [src/lib/rules/effects/effectSaveOrigin.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectSaveOrigin.ts) · `withCounteractOrigin` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `effect.damage-triggered-healing` | integrated | [src/lib/rules/integration/damageTriggeredHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageTriggeredHealing.ts) · `settleDamageTriggeredHealing` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `effect.dismiss` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `planNativeEffectLifecycle` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `effect.duration` | implemented | [src/lib/rules/effects/durations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/durations.ts) · `advanceEffects` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `effect.external-condition-remedy` | integrated | [src/lib/rules/integration/externalConditionRemedy.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/externalConditionRemedy.ts) · `settleExternalRemedy` | [tests/rules-native-ordinary-doses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-ordinary-doses.cases.ts) |
| `effect.hostile-action-expiry` | implemented | [src/lib/rules/integration/hostileConditionExpiry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/hostileConditionExpiry.ts) · `planHostileConditionExpiry` | [tests/rules-atomic-strike.redirect.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.redirect.cases.ts) |
| `effect.inactive-owner-duration` | integrated | [src/lib/rules/integration/combatTurnSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatTurnSettlement.ts) · `advanceInactiveTurnDurations` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `effect.lifecycle-subscription` | implemented | [src/lib/rules/core/lifecycleDispatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/lifecycleDispatch.ts) · `LifecycleDispatch` | [tests/rules-lifecycle-dispatch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-lifecycle-dispatch.test.ts) |
| `effect.next-action-guidance` | integrated | [src/lib/rules/integration/meddlingFutures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/meddlingFutures.ts) · `applyMeddlingFutures` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `effect.next-attack-fortune` | integrated | [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts) · `nativePrimitiveNextAttackFortune` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `effect.recipient-eligibility-gate` | implemented | [src/lib/rules/integration/compiledRecipientEffect.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledRecipientEffect.ts) · `registerCompiledRecipientPrimitives` | [tests/rules-reviewed-effect-aura.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-reviewed-effect-aura.test.ts) |
| `effect.summon-sustain` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `planSustainSummon` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `effect.sustain-application` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `refreshSustainApplication` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `effect.sustain-clock` | integrated | [src/lib/rules/effects/durations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/durations.ts) · `renewSustainedDuration` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `effect.sustain-disruption` | integrated | [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts) · `endSustainApplication` | [tests/integration-early-witch.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-witch.test.ts) |
| `effect.sustain-special-benefit` | integrated | [src/lib/rules/integration/boardSpellEntry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardSpellEntry.ts) · `createBoardAuraActions` | [tests/campaign-pack-modularity.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-pack-modularity.test.ts) |
| `effect.sustain-temporary-hp` | integrated | [src/lib/rules/integration/combatTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatTemporaryHp.ts) · `grantSustainedTemporaryHp` | [tests/class-feats.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/class-feats.test.ts) |
| `effect.sustain-turn-cap` | integrated | [src/lib/rules/effects/durations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/durations.ts) · `advanceTurnSustainClock` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `effect.sustained-area-repeat` | integrated | [src/lib/rules/integration/terrainSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainSustain.ts) · `createSustainTerrainHandler` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `effect.target-outcome-authority` | implemented | [src/lib/rules/effects/targetOutcomeEvidence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/targetOutcomeEvidence.ts) · `deriveTargetOutcomeState` | [tests/rules-target-outcome-evidence.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-target-outcome-evidence.test.ts) |
| `effect.target-outcome-history` | implemented | [src/lib/rules/effects/targetOutcomes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/targetOutcomes.ts) · `settleTargetOutcomeBoundary` | [tests/rules-target-outcomes.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-target-outcomes.test.ts) |
| `effect.timed-property` | integrated | [src/lib/rules/integration/liveCompiledEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/liveCompiledEffects.ts) · `hasLiveTimedProperty` | [tests/rules-atomic-strike.primitive-spell-legacy.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-legacy.cases.ts) |
| `effect.weapon-rune-upgrade` | integrated | [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts) · `nativePrimitiveWeaponRuneUpgrade` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `entity.owned-encounter-lifetime` | implemented | [src/lib/rules/integration/ownedEncounterEntities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedEncounterEntities.ts) · `advanceOwnedEncounterEntities` | [tests/additional-class-combat.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/additional-class-combat.cases.ts) |
| `entity.owned-encounter-placement` | implemented | [src/lib/rules/integration/ownedEncounterEntities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedEncounterEntities.ts) · `planOwnedEncounterEntities` | [tests/additional-class-combat.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/additional-class-combat.cases.ts) |
| `equipment.affixed-weapon-activation` | integrated | [src/lib/rules/integration/affixedWeaponActivation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/affixedWeaponActivation.ts) · `applyAffixedWeaponActivation` | [tests/rules-affixed-weapon-activation.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-affixed-weapon-activation.cases.ts) |
| `equipment.armor-class-composition` | integrated | [src/lib/rules/resolution/armorClass.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/armorClass.ts) · `composeArmorClass` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `equipment.armor-penalty` | defined | — | — |
| `equipment.armor-property-runes` | integrated | [src/lib/rules/integration/propertyRuneCatalog.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/propertyRuneCatalog.ts) · `ARMOR_PROPERTY_RUNE_SPECS` | [tests/character-inventory-rune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-rune.cases.ts) |
| `equipment.bulk` | integrated | [src/lib/inventorySynthesis.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/inventorySynthesis.ts) · `computeBulkTotals` | [tests/character-inventory-rage.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-rage.cases.ts) |
| `equipment.carried-illumination` | integrated | [src/lib/campaigns/sessionIllumination.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/campaigns/sessionIllumination.ts) · `sessionTorchPlan` | [tests/rules-atomic-strike.party-equipment.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.party-equipment.cases.ts) |
| `equipment.concealed-object-discovery` | integrated | [src/lib/rules/integration/packAnimalSeek.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/packAnimalSeek.ts) · `concealedObjectSeekCandidates` | [tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts) |
| `equipment.contextual-worn-check` | integrated | [src/lib/rules/imports/wornItemModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/wornItemModifiers.ts) · `wornSkillModifiers` | [tests/rules-worn-save-ownership.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-worn-save-ownership.test.ts) |
| `equipment.draw-stow` | implemented | [src/lib/rules/integration/equipmentActionPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `equipment.hands` | implemented | [src/lib/rules/integration/equipmentActionPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `equipment.handwraps-unarmed-runes` | integrated | [src/lib/rules/integration/handwrapsRunes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/handwrapsRunes.ts) · `applyHandwrapsToUnarmedWeapon` | [tests/character-inventory-rune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-rune.cases.ts) |
| `equipment.immutable-creation-energy` | integrated | [src/lib/rules/integration/energyMutagenProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/energyMutagenProfiles.ts) · `createdEnergyChoice` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `equipment.injury-poison` | integrated | [src/lib/rules/integration/injuryPoison.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/injuryPoison.ts) · `applyPoisonDefinition` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `equipment.investment` | defined | — | — |
| `equipment.loose-consumable-sequence` | integrated | [src/lib/rules/integration/unattendedItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/unattendedItems.ts) · `looseConsumableChange` | [tests/rules-atomic-strike.manipulate-sequence.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.manipulate-sequence.cases.ts) |
| `equipment.physical-instance-binding` | implemented | [src/lib/rules/integration/actorSourceInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/actorSourceInventory.ts) · `bindPhysicalWeaponSource` | [tests/additional-class-construction.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/additional-class-construction.test.ts) |
| `equipment.player-ammunition` | integrated | [src/lib/rules/integration/playerAmmunition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/playerAmmunition.ts) · `playerAmmunitionReceipt` | [tests/rules-atomic-strike.player-ammunition.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.player-ammunition.cases.ts) |
| `equipment.reload` | integrated | [src/lib/rules/integration/equipmentActionPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `equipment.rune-transfer` | integrated | [src/lib/runeTransfer.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/runeTransfer.ts) · `executeFundamentalRuneTransfer` | [tests/character-inventory-rune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-rune.cases.ts) |
| `equipment.spell-activation` | integrated | [src/lib/rules/spellcasting/itemSpellActivation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/itemSpellActivation.ts) · `itemActivationCastOptions` | [tests/rules-item-spell-activation.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-item-spell-activation.cases.ts) |
| `equipment.talisman-affix` | integrated | [src/lib/rules/integration/talismanAffix.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/talismanAffix.ts) · `recordCompletedTalismanAffix` | [tests/character-inventory-talisman.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-talisman.cases.ts) |
| `equipment.transform-into-object` | integrated | [src/lib/rules/integration/transformedObjectItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/transformedObjectItems.ts) · `createObjectItemHandler` | [tests/rules-object-items.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-object-items.cases.ts) |
| `equipment.unattended-item-transfer` | integrated | [src/lib/rules/integration/unattendedItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/unattendedItems.ts) · `planLooseItem` | [tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.sequential-and-equipment-actions.cases.ts) |
| `equipment.weapon-property-runes` | integrated | [src/lib/rules/integration/propertyRuneCatalog.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/propertyRuneCatalog.ts) · `WEAPON_PROPERTY_RUNE_SPECS` | [tests/rules-atomic-strike.property-runes.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.property-runes.cases.ts) |
| `equipment.worn-hp` | integrated | [src/lib/inventoryVitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/inventoryVitality.ts) · `reconcileWornVitality` | [tests/character-inventory-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-state.test.ts) |
| `equipment.worn-resistance` | integrated | [src/lib/rules/integration/wornResistanceEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wornResistanceEquipment.ts) · `wornEquipmentResistances` | [tests/character-inventory-worn-resistance.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-inventory-worn-resistance.cases.ts) |
| `exploration.activity` | integrated | [src/lib/campaignExploration.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/campaignExploration.ts) · `resolveExplorationAttempt` | [tests/campaign-exploration.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-exploration.test.ts) |
| `exploration.transition` | defined | — | — |
| `feat.class-option-choice` | integrated | [src/lib/advancementFeatParameters.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/advancementFeatParameters.ts) · `advancementParameterOptions` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `feat.passive-capacity-probe` | integrated | [src/lib/rules/integration/partyPassiveFeatGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyPassiveFeatGreenlight.ts) · `probePassiveFeats` | [tests/rules-atomic-strike.party-equipment.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.party-equipment.cases.ts) |
| `frequency.once-per-turn-record` | integrated | [src/lib/rules/integration/strikeChanges.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeChanges.ts) · `applyStrikeChange` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `hazard.save-reaction` | integrated | [src/lib/rules/exploration/hazardDefenseFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardDefenseFeats.ts) · `premonitionOfAvoidance` | [tests/campaign-pack-modularity.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-pack-modularity.test.ts) |
| `healing.vial-new-mental-save` | integrated | [src/lib/rules/integration/soothingVials.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/soothingVials.ts) · `settleSoothingVials` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `initiative.go-last-with-panache` | integrated | [src/lib/rules/integration/swashbucklerReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swashbucklerReactions.ts) · `applyAfterYou` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `initiative.targeted-free-action` | integrated | [src/lib/rules/integration/initiativeFreeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/initiativeFreeActions.ts) · `applyFavoredPrey` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `investigation.combat-lead-choice` | integrated | [src/lib/rules/integration/investigatorLead.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/investigatorLead.ts) · `assignDefaultInvestigation` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `investigation.solid-lead` | integrated | [src/lib/rules/exploration/investigationCases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/investigationCases.ts) · `planReturnToSolidLead` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `investigator.person-of-interest` | integrated | [src/lib/rules/integration/personOfInterest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/personOfInterest.ts) · `personOfInterestDefinition` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `knowledge.recall-identification` | integrated | [src/lib/rules/combat/recallKnowledge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/recallKnowledge.ts) · `identifiedByRecall` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `modifier.proficiency` | implemented | [src/lib/rules/resolution/modifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/modifiers.ts) · `proficiencyBonus` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `modifier.typed-stacking` | implemented | [src/lib/rules/resolution/modifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/modifiers.ts) · `stackModifiers` | [tests/rules-numerics.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-numerics.test.ts) |
| `movement.burrow` | integrated | [src/lib/rules/integration/burrowMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/burrowMovement.ts) · `burrowDestinations` | [tests/monster-rules.pack-animals-and-orc.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.pack-animals-and-orc.cases.ts) |
| `movement.climb` | integrated | [src/lib/campaigns/infiltrationSkillChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/campaigns/infiltrationSkillChecks.ts) · `rollChaseApproach` | [tests/campaign-rope-climb.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-rope-climb.cases.ts) |
| `movement.compelled-approach` | integrated | [src/lib/rules/combat/reachability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/reachability.ts) · `computeReachableCells` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `movement.completion-reaction` | integrated | [src/lib/rules/integration/movementWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementWindows.ts) · `createMovementWindowHandler` | [tests/rules-movement-windows.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-movement-windows.test.ts) |
| `movement.consecutive-strides` | integrated | [src/lib/rules/integration/consecutiveStrideActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/consecutiveStrideActivity.ts) · `createConsecutiveStrideHandler` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `movement.diagonal-distance` | implemented | [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts) · `getPf2eDistanceFt` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `movement.difficult-terrain` | integrated | [src/lib/rules/integration/temporaryBattlefieldTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/temporaryBattlefieldTerrain.ts) · `temporaryTerrainMovementKeys` | [tests/character-advancement-necromancer-grave-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-advancement-necromancer-grave-spells.cases.ts) |
| `movement.fall` | integrated | [src/lib/rules/effects/movement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/movement.ts) · `fallingDamage` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `movement.fly` | integrated | [src/lib/rules/combat/reachability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/reachability.ts) · `reviewedHorizontalFlightCells` | [tests/monster-rules.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.test.ts) |
| `movement.footprint` | implemented | [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts) · `footprintCells` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `movement.forced` | integrated | [src/lib/rules/combat/legacyBoardMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/legacyBoardMovement.ts) · `settleRadialForcedMovement` | [tests/rules-published-spell-outcomes.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-published-spell-outcomes.test.ts) |
| `movement.forced-brake` | integrated | [src/lib/rules/integration/bladeBrake.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bladeBrake.ts) · `bladeBrakeEligible` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `movement.forced-chosen-direction` | integrated | [src/lib/compendium/primitiveDirectionChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/compendium/primitiveDirectionChoice.ts) · `lowerChosenDirection` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `movement.ground-plan` | integrated | [src/lib/rules/integration/groundMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/groundMovement.ts) · `planGroundMovement` | [tests/rules-basic-combat-actions.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-basic-combat-actions.test.ts) |
| `movement.leap` | implemented | [src/lib/rules/combat/jumping.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/jumping.ts) · `horizontalLeapDistance` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `movement.long-jump` | implemented | [src/lib/rules/combat/jumping.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/jumping.ts) · `longJumpDistance` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `movement.occupancy` | implemented | [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts) · `canPlaceFootprint` | [tests/creature-footprints.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/creature-footprints.test.ts) |
| `movement.squeeze` | defined | — | — |
| `movement.swim` | integrated | [src/lib/rules/combat/waterMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/waterMovement.ts) · `reviewedSwimSpeed` | [tests/rules-ground-movement-consequences.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-ground-movement-consequences.cases.ts) |
| `movement.terrain-balance` | integrated | [src/lib/rules/integration/terrainBalance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainBalance.ts) · `beforeTerrainBalance` | [tests/rules-atomic-strike.primitive-spell-area.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.primitive-spell-area.cases.ts) |
| `movement.unimpeded` | integrated | [src/lib/rules/combat/movementTraversal.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/movementTraversal.ts) · `movementTraversalStep` | [tests/champion-level3.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/champion-level3.test.ts) |
| `preparation.font-slot-alternate-spell` | integrated | [src/lib/rules/integration/fontChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/fontChoice.ts) · `fontSlotSpellAllowed` | [tests/rules-restricted-spell-pools.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-restricted-spell-pools.test.ts) |
| `proficiency.named-lore-floor` | integrated | [src/lib/rules/exploration/skillTrainingFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/skillTrainingFeats.ts) · `projectNamedLoreRankFloor` | [tests/early-class-feat-grants.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/early-class-feat-grants.cases.ts) |
| `progression.champion-deity-domain` | integrated | [src/lib/rules/progression/championDeity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/championDeity.ts) · `championDomainSpell` | [tests/champion-deity-devotion.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/champion-deity-devotion.cases.ts) |
| `progression.daily-temporary-skill` | integrated | [src/lib/ancestryPreparedChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/ancestryPreparedChoices.ts) · `preparedSkillProjection` | [tests/campaign-exploration.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/campaign-exploration.test.ts) |
| `reaction.ally-attack-window` | integrated | [src/lib/rules/integration/strikeDamageWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamageWindows.ts) · `finishAllyAttackResponse` | [tests/rules-atomic-strike.regeneration-retaliation.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.regeneration-retaliation.cases.ts) |
| `reaction.ally-drop-stride` | integrated | [src/lib/rules/integration/rapidResponse.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rapidResponse.ts) · `rapidResponsePlans` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.ally-outcome-deflection` | integrated | [src/lib/rules/integration/guardiansDeflection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardiansDeflection.ts) · `guardiansDeflectionEligible` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.champion-damage-window` | integrated | [src/lib/rules/integration/championStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championStrikeReaction.ts) · `championStrikeCandidates` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.champion-obedience-persistent-reprisal` | integrated | [src/lib/rules/integration/championStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championStrikeReaction.ts) · `ownsIronRepercussions` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.champion-redemption-alternate-condition` | integrated | [src/lib/rules/integration/championStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championStrikeReaction.ts) · `ownsWeightOfGuilt` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.champion-reprisal-step-or-ranged` | integrated | [src/lib/rules/integration/championStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championStrikeReaction.ts) · `ownsNimbleReprisal` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.counterspell` | integrated | [src/lib/rules/integration/counterspell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/counterspell.ts) · `settleCounterspell` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `reaction.critical-strike-reposition` | integrated | [src/lib/rules/integration/cleverGambit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/cleverGambit.ts) · `cleverGambitMoves` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.damage-window-resistance` | integrated | [src/lib/rules/integration/scarsOfSteel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/scarsOfSteel.ts) · `scarsOfSteelEligible` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.death-entity-placement` | integrated | [src/lib/rules/integration/ownedDeathReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedDeathReaction.ts) · `ordinaryDeathEvent` | [tests/rules-atomic-strike.inevitable-return.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.inevitable-return.cases.ts) |
| `reaction.failed-save-next-attack-off-guard` | integrated | [src/lib/rules/integration/feintAttackEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/feintAttackEffects.ts) · `settleEmotionalPushResponses` | [tests/rules-atomic-strike.published-spell-fortune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.published-spell-fortune.cases.ts) |
| `reaction.follow-departing-enemy-stride` | integrated | [src/lib/rules/integration/noEscape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/noEscape.ts) · `noEscapeChoices` | [tests/rules-ground-movement-consequences.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-ground-movement-consequences.cases.ts) |
| `reaction.manipulate-ranged-window` | integrated | [src/lib/rules/integration/manipulateReactionDriver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/manipulateReactionDriver.ts) · `createManipulateReactionDriver` | [tests/rules-atomic-strike.enemy-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.enemy-greenlight.cases.ts) |
| `reaction.pre-save-bonus-panache-on-success` | integrated | [src/lib/rules/integration/nativeSaveResponses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSaveResponses.ts) · `CHARMED_LIFE` | [tests/rules-atomic-strike.published-spell-fortune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.published-spell-fortune.cases.ts) |
| `reaction.pre-save-bonus-vs-nondivine-magic` | integrated | [src/lib/rules/integration/nativeSaveResponses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSaveResponses.ts) · `DIVINE_AEGIS` | [tests/rules-atomic-strike.published-spell-fortune.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.published-spell-fortune.cases.ts) |
| `reaction.pursuit-profile-table` | integrated | [src/lib/rules/integration/noEscape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/noEscape.ts) · `PURSUIT_PROFILES` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.reduced-to-zero-demoralize` | integrated | [src/lib/rules/integration/youreNext.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/youreNext.ts) · `youreNextCandidates` | [tests/rules-atomic-strike.inevitable-return.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.inevitable-return.cases.ts) |
| `reaction.shield-block-shove-or-off-guard` | integrated | [src/lib/rules/integration/aggressiveBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/aggressiveBlock.ts) · `aggressiveBlockChange` | [tests/rules-atomic-strike.fighter-activities.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.fighter-activities.cases.ts) |
| `reaction.sorcerer-blood-rising` | integrated | [src/lib/rules/integration/nativeSaveResponses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSaveResponses.ts) · `risingOptions` | [tests/monster-rules.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.test.ts) |
| `reaction.step-after-stratagem-target-miss` | integrated | [src/lib/rules/integration/exploitBlunder.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/exploitBlunder.ts) · `exploitBlunderCandidates` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.strike-profile-table` | integrated | [src/lib/rules/integration/legacyReactiveStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/legacyReactiveStrike.ts) · `REACTION_STRIKE_PROFILES` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `reaction.targeted-ac-bonus-panache-on-miss` | integrated | [src/lib/rules/integration/swashbucklerReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swashbucklerReactions.ts) · `flashyDodgeEligible` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `reaction.targeting-ac-deflect-projectile` | integrated | [src/lib/rules/integration/deflectProjectile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/deflectProjectile.ts) · `deflectProjectileEligible` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `resource.cost` | implemented | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `spendResources` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `resource.daily-owned-pools` | implemented | [src/lib/rules/integration/dailyOwnedResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dailyOwnedResources.ts) · `reconcileDailyOwnedResources` | [tests/additional-class-construction.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/additional-class-construction.test.ts) |
| `resource.familiar-daily-capacity` | integrated | [src/lib/restTracking.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/restTracking.ts) · `familiarAbilityCountFor` | [tests/early-class-features.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/early-class-features.test.ts) |
| `resource.focus-point-restriction` | implemented | [src/lib/rules/spellcasting/castOptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/castOptions.ts) · `focusPointsAvailableForSpell` | [tests/character-advancement-necromancer.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/character-advancement-necromancer.cases.ts) |
| `resource.frequency` | implemented | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `recordUse` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `resource.recovery` | implemented | [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts) · `recoverResourcePools` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `resource.restricted-focus-point` | integrated | [src/lib/rules/integration/desperatePrayer.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/desperatePrayer.ts) · `applyRestrictedFocusGrant` | [tests/champion-level3.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/champion-level3.test.ts) |
| `roll.target-relative-attack-modifier` | integrated | [src/lib/rules/integration/combatConditionModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatConditionModifiers.ts) · `targetScopedRollModifiers` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `save.origin-scoped-check-modifiers` | integrated | [src/lib/rules/integration/combatConditionModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatConditionModifiers.ts) · `originScopedCheckModifiers` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `save.strike-hit-rider` | integrated | [src/lib/rules/integration/strikeSaveRider.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSaveRider.ts) · `settleStrikeSaveRider` | [tests/monster-rules.enemy-strike-riders.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.enemy-strike-riders.cases.ts) |
| `sense.consequences` | implemented | [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts) · `sensoryConsequences` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `sense.illumination` | defined | — | — |
| `sense.precise-imprecise` | integrated | [src/lib/rules/integration/impreciseWaterSense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/impreciseWaterSense.ts) · `preciseWavesenseReaches` | [tests/monster-rules.precise-surface-senses.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.precise-surface-senses.cases.ts) |
| `spell.attack-variant-choice` | integrated | [scripts/primitive-spell-variants.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/scripts/primitive-spell-variants.mjs) · `variantAttackRow` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `spell.blood-magic-primitive-cast` | integrated | [src/lib/rules/integration/sorcererBloodMagic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sorcererBloodMagic.ts) · `bloodMagicChoice` | [tests/integration-early-class-progression.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-early-class-progression.test.ts) |
| `spell.cast` | defined | — | — |
| `spell.cleric-vitality-riders` | integrated | [src/lib/rules/integration/vitalityRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/vitalityRiders.ts) · `planVitalityRiders` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.composition-cone-shape` | integrated | [src/lib/rules/integration/bardComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bardComposition.ts) · `directedAudienceConeFt` | [tests/class-feats.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/class-feats.test.ts) |
| `spell.condition-counteract` | integrated | [src/lib/rules/integration/nativePrimitiveConditionCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveConditionCounteract.ts) · `nativePrimitiveConditionCounteract` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.devotion-feat` | integrated | [src/lib/rules/integration/devotionFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/devotionFeats.ts) · `withDevotionFeat` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.devotion-touch` | integrated | [src/lib/rules/integration/reviewedConditionalEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedConditionalEffects.ts) · `lowerReviewedRecipientPredicate` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.directed-channel` | integrated | [src/lib/rules/integration/primitiveSpellRecipients.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellRecipients.ts) · `withDirectedChannel` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.disruption` | implemented | [src/lib/rules/integration/spellDisruption.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellDisruption.ts) · `spellDisruptionRequirement` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `spell.incapacitation` | defined | — | — |
| `spell.shields-of-the-spirit` | integrated | [src/lib/rules/combat/spiritShields.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/spiritShields.ts) · `spiritShieldProtection` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.spellshape-composed-cast` | integrated | [src/lib/rules/integration/spellshapes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellshapes.ts) · `shapeSpell` | [tests/integration-published-area-spells.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-published-area-spells.ts) |
| `spell.spellshape-energy-resistance` | integrated | [src/lib/rules/integration/spellshapes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellshapes.ts) · `energyAblationResistances` | [tests/integration-published-area-spells.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/integration-published-area-spells.ts) |
| `spell.strike-activity` | integrated | [src/lib/rules/integration/monkInnerUpheaval.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monkInnerUpheaval.ts) · `innerUpheavalContributions` | [tests/early-class-features.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/early-class-features.test.ts) |
| `spell.vitality-castigation` | integrated | [src/lib/rules/integration/vitalityRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/vitalityRiders.ts) · `withCastigation` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `spell.weapon-cast-choice` | integrated | [src/lib/compendium/primitiveSpellDisplay.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/compendium/primitiveSpellDisplay.ts) · `requiresPrimitiveWeaponChoice` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `spell.weapon-strike-damage` | integrated | [src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts) · `nativePrimitiveWeaponStrikeDamage` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `stance.weapon-counts-as-unarmed` | integrated | [src/lib/earlyClassFeatures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/earlyClassFeatures.ts) · `shurikenCountsAsUnarmed` | [tests/monk-followup-feats.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monk-followup-feats.cases.ts) |
| `strike.critical-specialization-followup` | integrated | [src/lib/rules/integration/criticalSpecializationFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/criticalSpecializationFollowups.ts) · `settleCriticalFollowup` | [tests/rules-atomic-strike.outcome-and-paired-actions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.outcome-and-paired-actions.cases.ts) |
| `strike.declarative-variant` | integrated | [src/lib/rules/integration/strikeVariants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeVariants.ts) · `STRIKE_VARIANTS` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `strike.devised-hit-ally-next-attack-off-guard` | integrated | [src/lib/rules/integration/feintAttackEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/feintAttackEffects.ts) · `recordSharedStratagem` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `strike.finisher-variant` | integrated | [src/lib/rules/integration/swashbucklerFinishers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swashbucklerFinishers.ts) · `finisherIssue` | [tests/rules-atomic-strike.swashbuckler-reactions.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.swashbuckler-reactions.cases.ts) |
| `strike.press-forced-movement` | integrated | [src/lib/rules/integration/strikePressMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikePressMovement.ts) · `settlePressMove` | [tests/rules-atomic-strike.fighter-activities.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.fighter-activities.cases.ts) |
| `strike.published-ranged-admission` | integrated | [src/lib/rules/integration/strikeTraitAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeTraitAdmission.ts) · `ownedPublishedRangedAuthority` | [tests/rules-atomic-strike.party-equipment.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.party-equipment.cases.ts) |
| `strike.published-weapon-critical-specialization` | integrated | [src/lib/rules/integration/publishedWeaponSpecialization.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedWeaponSpecialization.ts) · `publishedMonsterCriticalDC` | [tests/monster-rules.innate-save-spells.cases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/monster-rules.innate-save-spells.cases.ts) |
| `strike.shared-attack-roll` | integrated | [src/lib/rules/integration/atomicStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicStrike.ts) · `resolvePilotStrike` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `strike.shove-size-allowance` | integrated | [src/lib/rules/integration/strikeFeatEligibility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeFeatEligibility.ts) · `shoveSizeAllowance` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `strike.strategic-assessment` | integrated | [src/lib/rules/integration/strategicAssessment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strategicAssessment.ts) · `planStrategicAssessment` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `target.area` | defined | — | — |
| `target.cover` | defined | — | — |
| `target.flanking` | defined | — | — |
| `target.flat-check` | integrated | [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts) · `targetingRequirement` | [tests/rules-effects-checks.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-checks.test.ts) |
| `target.line-of-effect` | defined | — | — |
| `target.opposite-sides` | implemented | [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts) · `oppositeSides` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `target.range-increment` | defined | — | — |
| `target.reach` | implemented | [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts) · `withinCreatureReach` | [tests/rules-jumping.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-jumping.test.ts) |
| `terrain.concealing-cloud` | integrated | [src/lib/rules/integration/temporaryBattlefieldTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/temporaryBattlefieldTerrain.ts) · `terrainConcealmentZones` | [tests/alchemist-oracle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/alchemist-oracle.test.ts) |
| `trigger.initiative-free-action` | integrated | [src/lib/rules/integration/initiativeFreeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/initiativeFreeActions.ts) · `INITIATIVE_FREE_ACTIONS` | [tests/rules-atomic-strike.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-atomic-strike.test.ts) |
| `trigger.turn-start` | integrated | [src/lib/rules/integration/turnStartTriggers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/turnStartTriggers.ts) · `turnStartTriggerConditions` | [tests/champion-level3.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/champion-level3.test.ts) |
| `vitality.damage` | implemented | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `loseHp` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `vitality.doomed` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `setDoomed` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.drained` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `setDrained` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.dying-damage` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `dyingAfterDamage` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.dying-recovery` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `settleDyingRecovery` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.dying-threshold` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `deathThreshold` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.healing` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `healHp` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `vitality.heroic-recovery` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `settleHeroicRecovery` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |
| `vitality.knockout-initiative` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `shiftKnockedOutInitiative` | [tests/rules-combat-damage.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-combat-damage.test.ts) |
| `vitality.recovery` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `resolveRecovery` | [tests/rules-effects-lifecycle.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-effects-lifecycle.test.ts) |
| `vitality.rest` | integrated | [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts) · `finishRest` | [tests/rest-tracking.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rest-tracking.test.ts) |
| `vitality.shared-cap` | integrated | [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts) · `sharedEffectiveMaxHp` | [tests/rules-dying-state.test.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/tests/rules-dying-state.test.ts) |

## Complete rules module discovery index

All tracked TypeScript and MJS modules under src/lib/rules/. These are search candidates, not verified individual primitives; a module may contain several mechanics, infrastructure or legacy code. Inspect unclassified mechanics and add canonical concept entries with stable IDs, source symbols and honest evidence. Other source locations declared in the concept ledger are listed above.

### combat

- [src/lib/rules/combat/actorAttributes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/actorAttributes.ts)
- [src/lib/rules/combat/ancestryFlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/ancestryFlight.ts)
- [src/lib/rules/combat/aquaticPhysiology.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/aquaticPhysiology.ts)
- [src/lib/rules/combat/areaGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/areaGeometry.ts)
- [src/lib/rules/combat/armorClass.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/armorClass.ts)
- [src/lib/rules/combat/athleticsManeuvers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/athleticsManeuvers.ts)
- [src/lib/rules/combat/athleticsOutcomeDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/athleticsOutcomeDefinitions.ts)
- [src/lib/rules/combat/attackVfx.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/attackVfx.ts)
- [src/lib/rules/combat/authoredForcedMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/authoredForcedMovement.ts)
- [src/lib/rules/combat/classFeatPassives.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/classFeatPassives.ts)
- [src/lib/rules/combat/conditionState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/conditionState.ts)
- [src/lib/rules/combat/creatureContextClassFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/creatureContextClassFeats.ts)
- [src/lib/rules/combat/defensiveGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/defensiveGeometry.ts)
- [src/lib/rules/combat/encounterEnemies.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterEnemies.ts)
- [src/lib/rules/combat/encounterExplorationSetup.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterExplorationSetup.ts)
- [src/lib/rules/combat/encounterFamiliarFacts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterFamiliarFacts.ts)
- [src/lib/rules/combat/encounterFlagEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterFlagEffects.ts)
- [src/lib/rules/combat/encounterInitResult.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterInitResult.ts)
- [src/lib/rules/combat/encounterInitialization.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterInitialization.ts)
- [src/lib/rules/combat/encounterOutcome.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterOutcome.ts)
- [src/lib/rules/combat/encounterPartyFacts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/encounterPartyFacts.ts)
- [src/lib/rules/combat/enemyAI.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyAI.ts)
- [src/lib/rules/combat/enemyAbilityLimits.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyAbilityLimits.ts)
- [src/lib/rules/combat/enemyBattleMemory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyBattleMemory.ts)
- [src/lib/rules/combat/enemyCavalry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyCavalry.ts)
- [src/lib/rules/combat/enemyCognition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyCognition.ts)
- [src/lib/rules/combat/enemyCombatBarks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyCombatBarks.ts)
- [src/lib/rules/combat/enemyDeduction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyDeduction.ts)
- [src/lib/rules/combat/enemyDeductionUpdates.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyDeductionUpdates.ts)
- [src/lib/rules/combat/enemyTacticalAppraisal.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyTacticalAppraisal.ts)
- [src/lib/rules/combat/enemyThirdActionHooks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyThirdActionHooks.ts)
- [src/lib/rules/combat/enemyTurnPlanner.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/enemyTurnPlanner.ts)
- [src/lib/rules/combat/falseRecall.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/falseRecall.ts)
- [src/lib/rules/combat/gridGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/gridGeometry.ts)
- [src/lib/rules/combat/groundContact.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/groundContact.ts)
- [src/lib/rules/combat/hamperingStanceTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/hamperingStanceTerrain.ts)
- [src/lib/rules/combat/initiativeOrder.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/initiativeOrder.ts)
- [src/lib/rules/combat/jumping.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/jumping.ts)
- [src/lib/rules/combat/l4StatusSpeedModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/l4StatusSpeedModifiers.ts)
- [src/lib/rules/combat/legacyBoardMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/legacyBoardMovement.ts)
- [src/lib/rules/combat/levelSixClassFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/levelSixClassFeats.ts)
- [src/lib/rules/combat/monkFeatRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/monkFeatRules.ts)
- [src/lib/rules/combat/monkManeuverWeapon.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/monkManeuverWeapon.ts)
- [src/lib/rules/combat/mountSupport.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/mountSupport.ts)
- [src/lib/rules/combat/mountedPair.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/mountedPair.ts)
- [src/lib/rules/combat/movementTraversal.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/movementTraversal.ts)
- [src/lib/rules/combat/reachability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/reachability.ts)
- [src/lib/rules/combat/recallAnswers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/recallAnswers.ts)
- [src/lib/rules/combat/recallKnowledge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/recallKnowledge.ts)
- [src/lib/rules/combat/recallLoreIdentity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/recallLoreIdentity.ts)
- [src/lib/rules/combat/recallQuestions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/recallQuestions.ts)
- [src/lib/rules/combat/reposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/reposition.ts)
- [src/lib/rules/combat/sizeEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/sizeEffects.ts)
- [src/lib/rules/combat/skillActionContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/skillActionContributions.ts)
- [src/lib/rules/combat/spatialOccupancy.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/spatialOccupancy.ts)
- [src/lib/rules/combat/spiritShields.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/spiritShields.ts)
- [src/lib/rules/combat/splashTargets.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/splashTargets.ts)
- [src/lib/rules/combat/statistics.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/statistics.ts)
- [src/lib/rules/combat/stealthDetection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/stealthDetection.ts)
- [src/lib/rules/combat/strikeLethality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/strikeLethality.ts)
- [src/lib/rules/combat/terrainStalker.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/terrainStalker.ts)
- [src/lib/rules/combat/trapFinderModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/trapFinderModifiers.ts)
- [src/lib/rules/combat/visibility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/visibility.ts)
- [src/lib/rules/combat/waterMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/waterMovement.ts)
- [src/lib/rules/combat/waterSprint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/waterSprint.ts)
- [src/lib/rules/combat/weaponRange.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/combat/weaponRange.ts)

### core

- [src/lib/rules/core/actionDecision.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/actionDecision.ts)
- [src/lib/rules/core/actionResolver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/actionResolver.ts)
- [src/lib/rules/core/automaticIntegrationGate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/automaticIntegrationGate.ts)
- [src/lib/rules/core/beforeRollContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/beforeRollContributions.ts)
- [src/lib/rules/core/contextualNumbers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/contextualNumbers.ts)
- [src/lib/rules/core/contracts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/contracts.ts)
- [src/lib/rules/core/creatureTemplate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/creatureTemplate.ts)
- [src/lib/rules/core/definitionValidation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/definitionValidation.ts)
- [src/lib/rules/core/delegatedChild.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/delegatedChild.ts)
- [src/lib/rules/core/effectRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/effectRegistry.ts)
- [src/lib/rules/core/events.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/events.mjs)
- [src/lib/rules/core/exceptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/exceptions.ts)
- [src/lib/rules/core/lifecycleDispatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/lifecycleDispatch.ts)
- [src/lib/rules/core/nativeActionChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/nativeActionChoice.ts)
- [src/lib/rules/core/nativeTargetSelection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/nativeTargetSelection.ts)
- [src/lib/rules/core/numericAlterations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/numericAlterations.ts)
- [src/lib/rules/core/ownedActorPreparation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ownedActorPreparation.ts)
- [src/lib/rules/core/ownedDerivedAlterations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ownedDerivedAlterations.ts)
- [src/lib/rules/core/ownedItemAlterations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ownedItemAlterations.ts)
- [src/lib/rules/core/ownedItemSets.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ownedItemSets.ts)
- [src/lib/rules/core/ownedMartialProficiency.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ownedMartialProficiency.ts)
- [src/lib/rules/core/predicates.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/predicates.ts)
- [src/lib/rules/core/primitiveCompositionCompiler.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveCompositionCompiler.mjs)
- [src/lib/rules/core/primitiveGroupedDamageContract.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveGroupedDamageContract.mjs)
- [src/lib/rules/core/primitiveMovementContracts.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveMovementContracts.mjs)
- [src/lib/rules/core/primitiveNativeBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveNativeBinding.ts)
- [src/lib/rules/core/primitiveOutcomeBinding.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveOutcomeBinding.mjs)
- [src/lib/rules/core/primitiveOutcomeCandidates.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveOutcomeCandidates.mjs)
- [src/lib/rules/core/primitiveSourceBundle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveSourceBundle.ts)
- [src/lib/rules/core/primitiveSourceContracts.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveSourceContracts.mjs)
- [src/lib/rules/core/primitiveSpellProgramChoice.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/primitiveSpellProgramChoice.mjs)
- [src/lib/rules/core/recipientGroups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/recipientGroups.ts)
- [src/lib/rules/core/resolverContracts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/resolverContracts.ts)
- [src/lib/rules/core/reviewedDerivedRoots.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedDerivedRoots.ts)
- [src/lib/rules/core/reviewedGrantDeletions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedGrantDeletions.ts)
- [src/lib/rules/core/reviewedGrantInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedGrantInventory.ts)
- [src/lib/rules/core/reviewedGrantTransitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedGrantTransitions.ts)
- [src/lib/rules/core/reviewedRollProjection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedRollProjection.ts)
- [src/lib/rules/core/reviewedSourceIdentity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedSourceIdentity.ts)
- [src/lib/rules/core/reviewedSuppression.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/reviewedSuppression.ts)
- [src/lib/rules/core/ruleRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/ruleRegistry.ts)
- [src/lib/rules/core/runtimeOwnership.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/runtimeOwnership.ts)
- [src/lib/rules/core/runtimeRollOptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/runtimeRollOptions.ts)
- [src/lib/rules/core/runtimeSelectors.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/runtimeSelectors.ts)
- [src/lib/rules/core/transactionSupport.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/transactionSupport.ts)
- [src/lib/rules/core/transactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/core/transactions.ts)

### diagnostics

- [src/lib/rules/diagnostics/compendiumInventory.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/compendiumInventory.mjs)
- [src/lib/rules/diagnostics/coverage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/coverage.ts)
- [src/lib/rules/diagnostics/coverageFromInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/coverageFromInventory.ts)
- [src/lib/rules/diagnostics/executionParity.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/executionParity.mjs)
- [src/lib/rules/diagnostics/mechanicalConceptRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/diagnostics/mechanicalConceptRegistry.ts)

### effects

- [src/lib/rules/effects/afflictionTreatment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/afflictionTreatment.ts)
- [src/lib/rules/effects/afflictions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/afflictions.ts)
- [src/lib/rules/effects/breath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/breath.ts)
- [src/lib/rules/effects/compiledDamageDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/compiledDamageDefenses.ts)
- [src/lib/rules/effects/compiledEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/compiledEffects.ts)
- [src/lib/rules/effects/compiledPenaltyRecovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/compiledPenaltyRecovery.ts)
- [src/lib/rules/effects/compiledRecurringHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/compiledRecurringHealing.ts)
- [src/lib/rules/effects/compulsion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/compulsion.ts)
- [src/lib/rules/effects/conditionChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionChecks.ts)
- [src/lib/rules/effects/conditionTreatment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditionTreatment.ts)
- [src/lib/rules/effects/conditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/conditions.ts)
- [src/lib/rules/effects/counteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/counteract.ts)
- [src/lib/rules/effects/cumulativeDecay.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/cumulativeDecay.ts)
- [src/lib/rules/effects/damageImmunitySuppression.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/damageImmunitySuppression.ts)
- [src/lib/rules/effects/declarativeConditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/declarativeConditions.ts)
- [src/lib/rules/effects/diseaseInoculation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/diseaseInoculation.ts)
- [src/lib/rules/effects/durationBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/durationBinding.ts)
- [src/lib/rules/effects/durations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/durations.ts)
- [src/lib/rules/effects/effectActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectActions.ts)
- [src/lib/rules/effects/effectComponentState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectComponentState.ts)
- [src/lib/rules/effects/effectGroups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectGroups.ts)
- [src/lib/rules/effects/effectSaveOrigin.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/effectSaveOrigin.ts)
- [src/lib/rules/effects/elapsedBoundaries.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/elapsedBoundaries.ts)
- [src/lib/rules/effects/elapsedRecoveryLock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/elapsedRecoveryLock.ts)
- [src/lib/rules/effects/firstActionCondition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/firstActionCondition.ts)
- [src/lib/rules/effects/fixedConditionDuration.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/fixedConditionDuration.ts)
- [src/lib/rules/effects/guidedIntrospection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/guidedIntrospection.ts)
- [src/lib/rules/effects/immunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/immunity.ts)
- [src/lib/rules/effects/incapacity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/incapacity.ts)
- [src/lib/rules/effects/internalContainment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/internalContainment.ts)
- [src/lib/rules/effects/movement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/movement.ts)
- [src/lib/rules/effects/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/persistentDamage.ts)
- [src/lib/rules/effects/rearmLifecycle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/rearmLifecycle.ts)
- [src/lib/rules/effects/recovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/recovery.ts)
- [src/lib/rules/effects/reviewedDurationTranslation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/reviewedDurationTranslation.ts)
- [src/lib/rules/effects/sourceScopedEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/sourceScopedEffects.ts)
- [src/lib/rules/effects/stances.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/stances.ts)
- [src/lib/rules/effects/targetOutcomeEvidence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/targetOutcomeEvidence.ts)
- [src/lib/rules/effects/targetOutcomes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/targetOutcomes.ts)
- [src/lib/rules/effects/temporaryImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/temporaryImmunity.ts)
- [src/lib/rules/effects/vitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/effects/vitality.ts)

### exploration

- [src/lib/rules/exploration/adventurersKit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/adventurersKit.ts)
- [src/lib/rules/exploration/authoredSkillActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/authoredSkillActions.ts)
- [src/lib/rules/exploration/classFeatSocialChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/classFeatSocialChecks.ts)
- [src/lib/rules/exploration/componentHazardRoutine.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/componentHazardRoutine.ts)
- [src/lib/rules/exploration/craft.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/craft.ts)
- [src/lib/rules/exploration/earnIncome.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/earnIncome.ts)
- [src/lib/rules/exploration/echoHazard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/echoHazard.ts)
- [src/lib/rules/exploration/familiarSkillSupport.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/familiarSkillSupport.ts)
- [src/lib/rules/exploration/frozenHazard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/frozenHazard.ts)
- [src/lib/rules/exploration/generalFeatRecovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/generalFeatRecovery.ts)
- [src/lib/rules/exploration/hazardBasicSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardBasicSave.ts)
- [src/lib/rules/exploration/hazardBoardGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardBoardGeometry.ts)
- [src/lib/rules/exploration/hazardChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardChecks.ts)
- [src/lib/rules/exploration/hazardDefenseFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardDefenseFeats.ts)
- [src/lib/rules/exploration/hazardRoutineTransactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardRoutineTransactions.ts)
- [src/lib/rules/exploration/hazardSaveEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardSaveEffects.ts)
- [src/lib/rules/exploration/hazardSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardSettlement.ts)
- [src/lib/rules/exploration/hazardState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/hazardState.ts)
- [src/lib/rules/exploration/investigationCases.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/investigationCases.ts)
- [src/lib/rules/exploration/learnSpell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/learnSpell.ts)
- [src/lib/rules/exploration/lowLevelSkillFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/lowLevelSkillFeats.ts)
- [src/lib/rules/exploration/medicineFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/medicineFeats.ts)
- [src/lib/rules/exploration/movingHazard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/movingHazard.ts)
- [src/lib/rules/exploration/paidHazardDispel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/paidHazardDispel.ts)
- [src/lib/rules/exploration/pilgrimToken.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/pilgrimToken.ts)
- [src/lib/rules/exploration/pitHazardRoutine.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/pitHazardRoutine.ts)
- [src/lib/rules/exploration/pryingTools.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/pryingTools.ts)
- [src/lib/rules/exploration/publishedAreaDisable.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/publishedAreaDisable.ts)
- [src/lib/rules/exploration/publishedAreaHazard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/publishedAreaHazard.ts)
- [src/lib/rules/exploration/publishedAreaHazardTransactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/publishedAreaHazardTransactions.ts)
- [src/lib/rules/exploration/repairFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/repairFeats.ts)
- [src/lib/rules/exploration/rootMagic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/rootMagic.ts)
- [src/lib/rules/exploration/ropeClimb.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/ropeClimb.ts)
- [src/lib/rules/exploration/skillActionAccess.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/skillActionAccess.ts)
- [src/lib/rules/exploration/skillActivityTime.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/skillActivityTime.ts)
- [src/lib/rules/exploration/skillOutcomeRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/skillOutcomeRules.ts)
- [src/lib/rules/exploration/skillTrainingFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/skillTrainingFeats.ts)
- [src/lib/rules/exploration/socialCheckSequence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/socialCheckSequence.ts)
- [src/lib/rules/exploration/squeeze.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/squeeze.ts)
- [src/lib/rules/exploration/untrainedImprovisation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/untrainedImprovisation.ts)
- [src/lib/rules/exploration/utilitySpellAccess.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/exploration/utilitySpellAccess.ts)

### imports

- [src/lib/rules/imports/actionGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/actionGrants.ts)
- [src/lib/rules/imports/archetypeGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/archetypeGrants.ts)
- [src/lib/rules/imports/archetypeRecovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/archetypeRecovery.ts)
- [src/lib/rules/imports/archetypeVitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/archetypeVitality.ts)
- [src/lib/rules/imports/archetypeWeaponRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/archetypeWeaponRules.ts)
- [src/lib/rules/imports/classChoiceAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/classChoiceAuthority.ts)
- [src/lib/rules/imports/classGrantInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/classGrantInventory.ts)
- [src/lib/rules/imports/effectTraitScope.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/effectTraitScope.ts)
- [src/lib/rules/imports/eidolonEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/eidolonEquipment.ts)
- [src/lib/rules/imports/eidolonInvestmentSource.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/eidolonInvestmentSource.ts)
- [src/lib/rules/imports/eidolonWeaponLink.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/eidolonWeaponLink.ts)
- [src/lib/rules/imports/enemyEphemeralOffGuard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/enemyEphemeralOffGuard.ts)
- [src/lib/rules/imports/equipmentProvenance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/equipmentProvenance.ts)
- [src/lib/rules/imports/exemplarEpithet.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/exemplarEpithet.ts)
- [src/lib/rules/imports/featSourceRecords.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/featSourceRecords.ts)
- [src/lib/rules/imports/foundryTranslation.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/foundryTranslation.mjs)
- [src/lib/rules/imports/grantGraph.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/grantGraph.ts)
- [src/lib/rules/imports/inheritedCheckEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/inheritedCheckEffects.ts)
- [src/lib/rules/imports/inheritedResistance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/inheritedResistance.ts)
- [src/lib/rules/imports/monsterDamageDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/monsterDamageDefenses.ts)
- [src/lib/rules/imports/monsterSaveModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/monsterSaveModifiers.ts)
- [src/lib/rules/imports/nativeWeaponItemBase.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/nativeWeaponItemBase.ts)
- [src/lib/rules/imports/ownedActorValues.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedActorValues.ts)
- [src/lib/rules/imports/ownedClassArmorDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedClassArmorDefenses.ts)
- [src/lib/rules/imports/ownedDamageDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedDamageDefenses.ts)
- [src/lib/rules/imports/ownedDefenseTranslation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedDefenseTranslation.ts)
- [src/lib/rules/imports/ownedEphemeral.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedEphemeral.ts)
- [src/lib/rules/imports/ownedGrantRuntime.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedGrantRuntime.ts)
- [src/lib/rules/imports/ownedGrantTranslation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedGrantTranslation.ts)
- [src/lib/rules/imports/ownedRuleAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedRuleAdmission.ts)
- [src/lib/rules/imports/ownedVitalityRuntime.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedVitalityRuntime.ts)
- [src/lib/rules/imports/ownedVitalityTranslation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/ownedVitalityTranslation.ts)
- [src/lib/rules/imports/playerInjuryPoisons.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/playerInjuryPoisons.ts)
- [src/lib/rules/imports/publishedAfflictions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/publishedAfflictions.ts)
- [src/lib/rules/imports/publishedKickback.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/publishedKickback.ts)
- [src/lib/rules/imports/reviewedClassFeatOwnership.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/reviewedClassFeatOwnership.ts)
- [src/lib/rules/imports/runtimeModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/runtimeModifiers.ts)
- [src/lib/rules/imports/scopedClassRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/scopedClassRules.ts)
- [src/lib/rules/imports/scopedModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/scopedModifiers.ts)
- [src/lib/rules/imports/strikeDamageRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/strikeDamageRiders.ts)
- [src/lib/rules/imports/strikeFeatModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/strikeFeatModifiers.ts)
- [src/lib/rules/imports/weaponGroupPrecision.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/weaponGroupPrecision.ts)
- [src/lib/rules/imports/wornItemModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/wornItemModifiers.ts)
- [src/lib/rules/imports/wornLoreModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/wornLoreModifiers.ts)
- [src/lib/rules/imports/wornSaveModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/imports/wornSaveModifiers.ts)

### integration

- [src/lib/rules/integration/abilityGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/abilityGreenlight.ts)
- [src/lib/rules/integration/abilityResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/abilityResources.ts)
- [src/lib/rules/integration/activityChild.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/activityChild.ts)
- [src/lib/rules/integration/activityChildBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/activityChildBinding.ts)
- [src/lib/rules/integration/actorSourceInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/actorSourceInventory.ts)
- [src/lib/rules/integration/affixedWeaponActivation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/affixedWeaponActivation.ts)
- [src/lib/rules/integration/afflictionComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/afflictionComposition.ts)
- [src/lib/rules/integration/afflictionConditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/afflictionConditions.ts)
- [src/lib/rules/integration/aggressiveBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/aggressiveBlock.ts)
- [src/lib/rules/integration/alchemistActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/alchemistActions.ts)
- [src/lib/rules/integration/alchemistGoggles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/alchemistGoggles.ts)
- [src/lib/rules/integration/allyReactionStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/allyReactionStrike.ts)
- [src/lib/rules/integration/ancestryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryActions.ts)
- [src/lib/rules/integration/ancestryActionsBatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryActionsBatch.ts)
- [src/lib/rules/integration/ancestryAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryAuthority.ts)
- [src/lib/rules/integration/ancestryDamageReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryDamageReactions.ts)
- [src/lib/rules/integration/ancestryEquipmentModes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryEquipmentModes.ts)
- [src/lib/rules/integration/ancestryRecallRewards.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ancestryRecallRewards.ts)
- [src/lib/rules/integration/animalShield.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/animalShield.ts)
- [src/lib/rules/integration/animistAttunementAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/animistAttunementAuthority.ts)
- [src/lib/rules/integration/animistCircle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/animistCircle.ts)
- [src/lib/rules/integration/antagonize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/antagonize.ts)
- [src/lib/rules/integration/approachCompulsionLifecycle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/approachCompulsionLifecycle.ts)
- [src/lib/rules/integration/aquaticBreath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/aquaticBreath.ts)
- [src/lib/rules/integration/archetypePrecision.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/archetypePrecision.ts)
- [src/lib/rules/integration/archetypeThrallAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/archetypeThrallAuthority.ts)
- [src/lib/rules/integration/areaFireExtinguish.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/areaFireExtinguish.ts)
- [src/lib/rules/integration/armedDefense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/armedDefense.ts)
- [src/lib/rules/integration/astralBlink.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/astralBlink.ts)
- [src/lib/rules/integration/astralPounce.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/astralPounce.ts)
- [src/lib/rules/integration/atomicEffectAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicEffectAction.ts)
- [src/lib/rules/integration/atomicSpellEffect.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellEffect.ts)
- [src/lib/rules/integration/atomicSpellSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellSave.ts)
- [src/lib/rules/integration/atomicSpellSaveRecipients.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellSaveRecipients.ts)
- [src/lib/rules/integration/atomicSpellSaveRequest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellSaveRequest.ts)
- [src/lib/rules/integration/atomicSpellTargetPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicSpellTargetPlan.ts)
- [src/lib/rules/integration/atomicStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/atomicStrike.ts)
- [src/lib/rules/integration/attackWard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/attackWard.ts)
- [src/lib/rules/integration/authoredEnemyHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/authoredEnemyHealing.ts)
- [src/lib/rules/integration/automaticShieldBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/automaticShieldBlock.ts)
- [src/lib/rules/integration/bardComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bardComposition.ts)
- [src/lib/rules/integration/bardFeatures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bardFeatures.ts)
- [src/lib/rules/integration/bardHymn.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bardHymn.ts)
- [src/lib/rules/integration/bardReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bardReactions.ts)
- [src/lib/rules/integration/basicCombatActionIssues.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActionIssues.ts)
- [src/lib/rules/integration/basicCombatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatActions.ts)
- [src/lib/rules/integration/basicCombatContext.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatContext.ts)
- [src/lib/rules/integration/basicCombatPayment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatPayment.ts)
- [src/lib/rules/integration/basicCombatRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatRegistry.ts)
- [src/lib/rules/integration/basicCombatResolver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatResolver.ts)
- [src/lib/rules/integration/basicCombatSnapshots.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatSnapshots.ts)
- [src/lib/rules/integration/basicCombatState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/basicCombatState.ts)
- [src/lib/rules/integration/battleMapPresentation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/battleMapPresentation.ts)
- [src/lib/rules/integration/battleMedicinePlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/battleMedicinePlan.ts)
- [src/lib/rules/integration/battlefieldObjectStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/battlefieldObjectStrike.ts)
- [src/lib/rules/integration/battlefieldObjects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/battlefieldObjects.ts)
- [src/lib/rules/integration/beastkinShape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/beastkinShape.ts)
- [src/lib/rules/integration/bespellStrikes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bespellStrikes.ts)
- [src/lib/rules/integration/bestialRage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bestialRage.ts)
- [src/lib/rules/integration/bladeBrake.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bladeBrake.ts)
- [src/lib/rules/integration/bloodNourishment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bloodNourishment.ts)
- [src/lib/rules/integration/boardActionPlanning.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardActionPlanning.ts)
- [src/lib/rules/integration/boardAdditionalClassActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardAdditionalClassActions.ts)
- [src/lib/rules/integration/boardCheckActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardCheckActions.ts)
- [src/lib/rules/integration/boardClassActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardClassActions.ts)
- [src/lib/rules/integration/boardCompanionActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardCompanionActions.ts)
- [src/lib/rules/integration/boardConsumableActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardConsumableActions.ts)
- [src/lib/rules/integration/boardEffectActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardEffectActions.ts)
- [src/lib/rules/integration/boardEffectPreview.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardEffectPreview.ts)
- [src/lib/rules/integration/boardElementalBlast.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardElementalBlast.ts)
- [src/lib/rules/integration/boardMovementActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardMovementActions.ts)
- [src/lib/rules/integration/boardMovementHandler.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardMovementHandler.ts)
- [src/lib/rules/integration/boardPaidAuraCheckpoint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardPaidAuraCheckpoint.ts)
- [src/lib/rules/integration/boardPlayerSaveActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardPlayerSaveActions.ts)
- [src/lib/rules/integration/boardSecretChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardSecretChecks.ts)
- [src/lib/rules/integration/boardSpellEntry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardSpellEntry.ts)
- [src/lib/rules/integration/boardTurnLifecycle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardTurnLifecycle.ts)
- [src/lib/rules/integration/boardVisualState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boardVisualState.ts)
- [src/lib/rules/integration/bombAreaSaveProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bombAreaSaveProfiles.ts)
- [src/lib/rules/integration/bosunCommand.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bosunCommand.ts)
- [src/lib/rules/integration/bosunPike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/bosunPike.ts)
- [src/lib/rules/integration/boundSourceRecurring.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/boundSourceRecurring.ts)
- [src/lib/rules/integration/buck.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/buck.ts)
- [src/lib/rules/integration/burrowMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/burrowMovement.ts)
- [src/lib/rules/integration/burrowMovementHandler.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/burrowMovementHandler.ts)
- [src/lib/rules/integration/campaignGeneralAcquisitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/campaignGeneralAcquisitions.ts)
- [src/lib/rules/integration/chaliceActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/chaliceActions.ts)
- [src/lib/rules/integration/championDamageChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championDamageChoices.ts)
- [src/lib/rules/integration/championStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/championStrikeReaction.ts)
- [src/lib/rules/integration/classCriticalPredicates.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classCriticalPredicates.ts)
- [src/lib/rules/integration/classFeatsL4CoreFinish.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classFeatsL4CoreFinish.ts)
- [src/lib/rules/integration/classFeatsL4CoreRest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classFeatsL4CoreRest.ts)
- [src/lib/rules/integration/classFeatsL4Kineticist.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classFeatsL4Kineticist.ts)
- [src/lib/rules/integration/classFeatsL4NonCoreCasters.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classFeatsL4NonCoreCasters.ts)
- [src/lib/rules/integration/classFeatsL4NonCoreMartial.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classFeatsL4NonCoreMartial.ts)
- [src/lib/rules/integration/classPrimitivePorts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classPrimitivePorts.ts)
- [src/lib/rules/integration/classStanceActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/classStanceActions.ts)
- [src/lib/rules/integration/clearDebris.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/clearDebris.ts)
- [src/lib/rules/integration/clericDomains.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/clericDomains.ts)
- [src/lib/rules/integration/cleverGambit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/cleverGambit.ts)
- [src/lib/rules/integration/clingingAttachment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/clingingAttachment.ts)
- [src/lib/rules/integration/clockworkSoldier.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/clockworkSoldier.ts)
- [src/lib/rules/integration/combatActionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatActionDebit.ts)
- [src/lib/rules/integration/combatConditionGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatConditionGrants.ts)
- [src/lib/rules/integration/combatConditionModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatConditionModifiers.ts)
- [src/lib/rules/integration/combatConditionProjection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatConditionProjection.ts)
- [src/lib/rules/integration/combatContextOptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatContextOptions.ts)
- [src/lib/rules/integration/combatDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamage.ts)
- [src/lib/rules/integration/combatDamageInput.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamageInput.ts)
- [src/lib/rules/integration/combatDamageMitigation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDamageMitigation.ts)
- [src/lib/rules/integration/combatDemoralize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatDemoralize.ts)
- [src/lib/rules/integration/combatHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatHealing.ts)
- [src/lib/rules/integration/combatHide.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatHide.ts)
- [src/lib/rules/integration/combatLightActivation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatLightActivation.ts)
- [src/lib/rules/integration/combatMutationReconciliation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatMutationReconciliation.ts)
- [src/lib/rules/integration/combatOwnedResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatOwnedResources.ts)
- [src/lib/rules/integration/combatPrompt.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatPrompt.ts)
- [src/lib/rules/integration/combatReactionDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatReactionDebit.ts)
- [src/lib/rules/integration/combatReadProjection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatReadProjection.ts)
- [src/lib/rules/integration/combatRepair.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatRepair.ts)
- [src/lib/rules/integration/combatRuntimeContext.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatRuntimeContext.ts)
- [src/lib/rules/integration/combatSourceImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSourceImmunity.ts)
- [src/lib/rules/integration/combatSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatSustain.ts)
- [src/lib/rules/integration/combatTargetingPreview.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatTargetingPreview.ts)
- [src/lib/rules/integration/combatTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatTemporaryHp.ts)
- [src/lib/rules/integration/combatToolkits.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatToolkits.ts)
- [src/lib/rules/integration/combatTurnSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combatTurnSettlement.ts)
- [src/lib/rules/integration/combinedCampaignAcquisitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/combinedCampaignAcquisitions.ts)
- [src/lib/rules/integration/commanderBanner.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderBanner.ts)
- [src/lib/rules/integration/commanderBannerAura.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderBannerAura.ts)
- [src/lib/rules/integration/commanderTacticAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderTacticAuthority.ts)
- [src/lib/rules/integration/commanderTacticDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderTacticDefinitions.ts)
- [src/lib/rules/integration/commanderTactics.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderTactics.ts)
- [src/lib/rules/integration/commanderWarfareLore.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/commanderWarfareLore.ts)
- [src/lib/rules/integration/compiledPenaltyInteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledPenaltyInteract.ts)
- [src/lib/rules/integration/compiledRecipientEffect.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledRecipientEffect.ts)
- [src/lib/rules/integration/compiledRecurringHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledRecurringHealing.ts)
- [src/lib/rules/integration/compiledRegeneration.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledRegeneration.ts)
- [src/lib/rules/integration/compiledSpellRequests.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledSpellRequests.ts)
- [src/lib/rules/integration/compiledSustainTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/compiledSustainTemporaryHp.ts)
- [src/lib/rules/integration/conditionCounteractDose.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionCounteractDose.ts)
- [src/lib/rules/integration/conditionDependencies.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionDependencies.ts)
- [src/lib/rules/integration/conditionInteractRecovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionInteractRecovery.ts)
- [src/lib/rules/integration/conditionRecoveryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionRecoveryActions.ts)
- [src/lib/rules/integration/conditionRecurringHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionRecurringHealing.ts)
- [src/lib/rules/integration/conditionTransitionDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionTransitionDefinitions.ts)
- [src/lib/rules/integration/conditionTransitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/conditionTransitions.ts)
- [src/lib/rules/integration/consecutiveStrideActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/consecutiveStrideActivity.ts)
- [src/lib/rules/integration/constructCompanion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/constructCompanion.ts)
- [src/lib/rules/integration/constructFirstAid.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/constructFirstAid.ts)
- [src/lib/rules/integration/constructModificationChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/constructModificationChoices.ts)
- [src/lib/rules/integration/constructVitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/constructVitality.ts)
- [src/lib/rules/integration/consumableLightDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/consumableLightDefinitions.ts)
- [src/lib/rules/integration/counterspell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/counterspell.ts)
- [src/lib/rules/integration/createDiversion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/createDiversion.ts)
- [src/lib/rules/integration/creatureForms.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/creatureForms.ts)
- [src/lib/rules/integration/creatureImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/creatureImmunity.ts)
- [src/lib/rules/integration/criticalSpecialization.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/criticalSpecialization.ts)
- [src/lib/rules/integration/criticalSpecializationFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/criticalSpecializationFollowups.ts)
- [src/lib/rules/integration/curriculumResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/curriculumResources.ts)
- [src/lib/rules/integration/dailyOwnedResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dailyOwnedResources.ts)
- [src/lib/rules/integration/damageReactionEligibility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageReactionEligibility.ts)
- [src/lib/rules/integration/damageReactionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageReactionGreenlight.ts)
- [src/lib/rules/integration/damageRedirection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageRedirection.ts)
- [src/lib/rules/integration/damageTriggeredHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/damageTriggeredHealing.ts)
- [src/lib/rules/integration/deadweightMutagenProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/deadweightMutagenProfiles.ts)
- [src/lib/rules/integration/deadweightMutagenRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/deadweightMutagenRules.ts)
- [src/lib/rules/integration/declaredFreeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/declaredFreeActions.ts)
- [src/lib/rules/integration/dedicationCombatEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dedicationCombatEffects.ts)
- [src/lib/rules/integration/deflectProjectile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/deflectProjectile.ts)
- [src/lib/rules/integration/delegatedTacticMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/delegatedTacticMovement.ts)
- [src/lib/rules/integration/desperatePrayer.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/desperatePrayer.ts)
- [src/lib/rules/integration/devotionFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/devotionFeats.ts)
- [src/lib/rules/integration/directGustingSpell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/directGustingSpell.ts)
- [src/lib/rules/integration/diversionThenSneak.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/diversionThenSneak.ts)
- [src/lib/rules/integration/dockhandActionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dockhandActionGreenlight.ts)
- [src/lib/rules/integration/dockhandBottle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dockhandBottle.ts)
- [src/lib/rules/integration/dockhandHeftCrate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dockhandHeftCrate.ts)
- [src/lib/rules/integration/dockhandSwig.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dockhandSwig.ts)
- [src/lib/rules/integration/dragonbloodBreath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dragonbloodBreath.ts)
- [src/lib/rules/integration/dutifulRetaliation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dutifulRetaliation.ts)
- [src/lib/rules/integration/dyingState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/dyingState.ts)
- [src/lib/rules/integration/earlyEnemyAbilityGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/earlyEnemyAbilityGreenlight.ts)
- [src/lib/rules/integration/eidolonBreathChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/eidolonBreathChoice.ts)
- [src/lib/rules/integration/eidolonDragonBreath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/eidolonDragonBreath.ts)
- [src/lib/rules/integration/eidolonFeatures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/eidolonFeatures.ts)
- [src/lib/rules/integration/elapsedConditions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/elapsedConditions.ts)
- [src/lib/rules/integration/embeddedInjury.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/embeddedInjury.ts)
- [src/lib/rules/integration/emblazonArmament.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/emblazonArmament.ts)
- [src/lib/rules/integration/encounterCheckpoint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterCheckpoint.ts)
- [src/lib/rules/integration/encounterCheckpointIdentity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterCheckpointIdentity.ts)
- [src/lib/rules/integration/encounterCheckpointState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterCheckpointState.ts)
- [src/lib/rules/integration/encounterSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterSettlement.ts)
- [src/lib/rules/integration/encounterStartReplay.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterStartReplay.ts)
- [src/lib/rules/integration/encounterTime.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/encounterTime.ts)
- [src/lib/rules/integration/enemyDecisionRequest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyDecisionRequest.ts)
- [src/lib/rules/integration/enemyDefenseGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyDefenseGreenlight.ts)
- [src/lib/rules/integration/enemyEquipmentRecovery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyEquipmentRecovery.ts)
- [src/lib/rules/integration/enemyEscape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyEscape.ts)
- [src/lib/rules/integration/enemyEscapeActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyEscapeActivity.ts)
- [src/lib/rules/integration/enemyGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyGreenlight.ts)
- [src/lib/rules/integration/enemyModifierActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyModifierActivity.ts)
- [src/lib/rules/integration/enemyPhysicalPickup.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyPhysicalPickup.ts)
- [src/lib/rules/integration/enemyPublishedGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyPublishedGreenlight.ts)
- [src/lib/rules/integration/enemyRetch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/enemyRetch.ts)
- [src/lib/rules/integration/energyMutagenProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/energyMutagenProfiles.ts)
- [src/lib/rules/integration/energyMutagenRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/energyMutagenRules.ts)
- [src/lib/rules/integration/entreatSpirit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/entreatSpirit.ts)
- [src/lib/rules/integration/environmentalRestraint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalRestraint.ts)
- [src/lib/rules/integration/environmentalRoutineCompilation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalRoutineCompilation.ts)
- [src/lib/rules/integration/environmentalSaveBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalSaveBinding.ts)
- [src/lib/rules/integration/environmentalSaveCompilation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalSaveCompilation.ts)
- [src/lib/rules/integration/environmentalStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalStrike.ts)
- [src/lib/rules/integration/environmentalSuspension.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/environmentalSuspension.ts)
- [src/lib/rules/integration/ephemeralModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ephemeralModifiers.ts)
- [src/lib/rules/integration/equipmentActionPlan.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentActionPlan.ts)
- [src/lib/rules/integration/equipmentActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentActions.ts)
- [src/lib/rules/integration/equipmentModeDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentModeDefinitions.ts)
- [src/lib/rules/integration/equipmentModeEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentModeEffects.ts)
- [src/lib/rules/integration/equipmentModeState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/equipmentModeState.ts)
- [src/lib/rules/integration/evenTheOdds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/evenTheOdds.ts)
- [src/lib/rules/integration/exemplarCrash.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/exemplarCrash.ts)
- [src/lib/rules/integration/exemplarSpark.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/exemplarSpark.ts)
- [src/lib/rules/integration/exploitBlunder.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/exploitBlunder.ts)
- [src/lib/rules/integration/externalConditionRemedy.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/externalConditionRemedy.ts)
- [src/lib/rules/integration/externalRemedyDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/externalRemedyDefinitions.ts)
- [src/lib/rules/integration/familiarAid.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarAid.ts)
- [src/lib/rules/integration/familiarAidDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarAidDefinitions.ts)
- [src/lib/rules/integration/familiarItemIds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarItemIds.ts)
- [src/lib/rules/integration/familiarItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarItems.ts)
- [src/lib/rules/integration/familiarSpace.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarSpace.ts)
- [src/lib/rules/integration/familiarSupport.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/familiarSupport.ts)
- [src/lib/rules/integration/fanDancerEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/fanDancerEquipment.ts)
- [src/lib/rules/integration/fanDancerFeint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/fanDancerFeint.ts)
- [src/lib/rules/integration/featSpellProgram.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/featSpellProgram.ts)
- [src/lib/rules/integration/feintAttackEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/feintAttackEffects.ts)
- [src/lib/rules/integration/fighterStances.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/fighterStances.ts)
- [src/lib/rules/integration/fontChoice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/fontChoice.ts)
- [src/lib/rules/integration/forcedTerrainContacts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/forcedTerrainContacts.ts)
- [src/lib/rules/integration/freshProduceStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/freshProduceStock.ts)
- [src/lib/rules/integration/grindylowJet.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/grindylowJet.ts)
- [src/lib/rules/integration/grindylowReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/grindylowReaction.ts)
- [src/lib/rules/integration/groundMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/groundMovement.ts)
- [src/lib/rules/integration/groupedEffectSources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/groupedEffectSources.ts)
- [src/lib/rules/integration/guardWeapons.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardWeapons.ts)
- [src/lib/rules/integration/guardianActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianActions.ts)
- [src/lib/rules/integration/guardianFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianFollowups.ts)
- [src/lib/rules/integration/guardianIntercept.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianIntercept.ts)
- [src/lib/rules/integration/guardianReactionTime.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianReactionTime.ts)
- [src/lib/rules/integration/guardianTaunt.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianTaunt.ts)
- [src/lib/rules/integration/guardianTauntAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianTauntAction.ts)
- [src/lib/rules/integration/guardianVitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardianVitality.ts)
- [src/lib/rules/integration/guardiansDeflection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/guardiansDeflection.ts)
- [src/lib/rules/integration/gunslingerClearPath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gunslingerClearPath.ts)
- [src/lib/rules/integration/gunslingerInitiativeDeeds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gunslingerInitiativeDeeds.ts)
- [src/lib/rules/integration/gunslingerOpeningMove.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gunslingerOpeningMove.ts)
- [src/lib/rules/integration/gunslingerReloadDemoralize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gunslingerReloadDemoralize.ts)
- [src/lib/rules/integration/gunslingerThoughtfulReload.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gunslingerThoughtfulReload.ts)
- [src/lib/rules/integration/gustingSpell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/gustingSpell.ts)
- [src/lib/rules/integration/handwrapsRunes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/handwrapsRunes.ts)
- [src/lib/rules/integration/healingConsumableAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/healingConsumableAdmission.ts)
- [src/lib/rules/integration/heldDamageDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/heldDamageDefinitions.ts)
- [src/lib/rules/integration/heldDamageGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/heldDamageGreenlight.ts)
- [src/lib/rules/integration/heldItemVulnerability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/heldItemVulnerability.ts)
- [src/lib/rules/integration/hostileConditionExpiry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/hostileConditionExpiry.ts)
- [src/lib/rules/integration/illumination.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/illumination.ts)
- [src/lib/rules/integration/impalement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/impalement.ts)
- [src/lib/rules/integration/implementActivitySwap.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/implementActivitySwap.ts)
- [src/lib/rules/integration/implementAdept.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/implementAdept.ts)
- [src/lib/rules/integration/impreciseGroundSense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/impreciseGroundSense.ts)
- [src/lib/rules/integration/impreciseWaterSense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/impreciseWaterSense.ts)
- [src/lib/rules/integration/initialCombatantSnapshot.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/initialCombatantSnapshot.ts)
- [src/lib/rules/integration/initiativeFreeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/initiativeFreeActions.ts)
- [src/lib/rules/integration/injuryPoison.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/injuryPoison.ts)
- [src/lib/rules/integration/innerFireContact.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/innerFireContact.ts)
- [src/lib/rules/integration/internalContainment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/internalContainment.ts)
- [src/lib/rules/integration/internalContainmentActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/internalContainmentActions.ts)
- [src/lib/rules/integration/inventorArmorInnovation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorArmorInnovation.ts)
- [src/lib/rules/integration/inventorExplode.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorExplode.ts)
- [src/lib/rules/integration/inventorInnovation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorInnovation.ts)
- [src/lib/rules/integration/inventorOffensiveBoost.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorOffensiveBoost.ts)
- [src/lib/rules/integration/inventorOverdrive.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorOverdrive.ts)
- [src/lib/rules/integration/inventorOverdriveAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorOverdriveAction.ts)
- [src/lib/rules/integration/inventorOverdriveState.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorOverdriveState.ts)
- [src/lib/rules/integration/inventorUnstable.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/inventorUnstable.ts)
- [src/lib/rules/integration/investigatorFeatContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/investigatorFeatContributions.ts)
- [src/lib/rules/integration/investigatorInspection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/investigatorInspection.ts)
- [src/lib/rules/integration/investigatorLead.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/investigatorLead.ts)
- [src/lib/rules/integration/keenEyes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/keenEyes.ts)
- [src/lib/rules/integration/keenEyesGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/keenEyesGreenlight.ts)
- [src/lib/rules/integration/kineticistAuraJunctions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistAuraJunctions.ts)
- [src/lib/rules/integration/kineticistExtractElement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistExtractElement.ts)
- [src/lib/rules/integration/kineticistHealingEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistHealingEffects.ts)
- [src/lib/rules/integration/kineticistJunctions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistJunctions.ts)
- [src/lib/rules/integration/kineticistMovementJunctions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistMovementJunctions.ts)
- [src/lib/rules/integration/kineticistSaveImpulses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistSaveImpulses.ts)
- [src/lib/rules/integration/kineticistSkillJunctions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/kineticistSkillJunctions.ts)
- [src/lib/rules/integration/krooth.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/krooth.ts)
- [src/lib/rules/integration/l4ClassAuraReaders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/l4ClassAuraReaders.ts)
- [src/lib/rules/integration/l4ClassFeatActionSpecs.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/l4ClassFeatActionSpecs.ts)
- [src/lib/rules/integration/l4ClassFeatActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/l4ClassFeatActions.ts)
- [src/lib/rules/integration/l4DefensiveReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/l4DefensiveReactions.ts)
- [src/lib/rules/integration/l4WeaponProjections.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/l4WeaponProjections.ts)
- [src/lib/rules/integration/legacyAdapter.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/legacyAdapter.ts)
- [src/lib/rules/integration/legacyReactiveStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/legacyReactiveStrike.ts)
- [src/lib/rules/integration/liberatingStep.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/liberatingStep.ts)
- [src/lib/rules/integration/lightCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/lightCounteract.ts)
- [src/lib/rules/integration/lightningSwapEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/lightningSwapEquipment.ts)
- [src/lib/rules/integration/limitedActionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/limitedActionGreenlight.ts)
- [src/lib/rules/integration/linkedCombatants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/linkedCombatants.ts)
- [src/lib/rules/integration/liveCompiledEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/liveCompiledEffects.ts)
- [src/lib/rules/integration/liveEffectInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/liveEffectInventory.ts)
- [src/lib/rules/integration/lodgedProjectile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/lodgedProjectile.ts)
- [src/lib/rules/integration/lowLevelMonsterPassives.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/lowLevelMonsterPassives.ts)
- [src/lib/rules/integration/magicShieldBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magicShieldBlock.ts)
- [src/lib/rules/integration/magusBoomingBlast.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusBoomingBlast.ts)
- [src/lib/rules/integration/magusDimensionalAssault.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusDimensionalAssault.ts)
- [src/lib/rules/integration/magusFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusFollowups.ts)
- [src/lib/rules/integration/magusForceFang.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusForceFang.ts)
- [src/lib/rules/integration/magusForceFling.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusForceFling.ts)
- [src/lib/rules/integration/magusHybridDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusHybridDefenses.ts)
- [src/lib/rules/integration/magusShieldingStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusShieldingStrike.ts)
- [src/lib/rules/integration/magusShootingStar.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusShootingStar.ts)
- [src/lib/rules/integration/magusSpinningStaff.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusSpinningStaff.ts)
- [src/lib/rules/integration/magusThunderousStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusThunderousStrike.ts)
- [src/lib/rules/integration/magusTwistingTree.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusTwistingTree.ts)
- [src/lib/rules/integration/magusTwofoldTine.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusTwofoldTine.ts)
- [src/lib/rules/integration/magusVolatileSpark.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/magusVolatileSpark.ts)
- [src/lib/rules/integration/maneuverGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/maneuverGreenlight.ts)
- [src/lib/rules/integration/manipulateReactionDriver.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/manipulateReactionDriver.ts)
- [src/lib/rules/integration/manipulateSequence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/manipulateSequence.ts)
- [src/lib/rules/integration/manipulateSequenceDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/manipulateSequenceDefinitions.ts)
- [src/lib/rules/integration/mapHazardKnowledge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mapHazardKnowledge.ts)
- [src/lib/rules/integration/mapOverlayGeometry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mapOverlayGeometry.ts)
- [src/lib/rules/integration/marshalFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/marshalFollowups.ts)
- [src/lib/rules/integration/maskFamiliarAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/maskFamiliarAction.ts)
- [src/lib/rules/integration/maskFamiliarStudy.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/maskFamiliarStudy.ts)
- [src/lib/rules/integration/meddlingFutures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/meddlingFutures.ts)
- [src/lib/rules/integration/medicActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/medicActions.ts)
- [src/lib/rules/integration/meleeReach.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/meleeReach.ts)
- [src/lib/rules/integration/metalJunctionContact.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/metalJunctionContact.ts)
- [src/lib/rules/integration/minionCommand.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/minionCommand.ts)
- [src/lib/rules/integration/monkDefenseActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monkDefenseActions.ts)
- [src/lib/rules/integration/monkInnerUpheaval.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monkInnerUpheaval.ts)
- [src/lib/rules/integration/monkSkillPrelude.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monkSkillPrelude.ts)
- [src/lib/rules/integration/monkStrikeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monkStrikeActions.ts)
- [src/lib/rules/integration/monsterAllAroundVision.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterAllAroundVision.ts)
- [src/lib/rules/integration/monsterConstrict.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterConstrict.ts)
- [src/lib/rules/integration/monsterContextChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterContextChecks.ts)
- [src/lib/rules/integration/monsterDamageHistory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterDamageHistory.ts)
- [src/lib/rules/integration/monsterGrab.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterGrab.ts)
- [src/lib/rules/integration/monsterHunter.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterHunter.ts)
- [src/lib/rules/integration/monsterPyrophobia.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterPyrophobia.ts)
- [src/lib/rules/integration/monsterSpellTargeting.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterSpellTargeting.ts)
- [src/lib/rules/integration/monsterTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterTerrain.ts)
- [src/lib/rules/integration/monsterWaterbound.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/monsterWaterbound.ts)
- [src/lib/rules/integration/morayJaws.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/morayJaws.ts)
- [src/lib/rules/integration/mountAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mountAction.ts)
- [src/lib/rules/integration/mountCommand.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mountCommand.ts)
- [src/lib/rules/integration/mountedActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mountedActions.ts)
- [src/lib/rules/integration/mountedCombat.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mountedCombat.ts)
- [src/lib/rules/integration/moveThenAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/moveThenAction.ts)
- [src/lib/rules/integration/movementApproachStrikeReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementApproachStrikeReaction.ts)
- [src/lib/rules/integration/movementDepartureReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementDepartureReactions.ts)
- [src/lib/rules/integration/movementEntryConsequences.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementEntryConsequences.ts)
- [src/lib/rules/integration/movementPresentation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementPresentation.ts)
- [src/lib/rules/integration/movementWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/movementWindows.ts)
- [src/lib/rules/integration/mutagenWeapons.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/mutagenWeapons.ts)
- [src/lib/rules/integration/nativeAuthoredDamageFeat.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeAuthoredDamageFeat.ts)
- [src/lib/rules/integration/nativeAuthoredDamageItem.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeAuthoredDamageItem.ts)
- [src/lib/rules/integration/nativeBattleMedicine.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeBattleMedicine.ts)
- [src/lib/rules/integration/nativeBomb.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeBomb.ts)
- [src/lib/rules/integration/nativeConditionTreatment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeConditionTreatment.ts)
- [src/lib/rules/integration/nativeDamageRequest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeDamageRequest.ts)
- [src/lib/rules/integration/nativeDamageWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeDamageWindows.ts)
- [src/lib/rules/integration/nativeElementalBlast.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeElementalBlast.ts)
- [src/lib/rules/integration/nativeFirstAid.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeFirstAid.ts)
- [src/lib/rules/integration/nativeForceFling.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeForceFling.ts)
- [src/lib/rules/integration/nativeFreshProduce.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeFreshProduce.ts)
- [src/lib/rules/integration/nativeHealingConsumable.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeHealingConsumable.ts)
- [src/lib/rules/integration/nativeHpCost.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeHpCost.ts)
- [src/lib/rules/integration/nativeOceansBalm.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeOceansBalm.ts)
- [src/lib/rules/integration/nativePlannedAttack.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePlannedAttack.ts)
- [src/lib/rules/integration/nativePoisonTreatment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePoisonTreatment.ts)
- [src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts)
- [src/lib/rules/integration/nativePrimitiveAttackWard.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveAttackWard.ts)
- [src/lib/rules/integration/nativePrimitiveCondition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveCondition.ts)
- [src/lib/rules/integration/nativePrimitiveConditionCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveConditionCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveDamage.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts)
- [src/lib/rules/integration/nativePrimitiveForcedMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveForcedMovement.ts)
- [src/lib/rules/integration/nativePrimitiveHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveHealing.ts)
- [src/lib/rules/integration/nativePrimitiveIllumination.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveIllumination.ts)
- [src/lib/rules/integration/nativePrimitiveImpalement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveImpalement.ts)
- [src/lib/rules/integration/nativePrimitiveLightCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveLightCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveLodgedProjectile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveLodgedProjectile.ts)
- [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts)
- [src/lib/rules/integration/nativePrimitivePredicate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitivePredicate.ts)
- [src/lib/rules/integration/nativePrimitiveRecurringHealing.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveRecurringHealing.ts)
- [src/lib/rules/integration/nativePrimitiveSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSave.ts)
- [src/lib/rules/integration/nativePrimitiveSharedRoll.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSharedRoll.ts)
- [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSpellAttack.ts)
- [src/lib/rules/integration/nativePrimitiveSpellImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveSpellImmunity.ts)
- [src/lib/rules/integration/nativePrimitiveStabilize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveStabilize.ts)
- [src/lib/rules/integration/nativePrimitiveTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTemporaryHp.ts)
- [src/lib/rules/integration/nativePrimitiveTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTerrain.ts)
- [src/lib/rules/integration/nativePrimitiveTimedDefense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTimedDefense.ts)
- [src/lib/rules/integration/nativePrimitiveTimedModifier.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveTimedModifier.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativePrimitiveWeaponStrikeDamage.ts)
- [src/lib/rules/integration/nativeRegenerationAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeRegenerationAuthority.ts)
- [src/lib/rules/integration/nativeResuscitate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeResuscitate.ts)
- [src/lib/rules/integration/nativeSaveResponses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSaveResponses.ts)
- [src/lib/rules/integration/nativeSocialChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeSocialChecks.ts)
- [src/lib/rules/integration/nativeStatisticBaseline.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeStatisticBaseline.ts)
- [src/lib/rules/integration/nativeTimberSentinel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeTimberSentinel.ts)
- [src/lib/rules/integration/nativeTimberStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeTimberStrike.ts)
- [src/lib/rules/integration/nativeTurnBoundary.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/nativeTurnBoundary.ts)
- [src/lib/rules/integration/noEscape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/noEscape.ts)
- [src/lib/rules/integration/npcAttackStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/npcAttackStock.ts)
- [src/lib/rules/integration/npcCombatInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/npcCombatInventory.ts)
- [src/lib/rules/integration/objectStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/objectStrike.ts)
- [src/lib/rules/integration/openingDemoralize.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/openingDemoralize.ts)
- [src/lib/rules/integration/oracleActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/oracleActions.ts)
- [src/lib/rules/integration/ordinaryAthleticsActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ordinaryAthleticsActions.ts)
- [src/lib/rules/integration/ordinaryTacticalActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ordinaryTacticalActions.ts)
- [src/lib/rules/integration/ownedDeathReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedDeathReaction.ts)
- [src/lib/rules/integration/ownedDestructionTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedDestructionTerrain.ts)
- [src/lib/rules/integration/ownedDoseActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedDoseActivity.ts)
- [src/lib/rules/integration/ownedEncounterEntities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedEncounterEntities.ts)
- [src/lib/rules/integration/ownedSpecialResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ownedSpecialResources.ts)
- [src/lib/rules/integration/packAnimalSeek.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/packAnimalSeek.ts)
- [src/lib/rules/integration/packAnimals.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/packAnimals.ts)
- [src/lib/rules/integration/paidAuraGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/paidAuraGreenlight.ts)
- [src/lib/rules/integration/paidWeaponEffect.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/paidWeaponEffect.ts)
- [src/lib/rules/integration/pairedActivities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedActivities.ts)
- [src/lib/rules/integration/pairedActivityRecharge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedActivityRecharge.ts)
- [src/lib/rules/integration/pairedHandOwnership.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedHandOwnership.ts)
- [src/lib/rules/integration/pairedSaveRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/pairedSaveRiders.ts)
- [src/lib/rules/integration/partingShot.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partingShot.ts)
- [src/lib/rules/integration/partyActionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyActionGreenlight.ts)
- [src/lib/rules/integration/partyArmorGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyArmorGreenlight.ts)
- [src/lib/rules/integration/partyCastReactionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyCastReactionGreenlight.ts)
- [src/lib/rules/integration/partyConsumableDraw.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyConsumableDraw.ts)
- [src/lib/rules/integration/partyConsumableGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyConsumableGreenlight.ts)
- [src/lib/rules/integration/partyDefenseGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyDefenseGreenlight.ts)
- [src/lib/rules/integration/partyItemActivationGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyItemActivationGreenlight.ts)
- [src/lib/rules/integration/partyMedicineGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyMedicineGreenlight.ts)
- [src/lib/rules/integration/partyMovementReactionGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyMovementReactionGreenlight.ts)
- [src/lib/rules/integration/partyObjectItemGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyObjectItemGreenlight.ts)
- [src/lib/rules/integration/partyPairedGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyPairedGreenlight.ts)
- [src/lib/rules/integration/partyPassiveFeatGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyPassiveFeatGreenlight.ts)
- [src/lib/rules/integration/partyTorchGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyTorchGreenlight.ts)
- [src/lib/rules/integration/partyWeaponGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyWeaponGreenlight.ts)
- [src/lib/rules/integration/partyWeaponGripGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyWeaponGripGreenlight.ts)
- [src/lib/rules/integration/partyWeaponReloadGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/partyWeaponReloadGreenlight.ts)
- [src/lib/rules/integration/passiveVitalityGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/passiveVitalityGreenlight.ts)
- [src/lib/rules/integration/persistedFeatSources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/persistedFeatSources.ts)
- [src/lib/rules/integration/persistentDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/persistentDamage.ts)
- [src/lib/rules/integration/persistentPrimitiveApplication.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/persistentPrimitiveApplication.ts)
- [src/lib/rules/integration/personOfInterest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/personOfInterest.ts)
- [src/lib/rules/integration/physicalGroundIdentity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/physicalGroundIdentity.ts)
- [src/lib/rules/integration/physicalGroundInventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/physicalGroundInventory.ts)
- [src/lib/rules/integration/physicalWeaponModes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/physicalWeaponModes.ts)
- [src/lib/rules/integration/playerAmmunition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/playerAmmunition.ts)
- [src/lib/rules/integration/playerSaveAbilities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/playerSaveAbilities.ts)
- [src/lib/rules/integration/poisonTooth.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/poisonTooth.ts)
- [src/lib/rules/integration/portableCompiledEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/portableCompiledEffects.ts)
- [src/lib/rules/integration/portableScopedEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/portableScopedEffects.ts)
- [src/lib/rules/integration/postResolutionEvents.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/postResolutionEvents.ts)
- [src/lib/rules/integration/preparedAid.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/preparedAid.ts)
- [src/lib/rules/integration/preparedCounteractReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/preparedCounteractReaction.ts)
- [src/lib/rules/integration/previousActionEvidence.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/previousActionEvidence.ts)
- [src/lib/rules/integration/primitiveDeathResponse.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveDeathResponse.ts)
- [src/lib/rules/integration/primitiveSpellBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellBinding.ts)
- [src/lib/rules/integration/primitiveSpellProfile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellProfile.ts)
- [src/lib/rules/integration/primitiveSpellRecipients.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/primitiveSpellRecipients.ts)
- [src/lib/rules/integration/priorityClassDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/priorityClassDefenses.ts)
- [src/lib/rules/integration/propertyRuneCatalog.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/propertyRuneCatalog.ts)
- [src/lib/rules/integration/propertyRuneRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/propertyRuneRiders.ts)
- [src/lib/rules/integration/protectorsSacrifice.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/protectorsSacrifice.ts)
- [src/lib/rules/integration/psychicActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/psychicActions.ts)
- [src/lib/rules/integration/psychicDefenses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/psychicDefenses.ts)
- [src/lib/rules/integration/psychicFeats.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/psychicFeats.ts)
- [src/lib/rules/integration/psychicPsyche.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/psychicPsyche.ts)
- [src/lib/rules/integration/publishedAreaMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedAreaMovement.ts)
- [src/lib/rules/integration/publishedConstrict.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedConstrict.ts)
- [src/lib/rules/integration/publishedCriticalRecharge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedCriticalRecharge.ts)
- [src/lib/rules/integration/publishedDamagePassives.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedDamagePassives.ts)
- [src/lib/rules/integration/publishedEnemySaveSpells.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedEnemySaveSpells.ts)
- [src/lib/rules/integration/publishedEnvironmentalStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedEnvironmentalStrike.ts)
- [src/lib/rules/integration/publishedManeuverSources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedManeuverSources.ts)
- [src/lib/rules/integration/publishedMonsterBreath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedMonsterBreath.ts)
- [src/lib/rules/integration/publishedMonsterSaveAbilities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedMonsterSaveAbilities.ts)
- [src/lib/rules/integration/publishedMonsterSpeeds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedMonsterSpeeds.ts)
- [src/lib/rules/integration/publishedNaturalMagic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedNaturalMagic.ts)
- [src/lib/rules/integration/publishedNooseComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedNooseComposition.ts)
- [src/lib/rules/integration/publishedNooseReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedNooseReaction.ts)
- [src/lib/rules/integration/publishedNpcDoses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedNpcDoses.ts)
- [src/lib/rules/integration/publishedObjectStrikeActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedObjectStrikeActivity.ts)
- [src/lib/rules/integration/publishedPenaltySave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedPenaltySave.ts)
- [src/lib/rules/integration/publishedPreparedCandidates.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedPreparedCandidates.ts)
- [src/lib/rules/integration/publishedPreparedCast.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedPreparedCast.ts)
- [src/lib/rules/integration/publishedReloadStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedReloadStock.ts)
- [src/lib/rules/integration/publishedRestraintObject.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedRestraintObject.ts)
- [src/lib/rules/integration/publishedScamper.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedScamper.ts)
- [src/lib/rules/integration/publishedScuttle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedScuttle.ts)
- [src/lib/rules/integration/publishedSenseSource.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedSenseSource.ts)
- [src/lib/rules/integration/publishedSimpleHazardCompilation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedSimpleHazardCompilation.ts)
- [src/lib/rules/integration/publishedSlopeHazardComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedSlopeHazardComposition.ts)
- [src/lib/rules/integration/publishedStrikeSeries.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedStrikeSeries.ts)
- [src/lib/rules/integration/publishedSwallowWhole.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedSwallowWhole.ts)
- [src/lib/rules/integration/publishedTerrainAdvantage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedTerrainAdvantage.ts)
- [src/lib/rules/integration/publishedTerrainTravel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedTerrainTravel.ts)
- [src/lib/rules/integration/publishedVisualSaveProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedVisualSaveProfiles.ts)
- [src/lib/rules/integration/publishedWeaponSpecialization.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/publishedWeaponSpecialization.ts)
- [src/lib/rules/integration/quickDraw.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/quickDraw.ts)
- [src/lib/rules/integration/radialStrikeFollowup.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/radialStrikeFollowup.ts)
- [src/lib/rules/integration/raiseSymbol.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/raiseSymbol.ts)
- [src/lib/rules/integration/rangedStrikeTrigger.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rangedStrikeTrigger.ts)
- [src/lib/rules/integration/rangerTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rangerTerrain.ts)
- [src/lib/rules/integration/rapidResponse.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rapidResponse.ts)
- [src/lib/rules/integration/recipientEffectComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/recipientEffectComposition.ts)
- [src/lib/rules/integration/recipientEffectPlan.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/recipientEffectPlan.mjs)
- [src/lib/rules/integration/recoveryActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/recoveryActions.ts)
- [src/lib/rules/integration/regeneration.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/regeneration.ts)
- [src/lib/rules/integration/regenerationCheckpointReplay.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/regenerationCheckpointReplay.ts)
- [src/lib/rules/integration/regenerationReceiptClock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/regenerationReceiptClock.ts)
- [src/lib/rules/integration/reloadingStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reloadingStrike.ts)
- [src/lib/rules/integration/restrictedSpellAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/restrictedSpellAuthority.ts)
- [src/lib/rules/integration/restrictedSpellJournal.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/restrictedSpellJournal.ts)
- [src/lib/rules/integration/restrictedSpellSelection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/restrictedSpellSelection.ts)
- [src/lib/rules/integration/restrictedSpellSession.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/restrictedSpellSession.ts)
- [src/lib/rules/integration/retaliationPotions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/retaliationPotions.ts)
- [src/lib/rules/integration/retaliatoryStrike.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/retaliatoryStrike.ts)
- [src/lib/rules/integration/reviewedAfflictionCheckpoint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAfflictionCheckpoint.ts)
- [src/lib/rules/integration/reviewedAfflictionExposure.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAfflictionExposure.ts)
- [src/lib/rules/integration/reviewedAfflictionStages.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAfflictionStages.ts)
- [src/lib/rules/integration/reviewedAfflictionTransactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAfflictionTransactions.ts)
- [src/lib/rules/integration/reviewedAuraBoundary.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraBoundary.ts)
- [src/lib/rules/integration/reviewedAuraCast.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraCast.ts)
- [src/lib/rules/integration/reviewedAuraCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraCounteract.ts)
- [src/lib/rules/integration/reviewedAuraEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraEffects.ts)
- [src/lib/rules/integration/reviewedAuraMembership.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraMembership.ts)
- [src/lib/rules/integration/reviewedAuraSaveGate.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraSaveGate.ts)
- [src/lib/rules/integration/reviewedAuraTransactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedAuraTransactions.ts)
- [src/lib/rules/integration/reviewedBlessSource.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedBlessSource.ts)
- [src/lib/rules/integration/reviewedBoundaryComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedBoundaryComposition.ts)
- [src/lib/rules/integration/reviewedCatalogChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedCatalogChoices.ts)
- [src/lib/rules/integration/reviewedChoiceSelections.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedChoiceSelections.ts)
- [src/lib/rules/integration/reviewedConditionalEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedConditionalEffects.ts)
- [src/lib/rules/integration/reviewedCostExceptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedCostExceptions.ts)
- [src/lib/rules/integration/reviewedDerivedSpeed.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedDerivedSpeed.ts)
- [src/lib/rules/integration/reviewedDirectSaveRanks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedDirectSaveRanks.ts)
- [src/lib/rules/integration/reviewedEventBinding.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedEventBinding.ts)
- [src/lib/rules/integration/reviewedFeatGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedFeatGrants.ts)
- [src/lib/rules/integration/reviewedFeatSuppression.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedFeatSuppression.ts)
- [src/lib/rules/integration/reviewedFollowUpSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedFollowUpSettlement.ts)
- [src/lib/rules/integration/reviewedGeneralAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedGeneralAcquisition.ts)
- [src/lib/rules/integration/reviewedGeneralPilotRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedGeneralPilotRegistry.ts)
- [src/lib/rules/integration/reviewedGrantManifest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedGrantManifest.ts)
- [src/lib/rules/integration/reviewedInitiativeReplacement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedInitiativeReplacement.ts)
- [src/lib/rules/integration/reviewedInnateAura.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedInnateAura.ts)
- [src/lib/rules/integration/reviewedInnateAuraAI.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedInnateAuraAI.ts)
- [src/lib/rules/integration/reviewedInnateSizeSpell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedInnateSizeSpell.ts)
- [src/lib/rules/integration/reviewedIntrinsicAuras.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedIntrinsicAuras.ts)
- [src/lib/rules/integration/reviewedIntrinsicGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedIntrinsicGrants.ts)
- [src/lib/rules/integration/reviewedLifecycleEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedLifecycleEffects.ts)
- [src/lib/rules/integration/reviewedLiveEffectApplications.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedLiveEffectApplications.ts)
- [src/lib/rules/integration/reviewedMutagenLifecycle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedMutagenLifecycle.ts)
- [src/lib/rules/integration/reviewedMutagenProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedMutagenProfiles.ts)
- [src/lib/rules/integration/reviewedOpposingAura.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedOpposingAura.ts)
- [src/lib/rules/integration/reviewedOptionalDecision.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedOptionalDecision.ts)
- [src/lib/rules/integration/reviewedOwnedChoiceManifest.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedOwnedChoiceManifest.ts)
- [src/lib/rules/integration/reviewedOwnedWeaponChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedOwnedWeaponChoices.ts)
- [src/lib/rules/integration/reviewedPaidAuraCheckpoint.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPaidAuraCheckpoint.ts)
- [src/lib/rules/integration/reviewedPeriodUse.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPeriodUse.ts)
- [src/lib/rules/integration/reviewedPilotCharacter.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPilotCharacter.ts)
- [src/lib/rules/integration/reviewedPrimitiveSaveProfile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPrimitiveSaveProfile.ts)
- [src/lib/rules/integration/reviewedPrimitiveValues.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedPrimitiveValues.ts)
- [src/lib/rules/integration/reviewedProgressionGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedProgressionGrants.ts)
- [src/lib/rules/integration/reviewedRecurringPrimitive.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedRecurringPrimitive.ts)
- [src/lib/rules/integration/reviewedRestrictedSpellAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedRestrictedSpellAcquisition.ts)
- [src/lib/rules/integration/reviewedRetryClauseAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedRetryClauseAdmission.ts)
- [src/lib/rules/integration/reviewedSaveAbility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveAbility.ts)
- [src/lib/rules/integration/reviewedSaveAbilityDefinition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveAbilityDefinition.ts)
- [src/lib/rules/integration/reviewedSaveAbilitySettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveAbilitySettlement.ts)
- [src/lib/rules/integration/reviewedSaveAbilityStart.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveAbilityStart.ts)
- [src/lib/rules/integration/reviewedSaveRetry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSaveRetry.ts)
- [src/lib/rules/integration/reviewedSpellRetryComposition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSpellRetryComposition.ts)
- [src/lib/rules/integration/reviewedSpellRetryPorts.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedSpellRetryPorts.ts)
- [src/lib/rules/integration/reviewedStrikeRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedStrikeRiders.ts)
- [src/lib/rules/integration/reviewedTokenMarks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/reviewedTokenMarks.ts)
- [src/lib/rules/integration/revivalResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/revivalResources.ts)
- [src/lib/rules/integration/revivifyingMutagen.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/revivifyingMutagen.ts)
- [src/lib/rules/integration/rivethunSpiritBond.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rivethunSpiritBond.ts)
- [src/lib/rules/integration/rootInnateCastStart.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/rootInnateCastStart.ts)
- [src/lib/rules/integration/ruggedTravel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ruggedTravel.ts)
- [src/lib/rules/integration/ruggedTravelGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/ruggedTravelGreenlight.ts)
- [src/lib/rules/integration/runUpJump.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/runUpJump.ts)
- [src/lib/rules/integration/runningReload.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/runningReload.ts)
- [src/lib/rules/integration/saveOutcomeBatch.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/saveOutcomeBatch.ts)
- [src/lib/rules/integration/saveOutcomeSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/saveOutcomeSettlement.ts)
- [src/lib/rules/integration/scarsOfSteel.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/scarsOfSteel.ts)
- [src/lib/rules/integration/scoutsCharge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/scoutsCharge.ts)
- [src/lib/rules/integration/sedacthy.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sedacthy.ts)
- [src/lib/rules/integration/selfConditionSpell.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/selfConditionSpell.ts)
- [src/lib/rules/integration/sequentialActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sequentialActivity.ts)
- [src/lib/rules/integration/sereneMutagenRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sereneMutagenRules.ts)
- [src/lib/rules/integration/sessionTemporaryHp.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sessionTemporaryHp.ts)
- [src/lib/rules/integration/sessionVitality.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sessionVitality.ts)
- [src/lib/rules/integration/shadowReviewedCombatCheck.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/shadowReviewedCombatCheck.ts)
- [src/lib/rules/integration/shadowReviewedDerived.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/shadowReviewedDerived.ts)
- [src/lib/rules/integration/shadowReviewedRunicWeapons.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/shadowReviewedRunicWeapons.ts)
- [src/lib/rules/integration/sharedStratagem.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sharedStratagem.ts)
- [src/lib/rules/integration/skillDefenseEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/skillDefenseEffects.ts)
- [src/lib/rules/integration/sneakAttack.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sneakAttack.ts)
- [src/lib/rules/integration/socialSkillActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/socialSkillActions.ts)
- [src/lib/rules/integration/socialSkillSourceIds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/socialSkillSourceIds.ts)
- [src/lib/rules/integration/soothingVials.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/soothingVials.ts)
- [src/lib/rules/integration/sorcererBloodMagic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sorcererBloodMagic.ts)
- [src/lib/rules/integration/sorcererTapIntoBlood.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sorcererTapIntoBlood.ts)
- [src/lib/rules/integration/speakerPrivilege.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/speakerPrivilege.ts)
- [src/lib/rules/integration/specialMovementChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/specialMovementChecks.ts)
- [src/lib/rules/integration/spellAllocation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellAllocation.ts)
- [src/lib/rules/integration/spellCastDebit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellCastDebit.ts)
- [src/lib/rules/integration/spellCastReaction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellCastReaction.ts)
- [src/lib/rules/integration/spellCastResources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellCastResources.ts)
- [src/lib/rules/integration/spellCastVariants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellCastVariants.ts)
- [src/lib/rules/integration/spellChecks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellChecks.ts)
- [src/lib/rules/integration/spellConditionIdentities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellConditionIdentities.ts)
- [src/lib/rules/integration/spellDelivery.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellDelivery.ts)
- [src/lib/rules/integration/spellDisruption.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellDisruption.ts)
- [src/lib/rules/integration/spellEffectCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellEffectCounteract.ts)
- [src/lib/rules/integration/spellGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellGreenlight.ts)
- [src/lib/rules/integration/spellGreenlightFixtures.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellGreenlightFixtures.ts)
- [src/lib/rules/integration/spellGreenlightGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellGreenlightGrants.ts)
- [src/lib/rules/integration/spellImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellImmunity.ts)
- [src/lib/rules/integration/spellRankProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellRankProfiles.ts)
- [src/lib/rules/integration/spellRecognition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellRecognition.ts)
- [src/lib/rules/integration/spellSaveOutcomes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellSaveOutcomes.ts)
- [src/lib/rules/integration/spellTargetSelection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellTargetSelection.ts)
- [src/lib/rules/integration/spellTargeting.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellTargeting.ts)
- [src/lib/rules/integration/spellbookGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellbookGreenlight.ts)
- [src/lib/rules/integration/spellshapes.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spellshapes.ts)
- [src/lib/rules/integration/spiritCompanion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spiritCompanion.ts)
- [src/lib/rules/integration/spiritShieldRetaliation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spiritShieldRetaliation.ts)
- [src/lib/rules/integration/spiritTrance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/spiritTrance.ts)
- [src/lib/rules/integration/staffAcrobat.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/staffAcrobat.ts)
- [src/lib/rules/integration/stagedEquipmentModifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/stagedEquipmentModifiers.ts)
- [src/lib/rules/integration/staggeringFire.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/staggeringFire.ts)
- [src/lib/rules/integration/standaloneThrownProfiles.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/standaloneThrownProfiles.ts)
- [src/lib/rules/integration/stealShadow.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/stealShadow.ts)
- [src/lib/rules/integration/strategicAssessment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strategicAssessment.ts)
- [src/lib/rules/integration/strikeAffliction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeAffliction.ts)
- [src/lib/rules/integration/strikeChanges.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeChanges.ts)
- [src/lib/rules/integration/strikeCheck.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeCheck.ts)
- [src/lib/rules/integration/strikeContactRetaliation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeContactRetaliation.ts)
- [src/lib/rules/integration/strikeContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeContributions.ts)
- [src/lib/rules/integration/strikeDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamage.ts)
- [src/lib/rules/integration/strikeDamageCompletion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamageCompletion.ts)
- [src/lib/rules/integration/strikeDamageInput.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamageInput.ts)
- [src/lib/rules/integration/strikeDamageSource.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamageSource.ts)
- [src/lib/rules/integration/strikeDamageWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDamageWindows.ts)
- [src/lib/rules/integration/strikeDefensiveReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeDefensiveReactions.ts)
- [src/lib/rules/integration/strikeFeatEligibility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeFeatEligibility.ts)
- [src/lib/rules/integration/strikeFollowup.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeFollowup.ts)
- [src/lib/rules/integration/strikeFollowupDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeFollowupDefinitions.ts)
- [src/lib/rules/integration/strikeGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeGreenlight.ts)
- [src/lib/rules/integration/strikePhysicalDefense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikePhysicalDefense.ts)
- [src/lib/rules/integration/strikePressMovement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikePressMovement.ts)
- [src/lib/rules/integration/strikeSaveActivity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSaveActivity.ts)
- [src/lib/rules/integration/strikeSaveRider.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSaveRider.ts)
- [src/lib/rules/integration/strikeSaveRiderSources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSaveRiderSources.ts)
- [src/lib/rules/integration/strikeSplashHistory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSplashHistory.ts)
- [src/lib/rules/integration/strikeSplashSettlement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSplashSettlement.ts)
- [src/lib/rules/integration/strikeSplashSource.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSplashSource.ts)
- [src/lib/rules/integration/strikeSplashWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeSplashWindows.ts)
- [src/lib/rules/integration/strikeTraitAdmission.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeTraitAdmission.ts)
- [src/lib/rules/integration/strikeVariants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeVariants.ts)
- [src/lib/rules/integration/strikeWeaponCapability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeWeaponCapability.ts)
- [src/lib/rules/integration/strikeWindowEvents.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeWindowEvents.ts)
- [src/lib/rules/integration/strikeWindows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/strikeWindows.ts)
- [src/lib/rules/integration/stumblingStance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/stumblingStance.ts)
- [src/lib/rules/integration/stunningBlows.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/stunningBlows.ts)
- [src/lib/rules/integration/suddenCharge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/suddenCharge.ts)
- [src/lib/rules/integration/swashbucklerFinishers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swashbucklerFinishers.ts)
- [src/lib/rules/integration/swashbucklerReactions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swashbucklerReactions.ts)
- [src/lib/rules/integration/sweepingFanBlock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/sweepingFanBlock.ts)
- [src/lib/rules/integration/swimTogether.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/swimTogether.ts)
- [src/lib/rules/integration/talismanAffix.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/talismanAffix.ts)
- [src/lib/rules/integration/talismanStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/talismanStock.ts)
- [src/lib/rules/integration/temporaryBattlefieldTerrain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/temporaryBattlefieldTerrain.ts)
- [src/lib/rules/integration/temporaryMutagenSkillRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/temporaryMutagenSkillRules.ts)
- [src/lib/rules/integration/temporaryMutagenSkills.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/temporaryMutagenSkills.ts)
- [src/lib/rules/integration/terrainBalance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainBalance.ts)
- [src/lib/rules/integration/terrainConsumableSources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainConsumableSources.ts)
- [src/lib/rules/integration/terrainConsumables.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainConsumables.ts)
- [src/lib/rules/integration/terrainContactResolution.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainContactResolution.ts)
- [src/lib/rules/integration/terrainSustain.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrainSustain.ts)
- [src/lib/rules/integration/terrifyingResistance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/terrifyingResistance.ts)
- [src/lib/rules/integration/thaumaturge.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thaumaturge.ts)
- [src/lib/rules/integration/thaumaturgeActions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thaumaturgeActions.ts)
- [src/lib/rules/integration/thaumaturgeFollowups.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thaumaturgeFollowups.ts)
- [src/lib/rules/integration/thrallActionDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thrallActionDefinitions.ts)
- [src/lib/rules/integration/thrallCommands.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thrallCommands.ts)
- [src/lib/rules/integration/thrallLifecycle.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thrallLifecycle.ts)
- [src/lib/rules/integration/thrallSaveActivities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thrallSaveActivities.ts)
- [src/lib/rules/integration/thrallSourceIds.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/thrallSourceIds.ts)
- [src/lib/rules/integration/tigerSlashPush.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/tigerSlashPush.ts)
- [src/lib/rules/integration/timberSentinelStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timberSentinelStock.ts)
- [src/lib/rules/integration/timedActionCooldown.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedActionCooldown.ts)
- [src/lib/rules/integration/timedConsumableDefinitions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableDefinitions.ts)
- [src/lib/rules/integration/timedConsumableEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/timedConsumableEffects.ts)
- [src/lib/rules/integration/tinctureStock.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/tinctureStock.ts)
- [src/lib/rules/integration/transformedObjectItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/transformedObjectItems.ts)
- [src/lib/rules/integration/tricksterbaneCounteract.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/tricksterbaneCounteract.ts)
- [src/lib/rules/integration/turnBoundary.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/turnBoundary.ts)
- [src/lib/rules/integration/turnStartTriggers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/turnStartTriggers.ts)
- [src/lib/rules/integration/unattendedItemIdentity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/unattendedItemIdentity.ts)
- [src/lib/rules/integration/unattendedItems.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/unattendedItems.ts)
- [src/lib/rules/integration/underhandedAssault.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/underhandedAssault.ts)
- [src/lib/rules/integration/visualAreaRecipients.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/visualAreaRecipients.ts)
- [src/lib/rules/integration/vitalityRiders.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/vitalityRiders.ts)
- [src/lib/rules/integration/weaponDeliveredSave.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponDeliveredSave.ts)
- [src/lib/rules/integration/weaponHistory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponHistory.ts)
- [src/lib/rules/integration/weaponParryAction.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponParryAction.ts)
- [src/lib/rules/integration/weaponReadiness.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponReadiness.ts)
- [src/lib/rules/integration/weaponStepRules.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponStepRules.ts)
- [src/lib/rules/integration/weaponStrikeProgram.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponStrikeProgram.ts)
- [src/lib/rules/integration/weaponTraitMutationShadow.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/weaponTraitMutationShadow.ts)
- [src/lib/rules/integration/wingBounce.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wingBounce.ts)
- [src/lib/rules/integration/wispAbilities.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wispAbilities.ts)
- [src/lib/rules/integration/wispSpellImmunity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wispSpellImmunity.ts)
- [src/lib/rules/integration/wispVisibility.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wispVisibility.ts)
- [src/lib/rules/integration/wispVisibilityGreenlight.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wispVisibilityGreenlight.ts)
- [src/lib/rules/integration/witchHexEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/witchHexEffects.ts)
- [src/lib/rules/integration/witchPatronEffects.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/witchPatronEffects.ts)
- [src/lib/rules/integration/witchPatrons.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/witchPatrons.ts)
- [src/lib/rules/integration/wornDailyActivations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wornDailyActivations.ts)
- [src/lib/rules/integration/wornResistanceEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wornResistanceEquipment.ts)
- [src/lib/rules/integration/wrestlerElbowBreaker.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wrestlerElbowBreaker.ts)
- [src/lib/rules/integration/wrestlerSuplex.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wrestlerSuplex.ts)
- [src/lib/rules/integration/wrigglingRush.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/wrigglingRush.ts)
- [src/lib/rules/integration/youreNext.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/integration/youreNext.ts)

### progression

- [src/lib/rules/progression/armorSpecialization.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/armorSpecialization.ts)
- [src/lib/rules/progression/champion.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/champion.ts)
- [src/lib/rules/progression/championDeity.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/championDeity.ts)
- [src/lib/rules/progression/deificWeapon.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/deificWeapon.ts)
- [src/lib/rules/progression/domainSpells.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/domainSpells.ts)
- [src/lib/rules/progression/gearEconomics.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/progression/gearEconomics.ts)

### resolution

- [src/lib/rules/resolution/activities.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/activities.mjs)
- [src/lib/rules/resolution/activityPlans.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/activityPlans.mjs)
- [src/lib/rules/resolution/armorClass.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/armorClass.ts)
- [src/lib/rules/resolution/checkProgress.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checkProgress.ts)
- [src/lib/rules/resolution/checks.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/checks.ts)
- [src/lib/rules/resolution/damage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damage.ts)
- [src/lib/rules/resolution/damageAlterations.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damageAlterations.ts)
- [src/lib/rules/resolution/damageFormula.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damageFormula.ts)
- [src/lib/rules/resolution/damageMitigation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damageMitigation.ts)
- [src/lib/rules/resolution/damagePerDie.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damagePerDie.ts)
- [src/lib/rules/resolution/damageResistance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/damageResistance.ts)
- [src/lib/rules/resolution/equipmentDurability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/equipmentDurability.ts)
- [src/lib/rules/resolution/levelBasedDC.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/levelBasedDC.ts)
- [src/lib/rules/resolution/modifiers.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/modifiers.ts)
- [src/lib/rules/resolution/objectDurability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/objectDurability.ts)
- [src/lib/rules/resolution/outcomeTargets.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/outcomeTargets.ts)
- [src/lib/rules/resolution/reactionTriggers.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/reactionTriggers.mjs)
- [src/lib/rules/resolution/reactions.mjs](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/reactions.mjs)
- [src/lib/rules/resolution/resources.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/resources.ts)
- [src/lib/rules/resolution/weaponDamage.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/resolution/weaponDamage.ts)

### spellcasting

- [src/lib/rules/spellcasting/animistAttunement.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/animistAttunement.ts)
- [src/lib/rules/spellcasting/arcaneSense.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/arcaneSense.ts)
- [src/lib/rules/spellcasting/archetypeAnimist.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeAnimist.ts)
- [src/lib/rules/spellcasting/archetypeApparitionAuthority.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeApparitionAuthority.ts)
- [src/lib/rules/spellcasting/archetypeChosenFocus.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeChosenFocus.ts)
- [src/lib/rules/spellcasting/archetypeDedicationAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeDedicationAcquisition.ts)
- [src/lib/rules/spellcasting/archetypeFocusGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeFocusGrants.ts)
- [src/lib/rules/spellcasting/archetypeGraveGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeGraveGrants.ts)
- [src/lib/rules/spellcasting/archetypeInnateCantrips.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeInnateCantrips.ts)
- [src/lib/rules/spellcasting/archetypePsychic.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypePsychic.ts)
- [src/lib/rules/spellcasting/archetypeRankOneGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeRankOneGrants.ts)
- [src/lib/rules/spellcasting/archetypeSlots.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/archetypeSlots.ts)
- [src/lib/rules/spellcasting/bardAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/bardAcquisition.ts)
- [src/lib/rules/spellcasting/bardPolymath.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/bardPolymath.ts)
- [src/lib/rules/spellcasting/castOptions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/castOptions.ts)
- [src/lib/rules/spellcasting/classFeatFocusGrants.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/classFeatFocusGrants.ts)
- [src/lib/rules/spellcasting/dragonArcana.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/dragonArcana.ts)
- [src/lib/rules/spellcasting/itemSpellActivation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/itemSpellActivation.ts)
- [src/lib/rules/spellcasting/lateClassSlots.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/lateClassSlots.ts)
- [src/lib/rules/spellcasting/magusSpellcasting.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/magusSpellcasting.ts)
- [src/lib/rules/spellcasting/necromancerAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/necromancerAcquisition.ts)
- [src/lib/rules/spellcasting/necromancerChoices.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/necromancerChoices.ts)
- [src/lib/rules/spellcasting/preparation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/preparation.ts)
- [src/lib/rules/spellcasting/preparationAccess.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/preparationAccess.ts)
- [src/lib/rules/spellcasting/psychicAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/psychicAcquisition.ts)
- [src/lib/rules/spellcasting/psychicCantrips.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/psychicCantrips.ts)
- [src/lib/rules/spellcasting/scrollCasting.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/scrollCasting.ts)
- [src/lib/rules/spellcasting/sorcererAcquisition.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/sorcererAcquisition.ts)
- [src/lib/rules/spellcasting/staffCasting.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/staffCasting.ts)
- [src/lib/rules/spellcasting/staffEquipment.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/staffEquipment.ts)
- [src/lib/rules/spellcasting/wizardArcaneBond.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardArcaneBond.ts)
- [src/lib/rules/spellcasting/wizardSchoolFocus.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardSchoolFocus.ts)
- [src/lib/rules/spellcasting/wizardSpellbook.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardSpellbook.ts)
- [src/lib/rules/spellcasting/wizardSpellshape.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardSpellshape.ts)
- [src/lib/rules/spellcasting/wizardSubstitution.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardSubstitution.ts)
- [src/lib/rules/spellcasting/wizardTheses.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/spellcasting/wizardTheses.ts)

### traits

- [src/lib/rules/traits/applicability.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/applicability.ts)
- [src/lib/rules/traits/bindingAudit.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/bindingAudit.ts)
- [src/lib/rules/traits/conditionalTraits.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/conditionalTraits.ts)
- [src/lib/rules/traits/coreContributions.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/coreContributions.ts)
- [src/lib/rules/traits/coreProjection.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/coreProjection.ts)
- [src/lib/rules/traits/incapacitation.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/incapacitation.ts)
- [src/lib/rules/traits/inventory.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/inventory.ts)
- [src/lib/rules/traits/kickback.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/kickback.ts)
- [src/lib/rules/traits/traitInheritance.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/traitInheritance.ts)
- [src/lib/rules/traits/traitRegistry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/traitRegistry.ts)
- [src/lib/rules/traits/weaponParry.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/weaponParry.ts)
- [src/lib/rules/traits/weaponParryId.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/weaponParryId.ts)
- [src/lib/rules/traits/weaponProfile.ts](https://github.com/drag0nblad3/pf2edm/blob/6bb5b991ec26735cd9bc0dfa067a5b6deb821eef/src/lib/rules/traits/weaponProfile.ts)

