export type {
  AdventurePathCustomMode,
  AdventurePathEncounterSpec,
  AdventurePathEquivalenceRecord,
  AdventurePathHazardSpec,
  AdventurePathLootSpec,
  AdventurePathModule,
  AdventurePathPresentationHooks,
  AdventurePathStateLifecycle,
  AdventurePathSubsystem,
  AdventurePathTerminology,
  AdventurePathTheme,
  EncounterSeverityTier,
  SubsystemActionResult,
} from './types';

export {
  classifyEncounterSeverity,
  compileAdventurePathCampaignState,
  compileEncounterSpec,
  computeEncounterSpecXp,
  dispatchApSubsystemAction,
  readApModuleState,
} from './compiler';

export {
  auditAdventurePathModule,
  type AdventurePathAuditReport,
  type EncounterAuditSummary,
  type HazardAuditSummary,
  type LootAuditSummary,
} from './audit';

export {
  createRegisteredApCampaignState,
  getAdventurePathModule,
  isValidBackupApModuleState,
  listAdventurePathModules,
  listRegisteredApCampaignDefinitions,
  migrateApModuleState,
  registerAdventurePathModule,
  resolveAdventurePathTerminology,
  resolveAdventurePathTheme,
  resolveApNpcPortrait,
  resolveApOutfitterAccess,
  toCampaignDefinition,
  unregisterAdventurePathModule,
} from './registry';
