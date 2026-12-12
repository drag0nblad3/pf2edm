# Master primitive inventory

Generated from source; do not edit directly. Run `node scripts/build-master-primitive-inventory.mjs` after adding, changing, moving or retiring a primitive. See [AGENTS.md](../AGENTS.md) and [mechanical concept contract](CORE_MECHANICAL_CONCEPTS.md).

The sections overlap and must not be summed. A registration or implementation is not proof of complete automation. Compiler-only operations and module candidates are not credited as built primitives.

## Summary

| Evidence | Count |
| --- | ---: |
| Canonical mechanical concepts | 225 |
| defined | 66 |
| implemented | 78 |
| integrated | 81 |
| exclusive | 0 |
| verified | 0 |
| Native spell operation IDs | 19 |
| Compiler output IDs | 26 |
| Native primitive factory modules | 22 |
| RuleRegistry constructor registrations | 9 |
| Recipient effect registrations | 2 |
| Basic combat factory registration names | 50 |
| Rules modules indexed for reuse review | 743 |

## Native spell operation bindings

Source: [src/lib/rules/integration/primitiveSpellBinding.ts](../src/lib/rules/integration/primitiveSpellBinding.ts). Registered contracts, not blanket approval for every input.

- `check.save`
- `check.spell-attack`
- `condition.apply`
- `context.predicate`
- `counteract.light`
- `damage.apply`
- `defense.timed`
- `effect.armed-check-bonus`
- `effect.illumination`
- `effect.next-attack-fortune`
- `effect.weapon-rune-upgrade`
- `healing.recurring`
- `modifier.timed`
- `movement.forced`
- `roll.shared-amount`
- `terrain.zone`
- `vitality.healing`
- `vitality.stabilize`
- `vitality.temporary-hp`

## Compiler output vocabulary

Sources: [src/lib/rules/core/primitiveCompositionCompiler.mjs](../src/lib/rules/core/primitiveCompositionCompiler.mjs), [src/lib/rules/core/primitiveSourceContracts.mjs](../src/lib/rules/core/primitiveSourceContracts.mjs), [src/lib/rules/core/primitiveMovementContracts.mjs](../src/lib/rules/core/primitiveMovementContracts.mjs). An unmatched operation is not proof of absence elsewhere; consult the module index before building it.

| Operation | Spell binding match |
| --- | --- |
| `attack.environmental-strike` | No literal match at this site |
| `check.save` | Registered |
| `check.spell-attack` | Registered |
| `condition.apply` | Registered |
| `condition.environmental-hold` | No literal match at this site |
| `condition.increase` | No literal match at this site |
| `counteract.light` | Registered |
| `damage.apply` | Registered |
| `damage.persistent` | No literal match at this site |
| `damage.scale-owning` | No literal match at this site |
| `defense.timed` | Registered |
| `effect.armed-check-bonus` | Registered |
| `effect.illumination` | Registered |
| `effect.immunity-window` | No literal match at this site |
| `effect.next-attack-fortune` | Registered |
| `effect.remove-owning` | No literal match at this site |
| `effect.weapon-rune-upgrade` | Registered |
| `healing.recurring` | Registered |
| `modifier.timed` | Registered |
| `movement.forced` | Registered |
| `restriction.apply` | No literal match at this site |
| `roll.shared-amount` | Registered |
| `terrain.zone` | Registered |
| `vitality.healing` | Registered |
| `vitality.stabilize` | Registered |
| `vitality.temporary-hp` | Registered |

## Native primitive factories

Source-located modules; review callers and authority before promoting integration status.

- [src/lib/rules/integration/basicCombatPayment.ts](../src/lib/rules/integration/basicCombatPayment.ts)
- [src/lib/rules/integration/initialCombatantSnapshot.ts](../src/lib/rules/integration/initialCombatantSnapshot.ts)
- [src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts](../src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts)
- [src/lib/rules/integration/nativePrimitiveCondition.ts](../src/lib/rules/integration/nativePrimitiveCondition.ts)
- [src/lib/rules/integration/nativePrimitiveDamage.ts](../src/lib/rules/integration/nativePrimitiveDamage.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts)
- [src/lib/rules/integration/nativePrimitiveForcedMovement.ts](../src/lib/rules/integration/nativePrimitiveForcedMovement.ts)
- [src/lib/rules/integration/nativePrimitiveHealing.ts](../src/lib/rules/integration/nativePrimitiveHealing.ts)
- [src/lib/rules/integration/nativePrimitiveIllumination.ts](../src/lib/rules/integration/nativePrimitiveIllumination.ts)
- [src/lib/rules/integration/nativePrimitiveLightCounteract.ts](../src/lib/rules/integration/nativePrimitiveLightCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](../src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts)
- [src/lib/rules/integration/nativePrimitivePredicate.ts](../src/lib/rules/integration/nativePrimitivePredicate.ts)
- [src/lib/rules/integration/nativePrimitiveRecurringHealing.ts](../src/lib/rules/integration/nativePrimitiveRecurringHealing.ts)
- [src/lib/rules/integration/nativePrimitiveSave.ts](../src/lib/rules/integration/nativePrimitiveSave.ts)
- [src/lib/rules/integration/nativePrimitiveSharedRoll.ts](../src/lib/rules/integration/nativePrimitiveSharedRoll.ts)
- [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](../src/lib/rules/integration/nativePrimitiveSpellAttack.ts)
- [src/lib/rules/integration/nativePrimitiveStabilize.ts](../src/lib/rules/integration/nativePrimitiveStabilize.ts)
- [src/lib/rules/integration/nativePrimitiveTemporaryHp.ts](../src/lib/rules/integration/nativePrimitiveTemporaryHp.ts)
- [src/lib/rules/integration/nativePrimitiveTerrain.ts](../src/lib/rules/integration/nativePrimitiveTerrain.ts)
- [src/lib/rules/integration/nativePrimitiveTimedDefense.ts](../src/lib/rules/integration/nativePrimitiveTimedDefense.ts)
- [src/lib/rules/integration/nativePrimitiveTimedModifier.ts](../src/lib/rules/integration/nativePrimitiveTimedModifier.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts)

## Foundry RuleRegistry

Constructor registration expressions from [src/lib/rules/core/ruleRegistry.ts](../src/lib/rules/core/ruleRegistry.ts):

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

Recipient effect IDs from [src/lib/rules/integration/compiledRecipientEffect.ts](../src/lib/rules/integration/compiledRecipientEffect.ts):

- `recipient.compiled-effect`
- `recipient.eligibility`

Basic combat factory registrations from [src/lib/rules/integration/basicCombatResolver.ts](../src/lib/rules/integration/basicCombatResolver.ts) (may be specialized or transitional):

- `createAbilitySpendHandler`
- `createAstralPounceHandler`
- `createBattleMedicineHandler`
- `createBosunCommandHandler`
- `createChaliceHandler`
- `createCircleHandler`
- `createCombatRepairHandler`
- `createCommanderTacticHandler`
- `createConditionTransitionHandler`
- `createConditionTreatmentHandler`
- `createConsecutiveStrideHandler`
- `createConstructFirstAidHandler`
- `createEnemyEscapeActivity`
- `createEnemyRetchHandler`
- `createEquipmentHandler`
- `createEquipmentModeHandler`
- `createExemplarSparkHandler`
- `createExploitHandler`
- `createFirstAidHandler`
- `createHeftCrateHandler`
- `createHeldTargetDamageHandler`
- `createManipulateSequenceHandler`
- `createMinionCommandHandler`
- `createMoveThenActionHandler`
- `createObjectItemHandler`
- `createOrdinaryAthleticsHandler`
- `createOverdriveHandler`
- `createPackSeekHandler`
- `createPairedActivityHandler`
- `createPenaltyRecoveryHandler`
- `createPoisonTreatmentHandler`
- `createQuickDrawHandler`
- `createRadialFollowupHandler`
- `createReloadingStrikeHandler`
- `createResuscitateHandler`
- `createRunUpJumpHandler`
- `createRunningReloadHandler`
- `createScamperHandler`
- `createSkillDefenseHandler`
- `createStanceEnterHandler`
- `createStrikeFollowupHandler`
- `createSuddenChargeHandler`
- `createTauntHandler`
- `createTeleportHandler`
- `createUnstableHandler`
- `createWandHandler`
- `createWeaponParryHandler`
- `createWeaponReadyHandler`
- `createWispGoDarkHandler`
- `recoveryHandler`

## Canonical mechanical concept ledger

Source: [src/lib/rules/diagnostics/mechanicalConcepts.json](../src/lib/rules/diagnostics/mechanicalConcepts.json). Defined entries are audit targets, not claims of absence. Implemented means source-located; integrated means recorded production caller evidence. Test candidates are pointers, not passing results.

