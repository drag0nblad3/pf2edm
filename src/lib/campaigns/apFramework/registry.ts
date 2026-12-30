import type { CampaignState, SessionNode } from '../../../types/pf2e';
import type { CampaignDefinition } from '../../../data/campaigns/definitions';
import { compileAdventurePathCampaignState } from './compiler';
import type {
  AdventurePathModule,
  AdventurePathTerminology,
  AdventurePathTheme,
} from './types';

const RESERVED_IDS = new Set(['starstone-echoes', 'custom']);

// Runtime plugin registry. Starts empty — never ships placeholder campaigns.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const modules = new Map<string, AdventurePathModule<any>>();

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Register a self-contained Adventure Path module.
 * Rejects reserved IDs and duplicate registrations to protect campaign isolation.
 */
export function registerAdventurePathModule<TState extends Record<string, unknown>>(
  module: AdventurePathModule<TState>,
): void {
  const id = module.id.trim();
  if (!id || id.includes(':')) {
    throw new Error(`Invalid Adventure Path module id "${module.id}".`);
  }
  if (RESERVED_IDS.has(id)) {
    throw new Error(`Adventure Path module id "${id}" is reserved.`);
  }
  if (modules.has(id)) {
    throw new Error(`Adventure Path module "${id}" is already registered.`);
  }
  modules.set(id, module);
}

/** Remove a registered AP module (primarily for test isolation). */
export function unregisterAdventurePathModule(id: string): boolean {
  return modules.delete(id);
}

export function getAdventurePathModule(id?: string): AdventurePathModule | undefined {
  if (!id) return undefined;
  return modules.get(id);
}

/** Only a registered live campaign can opt into narrative character choices.
 * Ordinary builds never register that module. */
export const campaignAllowsDmInterpreted=(definitionId?:string)=>!!getAdventurePathModule(definitionId)?.customModes?.some(m=>m.id==='live-dm');

export function listAdventurePathModules(): readonly AdventurePathModule[] {
  return [...modules.values()];
}

export function toCampaignDefinition(module: AdventurePathModule): CampaignDefinition {
  return {
    id: module.id,
    title: module.title,
    roadmap: module.roadmap.map((act) => ({
      ...act,
      chapters: act.chapters.map((ch) => ({ ...ch, continuityHooks: [...ch.continuityHooks] })),
    })),
    worldFlags: module.worldFlags,
    supportsGeneratedSessions: false,
  };
}

export function listRegisteredApCampaignDefinitions(): readonly CampaignDefinition[] {
  return [...modules.values()].map(toCampaignDefinition);
}

export function createRegisteredApCampaignState(
  definitionId: string,
  titleOverride?: string,
): CampaignState | undefined {
  const module = modules.get(definitionId);
  if (!module) return undefined;
  return compileAdventurePathCampaignState(module, titleOverride);
}

export function resolveAdventurePathTheme(campaignDefinitionId?: string): AdventurePathTheme | undefined {
  return getAdventurePathModule(campaignDefinitionId)?.theme;
}

export function resolveAdventurePathTerminology(
  campaignDefinitionId?: string,
): AdventurePathTerminology | undefined {
  return getAdventurePathModule(campaignDefinitionId)?.terminology;
}

export function resolveApOutfitterAccess(
  campaign: CampaignState,
  sessionNumber: number,
  currentNode: SessionNode,
): boolean | undefined {
  const hook = getAdventurePathModule(campaign.campaignDefinitionId)?.presentation?.canAccessOutfitter;
  return hook ? hook(campaign, sessionNumber, currentNode) : undefined;
}

export function resolveApNpcPortrait(
  campaign: CampaignState,
  npcId?: string,
  speakerName?: string,
): string | null | undefined {
  const hook = getAdventurePathModule(campaign.campaignDefinitionId)?.presentation?.resolveNpcPortrait;
  return hook ? hook(campaign, npcId, speakerName) : undefined;
}

/**
 * Preserve, validate, or migrate a campaign's custom AP state slice during
 * save-slot migration. Unknown/unregistered AP saves preserve their raw slice intact.
 */
export function migrateApModuleState(
  campaignDefinitionId: string | undefined,
  raw: unknown,
): Record<string, unknown> | undefined {
  const module = getAdventurePathModule(campaignDefinitionId);
  if (!module) {
    return isPlainObject(raw) ? raw : undefined;
  }
  const lifecycle = module.stateLifecycle;
  if (!lifecycle) return isPlainObject(raw) ? raw : undefined;
  if (raw === undefined) return structuredClone(lifecycle.createInitialState());
  if (lifecycle.validateState(raw)) return raw;
  if (lifecycle.migrateState) {
    const migrated = lifecycle.migrateState(raw);
    if (lifecycle.validateState(migrated)) return migrated;
  }
  return structuredClone(lifecycle.createInitialState());
}

/**
 * Backup validation gate for `CampaignState.apModuleState`.
 * Rejects non-plain objects always, and checks the registered module's validator
 * (or migration path) when that AP module is loaded.
 */
export function isValidBackupApModuleState(
  campaignDefinitionId: string | undefined,
  raw: unknown,
): boolean {
  if (raw === undefined) return true;
  if (!isPlainObject(raw)) return false;
  const module = getAdventurePathModule(campaignDefinitionId);
  if (!module?.stateLifecycle) return true;
  const isCurrentSchema = raw.schemaVersion === module.stateLifecycle.schemaVersion;
  if (module.stateLifecycle.validateState(raw)) return true;
  if (!isCurrentSchema && module.stateLifecycle.migrateState) {
    try {
      return module.stateLifecycle.validateState(module.stateLifecycle.migrateState(raw));
    } catch {
      return false;
    }
  }
  return false;
}
