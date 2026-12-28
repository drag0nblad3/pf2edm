// Stable combat API. Domain modules implement the rules.
export { tileKey, buildTileMap, getTileElevationFt, getPf2eDistanceFt, getPf2eDistanceFt3D, creatureDistanceFt, isNear, withinCreatureReach, footprintCells, footprintWidth, occupiesSquare, footprintsOverlap, canPlaceFootprint, footprintFits, nearestLegalAnchor, normalizeCreatureSize, creatureSizeRank, oppositeSides, sizeAllowsTransit, canShareFootprint, canTransitCreature, canStandInFootprint, footprintStepFits } from './rules/combat/gridGeometry';
export { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct } from './rules/combat/conditionState';
export { isWall, isLightBlocker, checkLineAndCover, checkCreatureLine, computeSquareLightLevel, getTargetVisibilityState } from './rules/combat/visibility';
export { computeReachableCells } from './rules/combat/reachability';
export type { ReachableCell } from './rules/combat/reachability';
export { sizeSquares, occupiedSquareKeys, getBurstCells, getConeCells, getLineCells, getEmanationCells, findOpenTileNear } from './rules/combat/areaGeometry';
export { statusPenalty, statusBonus, skillPenaltyTag, resolveCombatSkillCheck, getEffectiveSkill, resolveCombatPerceptionCheck, resolveRolledPerceptionCheck, resolveCombatPerceptionDC, getEffectivePerception, applySaveFeatures, isFlankedBy, isOffGuardAgainst, getEffectiveAC, getAreaCoverBonus, isShieldBroken, getEffectiveAttackBonus, getEffectiveSave, resolveAthleticsDefenseDC, resolveEffectiveSave, resolveEffectSave, resolveRolledEffectSave } from './rules/combat/statistics';
export type { PerceptionCheckContext } from './rules/combat/statistics';
export { attackProfRankFor, hasCritSpecializationFor, initializeEncounterWithExploration, initializeCombatants } from './rules/combat/encounterInitialization';
export type { EncounterInitResult } from './rules/combat/encounterInitialization';
export { decideEnemyAction } from './rules/combat/enemyAI';
export type { EnemyDecision } from './rules/combat/enemyAI';
