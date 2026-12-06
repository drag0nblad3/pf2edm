import type { CampaignState } from '../../types/pf2e';
import { createCampaignState } from '../../data/campaigns/factory';
import { applyClassSpellRules } from '../spellcasting';
import { rebaseSavedAssets } from '../assetPaths';
import { sanitizeAndMigrateSlot as migrateSlot } from './saveMigration';
import { SLOT_KEY, LEGACY_KEY, type CampaignSlotStore } from './storageKeys';

// Browser-specific asset rebasing stays at the UI boundary; migration is headless-testable.
export function sanitizeAndMigrateSlot(parsed: CampaignState, index: number, preserveSessions = false, storage?: Pick<Storage, 'getItem'>): CampaignState {
  return migrateSlot(rebaseSavedAssets(parsed), index, preserveSessions, storage);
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
          .map((c, idx) => sanitizeAndMigrateSlot(c, idx, false, storage));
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
        const slotOne = sanitizeAndMigrateSlot(parsed, 0, false, storage);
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

export { persistCampaignStore, clearCampaignScopedSessionStorage } from './storageKeys';