| Stable concept ID | Stage | Implementation | Candidate test |
| --- | --- | --- | --- |
| `action.administer-first-aid` | defined | — | — |
| `action.aid` | defined | — | — |
| `action.balance` | defined | — | — |
| `action.delay` | defined | — | — |
| `action.delegated-child` | implemented | [src/lib/rules/core/delegatedChild.ts](../src/lib/rules/core/delegatedChild.ts) · `delegatedChildCost` | [tests/rules-core.test.ts](../tests/rules-core.test.ts) |
| `action.demoralize` | defined | — | — |
| `action.disable-device` | defined | — | — |
| `action.disarm` | defined | — | — |
| `action.disrupt` | defined | — | — |
| `action.equipment` | implemented | [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts) · `equipmentRequest` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `action.escape` | integrated | [src/lib/rules/integration/conditionRecoveryActions.ts](../src/lib/rules/integration/conditionRecoveryActions.ts) · `settleEscapeConditions` | — |
| `action.feint` | defined | — | — |
| `action.grapple` | defined | — | — |
| `action.interact` | defined | — | — |
| `action.midturn-stun` | integrated | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `applyMidTurnStun` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `action.move` | implemented | [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts) · `moveRequest` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `action.pick-lock` | defined | — | — |
| `action.quickened-permission` | integrated | [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts) · `liveQuickenedActions` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `action.raise-shield` | implemented | [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts) · `shieldRequest` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `action.reaction-debit` | integrated | [src/lib/rules/integration/combatReactionDebit.ts](../src/lib/rules/integration/combatReactionDebit.ts) · `spendCombatReaction` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `action.reaction-recovery` | integrated | [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts) · `recoverLiveReaction` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `action.reaction-window` | defined | — | — |
| `action.ready` | defined | — | — |
| `action.recall-knowledge` | defined | — | — |
| `action.repair` | defined | — | — |
| `action.reposition` | defined | — | — |
| `action.restricted-reaction-debit` | implemented | [src/lib/rules/integration/combatReactionDebit.ts](../src/lib/rules/integration/combatReactionDebit.ts) · `spendRestrictedReaction` | [tests/rules-restricted-reaction.cases.ts](../tests/rules-restricted-reaction.cases.ts) |
| `action.restricted-reaction-grant` | implemented | [src/lib/rules/integration/combatReactionDebit.ts](../src/lib/rules/integration/combatReactionDebit.ts) · `grantRestrictedReaction` | [tests/rules-restricted-reaction.cases.ts](../tests/rules-restricted-reaction.cases.ts) |
| `action.retch` | integrated | [src/lib/rules/integration/conditionRecoveryActions.ts](../src/lib/rules/integration/conditionRecoveryActions.ts) · `planRetch` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `action.shove` | defined | — | — |
| `action.spend` | integrated | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `spendAction` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `action.stand` | integrated | [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts) · `standRequest` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `action.strike` | implemented | [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts) · `strikeRequest` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `action.subordinate` | defined | — | — |
| `action.sustain` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `planSustainDebit` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `action.transaction` | implemented | [src/lib/rules/core/actionResolver.ts](../src/lib/rules/core/actionResolver.ts) · `ActionResolver` | [tests/rules-core.test.ts](../tests/rules-core.test.ts) |
| `action.treat-wounds` | defined | — | — |
| `action.trip` | defined | — | — |
| `action.tumble-through` | defined | — | — |
| `action.turn-budget` | integrated | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `recoverActions` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `affliction.exposure` | implemented | [src/lib/rules/effects/afflictions.ts](../src/lib/rules/effects/afflictions.ts) · `exposeAffliction` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `affliction.repeat-poison` | implemented | [src/lib/rules/effects/afflictions.ts](../src/lib/rules/effects/afflictions.ts) · `repeatPoisonExposure` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `affliction.stage` | integrated | [src/lib/rules/effects/afflictions.ts](../src/lib/rules/effects/afflictions.ts) · `advanceAffliction` | [tests/foundry-compat-heritage-poison.test.ts](../tests/foundry-compat-heritage-poison.test.ts) |
| `affliction.stage-damage` | integrated | [src/lib/rules/integration/afflictionComposition.ts](../src/lib/rules/integration/afflictionComposition.ts) · `rollAfflictionStageDamage` | [tests/rules-effects-venom-damage.cases.ts](../tests/rules-effects-venom-damage.cases.ts) |
| `attack.map` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `multipleAttackPenalty` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.class-dc-save` | implemented | [src/lib/rules/integration/nativePrimitiveSave.ts](../src/lib/rules/integration/nativePrimitiveSave.ts) · `nativePrimitiveSave` | [tests/rules-primitive-class-save.cases.ts](../tests/rules-primitive-class-save.cases.ts) |
| `check.dc` | implemented | [src/lib/rules/resolution/modifiers.ts](../src/lib/rules/resolution/modifiers.ts) · `resolveDC` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.degree` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `evaluateCheckDegree` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.degree-adjustment` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `applyDegreeAdjustments` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.flat` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `resolveFlatCheck` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.fortune-misfortune` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `resolveCheck` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.hero-point` | defined | — | — |
| `check.movement-outcome-save-context` | integrated | [src/lib/rules/integration/deadweightMutagenRules.ts](../src/lib/rules/integration/deadweightMutagenRules.ts) · `movementSaveContext` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](../tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `check.roll` | implemented | [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts) · `resolveCheck` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.secret` | integrated | [src/lib/pf2eRules.ts](../src/lib/pf2eRules.ts) · `rollSecretCheck` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `check.spell-attack` | integrated | [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](../src/lib/rules/integration/nativePrimitiveSpellAttack.ts) · `nativePrimitiveSpellAttack` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `composition.action-restriction` | defined | — | — |
| `composition.attitude` | defined | — | — |
| `composition.branch` | implemented | [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-primitive-native-binding.test.ts](../tests/rules-primitive-native-binding.test.ts) |
| `composition.check-adjustment` | defined | — | — |
| `composition.checkpoint` | implemented | [src/lib/rules/effects/effectComponentState.ts](../src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | — |
| `composition.choice` | defined | — | — |
| `composition.counter` | defined | — | — |
| `composition.damage-adjustment` | defined | — | — |
| `composition.derived-mutation` | defined | — | — |
| `composition.event-trigger` | implemented | [src/lib/rules/core/lifecycleDispatch.ts](../src/lib/rules/core/lifecycleDispatch.ts) · `LifecycleDispatch` | [tests/rules-reviewed-lifecycle-effects.cases.ts](../tests/rules-reviewed-lifecycle-effects.cases.ts) |
| `composition.grant` | defined | — | — |
| `composition.immunity-window` | implemented | [src/lib/rules/effects/temporaryImmunity.ts](../src/lib/rules/effects/temporaryImmunity.ts) · `grantTemporaryImmunityFromTemplate` | [tests/rules-native-roll-immunity.cases.ts](../tests/rules-native-roll-immunity.cases.ts) |
| `composition.instance-state` | implemented | [src/lib/rules/effects/effectComponentState.ts](../src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | — |
| `composition.inventory-mutation` | defined | — | — |
| `composition.item-mutation` | defined | — | — |
| `composition.knowledge-state` | defined | — | — |
| `composition.predicate` | implemented | [src/lib/rules/core/runtimeOwnership.ts](../src/lib/rules/core/runtimeOwnership.ts) · `evaluateRuntimePredicate` | [tests/rules-primitive-interface.cases.ts](../tests/rules-primitive-interface.cases.ts) |
| `composition.preview` | defined | — | — |
| `composition.prose-review` | defined | — | — |
| `composition.rank-mode` | defined | — | — |
| `composition.roll-option` | implemented | [src/lib/rules/core/runtimeRollOptions.ts](../src/lib/rules/core/runtimeRollOptions.ts) · `projectOwnedRollOptions` | — |
| `composition.sequence` | implemented | [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-primitive-native-binding.test.ts](../tests/rules-primitive-native-binding.test.ts) |
| `composition.shared-roll` | implemented | [src/lib/rules/integration/saveOutcomeBatch.ts](../src/lib/rules/integration/saveOutcomeBatch.ts) · `composeSaveBatch` | [tests/rules-native-roll-immunity.cases.ts](../tests/rules-native-roll-immunity.cases.ts) |
| `composition.source-reference` | defined | — | — |
| `composition.spawn` | defined | — | — |
| `composition.suppression` | defined | — | — |
| `composition.target-eligibility` | defined | — | — |
| `composition.target-fanout` | implemented | [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](../tests/rules-effect-composition.test.ts) |
| `composition.target-history` | implemented | [src/lib/rules/effects/targetOutcomeEvidence.ts](../src/lib/rules/effects/targetOutcomeEvidence.ts) · `deriveTargetOutcomeState` | — |
| `composition.teleport` | defined | — | — |
| `composition.time-cost` | defined | — | — |
| `composition.transform` | defined | — | — |
| `composition.unknown-rule` | defined | — | — |
| `composition.value-binding` | implemented | [src/lib/rules/integration/reviewedPrimitiveValues.ts](../src/lib/rules/integration/reviewedPrimitiveValues.ts) · `bindReviewedNumericValue` | [tests/rules-primitive-interface.cases.ts](../tests/rules-primitive-interface.cases.ts) |
| `composition.zone` | defined | — | — |
| `condition.apply` | integrated | [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `condition.confused-recovery` | integrated | [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts) · `resolveConfusionRecovery` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `condition.disruption` | implemented | [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts) · `actionDisruption` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `condition.escape` | integrated | [src/lib/rules/effects/recovery.ts](../src/lib/rules/effects/recovery.ts) · `resolveEscape` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `condition.fascinated-break` | implemented | [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts) · `breakFascination` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `condition.frightened-decay` | integrated | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `decayFrightened` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `condition.inheritance` | implemented | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `effectiveConditions` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `condition.modifiers` | implemented | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `conditionModifiers` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `condition.refresh-policy` | integrated | [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `condition.restrictions` | integrated | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `conditionRestrictions` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `condition.retch` | integrated | [src/lib/rules/effects/recovery.ts](../src/lib/rules/effects/recovery.ts) · `resolveRetch` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `condition.sickened-source` | integrated | [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts) · `addOrUpdateCondition` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `condition.stand` | integrated | [src/lib/rules/effects/recovery.ts](../src/lib/rules/effects/recovery.ts) · `resolveStand` | [tests/rules-effects-recovery.test.ts](../tests/rules-effects-recovery.test.ts) |
| `condition.sustain-grant` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `sustainConditionChoices` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `condition.value` | implemented | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `conditionValue` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `damage.basic-save` | implemented | [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts) · `basicSaveMultiplier` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `damage.combat-application` | implemented | [src/lib/rules/integration/combatDamage.ts](../src/lib/rules/integration/combatDamage.ts) · `applyCombatDamage` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.critical` | implemented | [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts) · `scaleStrikeComponents` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `damage.iwr` | integrated | [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts) · `mitigateDamage` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `damage.massive` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `isMassiveDamage` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.nonlethal` | integrated | [src/lib/rules/integration/combatDamage.ts](../src/lib/rules/integration/combatDamage.ts) · `applyCombatDamage` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.persistent-apply` | implemented | [src/lib/rules/effects/persistentDamage.ts](../src/lib/rules/effects/persistentDamage.ts) · `applyPersistentDamage` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `damage.persistent-assistance` | implemented | [src/lib/rules/effects/persistentDamage.ts](../src/lib/rules/effects/persistentDamage.ts) · `assistPersistentDamage` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `damage.persistent-rank-amount` | integrated | [scripts/primitive-spell-grouped.mjs](../scripts/primitive-spell-grouped.mjs) · `groupedDamageProgram` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `damage.persistent-recovery` | integrated | [src/lib/rules/effects/persistentDamage.ts](../src/lib/rules/effects/persistentDamage.ts) · `rollPersistentRecovery` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.persistent-tick` | integrated | [src/lib/rules/effects/persistentDamage.ts](../src/lib/rules/effects/persistentDamage.ts) · `rollPersistentDamage` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.persistent-tick-resistance` | integrated | [src/lib/rules/integration/timedConsumableEffects.ts](../src/lib/rules/integration/timedConsumableEffects.ts) · `timedPersistentDamageResistance` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](../tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `damage.recipient-redirection` | implemented | [src/lib/rules/integration/damageRedirection.ts](../src/lib/rules/integration/damageRedirection.ts) · `redirectDamageRecipient` | [tests/rules-atomic-strike.redirect.cases.ts](../tests/rules-atomic-strike.redirect.cases.ts) |
| `damage.shield-block` | implemented | [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts) · `resolveShieldBlock` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `damage.splash` | defined | — | — |
| `damage.temporary-hp` | integrated | [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts) · `absorbTemporaryHP` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `damage.weapon` | implemented | [src/lib/rules/resolution/weaponDamage.ts](../src/lib/rules/resolution/weaponDamage.ts) · `rollWeaponDamage` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `detection.hide` | implemented | [src/lib/rules/combat/stealthDetection.ts](../src/lib/rules/combat/stealthDetection.ts) · `hideOutcome` | [tests/stealth-detection.test.ts](../tests/stealth-detection.test.ts) |
| `detection.observer-state` | integrated | [src/lib/rules/combat/stealthDetection.ts](../src/lib/rules/combat/stealthDetection.ts) · `detectionFor` | [tests/stealth-detection.test.ts](../tests/stealth-detection.test.ts) |
| `detection.seek` | implemented | [src/lib/rules/combat/stealthDetection.ts](../src/lib/rules/combat/stealthDetection.ts) · `seekOutcome` | [tests/stealth-detection.test.ts](../tests/stealth-detection.test.ts) |
| `detection.sneak` | implemented | [src/lib/rules/combat/stealthDetection.ts](../src/lib/rules/combat/stealthDetection.ts) · `sneakOutcome` | [tests/stealth-detection.test.ts](../tests/stealth-detection.test.ts) |
| `downtime.crafting` | defined | — | — |
| `downtime.earn-income` | integrated | [src/lib/rules/exploration/earnIncome.ts](../src/lib/rules/exploration/earnIncome.ts) · `resolveEarnIncomeTask` | [tests/earn-income.test.ts](../tests/earn-income.test.ts) |
| `effect.action-settlement` | implemented | [src/lib/rules/effects/effectActions.ts](../src/lib/rules/effects/effectActions.ts) · `settleEffectAction` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `effect.aura` | defined | — | — |
| `effect.bound-dose-expiry` | integrated | [src/lib/rules/integration/ownedDoseActivity.ts](../src/lib/rules/integration/ownedDoseActivity.ts) · `applyBoundDoseExpiration` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](../tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `effect.check-modifier` | integrated | [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts) · `effectCheckModifiers` | [tests/rules-effects.test.ts](../tests/rules-effects.test.ts) |
| `effect.compiled-sustain` | integrated | [src/lib/rules/integration/liveCompiledEffects.ts](../src/lib/rules/integration/liveCompiledEffects.ts) · `settleLiveCompiledLifecycle` | [tests/rules-atomic-strike.test.ts](../tests/rules-atomic-strike.test.ts) |
| `effect.component-checkpoint-inventory` | implemented | [src/lib/rules/effects/effectComponentState.ts](../src/lib/rules/effects/effectComponentState.ts) · `validateEffectComponentState` | [tests/rules-paid-aura-cast.cases.ts](../tests/rules-paid-aura-cast.cases.ts) |
| `effect.composition-branch` | implemented | [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](../tests/rules-effect-composition.test.ts) |
| `effect.composition-outcome` | implemented | [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts) · `EffectRegistry` | [tests/rules-effect-composition.test.ts](../tests/rules-effect-composition.test.ts) |
| `effect.counteract` | implemented | [src/lib/rules/effects/counteract.ts](../src/lib/rules/effects/counteract.ts) · `counteract` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `effect.dismiss` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `planNativeEffectLifecycle` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `effect.duration` | implemented | [src/lib/rules/effects/durations.ts](../src/lib/rules/effects/durations.ts) · `advanceEffects` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `effect.hostile-action-expiry` | implemented | [src/lib/rules/integration/hostileConditionExpiry.ts](../src/lib/rules/integration/hostileConditionExpiry.ts) · `planHostileConditionExpiry` | [tests/rules-atomic-strike.redirect.cases.ts](../tests/rules-atomic-strike.redirect.cases.ts) |
| `effect.inactive-owner-duration` | integrated | [src/lib/rules/integration/combatTurnSettlement.ts](../src/lib/rules/integration/combatTurnSettlement.ts) · `advanceInactiveTurnDurations` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `effect.lifecycle-subscription` | implemented | [src/lib/rules/core/lifecycleDispatch.ts](../src/lib/rules/core/lifecycleDispatch.ts) · `LifecycleDispatch` | [tests/rules-lifecycle-dispatch.test.ts](../tests/rules-lifecycle-dispatch.test.ts) |
| `effect.next-attack-fortune` | integrated | [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](../src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts) · `nativePrimitiveNextAttackFortune` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `effect.recipient-eligibility-gate` | implemented | [src/lib/rules/integration/compiledRecipientEffect.ts](../src/lib/rules/integration/compiledRecipientEffect.ts) · `registerCompiledRecipientPrimitives` | [tests/rules-reviewed-effect-aura.test.ts](../tests/rules-reviewed-effect-aura.test.ts) |
| `effect.summon-sustain` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `planSustainSummon` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `effect.sustain-application` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `refreshSustainApplication` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `effect.sustain-clock` | integrated | [src/lib/rules/effects/durations.ts](../src/lib/rules/effects/durations.ts) · `renewSustainedDuration` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `effect.sustain-disruption` | integrated | [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts) · `endSustainApplication` | [tests/integration-early-witch.test.ts](../tests/integration-early-witch.test.ts) |
| `effect.sustain-special-benefit` | integrated | [src/lib/rules/integration/boardSpellEntry.ts](../src/lib/rules/integration/boardSpellEntry.ts) · `createBoardAuraActions` | [tests/campaign-pack-modularity.test.ts](../tests/campaign-pack-modularity.test.ts) |
| `effect.sustain-temporary-hp` | integrated | [src/lib/rules/integration/combatTemporaryHp.ts](../src/lib/rules/integration/combatTemporaryHp.ts) · `grantSustainedTemporaryHp` | [tests/class-feats.test.ts](../tests/class-feats.test.ts) |
| `effect.sustain-turn-cap` | integrated | [src/lib/rules/effects/durations.ts](../src/lib/rules/effects/durations.ts) · `advanceTurnSustainClock` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `effect.target-outcome-authority` | implemented | [src/lib/rules/effects/targetOutcomeEvidence.ts](../src/lib/rules/effects/targetOutcomeEvidence.ts) · `deriveTargetOutcomeState` | [tests/rules-target-outcome-evidence.test.ts](../tests/rules-target-outcome-evidence.test.ts) |
| `effect.target-outcome-history` | implemented | [src/lib/rules/effects/targetOutcomes.ts](../src/lib/rules/effects/targetOutcomes.ts) · `settleTargetOutcomeBoundary` | [tests/rules-target-outcomes.test.ts](../tests/rules-target-outcomes.test.ts) |
| `effect.weapon-rune-upgrade` | integrated | [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts) · `nativePrimitiveWeaponRuneUpgrade` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `entity.owned-encounter-lifetime` | implemented | [src/lib/rules/integration/ownedEncounterEntities.ts](../src/lib/rules/integration/ownedEncounterEntities.ts) · `advanceOwnedEncounterEntities` | [tests/additional-class-combat.cases.ts](../tests/additional-class-combat.cases.ts) |
| `entity.owned-encounter-placement` | implemented | [src/lib/rules/integration/ownedEncounterEntities.ts](../src/lib/rules/integration/ownedEncounterEntities.ts) · `planOwnedEncounterEntities` | [tests/additional-class-combat.cases.ts](../tests/additional-class-combat.cases.ts) |
| `equipment.armor-class-composition` | integrated | [src/lib/rules/resolution/armorClass.ts](../src/lib/rules/resolution/armorClass.ts) · `composeArmorClass` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](../tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `equipment.armor-penalty` | defined | — | — |
| `equipment.bulk` | defined | — | — |
| `equipment.carried-illumination` | integrated | [src/lib/campaigns/sessionIllumination.ts](../src/lib/campaigns/sessionIllumination.ts) · `sessionTorchPlan` | [tests/rules-atomic-strike.party-equipment.cases.ts](../tests/rules-atomic-strike.party-equipment.cases.ts) |
| `equipment.contextual-worn-check` | integrated | [src/lib/rules/imports/wornItemModifiers.ts](../src/lib/rules/imports/wornItemModifiers.ts) · `wornSkillModifiers` | [tests/rules-worn-save-ownership.test.ts](../tests/rules-worn-save-ownership.test.ts) |
| `equipment.draw-stow` | implemented | [src/lib/rules/integration/equipmentActionPlan.ts](../src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `equipment.hands` | implemented | [src/lib/rules/integration/equipmentActionPlan.ts](../src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `equipment.immutable-creation-energy` | integrated | [src/lib/rules/integration/energyMutagenProfiles.ts](../src/lib/rules/integration/energyMutagenProfiles.ts) · `createdEnergyChoice` | [tests/rules-native-mutagen-deadweight-energy.cases.ts](../tests/rules-native-mutagen-deadweight-energy.cases.ts) |
| `equipment.investment` | defined | — | — |
| `equipment.physical-instance-binding` | implemented | [src/lib/rules/integration/actorSourceInventory.ts](../src/lib/rules/integration/actorSourceInventory.ts) · `bindPhysicalWeaponSource` | [tests/additional-class-construction.test.ts](../tests/additional-class-construction.test.ts) |
| `equipment.reload` | integrated | [src/lib/rules/integration/equipmentActionPlan.ts](../src/lib/rules/integration/equipmentActionPlan.ts) · `planEquipmentAction` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `equipment.rune-transfer` | defined | — | — |
| `equipment.spell-activation` | integrated | [src/lib/rules/spellcasting/itemSpellActivation.ts](../src/lib/rules/spellcasting/itemSpellActivation.ts) · `itemActivationCastOptions` | [tests/rules-item-spell-activation.cases.ts](../tests/rules-item-spell-activation.cases.ts) |
| `equipment.transform-into-object` | integrated | [src/lib/rules/integration/transformedObjectItems.ts](../src/lib/rules/integration/transformedObjectItems.ts) · `createObjectItemHandler` | [tests/rules-object-items.cases.ts](../tests/rules-object-items.cases.ts) |
| `exploration.activity` | integrated | [src/lib/campaignExploration.ts](../src/lib/campaignExploration.ts) · `resolveExplorationAttempt` | [tests/campaign-exploration.test.ts](../tests/campaign-exploration.test.ts) |
| `exploration.transition` | defined | — | — |
| `feat.passive-capacity-probe` | integrated | [src/lib/rules/integration/partyPassiveFeatGreenlight.ts](../src/lib/rules/integration/partyPassiveFeatGreenlight.ts) · `probePassiveFeats` | [tests/rules-atomic-strike.party-equipment.cases.ts](../tests/rules-atomic-strike.party-equipment.cases.ts) |
| `modifier.proficiency` | implemented | [src/lib/rules/resolution/modifiers.ts](../src/lib/rules/resolution/modifiers.ts) · `proficiencyBonus` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `modifier.typed-stacking` | implemented | [src/lib/rules/resolution/modifiers.ts](../src/lib/rules/resolution/modifiers.ts) · `stackModifiers` | [tests/rules-numerics.test.ts](../tests/rules-numerics.test.ts) |
| `movement.burrow` | defined | — | — |
| `movement.climb` | integrated | [src/lib/campaigns/infiltrationSkillChecks.ts](../src/lib/campaigns/infiltrationSkillChecks.ts) · `rollChaseApproach` | [tests/campaign-rope-climb.cases.ts](../tests/campaign-rope-climb.cases.ts) |
| `movement.completion-reaction` | integrated | [src/lib/rules/integration/movementWindows.ts](../src/lib/rules/integration/movementWindows.ts) · `createMovementWindowHandler` | [tests/rules-movement-windows.test.ts](../tests/rules-movement-windows.test.ts) |
| `movement.consecutive-strides` | integrated | [src/lib/rules/integration/consecutiveStrideActivity.ts](../src/lib/rules/integration/consecutiveStrideActivity.ts) · `createConsecutiveStrideHandler` | [tests/rules-native-mutagen-drakeheart-staged.cases.ts](../tests/rules-native-mutagen-drakeheart-staged.cases.ts) |
| `movement.diagonal-distance` | implemented | [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts) · `getPf2eDistanceFt` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `movement.difficult-terrain` | defined | — | — |
| `movement.fall` | integrated | [src/lib/rules/effects/movement.ts](../src/lib/rules/effects/movement.ts) · `fallingDamage` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `movement.footprint` | implemented | [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts) · `footprintCells` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `movement.forced` | integrated | [src/lib/rules/combat/legacyBoardMovement.ts](../src/lib/rules/combat/legacyBoardMovement.ts) · `settleRadialForcedMovement` | [tests/rules-published-spell-outcomes.test.ts](../tests/rules-published-spell-outcomes.test.ts) |
| `movement.ground-plan` | integrated | [src/lib/rules/integration/groundMovement.ts](../src/lib/rules/integration/groundMovement.ts) · `planGroundMovement` | [tests/rules-basic-combat-actions.test.ts](../tests/rules-basic-combat-actions.test.ts) |
| `movement.leap` | implemented | [src/lib/rules/combat/jumping.ts](../src/lib/rules/combat/jumping.ts) · `horizontalLeapDistance` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `movement.long-jump` | implemented | [src/lib/rules/combat/jumping.ts](../src/lib/rules/combat/jumping.ts) · `longJumpDistance` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `movement.occupancy` | implemented | [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts) · `canPlaceFootprint` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `movement.squeeze` | defined | — | — |
| `movement.swim` | integrated | [src/lib/rules/combat/waterMovement.ts](../src/lib/rules/combat/waterMovement.ts) · `reviewedSwimSpeed` | [tests/rules-ground-movement-consequences.cases.ts](../tests/rules-ground-movement-consequences.cases.ts) |
| `reaction.manipulate-ranged-window` | integrated | [src/lib/rules/integration/manipulateReactionDriver.ts](../src/lib/rules/integration/manipulateReactionDriver.ts) · `createManipulateReactionDriver` | [tests/rules-atomic-strike.enemy-greenlight.cases.ts](../tests/rules-atomic-strike.enemy-greenlight.cases.ts) |
| `resource.cost` | implemented | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `spendResources` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `resource.daily-owned-pools` | implemented | [src/lib/rules/integration/dailyOwnedResources.ts](../src/lib/rules/integration/dailyOwnedResources.ts) · `reconcileDailyOwnedResources` | [tests/additional-class-construction.test.ts](../tests/additional-class-construction.test.ts) |
| `resource.frequency` | implemented | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `recordUse` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `resource.recovery` | implemented | [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts) · `recoverResourcePools` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `sense.consequences` | implemented | [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts) · `sensoryConsequences` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `sense.illumination` | defined | — | — |
| `sense.precise-imprecise` | defined | — | — |
| `spell.attack-variant-choice` | integrated | [scripts/primitive-spell-variants.mjs](../scripts/primitive-spell-variants.mjs) · `variantAttackRow` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `spell.cast` | defined | — | — |
| `spell.disruption` | implemented | [src/lib/rules/integration/spellDisruption.ts](../src/lib/rules/integration/spellDisruption.ts) · `spellDisruptionRequirement` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `spell.incapacitation` | defined | — | — |
| `spell.weapon-cast-choice` | integrated | [src/lib/compendium/primitiveSpellDisplay.ts](../src/lib/compendium/primitiveSpellDisplay.ts) · `requiresPrimitiveWeaponChoice` | [tests/rules-atomic-strike.spell-greenlight.cases.ts](../tests/rules-atomic-strike.spell-greenlight.cases.ts) |
| `strike.published-ranged-admission` | integrated | [src/lib/rules/integration/strikeTraitAdmission.ts](../src/lib/rules/integration/strikeTraitAdmission.ts) · `ownedPublishedRangedAuthority` | [tests/rules-atomic-strike.party-equipment.cases.ts](../tests/rules-atomic-strike.party-equipment.cases.ts) |
| `target.area` | defined | — | — |
| `target.cover` | defined | — | — |
| `target.flanking` | defined | — | — |
| `target.flat-check` | integrated | [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts) · `targetingRequirement` | [tests/rules-effects-checks.test.ts](../tests/rules-effects-checks.test.ts) |
| `target.line-of-effect` | defined | — | — |
| `target.opposite-sides` | implemented | [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts) · `oppositeSides` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `target.range-increment` | defined | — | — |
| `target.reach` | implemented | [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts) · `withinCreatureReach` | [tests/rules-jumping.test.ts](../tests/rules-jumping.test.ts) |
| `vitality.damage` | implemented | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `loseHp` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `vitality.doomed` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `setDoomed` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.drained` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `setDrained` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.dying-damage` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `dyingAfterDamage` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.dying-recovery` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `settleDyingRecovery` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.dying-threshold` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `deathThreshold` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.healing` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `healHp` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `vitality.heroic-recovery` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `settleHeroicRecovery` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |
| `vitality.knockout-initiative` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `shiftKnockedOutInitiative` | [tests/rules-combat-damage.test.ts](../tests/rules-combat-damage.test.ts) |
| `vitality.recovery` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `resolveRecovery` | [tests/rules-effects-lifecycle.test.ts](../tests/rules-effects-lifecycle.test.ts) |
| `vitality.rest` | integrated | [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts) · `finishRest` | [tests/rest-tracking.test.ts](../tests/rest-tracking.test.ts) |
| `vitality.shared-cap` | integrated | [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts) · `sharedEffectiveMaxHp` | [tests/rules-dying-state.test.ts](../tests/rules-dying-state.test.ts) |

## Complete rules module discovery index

All tracked TypeScript and MJS modules under src/lib/rules/. These are search candidates, not verified individual primitives; a module may contain several mechanics, infrastructure or legacy code. Inspect unclassified mechanics and add canonical concept entries with stable IDs, source symbols and honest evidence. Other source locations declared in the concept ledger are listed above.

### combat

- [src/lib/rules/combat/actorAttributes.ts](../src/lib/rules/combat/actorAttributes.ts)
- [src/lib/rules/combat/ancestryFlight.ts](../src/lib/rules/combat/ancestryFlight.ts)
- [src/lib/rules/combat/areaGeometry.ts](../src/lib/rules/combat/areaGeometry.ts)
- [src/lib/rules/combat/armorClass.ts](../src/lib/rules/combat/armorClass.ts)
- [src/lib/rules/combat/athleticsManeuvers.ts](../src/lib/rules/combat/athleticsManeuvers.ts)
- [src/lib/rules/combat/athleticsOutcomeDefinitions.ts](../src/lib/rules/combat/athleticsOutcomeDefinitions.ts)
- [src/lib/rules/combat/attackVfx.ts](../src/lib/rules/combat/attackVfx.ts)
- [src/lib/rules/combat/authoredForcedMovement.ts](../src/lib/rules/combat/authoredForcedMovement.ts)
- [src/lib/rules/combat/conditionState.ts](../src/lib/rules/combat/conditionState.ts)
- [src/lib/rules/combat/defensiveGeometry.ts](../src/lib/rules/combat/defensiveGeometry.ts)
- [src/lib/rules/combat/encounterEnemies.ts](../src/lib/rules/combat/encounterEnemies.ts)
- [src/lib/rules/combat/encounterExplorationSetup.ts](../src/lib/rules/combat/encounterExplorationSetup.ts)
- [src/lib/rules/combat/encounterInitialization.ts](../src/lib/rules/combat/encounterInitialization.ts)
- [src/lib/rules/combat/encounterInitResult.ts](../src/lib/rules/combat/encounterInitResult.ts)
- [src/lib/rules/combat/encounterPartyFacts.ts](../src/lib/rules/combat/encounterPartyFacts.ts)
- [src/lib/rules/combat/enemyAI.ts](../src/lib/rules/combat/enemyAI.ts)
- [src/lib/rules/combat/enemyAbilityLimits.ts](../src/lib/rules/combat/enemyAbilityLimits.ts)
- [src/lib/rules/combat/enemyCognition.ts](../src/lib/rules/combat/enemyCognition.ts)
- [src/lib/rules/combat/enemyDeduction.ts](../src/lib/rules/combat/enemyDeduction.ts)
- [src/lib/rules/combat/enemyDeductionUpdates.ts](../src/lib/rules/combat/enemyDeductionUpdates.ts)
- [src/lib/rules/combat/gridGeometry.ts](../src/lib/rules/combat/gridGeometry.ts)
- [src/lib/rules/combat/groundContact.ts](../src/lib/rules/combat/groundContact.ts)
- [src/lib/rules/combat/initiativeOrder.ts](../src/lib/rules/combat/initiativeOrder.ts)
- [src/lib/rules/combat/jumping.ts](../src/lib/rules/combat/jumping.ts)
- [src/lib/rules/combat/legacyBoardMovement.ts](../src/lib/rules/combat/legacyBoardMovement.ts)
- [src/lib/rules/combat/movementTraversal.ts](../src/lib/rules/combat/movementTraversal.ts)
- [src/lib/rules/combat/reachability.ts](../src/lib/rules/combat/reachability.ts)
- [src/lib/rules/combat/recallAnswers.ts](../src/lib/rules/combat/recallAnswers.ts)
- [src/lib/rules/combat/recallKnowledge.ts](../src/lib/rules/combat/recallKnowledge.ts)
- [src/lib/rules/combat/recallLoreIdentity.ts](../src/lib/rules/combat/recallLoreIdentity.ts)
- [src/lib/rules/combat/recallQuestions.ts](../src/lib/rules/combat/recallQuestions.ts)
- [src/lib/rules/combat/reposition.ts](../src/lib/rules/combat/reposition.ts)
- [src/lib/rules/combat/sizeEffects.ts](../src/lib/rules/combat/sizeEffects.ts)
- [src/lib/rules/combat/skillActionContributions.ts](../src/lib/rules/combat/skillActionContributions.ts)
- [src/lib/rules/combat/spatialOccupancy.ts](../src/lib/rules/combat/spatialOccupancy.ts)
- [src/lib/rules/combat/splashTargets.ts](../src/lib/rules/combat/splashTargets.ts)
- [src/lib/rules/combat/statistics.ts](../src/lib/rules/combat/statistics.ts)
- [src/lib/rules/combat/stealthDetection.ts](../src/lib/rules/combat/stealthDetection.ts)
- [src/lib/rules/combat/trapFinderModifiers.ts](../src/lib/rules/combat/trapFinderModifiers.ts)
- [src/lib/rules/combat/visibility.ts](../src/lib/rules/combat/visibility.ts)
- [src/lib/rules/combat/waterMovement.ts](../src/lib/rules/combat/waterMovement.ts)
- [src/lib/rules/combat/weaponRange.ts](../src/lib/rules/combat/weaponRange.ts)

### core

- [src/lib/rules/core/actionResolver.ts](../src/lib/rules/core/actionResolver.ts)
- [src/lib/rules/core/automaticIntegrationGate.ts](../src/lib/rules/core/automaticIntegrationGate.ts)
- [src/lib/rules/core/beforeRollContributions.ts](../src/lib/rules/core/beforeRollContributions.ts)
- [src/lib/rules/core/contextualNumbers.ts](../src/lib/rules/core/contextualNumbers.ts)
- [src/lib/rules/core/contracts.ts](../src/lib/rules/core/contracts.ts)
- [src/lib/rules/core/definitionValidation.ts](../src/lib/rules/core/definitionValidation.ts)
- [src/lib/rules/core/delegatedChild.ts](../src/lib/rules/core/delegatedChild.ts)
- [src/lib/rules/core/effectRegistry.ts](../src/lib/rules/core/effectRegistry.ts)
- [src/lib/rules/core/events.mjs](../src/lib/rules/core/events.mjs)
- [src/lib/rules/core/exceptions.ts](../src/lib/rules/core/exceptions.ts)
- [src/lib/rules/core/lifecycleDispatch.ts](../src/lib/rules/core/lifecycleDispatch.ts)
- [src/lib/rules/core/numericAlterations.ts](../src/lib/rules/core/numericAlterations.ts)
- [src/lib/rules/core/ownedActorPreparation.ts](../src/lib/rules/core/ownedActorPreparation.ts)
- [src/lib/rules/core/ownedDerivedAlterations.ts](../src/lib/rules/core/ownedDerivedAlterations.ts)
- [src/lib/rules/core/ownedItemAlterations.ts](../src/lib/rules/core/ownedItemAlterations.ts)
- [src/lib/rules/core/ownedItemSets.ts](../src/lib/rules/core/ownedItemSets.ts)
- [src/lib/rules/core/ownedMartialProficiency.ts](../src/lib/rules/core/ownedMartialProficiency.ts)
- [src/lib/rules/core/predicates.ts](../src/lib/rules/core/predicates.ts)
- [src/lib/rules/core/primitiveCompositionCompiler.mjs](../src/lib/rules/core/primitiveCompositionCompiler.mjs)
- [src/lib/rules/core/primitiveGroupedDamageContract.mjs](../src/lib/rules/core/primitiveGroupedDamageContract.mjs)
- [src/lib/rules/core/primitiveMovementContracts.mjs](../src/lib/rules/core/primitiveMovementContracts.mjs)
- [src/lib/rules/core/primitiveNativeBinding.ts](../src/lib/rules/core/primitiveNativeBinding.ts)
- [src/lib/rules/core/primitiveOutcomeBinding.mjs](../src/lib/rules/core/primitiveOutcomeBinding.mjs)
- [src/lib/rules/core/primitiveOutcomeCandidates.mjs](../src/lib/rules/core/primitiveOutcomeCandidates.mjs)
- [src/lib/rules/core/primitiveSourceBundle.ts](../src/lib/rules/core/primitiveSourceBundle.ts)
- [src/lib/rules/core/primitiveSourceContracts.mjs](../src/lib/rules/core/primitiveSourceContracts.mjs)
- [src/lib/rules/core/primitiveSpellProgramChoice.mjs](../src/lib/rules/core/primitiveSpellProgramChoice.mjs)
- [src/lib/rules/core/resolverContracts.ts](../src/lib/rules/core/resolverContracts.ts)
- [src/lib/rules/core/reviewedDerivedRoots.ts](../src/lib/rules/core/reviewedDerivedRoots.ts)
- [src/lib/rules/core/reviewedGrantDeletions.ts](../src/lib/rules/core/reviewedGrantDeletions.ts)
- [src/lib/rules/core/reviewedGrantInventory.ts](../src/lib/rules/core/reviewedGrantInventory.ts)
- [src/lib/rules/core/reviewedGrantTransitions.ts](../src/lib/rules/core/reviewedGrantTransitions.ts)
- [src/lib/rules/core/reviewedRollProjection.ts](../src/lib/rules/core/reviewedRollProjection.ts)
- [src/lib/rules/core/reviewedSourceIdentity.ts](../src/lib/rules/core/reviewedSourceIdentity.ts)
- [src/lib/rules/core/reviewedSuppression.ts](../src/lib/rules/core/reviewedSuppression.ts)
- [src/lib/rules/core/ruleRegistry.ts](../src/lib/rules/core/ruleRegistry.ts)
- [src/lib/rules/core/runtimeOwnership.ts](../src/lib/rules/core/runtimeOwnership.ts)
- [src/lib/rules/core/runtimeRollOptions.ts](../src/lib/rules/core/runtimeRollOptions.ts)
- [src/lib/rules/core/runtimeSelectors.ts](../src/lib/rules/core/runtimeSelectors.ts)
- [src/lib/rules/core/transactionSupport.ts](../src/lib/rules/core/transactionSupport.ts)
- [src/lib/rules/core/transactions.ts](../src/lib/rules/core/transactions.ts)

### diagnostics

- [src/lib/rules/diagnostics/compendiumInventory.mjs](../src/lib/rules/diagnostics/compendiumInventory.mjs)
- [src/lib/rules/diagnostics/coverage.ts](../src/lib/rules/diagnostics/coverage.ts)
- [src/lib/rules/diagnostics/coverageFromInventory.ts](../src/lib/rules/diagnostics/coverageFromInventory.ts)
- [src/lib/rules/diagnostics/executionParity.mjs](../src/lib/rules/diagnostics/executionParity.mjs)
- [src/lib/rules/diagnostics/mechanicalConceptRegistry.ts](../src/lib/rules/diagnostics/mechanicalConceptRegistry.ts)

### effects

- [src/lib/rules/effects/afflictionTreatment.ts](../src/lib/rules/effects/afflictionTreatment.ts)
- [src/lib/rules/effects/afflictions.ts](../src/lib/rules/effects/afflictions.ts)
- [src/lib/rules/effects/breath.ts](../src/lib/rules/effects/breath.ts)
- [src/lib/rules/effects/compiledDamageDefenses.ts](../src/lib/rules/effects/compiledDamageDefenses.ts)
- [src/lib/rules/effects/compiledEffects.ts](../src/lib/rules/effects/compiledEffects.ts)
- [src/lib/rules/effects/compiledPenaltyRecovery.ts](../src/lib/rules/effects/compiledPenaltyRecovery.ts)
- [src/lib/rules/effects/compiledRecurringHealing.ts](../src/lib/rules/effects/compiledRecurringHealing.ts)
- [src/lib/rules/effects/compulsion.ts](../src/lib/rules/effects/compulsion.ts)
- [src/lib/rules/effects/conditionChecks.ts](../src/lib/rules/effects/conditionChecks.ts)
- [src/lib/rules/effects/conditionTreatment.ts](../src/lib/rules/effects/conditionTreatment.ts)
- [src/lib/rules/effects/conditions.ts](../src/lib/rules/effects/conditions.ts)
- [src/lib/rules/effects/counteract.ts](../src/lib/rules/effects/counteract.ts)
- [src/lib/rules/effects/declarativeConditions.ts](../src/lib/rules/effects/declarativeConditions.ts)
- [src/lib/rules/effects/durationBinding.ts](../src/lib/rules/effects/durationBinding.ts)
- [src/lib/rules/effects/durations.ts](../src/lib/rules/effects/durations.ts)
- [src/lib/rules/effects/effectActions.ts](../src/lib/rules/effects/effectActions.ts)
- [src/lib/rules/effects/effectComponentState.ts](../src/lib/rules/effects/effectComponentState.ts)
- [src/lib/rules/effects/effectGroups.ts](../src/lib/rules/effects/effectGroups.ts)
- [src/lib/rules/effects/elapsedBoundaries.ts](../src/lib/rules/effects/elapsedBoundaries.ts)
- [src/lib/rules/effects/elapsedRecoveryLock.ts](../src/lib/rules/effects/elapsedRecoveryLock.ts)
- [src/lib/rules/effects/firstActionCondition.ts](../src/lib/rules/effects/firstActionCondition.ts)
- [src/lib/rules/effects/immunity.ts](../src/lib/rules/effects/immunity.ts)
- [src/lib/rules/effects/incapacity.ts](../src/lib/rules/effects/incapacity.ts)
- [src/lib/rules/effects/movement.ts](../src/lib/rules/effects/movement.ts)
- [src/lib/rules/effects/persistentDamage.ts](../src/lib/rules/effects/persistentDamage.ts)
- [src/lib/rules/effects/rearmLifecycle.ts](../src/lib/rules/effects/rearmLifecycle.ts)
- [src/lib/rules/effects/recovery.ts](../src/lib/rules/effects/recovery.ts)
- [src/lib/rules/effects/reviewedDurationTranslation.ts](../src/lib/rules/effects/reviewedDurationTranslation.ts)
- [src/lib/rules/effects/sourceScopedEffects.ts](../src/lib/rules/effects/sourceScopedEffects.ts)
- [src/lib/rules/effects/stances.ts](../src/lib/rules/effects/stances.ts)
- [src/lib/rules/effects/targetOutcomeEvidence.ts](../src/lib/rules/effects/targetOutcomeEvidence.ts)
- [src/lib/rules/effects/targetOutcomes.ts](../src/lib/rules/effects/targetOutcomes.ts)
- [src/lib/rules/effects/temporaryImmunity.ts](../src/lib/rules/effects/temporaryImmunity.ts)
- [src/lib/rules/effects/vitality.ts](../src/lib/rules/effects/vitality.ts)

### exploration

- [src/lib/rules/exploration/authoredSkillActions.ts](../src/lib/rules/exploration/authoredSkillActions.ts)
- [src/lib/rules/exploration/componentHazardRoutine.ts](../src/lib/rules/exploration/componentHazardRoutine.ts)
- [src/lib/rules/exploration/craft.ts](../src/lib/rules/exploration/craft.ts)
- [src/lib/rules/exploration/earnIncome.ts](../src/lib/rules/exploration/earnIncome.ts)
- [src/lib/rules/exploration/echoHazard.ts](../src/lib/rules/exploration/echoHazard.ts)
- [src/lib/rules/exploration/frozenHazard.ts](../src/lib/rules/exploration/frozenHazard.ts)
- [src/lib/rules/exploration/hazardBasicSave.ts](../src/lib/rules/exploration/hazardBasicSave.ts)
- [src/lib/rules/exploration/hazardBoardGeometry.ts](../src/lib/rules/exploration/hazardBoardGeometry.ts)
- [src/lib/rules/exploration/hazardChecks.ts](../src/lib/rules/exploration/hazardChecks.ts)
- [src/lib/rules/exploration/hazardRoutineTransactions.ts](../src/lib/rules/exploration/hazardRoutineTransactions.ts)
- [src/lib/rules/exploration/hazardSaveEffects.ts](../src/lib/rules/exploration/hazardSaveEffects.ts)
- [src/lib/rules/exploration/hazardSettlement.ts](../src/lib/rules/exploration/hazardSettlement.ts)
- [src/lib/rules/exploration/hazardState.ts](../src/lib/rules/exploration/hazardState.ts)
- [src/lib/rules/exploration/learnSpell.ts](../src/lib/rules/exploration/learnSpell.ts)
- [src/lib/rules/exploration/medicineFeats.ts](../src/lib/rules/exploration/medicineFeats.ts)
- [src/lib/rules/exploration/movingHazard.ts](../src/lib/rules/exploration/movingHazard.ts)
- [src/lib/rules/exploration/paidHazardDispel.ts](../src/lib/rules/exploration/paidHazardDispel.ts)
- [src/lib/rules/exploration/pitHazardRoutine.ts](../src/lib/rules/exploration/pitHazardRoutine.ts)
- [src/lib/rules/exploration/pryingTools.ts](../src/lib/rules/exploration/pryingTools.ts)
- [src/lib/rules/exploration/publishedAreaDisable.ts](../src/lib/rules/exploration/publishedAreaDisable.ts)
- [src/lib/rules/exploration/publishedAreaHazard.ts](../src/lib/rules/exploration/publishedAreaHazard.ts)
- [src/lib/rules/exploration/publishedAreaHazardTransactions.ts](../src/lib/rules/exploration/publishedAreaHazardTransactions.ts)
- [src/lib/rules/exploration/repairFeats.ts](../src/lib/rules/exploration/repairFeats.ts)
- [src/lib/rules/exploration/ropeClimb.ts](../src/lib/rules/exploration/ropeClimb.ts)
- [src/lib/rules/exploration/skillActionAccess.ts](../src/lib/rules/exploration/skillActionAccess.ts)
- [src/lib/rules/exploration/skillActivityTime.ts](../src/lib/rules/exploration/skillActivityTime.ts)
- [src/lib/rules/exploration/skillOutcomeRules.ts](../src/lib/rules/exploration/skillOutcomeRules.ts)
- [src/lib/rules/exploration/skillTrainingFeats.ts](../src/lib/rules/exploration/skillTrainingFeats.ts)
- [src/lib/rules/exploration/squeeze.ts](../src/lib/rules/exploration/squeeze.ts)
- [src/lib/rules/exploration/untrainedImprovisation.ts](../src/lib/rules/exploration/untrainedImprovisation.ts)

### imports

- [src/lib/rules/imports/actionGrants.ts](../src/lib/rules/imports/actionGrants.ts)
- [src/lib/rules/imports/archetypeGrants.ts](../src/lib/rules/imports/archetypeGrants.ts)
- [src/lib/rules/imports/archetypeRecovery.ts](../src/lib/rules/imports/archetypeRecovery.ts)
- [src/lib/rules/imports/archetypeVitality.ts](../src/lib/rules/imports/archetypeVitality.ts)
- [src/lib/rules/imports/archetypeWeaponRules.ts](../src/lib/rules/imports/archetypeWeaponRules.ts)
- [src/lib/rules/imports/classChoiceAuthority.ts](../src/lib/rules/imports/classChoiceAuthority.ts)
- [src/lib/rules/imports/classGrantInventory.ts](../src/lib/rules/imports/classGrantInventory.ts)
- [src/lib/rules/imports/effectTraitScope.ts](../src/lib/rules/imports/effectTraitScope.ts)
- [src/lib/rules/imports/eidolonEquipment.ts](../src/lib/rules/imports/eidolonEquipment.ts)
- [src/lib/rules/imports/eidolonInvestmentSource.ts](../src/lib/rules/imports/eidolonInvestmentSource.ts)
- [src/lib/rules/imports/eidolonWeaponLink.ts](../src/lib/rules/imports/eidolonWeaponLink.ts)
- [src/lib/rules/imports/enemyEphemeralOffGuard.ts](../src/lib/rules/imports/enemyEphemeralOffGuard.ts)
- [src/lib/rules/imports/equipmentProvenance.ts](../src/lib/rules/imports/equipmentProvenance.ts)
- [src/lib/rules/imports/exemplarEpithet.ts](../src/lib/rules/imports/exemplarEpithet.ts)
- [src/lib/rules/imports/featSourceRecords.ts](../src/lib/rules/imports/featSourceRecords.ts)
- [src/lib/rules/imports/foundryTranslation.mjs](../src/lib/rules/imports/foundryTranslation.mjs)
- [src/lib/rules/imports/grantGraph.ts](../src/lib/rules/imports/grantGraph.ts)
- [src/lib/rules/imports/inheritedCheckEffects.ts](../src/lib/rules/imports/inheritedCheckEffects.ts)
- [src/lib/rules/imports/inheritedResistance.ts](../src/lib/rules/imports/inheritedResistance.ts)
- [src/lib/rules/imports/monsterDamageDefenses.ts](../src/lib/rules/imports/monsterDamageDefenses.ts)
- [src/lib/rules/imports/monsterSaveModifiers.ts](../src/lib/rules/imports/monsterSaveModifiers.ts)
- [src/lib/rules/imports/nativeWeaponItemBase.ts](../src/lib/rules/imports/nativeWeaponItemBase.ts)
- [src/lib/rules/imports/ownedActorValues.ts](../src/lib/rules/imports/ownedActorValues.ts)
- [src/lib/rules/imports/ownedClassArmorDefenses.ts](../src/lib/rules/imports/ownedClassArmorDefenses.ts)
- [src/lib/rules/imports/ownedDamageDefenses.ts](../src/lib/rules/imports/ownedDamageDefenses.ts)
- [src/lib/rules/imports/ownedDefenseTranslation.ts](../src/lib/rules/imports/ownedDefenseTranslation.ts)
- [src/lib/rules/imports/ownedEphemeral.ts](../src/lib/rules/imports/ownedEphemeral.ts)
- [src/lib/rules/imports/ownedGrantRuntime.ts](../src/lib/rules/imports/ownedGrantRuntime.ts)
- [src/lib/rules/imports/ownedGrantTranslation.ts](../src/lib/rules/imports/ownedGrantTranslation.ts)
- [src/lib/rules/imports/ownedRuleAdmission.ts](../src/lib/rules/imports/ownedRuleAdmission.ts)
- [src/lib/rules/imports/ownedVitalityRuntime.ts](../src/lib/rules/imports/ownedVitalityRuntime.ts)
- [src/lib/rules/imports/ownedVitalityTranslation.ts](../src/lib/rules/imports/ownedVitalityTranslation.ts)
- [src/lib/rules/imports/publishedAfflictions.ts](../src/lib/rules/imports/publishedAfflictions.ts)
- [src/lib/rules/imports/publishedKickback.ts](../src/lib/rules/imports/publishedKickback.ts)
- [src/lib/rules/imports/runtimeModifiers.ts](../src/lib/rules/imports/runtimeModifiers.ts)
- [src/lib/rules/imports/scopedClassRules.ts](../src/lib/rules/imports/scopedClassRules.ts)
- [src/lib/rules/imports/scopedModifiers.ts](../src/lib/rules/imports/scopedModifiers.ts)
- [src/lib/rules/imports/strikeDamageRiders.ts](../src/lib/rules/imports/strikeDamageRiders.ts)
- [src/lib/rules/imports/strikeFeatModifiers.ts](../src/lib/rules/imports/strikeFeatModifiers.ts)
- [src/lib/rules/imports/weaponGroupPrecision.ts](../src/lib/rules/imports/weaponGroupPrecision.ts)
- [src/lib/rules/imports/wornItemModifiers.ts](../src/lib/rules/imports/wornItemModifiers.ts)
- [src/lib/rules/imports/wornSaveModifiers.ts](../src/lib/rules/imports/wornSaveModifiers.ts)

### integration

- [src/lib/rules/integration/abilityGreenlight.ts](../src/lib/rules/integration/abilityGreenlight.ts)
- [src/lib/rules/integration/abilityResources.ts](../src/lib/rules/integration/abilityResources.ts)
- [src/lib/rules/integration/activityChild.ts](../src/lib/rules/integration/activityChild.ts)
- [src/lib/rules/integration/activityChildBinding.ts](../src/lib/rules/integration/activityChildBinding.ts)
- [src/lib/rules/integration/actorSourceInventory.ts](../src/lib/rules/integration/actorSourceInventory.ts)
- [src/lib/rules/integration/afflictionComposition.ts](../src/lib/rules/integration/afflictionComposition.ts)
- [src/lib/rules/integration/afflictionConditions.ts](../src/lib/rules/integration/afflictionConditions.ts)
- [src/lib/rules/integration/alchemistActions.ts](../src/lib/rules/integration/alchemistActions.ts)
- [src/lib/rules/integration/allyReactionStrike.ts](../src/lib/rules/integration/allyReactionStrike.ts)
- [src/lib/rules/integration/ancestryActions.ts](../src/lib/rules/integration/ancestryActions.ts)
- [src/lib/rules/integration/ancestryAuthority.ts](../src/lib/rules/integration/ancestryAuthority.ts)
- [src/lib/rules/integration/ancestryEquipmentModes.ts](../src/lib/rules/integration/ancestryEquipmentModes.ts)
- [src/lib/rules/integration/animistAttunementAuthority.ts](../src/lib/rules/integration/animistAttunementAuthority.ts)
- [src/lib/rules/integration/animistCircle.ts](../src/lib/rules/integration/animistCircle.ts)
- [src/lib/rules/integration/archetypeThrallAuthority.ts](../src/lib/rules/integration/archetypeThrallAuthority.ts)
- [src/lib/rules/integration/armedDefense.ts](../src/lib/rules/integration/armedDefense.ts)
- [src/lib/rules/integration/astralBlink.ts](../src/lib/rules/integration/astralBlink.ts)
- [src/lib/rules/integration/astralPounce.ts](../src/lib/rules/integration/astralPounce.ts)
- [src/lib/rules/integration/atomicEffectAction.ts](../src/lib/rules/integration/atomicEffectAction.ts)
- [src/lib/rules/integration/atomicSpellEffect.ts](../src/lib/rules/integration/atomicSpellEffect.ts)
- [src/lib/rules/integration/atomicSpellSave.ts](../src/lib/rules/integration/atomicSpellSave.ts)
- [src/lib/rules/integration/atomicSpellSaveRecipients.ts](../src/lib/rules/integration/atomicSpellSaveRecipients.ts)
- [src/lib/rules/integration/atomicSpellSaveRequest.ts](../src/lib/rules/integration/atomicSpellSaveRequest.ts)
- [src/lib/rules/integration/atomicSpellTargetPlan.ts](../src/lib/rules/integration/atomicSpellTargetPlan.ts)
- [src/lib/rules/integration/atomicStrike.ts](../src/lib/rules/integration/atomicStrike.ts)
- [src/lib/rules/integration/authoredEnemyHealing.ts](../src/lib/rules/integration/authoredEnemyHealing.ts)
- [src/lib/rules/integration/bardComposition.ts](../src/lib/rules/integration/bardComposition.ts)
- [src/lib/rules/integration/bardFeatures.ts](../src/lib/rules/integration/bardFeatures.ts)
- [src/lib/rules/integration/bardHymn.ts](../src/lib/rules/integration/bardHymn.ts)
- [src/lib/rules/integration/bardReactions.ts](../src/lib/rules/integration/bardReactions.ts)
- [src/lib/rules/integration/basicCombatActionIssues.ts](../src/lib/rules/integration/basicCombatActionIssues.ts)
- [src/lib/rules/integration/basicCombatActions.ts](../src/lib/rules/integration/basicCombatActions.ts)
- [src/lib/rules/integration/basicCombatContext.ts](../src/lib/rules/integration/basicCombatContext.ts)
- [src/lib/rules/integration/basicCombatRegistry.ts](../src/lib/rules/integration/basicCombatRegistry.ts)
- [src/lib/rules/integration/basicCombatResolver.ts](../src/lib/rules/integration/basicCombatResolver.ts)
- [src/lib/rules/integration/basicCombatState.ts](../src/lib/rules/integration/basicCombatState.ts)
- [src/lib/rules/integration/battleMapPresentation.ts](../src/lib/rules/integration/battleMapPresentation.ts)
- [src/lib/rules/integration/battleMedicinePlan.ts](../src/lib/rules/integration/battleMedicinePlan.ts)
- [src/lib/rules/integration/battlefieldObjects.ts](../src/lib/rules/integration/battlefieldObjects.ts)
- [src/lib/rules/integration/beastkinShape.ts](../src/lib/rules/integration/beastkinShape.ts)
- [src/lib/rules/integration/bestialRage.ts](../src/lib/rules/integration/bestialRage.ts)
- [src/lib/rules/integration/boardActionPlanning.ts](../src/lib/rules/integration/boardActionPlanning.ts)
- [src/lib/rules/integration/boardAdditionalClassActions.ts](../src/lib/rules/integration/boardAdditionalClassActions.ts)
- [src/lib/rules/integration/boardCheckActions.ts](../src/lib/rules/integration/boardCheckActions.ts)
- [src/lib/rules/integration/boardClassActions.ts](../src/lib/rules/integration/boardClassActions.ts)
- [src/lib/rules/integration/boardCompanionActions.ts](../src/lib/rules/integration/boardCompanionActions.ts)
- [src/lib/rules/integration/boardConsumableActions.ts](../src/lib/rules/integration/boardConsumableActions.ts)
- [src/lib/rules/integration/boardEffectActions.ts](../src/lib/rules/integration/boardEffectActions.ts)
- [src/lib/rules/integration/boardEffectPreview.ts](../src/lib/rules/integration/boardEffectPreview.ts)
- [src/lib/rules/integration/boardElementalBlast.ts](../src/lib/rules/integration/boardElementalBlast.ts)
- [src/lib/rules/integration/boardMovementActions.ts](../src/lib/rules/integration/boardMovementActions.ts)
- [src/lib/rules/integration/boardMovementHandler.ts](../src/lib/rules/integration/boardMovementHandler.ts)
- [src/lib/rules/integration/boardPaidAuraCheckpoint.ts](../src/lib/rules/integration/boardPaidAuraCheckpoint.ts)
- [src/lib/rules/integration/boardPlayerSaveActions.ts](../src/lib/rules/integration/boardPlayerSaveActions.ts)
- [src/lib/rules/integration/boardSecretChecks.ts](../src/lib/rules/integration/boardSecretChecks.ts)
- [src/lib/rules/integration/boardSpellEntry.ts](../src/lib/rules/integration/boardSpellEntry.ts)
- [src/lib/rules/integration/boardTurnLifecycle.ts](../src/lib/rules/integration/boardTurnLifecycle.ts)
- [src/lib/rules/integration/boardVisualState.ts](../src/lib/rules/integration/boardVisualState.ts)
- [src/lib/rules/integration/bosunCommand.ts](../src/lib/rules/integration/bosunCommand.ts)
- [src/lib/rules/integration/bosunPike.ts](../src/lib/rules/integration/bosunPike.ts)
- [src/lib/rules/integration/boundSourceRecurring.ts](../src/lib/rules/integration/boundSourceRecurring.ts)
- [src/lib/rules/integration/campaignGeneralAcquisitions.ts](../src/lib/rules/integration/campaignGeneralAcquisitions.ts)
- [src/lib/rules/integration/chaliceActions.ts](../src/lib/rules/integration/chaliceActions.ts)
- [src/lib/rules/integration/classCriticalPredicates.ts](../src/lib/rules/integration/classCriticalPredicates.ts)
- [src/lib/rules/integration/classPrimitivePorts.ts](../src/lib/rules/integration/classPrimitivePorts.ts)
- [src/lib/rules/integration/classStanceActions.ts](../src/lib/rules/integration/classStanceActions.ts)
- [src/lib/rules/integration/clericDomains.ts](../src/lib/rules/integration/clericDomains.ts)
- [src/lib/rules/integration/clockworkSoldier.ts](../src/lib/rules/integration/clockworkSoldier.ts)
- [src/lib/rules/integration/combatActionDebit.ts](../src/lib/rules/integration/combatActionDebit.ts)
- [src/lib/rules/integration/combatConditionGrants.ts](../src/lib/rules/integration/combatConditionGrants.ts)
- [src/lib/rules/integration/combatConditionModifiers.ts](../src/lib/rules/integration/combatConditionModifiers.ts)
- [src/lib/rules/integration/combatConditionProjection.ts](../src/lib/rules/integration/combatConditionProjection.ts)
- [src/lib/rules/integration/combatContextOptions.ts](../src/lib/rules/integration/combatContextOptions.ts)
- [src/lib/rules/integration/combatDamage.ts](../src/lib/rules/integration/combatDamage.ts)
- [src/lib/rules/integration/combatDamageMitigation.ts](../src/lib/rules/integration/combatDamageMitigation.ts)
- [src/lib/rules/integration/combatHealing.ts](../src/lib/rules/integration/combatHealing.ts)
- [src/lib/rules/integration/combatHide.ts](../src/lib/rules/integration/combatHide.ts)
- [src/lib/rules/integration/combatMutationReconciliation.ts](../src/lib/rules/integration/combatMutationReconciliation.ts)
- [src/lib/rules/integration/combatOwnedResources.ts](../src/lib/rules/integration/combatOwnedResources.ts)
- [src/lib/rules/integration/combatPrompt.ts](../src/lib/rules/integration/combatPrompt.ts)
- [src/lib/rules/integration/combatReactionDebit.ts](../src/lib/rules/integration/combatReactionDebit.ts)
- [src/lib/rules/integration/combatReadProjection.ts](../src/lib/rules/integration/combatReadProjection.ts)
- [src/lib/rules/integration/combatRepair.ts](../src/lib/rules/integration/combatRepair.ts)
- [src/lib/rules/integration/combatRuntimeContext.ts](../src/lib/rules/integration/combatRuntimeContext.ts)
- [src/lib/rules/integration/combatSourceImmunity.ts](../src/lib/rules/integration/combatSourceImmunity.ts)
- [src/lib/rules/integration/combatSustain.ts](../src/lib/rules/integration/combatSustain.ts)
- [src/lib/rules/integration/combatTargetingPreview.ts](../src/lib/rules/integration/combatTargetingPreview.ts)
- [src/lib/rules/integration/combatTemporaryHp.ts](../src/lib/rules/integration/combatTemporaryHp.ts)
- [src/lib/rules/integration/combatToolkits.ts](../src/lib/rules/integration/combatToolkits.ts)
- [src/lib/rules/integration/combatTurnSettlement.ts](../src/lib/rules/integration/combatTurnSettlement.ts)
- [src/lib/rules/integration/combinedCampaignAcquisitions.ts](../src/lib/rules/integration/combinedCampaignAcquisitions.ts)
- [src/lib/rules/integration/commanderBanner.ts](../src/lib/rules/integration/commanderBanner.ts)
- [src/lib/rules/integration/commanderBannerAura.ts](../src/lib/rules/integration/commanderBannerAura.ts)
- [src/lib/rules/integration/commanderTacticAuthority.ts](../src/lib/rules/integration/commanderTacticAuthority.ts)
- [src/lib/rules/integration/commanderTacticDefinitions.ts](../src/lib/rules/integration/commanderTacticDefinitions.ts)
- [src/lib/rules/integration/commanderTactics.ts](../src/lib/rules/integration/commanderTactics.ts)
- [src/lib/rules/integration/compiledPenaltyInteract.ts](../src/lib/rules/integration/compiledPenaltyInteract.ts)
- [src/lib/rules/integration/compiledRecipientEffect.ts](../src/lib/rules/integration/compiledRecipientEffect.ts)
- [src/lib/rules/integration/compiledRecurringHealing.ts](../src/lib/rules/integration/compiledRecurringHealing.ts)
- [src/lib/rules/integration/compiledRegeneration.ts](../src/lib/rules/integration/compiledRegeneration.ts)
- [src/lib/rules/integration/compiledSustainTemporaryHp.ts](../src/lib/rules/integration/compiledSustainTemporaryHp.ts)
- [src/lib/rules/integration/conditionDependencies.ts](../src/lib/rules/integration/conditionDependencies.ts)
- [src/lib/rules/integration/conditionRecoveryActions.ts](../src/lib/rules/integration/conditionRecoveryActions.ts)
- [src/lib/rules/integration/conditionRecurringHealing.ts](../src/lib/rules/integration/conditionRecurringHealing.ts)
- [src/lib/rules/integration/conditionTransitionDefinitions.ts](../src/lib/rules/integration/conditionTransitionDefinitions.ts)
- [src/lib/rules/integration/conditionTransitions.ts](../src/lib/rules/integration/conditionTransitions.ts)
- [src/lib/rules/integration/consecutiveStrideActivity.ts](../src/lib/rules/integration/consecutiveStrideActivity.ts)
- [src/lib/rules/integration/constructCompanion.ts](../src/lib/rules/integration/constructCompanion.ts)
- [src/lib/rules/integration/constructFirstAid.ts](../src/lib/rules/integration/constructFirstAid.ts)
- [src/lib/rules/integration/constructModificationChoices.ts](../src/lib/rules/integration/constructModificationChoices.ts)
- [src/lib/rules/integration/constructVitality.ts](../src/lib/rules/integration/constructVitality.ts)
- [src/lib/rules/integration/createDiversion.ts](../src/lib/rules/integration/createDiversion.ts)
- [src/lib/rules/integration/creatureImmunity.ts](../src/lib/rules/integration/creatureImmunity.ts)
- [src/lib/rules/integration/criticalSpecialization.ts](../src/lib/rules/integration/criticalSpecialization.ts)
- [src/lib/rules/integration/curriculumResources.ts](../src/lib/rules/integration/curriculumResources.ts)
- [src/lib/rules/integration/dailyOwnedResources.ts](../src/lib/rules/integration/dailyOwnedResources.ts)
- [src/lib/rules/integration/damageReactionEligibility.ts](../src/lib/rules/integration/damageReactionEligibility.ts)
- [src/lib/rules/integration/damageReactionGreenlight.ts](../src/lib/rules/integration/damageReactionGreenlight.ts)
- [src/lib/rules/integration/damageRedirection.ts](../src/lib/rules/integration/damageRedirection.ts)
- [src/lib/rules/integration/deadweightMutagenProfiles.ts](../src/lib/rules/integration/deadweightMutagenProfiles.ts)
- [src/lib/rules/integration/deadweightMutagenRules.ts](../src/lib/rules/integration/deadweightMutagenRules.ts)
- [src/lib/rules/integration/dedicationCombatEffects.ts](../src/lib/rules/integration/dedicationCombatEffects.ts)
- [src/lib/rules/integration/delegatedTacticMovement.ts](../src/lib/rules/integration/delegatedTacticMovement.ts)
- [src/lib/rules/integration/dockhandActionGreenlight.ts](../src/lib/rules/integration/dockhandActionGreenlight.ts)
- [src/lib/rules/integration/dockhandBottle.ts](../src/lib/rules/integration/dockhandBottle.ts)
- [src/lib/rules/integration/dockhandHeftCrate.ts](../src/lib/rules/integration/dockhandHeftCrate.ts)
- [src/lib/rules/integration/dockhandSwig.ts](../src/lib/rules/integration/dockhandSwig.ts)
- [src/lib/rules/integration/dragonbloodBreath.ts](../src/lib/rules/integration/dragonbloodBreath.ts)
- [src/lib/rules/integration/dyingState.ts](../src/lib/rules/integration/dyingState.ts)
- [src/lib/rules/integration/elapsedConditions.ts](../src/lib/rules/integration/elapsedConditions.ts)
- [src/lib/rules/integration/encounterCheckpoint.ts](../src/lib/rules/integration/encounterCheckpoint.ts)
- [src/lib/rules/integration/encounterCheckpointIdentity.ts](../src/lib/rules/integration/encounterCheckpointIdentity.ts)
- [src/lib/rules/integration/encounterCheckpointState.ts](../src/lib/rules/integration/encounterCheckpointState.ts)
- [src/lib/rules/integration/encounterSettlement.ts](../src/lib/rules/integration/encounterSettlement.ts)
- [src/lib/rules/integration/encounterStartReplay.ts](../src/lib/rules/integration/encounterStartReplay.ts)
- [src/lib/rules/integration/encounterTime.ts](../src/lib/rules/integration/encounterTime.ts)
- [src/lib/rules/integration/enemyDecisionRequest.ts](../src/lib/rules/integration/enemyDecisionRequest.ts)
- [src/lib/rules/integration/enemyEquipmentRecovery.ts](../src/lib/rules/integration/enemyEquipmentRecovery.ts)
- [src/lib/rules/integration/enemyEscape.ts](../src/lib/rules/integration/enemyEscape.ts)
- [src/lib/rules/integration/enemyEscapeActivity.ts](../src/lib/rules/integration/enemyEscapeActivity.ts)
- [src/lib/rules/integration/enemyGreenlight.ts](../src/lib/rules/integration/enemyGreenlight.ts)
- [src/lib/rules/integration/enemyModifierActivity.ts](../src/lib/rules/integration/enemyModifierActivity.ts)
- [src/lib/rules/integration/enemyPhysicalPickup.ts](../src/lib/rules/integration/enemyPhysicalPickup.ts)
- [src/lib/rules/integration/enemyRetch.ts](../src/lib/rules/integration/enemyRetch.ts)
- [src/lib/rules/integration/energyMutagenProfiles.ts](../src/lib/rules/integration/energyMutagenProfiles.ts)
- [src/lib/rules/integration/energyMutagenRules.ts](../src/lib/rules/integration/energyMutagenRules.ts)
- [src/lib/rules/integration/environmentalRestraint.ts](../src/lib/rules/integration/environmentalRestraint.ts)
- [src/lib/rules/integration/environmentalRoutineCompilation.ts](../src/lib/rules/integration/environmentalRoutineCompilation.ts)
- [src/lib/rules/integration/environmentalSaveBinding.ts](../src/lib/rules/integration/environmentalSaveBinding.ts)
- [src/lib/rules/integration/environmentalSaveCompilation.ts](../src/lib/rules/integration/environmentalSaveCompilation.ts)
- [src/lib/rules/integration/environmentalStrike.ts](../src/lib/rules/integration/environmentalStrike.ts)
- [src/lib/rules/integration/environmentalSuspension.ts](../src/lib/rules/integration/environmentalSuspension.ts)
- [src/lib/rules/integration/ephemeralModifiers.ts](../src/lib/rules/integration/ephemeralModifiers.ts)
- [src/lib/rules/integration/equipmentActionPlan.ts](../src/lib/rules/integration/equipmentActionPlan.ts)
- [src/lib/rules/integration/equipmentActions.ts](../src/lib/rules/integration/equipmentActions.ts)
- [src/lib/rules/integration/equipmentModeDefinitions.ts](../src/lib/rules/integration/equipmentModeDefinitions.ts)
- [src/lib/rules/integration/equipmentModeEffects.ts](../src/lib/rules/integration/equipmentModeEffects.ts)
- [src/lib/rules/integration/equipmentModeState.ts](../src/lib/rules/integration/equipmentModeState.ts)
- [src/lib/rules/integration/exemplarCrash.ts](../src/lib/rules/integration/exemplarCrash.ts)
- [src/lib/rules/integration/exemplarSpark.ts](../src/lib/rules/integration/exemplarSpark.ts)
- [src/lib/rules/integration/feintAttackEffects.ts](../src/lib/rules/integration/feintAttackEffects.ts)
- [src/lib/rules/integration/fighterStances.ts](../src/lib/rules/integration/fighterStances.ts)
- [src/lib/rules/integration/fontChoice.ts](../src/lib/rules/integration/fontChoice.ts)
- [src/lib/rules/integration/forcedTerrainContacts.ts](../src/lib/rules/integration/forcedTerrainContacts.ts)
- [src/lib/rules/integration/groundMovement.ts](../src/lib/rules/integration/groundMovement.ts)
- [src/lib/rules/integration/groupedEffectSources.ts](../src/lib/rules/integration/groupedEffectSources.ts)
- [src/lib/rules/integration/guardWeapons.ts](../src/lib/rules/integration/guardWeapons.ts)
- [src/lib/rules/integration/guardianActions.ts](../src/lib/rules/integration/guardianActions.ts)
- [src/lib/rules/integration/guardianIntercept.ts](../src/lib/rules/integration/guardianIntercept.ts)
- [src/lib/rules/integration/guardianReactionTime.ts](../src/lib/rules/integration/guardianReactionTime.ts)
- [src/lib/rules/integration/guardianTaunt.ts](../src/lib/rules/integration/guardianTaunt.ts)
- [src/lib/rules/integration/guardianTauntAction.ts](../src/lib/rules/integration/guardianTauntAction.ts)
- [src/lib/rules/integration/guardianVitality.ts](../src/lib/rules/integration/guardianVitality.ts)
- [src/lib/rules/integration/gunslingerClearPath.ts](../src/lib/rules/integration/gunslingerClearPath.ts)
- [src/lib/rules/integration/gunslingerInitiativeDeeds.ts](../src/lib/rules/integration/gunslingerInitiativeDeeds.ts)
- [src/lib/rules/integration/gunslingerOpeningMove.ts](../src/lib/rules/integration/gunslingerOpeningMove.ts)
- [src/lib/rules/integration/gunslingerReloadDemoralize.ts](../src/lib/rules/integration/gunslingerReloadDemoralize.ts)
- [src/lib/rules/integration/gunslingerThoughtfulReload.ts](../src/lib/rules/integration/gunslingerThoughtfulReload.ts)
- [src/lib/rules/integration/healingConsumableAdmission.ts](../src/lib/rules/integration/healingConsumableAdmission.ts)
- [src/lib/rules/integration/heldDamageDefinitions.ts](../src/lib/rules/integration/heldDamageDefinitions.ts)
- [src/lib/rules/integration/heldDamageGreenlight.ts](../src/lib/rules/integration/heldDamageGreenlight.ts)
- [src/lib/rules/integration/hostileConditionExpiry.ts](../src/lib/rules/integration/hostileConditionExpiry.ts)
- [src/lib/rules/integration/illumination.ts](../src/lib/rules/integration/illumination.ts)
- [src/lib/rules/integration/implementActivitySwap.ts](../src/lib/rules/integration/implementActivitySwap.ts)
- [src/lib/rules/integration/implementAdept.ts](../src/lib/rules/integration/implementAdept.ts)
- [src/lib/rules/integration/impreciseGroundSense.ts](../src/lib/rules/integration/impreciseGroundSense.ts)
- [src/lib/rules/integration/impreciseWaterSense.ts](../src/lib/rules/integration/impreciseWaterSense.ts)
- [src/lib/rules/integration/inventorArmorInnovation.ts](../src/lib/rules/integration/inventorArmorInnovation.ts)
- [src/lib/rules/integration/inventorExplode.ts](../src/lib/rules/integration/inventorExplode.ts)
- [src/lib/rules/integration/inventorInnovation.ts](../src/lib/rules/integration/inventorInnovation.ts)
- [src/lib/rules/integration/inventorOffensiveBoost.ts](../src/lib/rules/integration/inventorOffensiveBoost.ts)
- [src/lib/rules/integration/inventorOverdrive.ts](../src/lib/rules/integration/inventorOverdrive.ts)
- [src/lib/rules/integration/inventorOverdriveAction.ts](../src/lib/rules/integration/inventorOverdriveAction.ts)
- [src/lib/rules/integration/inventorOverdriveState.ts](../src/lib/rules/integration/inventorOverdriveState.ts)
- [src/lib/rules/integration/inventorUnstable.ts](../src/lib/rules/integration/inventorUnstable.ts)
- [src/lib/rules/integration/keenEyes.ts](../src/lib/rules/integration/keenEyes.ts)
- [src/lib/rules/integration/keenEyesGreenlight.ts](../src/lib/rules/integration/keenEyesGreenlight.ts)
- [src/lib/rules/integration/kineticistJunctions.ts](../src/lib/rules/integration/kineticistJunctions.ts)
- [src/lib/rules/integration/krooth.ts](../src/lib/rules/integration/krooth.ts)
- [src/lib/rules/integration/legacyAdapter.ts](../src/lib/rules/integration/legacyAdapter.ts)
- [src/lib/rules/integration/legacyReactiveStrike.ts](../src/lib/rules/integration/legacyReactiveStrike.ts)
- [src/lib/rules/integration/lightCounteract.ts](../src/lib/rules/integration/lightCounteract.ts)
- [src/lib/rules/integration/lightningSwapEquipment.ts](../src/lib/rules/integration/lightningSwapEquipment.ts)
- [src/lib/rules/integration/limitedActionGreenlight.ts](../src/lib/rules/integration/limitedActionGreenlight.ts)
- [src/lib/rules/integration/liveCompiledEffects.ts](../src/lib/rules/integration/liveCompiledEffects.ts)
- [src/lib/rules/integration/liveEffectInventory.ts](../src/lib/rules/integration/liveEffectInventory.ts)
- [src/lib/rules/integration/lowLevelMonsterPassives.ts](../src/lib/rules/integration/lowLevelMonsterPassives.ts)
- [src/lib/rules/integration/magicShieldBlock.ts](../src/lib/rules/integration/magicShieldBlock.ts)
- [src/lib/rules/integration/maneuverGreenlight.ts](../src/lib/rules/integration/maneuverGreenlight.ts)
- [src/lib/rules/integration/manipulateReactionDriver.ts](../src/lib/rules/integration/manipulateReactionDriver.ts)
- [src/lib/rules/integration/manipulateSequence.ts](../src/lib/rules/integration/manipulateSequence.ts)
- [src/lib/rules/integration/manipulateSequenceDefinitions.ts](../src/lib/rules/integration/manipulateSequenceDefinitions.ts)
- [src/lib/rules/integration/mapHazardKnowledge.ts](../src/lib/rules/integration/mapHazardKnowledge.ts)
- [src/lib/rules/integration/mapOverlayGeometry.ts](../src/lib/rules/integration/mapOverlayGeometry.ts)
- [src/lib/rules/integration/medicActions.ts](../src/lib/rules/integration/medicActions.ts)
- [src/lib/rules/integration/meleeReach.ts](../src/lib/rules/integration/meleeReach.ts)
- [src/lib/rules/integration/minionCommand.ts](../src/lib/rules/integration/minionCommand.ts)
- [src/lib/rules/integration/monsterConstrict.ts](../src/lib/rules/integration/monsterConstrict.ts)
- [src/lib/rules/integration/monsterDamageHistory.ts](../src/lib/rules/integration/monsterDamageHistory.ts)
- [src/lib/rules/integration/monsterGrab.ts](../src/lib/rules/integration/monsterGrab.ts)
- [src/lib/rules/integration/monsterHunter.ts](../src/lib/rules/integration/monsterHunter.ts)
- [src/lib/rules/integration/monsterSpellTargeting.ts](../src/lib/rules/integration/monsterSpellTargeting.ts)
- [src/lib/rules/integration/monsterTerrain.ts](../src/lib/rules/integration/monsterTerrain.ts)
- [src/lib/rules/integration/morayJaws.ts](../src/lib/rules/integration/morayJaws.ts)
- [src/lib/rules/integration/moveThenAction.ts](../src/lib/rules/integration/moveThenAction.ts)
- [src/lib/rules/integration/movementEntryConsequences.ts](../src/lib/rules/integration/movementEntryConsequences.ts)
- [src/lib/rules/integration/movementPresentation.ts](../src/lib/rules/integration/movementPresentation.ts)
- [src/lib/rules/integration/movementWindows.ts](../src/lib/rules/integration/movementWindows.ts)
- [src/lib/rules/integration/mutagenWeapons.ts](../src/lib/rules/integration/mutagenWeapons.ts)
- [src/lib/rules/integration/nativeAuthoredDamageFeat.ts](../src/lib/rules/integration/nativeAuthoredDamageFeat.ts)
- [src/lib/rules/integration/nativeAuthoredDamageItem.ts](../src/lib/rules/integration/nativeAuthoredDamageItem.ts)
- [src/lib/rules/integration/nativeBattleMedicine.ts](../src/lib/rules/integration/nativeBattleMedicine.ts)
- [src/lib/rules/integration/nativeBomb.ts](../src/lib/rules/integration/nativeBomb.ts)
- [src/lib/rules/integration/nativeConditionTreatment.ts](../src/lib/rules/integration/nativeConditionTreatment.ts)
- [src/lib/rules/integration/nativeDamageRequest.ts](../src/lib/rules/integration/nativeDamageRequest.ts)
- [src/lib/rules/integration/nativeDamageWindows.ts](../src/lib/rules/integration/nativeDamageWindows.ts)
- [src/lib/rules/integration/nativeElementalBlast.ts](../src/lib/rules/integration/nativeElementalBlast.ts)
- [src/lib/rules/integration/nativeFirstAid.ts](../src/lib/rules/integration/nativeFirstAid.ts)
- [src/lib/rules/integration/nativeHealingConsumable.ts](../src/lib/rules/integration/nativeHealingConsumable.ts)
- [src/lib/rules/integration/nativeHpCost.ts](../src/lib/rules/integration/nativeHpCost.ts)
- [src/lib/rules/integration/nativePlannedAttack.ts](../src/lib/rules/integration/nativePlannedAttack.ts)
- [src/lib/rules/integration/nativePoisonTreatment.ts](../src/lib/rules/integration/nativePoisonTreatment.ts)
- [src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts](../src/lib/rules/integration/nativePrimitiveArmedCheckBonus.ts)
- [src/lib/rules/integration/nativePrimitiveCondition.ts](../src/lib/rules/integration/nativePrimitiveCondition.ts)
- [src/lib/rules/integration/nativePrimitiveDamage.ts](../src/lib/rules/integration/nativePrimitiveDamage.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalHold.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalSave.ts)
- [src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts](../src/lib/rules/integration/nativePrimitiveEnvironmentalStrike.ts)
- [src/lib/rules/integration/nativePrimitiveForcedMovement.ts](../src/lib/rules/integration/nativePrimitiveForcedMovement.ts)
- [src/lib/rules/integration/nativePrimitiveHealing.ts](../src/lib/rules/integration/nativePrimitiveHealing.ts)
- [src/lib/rules/integration/nativePrimitiveIllumination.ts](../src/lib/rules/integration/nativePrimitiveIllumination.ts)
- [src/lib/rules/integration/nativePrimitiveLightCounteract.ts](../src/lib/rules/integration/nativePrimitiveLightCounteract.ts)
- [src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts](../src/lib/rules/integration/nativePrimitiveNextAttackFortune.ts)
- [src/lib/rules/integration/nativePrimitivePredicate.ts](../src/lib/rules/integration/nativePrimitivePredicate.ts)
- [src/lib/rules/integration/nativePrimitiveRecurringHealing.ts](../src/lib/rules/integration/nativePrimitiveRecurringHealing.ts)
- [src/lib/rules/integration/nativePrimitiveSave.ts](../src/lib/rules/integration/nativePrimitiveSave.ts)
- [src/lib/rules/integration/nativePrimitiveSharedRoll.ts](../src/lib/rules/integration/nativePrimitiveSharedRoll.ts)
- [src/lib/rules/integration/nativePrimitiveSpellAttack.ts](../src/lib/rules/integration/nativePrimitiveSpellAttack.ts)
- [src/lib/rules/integration/nativePrimitiveStabilize.ts](../src/lib/rules/integration/nativePrimitiveStabilize.ts)
- [src/lib/rules/integration/nativePrimitiveTemporaryHp.ts](../src/lib/rules/integration/nativePrimitiveTemporaryHp.ts)
- [src/lib/rules/integration/nativePrimitiveTerrain.ts](../src/lib/rules/integration/nativePrimitiveTerrain.ts)
- [src/lib/rules/integration/nativePrimitiveTimedDefense.ts](../src/lib/rules/integration/nativePrimitiveTimedDefense.ts)
- [src/lib/rules/integration/nativePrimitiveTimedModifier.ts](../src/lib/rules/integration/nativePrimitiveTimedModifier.ts)
- [src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts](../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade.ts)
- [src/lib/rules/integration/nativeRegenerationAuthority.ts](../src/lib/rules/integration/nativeRegenerationAuthority.ts)
- [src/lib/rules/integration/nativeResuscitate.ts](../src/lib/rules/integration/nativeResuscitate.ts)
- [src/lib/rules/integration/nativeSaveResponses.ts](../src/lib/rules/integration/nativeSaveResponses.ts)
- [src/lib/rules/integration/nativeStatisticBaseline.ts](../src/lib/rules/integration/nativeStatisticBaseline.ts)
- [src/lib/rules/integration/nativeTurnBoundary.ts](../src/lib/rules/integration/nativeTurnBoundary.ts)
- [src/lib/rules/integration/npcAttackStock.ts](../src/lib/rules/integration/npcAttackStock.ts)
- [src/lib/rules/integration/npcCombatInventory.ts](../src/lib/rules/integration/npcCombatInventory.ts)
- [src/lib/rules/integration/objectStrike.ts](../src/lib/rules/integration/objectStrike.ts)
- [src/lib/rules/integration/oracleActions.ts](../src/lib/rules/integration/oracleActions.ts)
- [src/lib/rules/integration/ordinaryAthleticsActions.ts](../src/lib/rules/integration/ordinaryAthleticsActions.ts)
- [src/lib/rules/integration/ownedDoseActivity.ts](../src/lib/rules/integration/ownedDoseActivity.ts)
- [src/lib/rules/integration/ownedEncounterEntities.ts](../src/lib/rules/integration/ownedEncounterEntities.ts)
- [src/lib/rules/integration/ownedSpecialResources.ts](../src/lib/rules/integration/ownedSpecialResources.ts)
- [src/lib/rules/integration/packAnimalSeek.ts](../src/lib/rules/integration/packAnimalSeek.ts)
- [src/lib/rules/integration/packAnimals.ts](../src/lib/rules/integration/packAnimals.ts)
- [src/lib/rules/integration/paidAuraGreenlight.ts](../src/lib/rules/integration/paidAuraGreenlight.ts)
- [src/lib/rules/integration/pairedActivities.ts](../src/lib/rules/integration/pairedActivities.ts)
- [src/lib/rules/integration/pairedActivityRecharge.ts](../src/lib/rules/integration/pairedActivityRecharge.ts)
- [src/lib/rules/integration/pairedHandOwnership.ts](../src/lib/rules/integration/pairedHandOwnership.ts)
- [src/lib/rules/integration/partyActionGreenlight.ts](../src/lib/rules/integration/partyActionGreenlight.ts)
- [src/lib/rules/integration/partyArmorGreenlight.ts](../src/lib/rules/integration/partyArmorGreenlight.ts)
- [src/lib/rules/integration/partyCastReactionGreenlight.ts](../src/lib/rules/integration/partyCastReactionGreenlight.ts)
- [src/lib/rules/integration/partyConsumableDraw.ts](../src/lib/rules/integration/partyConsumableDraw.ts)
- [src/lib/rules/integration/partyConsumableGreenlight.ts](../src/lib/rules/integration/partyConsumableGreenlight.ts)
- [src/lib/rules/integration/partyDefenseGreenlight.ts](../src/lib/rules/integration/partyDefenseGreenlight.ts)
- [src/lib/rules/integration/partyItemActivationGreenlight.ts](../src/lib/rules/integration/partyItemActivationGreenlight.ts)
- [src/lib/rules/integration/partyMedicineGreenlight.ts](../src/lib/rules/integration/partyMedicineGreenlight.ts)
- [src/lib/rules/integration/partyMovementReactionGreenlight.ts](../src/lib/rules/integration/partyMovementReactionGreenlight.ts)
- [src/lib/rules/integration/partyObjectItemGreenlight.ts](../src/lib/rules/integration/partyObjectItemGreenlight.ts)
- [src/lib/rules/integration/partyPairedGreenlight.ts](../src/lib/rules/integration/partyPairedGreenlight.ts)
- [src/lib/rules/integration/partyPassiveFeatGreenlight.ts](../src/lib/rules/integration/partyPassiveFeatGreenlight.ts)
- [src/lib/rules/integration/partyTorchGreenlight.ts](../src/lib/rules/integration/partyTorchGreenlight.ts)
- [src/lib/rules/integration/partyWeaponGreenlight.ts](../src/lib/rules/integration/partyWeaponGreenlight.ts)
- [src/lib/rules/integration/partyWeaponGripGreenlight.ts](../src/lib/rules/integration/partyWeaponGripGreenlight.ts)
- [src/lib/rules/integration/partyWeaponReloadGreenlight.ts](../src/lib/rules/integration/partyWeaponReloadGreenlight.ts)
- [src/lib/rules/integration/passiveVitalityGreenlight.ts](../src/lib/rules/integration/passiveVitalityGreenlight.ts)
- [src/lib/rules/integration/persistedFeatSources.ts](../src/lib/rules/integration/persistedFeatSources.ts)
- [src/lib/rules/integration/persistentDamage.ts](../src/lib/rules/integration/persistentDamage.ts)
- [src/lib/rules/integration/persistentPrimitiveApplication.ts](../src/lib/rules/integration/persistentPrimitiveApplication.ts)
- [src/lib/rules/integration/physicalGroundInventory.ts](../src/lib/rules/integration/physicalGroundInventory.ts)
- [src/lib/rules/integration/physicalWeaponModes.ts](../src/lib/rules/integration/physicalWeaponModes.ts)
- [src/lib/rules/integration/playerSaveAbilities.ts](../src/lib/rules/integration/playerSaveAbilities.ts)
- [src/lib/rules/integration/portableScopedEffects.ts](../src/lib/rules/integration/portableScopedEffects.ts)
- [src/lib/rules/integration/postResolutionEvents.ts](../src/lib/rules/integration/postResolutionEvents.ts)
- [src/lib/rules/integration/preparedAid.ts](../src/lib/rules/integration/preparedAid.ts)
- [src/lib/rules/integration/primitiveSpellBinding.ts](../src/lib/rules/integration/primitiveSpellBinding.ts)
- [src/lib/rules/integration/primitiveSpellProfile.ts](../src/lib/rules/integration/primitiveSpellProfile.ts)
- [src/lib/rules/integration/psychicActions.ts](../src/lib/rules/integration/psychicActions.ts)
- [src/lib/rules/integration/psychicDefenses.ts](../src/lib/rules/integration/psychicDefenses.ts)
- [src/lib/rules/integration/psychicFeats.ts](../src/lib/rules/integration/psychicFeats.ts)
- [src/lib/rules/integration/psychicPsyche.ts](../src/lib/rules/integration/psychicPsyche.ts)
- [src/lib/rules/integration/publishedAreaMovement.ts](../src/lib/rules/integration/publishedAreaMovement.ts)
- [src/lib/rules/integration/publishedCriticalRecharge.ts](../src/lib/rules/integration/publishedCriticalRecharge.ts)
- [src/lib/rules/integration/publishedEnemySaveSpells.ts](../src/lib/rules/integration/publishedEnemySaveSpells.ts)
- [src/lib/rules/integration/publishedEnvironmentalStrike.ts](../src/lib/rules/integration/publishedEnvironmentalStrike.ts)
- [src/lib/rules/integration/publishedManeuverSources.ts](../src/lib/rules/integration/publishedManeuverSources.ts)
- [src/lib/rules/integration/publishedMonsterSaveAbilities.ts](../src/lib/rules/integration/publishedMonsterSaveAbilities.ts)
- [src/lib/rules/integration/publishedNooseComposition.ts](../src/lib/rules/integration/publishedNooseComposition.ts)
- [src/lib/rules/integration/publishedNooseReaction.ts](../src/lib/rules/integration/publishedNooseReaction.ts)
- [src/lib/rules/integration/publishedPenaltySave.ts](../src/lib/rules/integration/publishedPenaltySave.ts)
- [src/lib/rules/integration/publishedReloadStock.ts](../src/lib/rules/integration/publishedReloadStock.ts)
- [src/lib/rules/integration/publishedRestraintObject.ts](../src/lib/rules/integration/publishedRestraintObject.ts)
- [src/lib/rules/integration/publishedScamper.ts](../src/lib/rules/integration/publishedScamper.ts)
- [src/lib/rules/integration/publishedScuttle.ts](../src/lib/rules/integration/publishedScuttle.ts)
- [src/lib/rules/integration/publishedSenseSource.ts](../src/lib/rules/integration/publishedSenseSource.ts)
- [src/lib/rules/integration/publishedSimpleHazardCompilation.ts](../src/lib/rules/integration/publishedSimpleHazardCompilation.ts)
- [src/lib/rules/integration/publishedSlopeHazardComposition.ts](../src/lib/rules/integration/publishedSlopeHazardComposition.ts)
- [src/lib/rules/integration/publishedStrikeSeries.ts](../src/lib/rules/integration/publishedStrikeSeries.ts)
- [src/lib/rules/integration/quickDraw.ts](../src/lib/rules/integration/quickDraw.ts)
- [src/lib/rules/integration/radialStrikeFollowup.ts](../src/lib/rules/integration/radialStrikeFollowup.ts)
- [src/lib/rules/integration/rangedStrikeTrigger.ts](../src/lib/rules/integration/rangedStrikeTrigger.ts)
- [src/lib/rules/integration/rangerTerrain.ts](../src/lib/rules/integration/rangerTerrain.ts)
- [src/lib/rules/integration/recipientEffectComposition.ts](../src/lib/rules/integration/recipientEffectComposition.ts)
- [src/lib/rules/integration/recipientEffectPlan.mjs](../src/lib/rules/integration/recipientEffectPlan.mjs)
- [src/lib/rules/integration/recoveryActions.ts](../src/lib/rules/integration/recoveryActions.ts)
- [src/lib/rules/integration/regeneration.ts](../src/lib/rules/integration/regeneration.ts)
- [src/lib/rules/integration/regenerationCheckpointReplay.ts](../src/lib/rules/integration/regenerationCheckpointReplay.ts)
- [src/lib/rules/integration/regenerationReceiptClock.ts](../src/lib/rules/integration/regenerationReceiptClock.ts)
- [src/lib/rules/integration/reloadingStrike.ts](../src/lib/rules/integration/reloadingStrike.ts)
- [src/lib/rules/integration/restrictedSpellAuthority.ts](../src/lib/rules/integration/restrictedSpellAuthority.ts)
- [src/lib/rules/integration/restrictedSpellJournal.ts](../src/lib/rules/integration/restrictedSpellJournal.ts)
- [src/lib/rules/integration/restrictedSpellSelection.ts](../src/lib/rules/integration/restrictedSpellSelection.ts)
- [src/lib/rules/integration/restrictedSpellSession.ts](../src/lib/rules/integration/restrictedSpellSession.ts)
- [src/lib/rules/integration/reviewedAfflictionCheckpoint.ts](../src/lib/rules/integration/reviewedAfflictionCheckpoint.ts)
- [src/lib/rules/integration/reviewedAfflictionExposure.ts](../src/lib/rules/integration/reviewedAfflictionExposure.ts)
- [src/lib/rules/integration/reviewedAfflictionStages.ts](../src/lib/rules/integration/reviewedAfflictionStages.ts)
- [src/lib/rules/integration/reviewedAfflictionTransactions.ts](../src/lib/rules/integration/reviewedAfflictionTransactions.ts)
- [src/lib/rules/integration/reviewedAuraBoundary.ts](../src/lib/rules/integration/reviewedAuraBoundary.ts)
- [src/lib/rules/integration/reviewedAuraCast.ts](../src/lib/rules/integration/reviewedAuraCast.ts)
- [src/lib/rules/integration/reviewedAuraCounteract.ts](../src/lib/rules/integration/reviewedAuraCounteract.ts)
- [src/lib/rules/integration/reviewedAuraEffects.ts](../src/lib/rules/integration/reviewedAuraEffects.ts)
- [src/lib/rules/integration/reviewedAuraMembership.ts](../src/lib/rules/integration/reviewedAuraMembership.ts)
- [src/lib/rules/integration/reviewedAuraTransactions.ts](../src/lib/rules/integration/reviewedAuraTransactions.ts)
- [src/lib/rules/integration/reviewedBlessSource.ts](../src/lib/rules/integration/reviewedBlessSource.ts)
- [src/lib/rules/integration/reviewedBoundaryComposition.ts](../src/lib/rules/integration/reviewedBoundaryComposition.ts)
- [src/lib/rules/integration/reviewedCatalogChoices.ts](../src/lib/rules/integration/reviewedCatalogChoices.ts)
- [src/lib/rules/integration/reviewedChoiceSelections.ts](../src/lib/rules/integration/reviewedChoiceSelections.ts)
- [src/lib/rules/integration/reviewedConditionalEffects.ts](../src/lib/rules/integration/reviewedConditionalEffects.ts)
- [src/lib/rules/integration/reviewedCostExceptions.ts](../src/lib/rules/integration/reviewedCostExceptions.ts)
- [src/lib/rules/integration/reviewedDerivedSpeed.ts](../src/lib/rules/integration/reviewedDerivedSpeed.ts)
- [src/lib/rules/integration/reviewedDirectSaveRanks.ts](../src/lib/rules/integration/reviewedDirectSaveRanks.ts)
- [src/lib/rules/integration/reviewedEventBinding.ts](../src/lib/rules/integration/reviewedEventBinding.ts)
- [src/lib/rules/integration/reviewedFeatGrants.ts](../src/lib/rules/integration/reviewedFeatGrants.ts)
- [src/lib/rules/integration/reviewedFeatSuppression.ts](../src/lib/rules/integration/reviewedFeatSuppression.ts)
- [src/lib/rules/integration/reviewedFollowUpSettlement.ts](../src/lib/rules/integration/reviewedFollowUpSettlement.ts)
- [src/lib/rules/integration/reviewedGeneralAcquisition.ts](../src/lib/rules/integration/reviewedGeneralAcquisition.ts)
- [src/lib/rules/integration/reviewedGeneralPilotRegistry.ts](../src/lib/rules/integration/reviewedGeneralPilotRegistry.ts)
- [src/lib/rules/integration/reviewedGrantManifest.ts](../src/lib/rules/integration/reviewedGrantManifest.ts)
- [src/lib/rules/integration/reviewedInitiativeReplacement.ts](../src/lib/rules/integration/reviewedInitiativeReplacement.ts)
- [src/lib/rules/integration/reviewedIntrinsicAuras.ts](../src/lib/rules/integration/reviewedIntrinsicAuras.ts)
- [src/lib/rules/integration/reviewedIntrinsicGrants.ts](../src/lib/rules/integration/reviewedIntrinsicGrants.ts)
- [src/lib/rules/integration/reviewedLifecycleEffects.ts](../src/lib/rules/integration/reviewedLifecycleEffects.ts)
- [src/lib/rules/integration/reviewedLiveEffectApplications.ts](../src/lib/rules/integration/reviewedLiveEffectApplications.ts)
- [src/lib/rules/integration/reviewedMutagenLifecycle.ts](../src/lib/rules/integration/reviewedMutagenLifecycle.ts)
- [src/lib/rules/integration/reviewedOptionalDecision.ts](../src/lib/rules/integration/reviewedOptionalDecision.ts)
- [src/lib/rules/integration/reviewedOwnedChoiceManifest.ts](../src/lib/rules/integration/reviewedOwnedChoiceManifest.ts)
- [src/lib/rules/integration/reviewedOwnedWeaponChoices.ts](../src/lib/rules/integration/reviewedOwnedWeaponChoices.ts)
- [src/lib/rules/integration/reviewedPaidAuraCheckpoint.ts](../src/lib/rules/integration/reviewedPaidAuraCheckpoint.ts)
- [src/lib/rules/integration/reviewedPeriodUse.ts](../src/lib/rules/integration/reviewedPeriodUse.ts)
- [src/lib/rules/integration/reviewedPilotCharacter.ts](../src/lib/rules/integration/reviewedPilotCharacter.ts)
- [src/lib/rules/integration/reviewedPrimitiveSaveProfile.ts](../src/lib/rules/integration/reviewedPrimitiveSaveProfile.ts)
- [src/lib/rules/integration/reviewedPrimitiveValues.ts](../src/lib/rules/integration/reviewedPrimitiveValues.ts)
- [src/lib/rules/integration/reviewedProgressionGrants.ts](../src/lib/rules/integration/reviewedProgressionGrants.ts)
- [src/lib/rules/integration/reviewedRecurringPrimitive.ts](../src/lib/rules/integration/reviewedRecurringPrimitive.ts)
- [src/lib/rules/integration/reviewedRestrictedSpellAcquisition.ts](../src/lib/rules/integration/reviewedRestrictedSpellAcquisition.ts)
- [src/lib/rules/integration/reviewedRetryClauseAdmission.ts](../src/lib/rules/integration/reviewedRetryClauseAdmission.ts)
- [src/lib/rules/integration/reviewedSaveAbility.ts](../src/lib/rules/integration/reviewedSaveAbility.ts)
- [src/lib/rules/integration/reviewedSaveAbilityDefinition.ts](../src/lib/rules/integration/reviewedSaveAbilityDefinition.ts)
- [src/lib/rules/integration/reviewedSaveRetry.ts](../src/lib/rules/integration/reviewedSaveRetry.ts)
- [src/lib/rules/integration/reviewedSpellRetryComposition.ts](../src/lib/rules/integration/reviewedSpellRetryComposition.ts)
- [src/lib/rules/integration/reviewedSpellRetryPorts.ts](../src/lib/rules/integration/reviewedSpellRetryPorts.ts)
- [src/lib/rules/integration/reviewedStrikeRiders.ts](../src/lib/rules/integration/reviewedStrikeRiders.ts)
- [src/lib/rules/integration/reviewedTokenMarks.ts](../src/lib/rules/integration/reviewedTokenMarks.ts)
- [src/lib/rules/integration/revivalResources.ts](../src/lib/rules/integration/revivalResources.ts)
- [src/lib/rules/integration/ruggedTravel.ts](../src/lib/rules/integration/ruggedTravel.ts)
- [src/lib/rules/integration/ruggedTravelGreenlight.ts](../src/lib/rules/integration/ruggedTravelGreenlight.ts)
- [src/lib/rules/integration/runUpJump.ts](../src/lib/rules/integration/runUpJump.ts)
- [src/lib/rules/integration/runningReload.ts](../src/lib/rules/integration/runningReload.ts)
- [src/lib/rules/integration/saveOutcomeBatch.ts](../src/lib/rules/integration/saveOutcomeBatch.ts)
- [src/lib/rules/integration/saveOutcomeSettlement.ts](../src/lib/rules/integration/saveOutcomeSettlement.ts)
- [src/lib/rules/integration/sedacthy.ts](../src/lib/rules/integration/sedacthy.ts)
- [src/lib/rules/integration/selfConditionSpell.ts](../src/lib/rules/integration/selfConditionSpell.ts)
- [src/lib/rules/integration/sequentialActivity.ts](../src/lib/rules/integration/sequentialActivity.ts)
- [src/lib/rules/integration/sereneMutagenRules.ts](../src/lib/rules/integration/sereneMutagenRules.ts)
- [src/lib/rules/integration/sessionTemporaryHp.ts](../src/lib/rules/integration/sessionTemporaryHp.ts)
- [src/lib/rules/integration/sessionVitality.ts](../src/lib/rules/integration/sessionVitality.ts)
- [src/lib/rules/integration/shadowReviewedCombatCheck.ts](../src/lib/rules/integration/shadowReviewedCombatCheck.ts)
- [src/lib/rules/integration/shadowReviewedDerived.ts](../src/lib/rules/integration/shadowReviewedDerived.ts)
- [src/lib/rules/integration/shadowReviewedRunicWeapons.ts](../src/lib/rules/integration/shadowReviewedRunicWeapons.ts)
- [src/lib/rules/integration/skillDefenseEffects.ts](../src/lib/rules/integration/skillDefenseEffects.ts)
- [src/lib/rules/integration/sneakAttack.ts](../src/lib/rules/integration/sneakAttack.ts)
- [src/lib/rules/integration/socialSkillActions.ts](../src/lib/rules/integration/socialSkillActions.ts)
- [src/lib/rules/integration/sorcererBloodMagic.ts](../src/lib/rules/integration/sorcererBloodMagic.ts)
- [src/lib/rules/integration/specialMovementChecks.ts](../src/lib/rules/integration/specialMovementChecks.ts)
- [src/lib/rules/integration/spellAllocation.ts](../src/lib/rules/integration/spellAllocation.ts)
- [src/lib/rules/integration/spellCastDebit.ts](../src/lib/rules/integration/spellCastDebit.ts)
- [src/lib/rules/integration/spellCastReaction.ts](../src/lib/rules/integration/spellCastReaction.ts)
- [src/lib/rules/integration/spellCastResources.ts](../src/lib/rules/integration/spellCastResources.ts)
- [src/lib/rules/integration/spellCastVariants.ts](../src/lib/rules/integration/spellCastVariants.ts)
- [src/lib/rules/integration/spellChecks.ts](../src/lib/rules/integration/spellChecks.ts)
- [src/lib/rules/integration/spellDisruption.ts](../src/lib/rules/integration/spellDisruption.ts)
- [src/lib/rules/integration/spellGreenlight.ts](../src/lib/rules/integration/spellGreenlight.ts)
- [src/lib/rules/integration/spellGreenlightFixtures.ts](../src/lib/rules/integration/spellGreenlightFixtures.ts)
- [src/lib/rules/integration/spellGreenlightGrants.ts](../src/lib/rules/integration/spellGreenlightGrants.ts)
- [src/lib/rules/integration/spellImmunity.ts](../src/lib/rules/integration/spellImmunity.ts)
- [src/lib/rules/integration/spellRankProfiles.ts](../src/lib/rules/integration/spellRankProfiles.ts)
- [src/lib/rules/integration/spellSaveOutcomes.ts](../src/lib/rules/integration/spellSaveOutcomes.ts)
- [src/lib/rules/integration/spellTargetSelection.ts](../src/lib/rules/integration/spellTargetSelection.ts)
- [src/lib/rules/integration/spellTargeting.ts](../src/lib/rules/integration/spellTargeting.ts)
- [src/lib/rules/integration/spellbookGreenlight.ts](../src/lib/rules/integration/spellbookGreenlight.ts)
- [src/lib/rules/integration/spiritTrance.ts](../src/lib/rules/integration/spiritTrance.ts)
- [src/lib/rules/integration/stagedEquipmentModifiers.ts](../src/lib/rules/integration/stagedEquipmentModifiers.ts)
- [src/lib/rules/integration/standaloneThrownProfiles.ts](../src/lib/rules/integration/standaloneThrownProfiles.ts)
- [src/lib/rules/integration/strikeAffliction.ts](../src/lib/rules/integration/strikeAffliction.ts)
- [src/lib/rules/integration/strikeChanges.ts](../src/lib/rules/integration/strikeChanges.ts)
- [src/lib/rules/integration/strikeCheck.ts](../src/lib/rules/integration/strikeCheck.ts)
- [src/lib/rules/integration/strikeContributions.ts](../src/lib/rules/integration/strikeContributions.ts)
- [src/lib/rules/integration/strikeDamage.ts](../src/lib/rules/integration/strikeDamage.ts)
- [src/lib/rules/integration/strikeDamageCompletion.ts](../src/lib/rules/integration/strikeDamageCompletion.ts)
- [src/lib/rules/integration/strikeDamageSource.ts](../src/lib/rules/integration/strikeDamageSource.ts)
- [src/lib/rules/integration/strikeDamageWindows.ts](../src/lib/rules/integration/strikeDamageWindows.ts)
- [src/lib/rules/integration/strikeDefensiveReactions.ts](../src/lib/rules/integration/strikeDefensiveReactions.ts)
- [src/lib/rules/integration/strikeFollowup.ts](../src/lib/rules/integration/strikeFollowup.ts)
- [src/lib/rules/integration/strikeFollowupDefinitions.ts](../src/lib/rules/integration/strikeFollowupDefinitions.ts)
- [src/lib/rules/integration/strikeGreenlight.ts](../src/lib/rules/integration/strikeGreenlight.ts)
- [src/lib/rules/integration/strikePhysicalDefense.ts](../src/lib/rules/integration/strikePhysicalDefense.ts)
- [src/lib/rules/integration/strikeSaveActivity.ts](../src/lib/rules/integration/strikeSaveActivity.ts)
- [src/lib/rules/integration/strikeSplashHistory.ts](../src/lib/rules/integration/strikeSplashHistory.ts)
- [src/lib/rules/integration/strikeSplashSettlement.ts](../src/lib/rules/integration/strikeSplashSettlement.ts)
- [src/lib/rules/integration/strikeSplashSource.ts](../src/lib/rules/integration/strikeSplashSource.ts)
- [src/lib/rules/integration/strikeSplashWindows.ts](../src/lib/rules/integration/strikeSplashWindows.ts)
- [src/lib/rules/integration/strikeTraitAdmission.ts](../src/lib/rules/integration/strikeTraitAdmission.ts)
- [src/lib/rules/integration/strikeWeaponCapability.ts](../src/lib/rules/integration/strikeWeaponCapability.ts)
- [src/lib/rules/integration/strikeWindowEvents.ts](../src/lib/rules/integration/strikeWindowEvents.ts)
- [src/lib/rules/integration/strikeWindows.ts](../src/lib/rules/integration/strikeWindows.ts)
- [src/lib/rules/integration/suddenCharge.ts](../src/lib/rules/integration/suddenCharge.ts)
- [src/lib/rules/integration/temporaryBattlefieldTerrain.ts](../src/lib/rules/integration/temporaryBattlefieldTerrain.ts)
- [src/lib/rules/integration/temporaryMutagenSkills.ts](../src/lib/rules/integration/temporaryMutagenSkills.ts)
- [src/lib/rules/integration/terrainContactResolution.ts](../src/lib/rules/integration/terrainContactResolution.ts)
- [src/lib/rules/integration/thaumaturge.ts](../src/lib/rules/integration/thaumaturge.ts)
- [src/lib/rules/integration/thaumaturgeActions.ts](../src/lib/rules/integration/thaumaturgeActions.ts)
- [src/lib/rules/integration/thrallCommands.ts](../src/lib/rules/integration/thrallCommands.ts)
- [src/lib/rules/integration/thrallLifecycle.ts](../src/lib/rules/integration/thrallLifecycle.ts)
- [src/lib/rules/integration/timedConsumableDefinitions.ts](../src/lib/rules/integration/timedConsumableDefinitions.ts)
- [src/lib/rules/integration/timedConsumableEffects.ts](../src/lib/rules/integration/timedConsumableEffects.ts)
- [src/lib/rules/integration/transformedObjectItems.ts](../src/lib/rules/integration/transformedObjectItems.ts)
- [src/lib/rules/integration/turnBoundary.ts](../src/lib/rules/integration/turnBoundary.ts)
- [src/lib/rules/integration/weaponHistory.ts](../src/lib/rules/integration/weaponHistory.ts)
- [src/lib/rules/integration/weaponParryAction.ts](../src/lib/rules/integration/weaponParryAction.ts)
- [src/lib/rules/integration/weaponReadiness.ts](../src/lib/rules/integration/weaponReadiness.ts)
- [src/lib/rules/integration/weaponStepRules.ts](../src/lib/rules/integration/weaponStepRules.ts)
- [src/lib/rules/integration/weaponTraitMutationShadow.ts](../src/lib/rules/integration/weaponTraitMutationShadow.ts)
- [src/lib/rules/integration/wispAbilities.ts](../src/lib/rules/integration/wispAbilities.ts)
- [src/lib/rules/integration/wispSpellImmunity.ts](../src/lib/rules/integration/wispSpellImmunity.ts)
- [src/lib/rules/integration/wispVisibility.ts](../src/lib/rules/integration/wispVisibility.ts)
- [src/lib/rules/integration/wispVisibilityGreenlight.ts](../src/lib/rules/integration/wispVisibilityGreenlight.ts)
- [src/lib/rules/integration/witchHexEffects.ts](../src/lib/rules/integration/witchHexEffects.ts)
- [src/lib/rules/integration/witchPatronEffects.ts](../src/lib/rules/integration/witchPatronEffects.ts)
- [src/lib/rules/integration/witchPatrons.ts](../src/lib/rules/integration/witchPatrons.ts)

### progression

- [src/lib/rules/progression/champion.ts](../src/lib/rules/progression/champion.ts)
- [src/lib/rules/progression/championDeity.ts](../src/lib/rules/progression/championDeity.ts)
- [src/lib/rules/progression/gearEconomics.ts](../src/lib/rules/progression/gearEconomics.ts)

### resolution

- [src/lib/rules/resolution/activities.mjs](../src/lib/rules/resolution/activities.mjs)
- [src/lib/rules/resolution/activityPlans.mjs](../src/lib/rules/resolution/activityPlans.mjs)
- [src/lib/rules/resolution/armorClass.ts](../src/lib/rules/resolution/armorClass.ts)
- [src/lib/rules/resolution/checkProgress.ts](../src/lib/rules/resolution/checkProgress.ts)
- [src/lib/rules/resolution/checks.ts](../src/lib/rules/resolution/checks.ts)
- [src/lib/rules/resolution/damage.ts](../src/lib/rules/resolution/damage.ts)
- [src/lib/rules/resolution/damageAlterations.ts](../src/lib/rules/resolution/damageAlterations.ts)
- [src/lib/rules/resolution/damageFormula.ts](../src/lib/rules/resolution/damageFormula.ts)
- [src/lib/rules/resolution/damageMitigation.ts](../src/lib/rules/resolution/damageMitigation.ts)
- [src/lib/rules/resolution/damagePerDie.ts](../src/lib/rules/resolution/damagePerDie.ts)
- [src/lib/rules/resolution/damageResistance.ts](../src/lib/rules/resolution/damageResistance.ts)
- [src/lib/rules/resolution/modifiers.ts](../src/lib/rules/resolution/modifiers.ts)
- [src/lib/rules/resolution/objectDurability.ts](../src/lib/rules/resolution/objectDurability.ts)
- [src/lib/rules/resolution/outcomeTargets.ts](../src/lib/rules/resolution/outcomeTargets.ts)
- [src/lib/rules/resolution/reactionTriggers.mjs](../src/lib/rules/resolution/reactionTriggers.mjs)
- [src/lib/rules/resolution/reactions.mjs](../src/lib/rules/resolution/reactions.mjs)
- [src/lib/rules/resolution/resources.ts](../src/lib/rules/resolution/resources.ts)
- [src/lib/rules/resolution/weaponDamage.ts](../src/lib/rules/resolution/weaponDamage.ts)

### spellcasting

- [src/lib/rules/spellcasting/animistAttunement.ts](../src/lib/rules/spellcasting/animistAttunement.ts)
- [src/lib/rules/spellcasting/archetypeAnimist.ts](../src/lib/rules/spellcasting/archetypeAnimist.ts)
- [src/lib/rules/spellcasting/archetypeApparitionAuthority.ts](../src/lib/rules/spellcasting/archetypeApparitionAuthority.ts)
- [src/lib/rules/spellcasting/archetypeChosenFocus.ts](../src/lib/rules/spellcasting/archetypeChosenFocus.ts)
- [src/lib/rules/spellcasting/archetypeDedicationAcquisition.ts](../src/lib/rules/spellcasting/archetypeDedicationAcquisition.ts)
- [src/lib/rules/spellcasting/archetypeFocusGrants.ts](../src/lib/rules/spellcasting/archetypeFocusGrants.ts)
- [src/lib/rules/spellcasting/archetypeGraveGrants.ts](../src/lib/rules/spellcasting/archetypeGraveGrants.ts)
- [src/lib/rules/spellcasting/archetypeInnateCantrips.ts](../src/lib/rules/spellcasting/archetypeInnateCantrips.ts)
- [src/lib/rules/spellcasting/archetypePsychic.ts](../src/lib/rules/spellcasting/archetypePsychic.ts)
- [src/lib/rules/spellcasting/archetypeRankOneGrants.ts](../src/lib/rules/spellcasting/archetypeRankOneGrants.ts)
- [src/lib/rules/spellcasting/archetypeSlots.ts](../src/lib/rules/spellcasting/archetypeSlots.ts)
- [src/lib/rules/spellcasting/bardAcquisition.ts](../src/lib/rules/spellcasting/bardAcquisition.ts)
- [src/lib/rules/spellcasting/bardPolymath.ts](../src/lib/rules/spellcasting/bardPolymath.ts)
- [src/lib/rules/spellcasting/castOptions.ts](../src/lib/rules/spellcasting/castOptions.ts)
- [src/lib/rules/spellcasting/itemSpellActivation.ts](../src/lib/rules/spellcasting/itemSpellActivation.ts)
- [src/lib/rules/spellcasting/lateClassSlots.ts](../src/lib/rules/spellcasting/lateClassSlots.ts)
- [src/lib/rules/spellcasting/magusSpellcasting.ts](../src/lib/rules/spellcasting/magusSpellcasting.ts)
- [src/lib/rules/spellcasting/necromancerAcquisition.ts](../src/lib/rules/spellcasting/necromancerAcquisition.ts)
- [src/lib/rules/spellcasting/necromancerChoices.ts](../src/lib/rules/spellcasting/necromancerChoices.ts)
- [src/lib/rules/spellcasting/preparation.ts](../src/lib/rules/spellcasting/preparation.ts)
- [src/lib/rules/spellcasting/preparationAccess.ts](../src/lib/rules/spellcasting/preparationAccess.ts)
- [src/lib/rules/spellcasting/psychicAcquisition.ts](../src/lib/rules/spellcasting/psychicAcquisition.ts)
- [src/lib/rules/spellcasting/psychicCantrips.ts](../src/lib/rules/spellcasting/psychicCantrips.ts)
- [src/lib/rules/spellcasting/scrollCasting.ts](../src/lib/rules/spellcasting/scrollCasting.ts)
- [src/lib/rules/spellcasting/sorcererAcquisition.ts](../src/lib/rules/spellcasting/sorcererAcquisition.ts)
- [src/lib/rules/spellcasting/wizardArcaneBond.ts](../src/lib/rules/spellcasting/wizardArcaneBond.ts)
- [src/lib/rules/spellcasting/wizardSchoolFocus.ts](../src/lib/rules/spellcasting/wizardSchoolFocus.ts)
- [src/lib/rules/spellcasting/wizardSpellbook.ts](../src/lib/rules/spellcasting/wizardSpellbook.ts)
- [src/lib/rules/spellcasting/wizardSpellshape.ts](../src/lib/rules/spellcasting/wizardSpellshape.ts)
- [src/lib/rules/spellcasting/wizardSubstitution.ts](../src/lib/rules/spellcasting/wizardSubstitution.ts)
- [src/lib/rules/spellcasting/wizardTheses.ts](../src/lib/rules/spellcasting/wizardTheses.ts)

### traits

- [src/lib/rules/traits/applicability.ts](../src/lib/rules/traits/applicability.ts)
- [src/lib/rules/traits/bindingAudit.ts](../src/lib/rules/traits/bindingAudit.ts)
- [src/lib/rules/traits/conditionalTraits.ts](../src/lib/rules/traits/conditionalTraits.ts)
- [src/lib/rules/traits/coreContributions.ts](../src/lib/rules/traits/coreContributions.ts)
- [src/lib/rules/traits/coreProjection.ts](../src/lib/rules/traits/coreProjection.ts)
- [src/lib/rules/traits/incapacitation.ts](../src/lib/rules/traits/incapacitation.ts)
- [src/lib/rules/traits/inventory.ts](../src/lib/rules/traits/inventory.ts)
- [src/lib/rules/traits/kickback.ts](../src/lib/rules/traits/kickback.ts)
- [src/lib/rules/traits/traitInheritance.ts](../src/lib/rules/traits/traitInheritance.ts)
- [src/lib/rules/traits/traitRegistry.ts](../src/lib/rules/traits/traitRegistry.ts)
- [src/lib/rules/traits/weaponParry.ts](../src/lib/rules/traits/weaponParry.ts)
- [src/lib/rules/traits/weaponProfile.ts](../src/lib/rules/traits/weaponProfile.ts)

