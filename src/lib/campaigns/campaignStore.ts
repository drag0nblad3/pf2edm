import type { CampaignState } from '../../types/pf2e';
import { createCampaignState } from '../../data/campaigns/factory';
import { applyClassSpellRules } from '../spellcasting';
import { rebaseSavedAssets } from '../assetPaths';
import { sanitizeAndMigrateSlot as migrateSlot } from './saveMigration';
import type { CampaignSlotStore } from '../deviceBackup';
import { SLOT_KEY, LEGACY_KEY, campaignProgressPrefix, matchingStorageKeys } from './storageKeys';

// Browser-specific asset rebasing stays at the UI boundary; migration is headless-testable.
export function sanitizeAndMigrateSlot(parsed: CampaignState, index: number, preserveSessions = false): CampaignState {
  return migrateSlot(rebaseSavedAssets(parsed), index, preserveSessions);
}

export function loadCampaignStore(storage?: Storage): CampaignSlotStore {
  // 1. Load multi-slot store if available
  try {
    const rawSlots = (storage ?? localStorage).getItem(SLOT_KEY);
    if (rawSlots) {
      const parsed = JSON.parse(rawSlots) as CampaignSlotStore;
      if (parsed && Array.isArray(parsed.campaigns) && parsed.campaigns.length > 0) {
        const migrated = parsed.campaigns
          .filter((c) => c && Array.isArray(c.roster) && Array.isArray(c.sessions))
          .map((c, idx) => sanitizeAndMigrateSlot(c, idx));
        if (migrated.length > 0) {
          const activeExists = migrated.some((c) => c.id === parsed.activeCampaignId);
          return {
            activeCampaignId: activeExists ? parsed.activeCampaignId : migrated[0].id,
            campaigns: migrated,
          };
        }
      }
    }
  } catch {
    // fall through to legacy migration
  }

  // 2. Losslessly migrate single-campaign legacy save into Save Slot #1
  try {
    const rawLegacy = (storage ?? localStorage).getItem(LEGACY_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as CampaignState;
      if (parsed && Array.isArray(parsed.roster) && parsed.roster.length >= 4 && Array.isArray(parsed.sessions)) {
        const slotOne = sanitizeAndMigrateSlot(parsed, 0);
        return {
          activeCampaignId: slotOne.id,
          campaigns: [slotOne],
        };
      }
    }
  } catch {
    // fallback to clean initial campaign
  }

  const fresh = createCampaignState();
  const initial: CampaignState = {
    ...fresh,
    roster: fresh.roster.map(applyClassSpellRules),
    partyName: 'Pathfinder Iconics',
    lastPlayedAt: new Date().toISOString(),
  };
  return {
    activeCampaignId: initial.id,
    campaigns: [initial],
  };
}

/** Persist the replacement before deleting the legacy save. */
export function persistCampaignStore(store: CampaignSlotStore, storage: Storage = localStorage): void {
  storage.setItem(SLOT_KEY, JSON.stringify(store));
  storage.removeItem(LEGACY_KEY);
}

export function clearCampaignScopedSessionStorage(campaignId: string, storage?: Storage): void {
  try {
    const source = storage ?? localStorage;
    const prefix = campaignProgressPrefix(campaignId);
    for (const key of matchingStorageKeys(source, key => key.startsWith(prefix))) source.removeItem(key);
  } catch {
    // Preserve the existing best-effort cleanup behavior.
  }
}
