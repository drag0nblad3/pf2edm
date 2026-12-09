import type {CampaignState,DowntimeActivityRecord} from '../../types/pf2e';
import {vaultResaleGp,formatGpAmount} from '../campaignEngine';

/** Commit the sale using the current vault, not the UI's stale item. */
export function sellCampaignVaultItem(prev:CampaignState,itemId:string):CampaignState{
  const item = (prev.vaultItems ?? []).find((v) => v.id === itemId && !v.sold);
  if (!item) return prev;
  const saleGp = vaultResaleGp(item);
  const entry: DowntimeActivityRecord = {
    id: `dt-sell-${Date.now()}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber: prev.completedSessions.length,
    characterId: 'party',
    characterName: 'Party Vault',
    activityType: 'vault_sale',
    summary: `Sold ${item.name} from the Party Vault for ${formatGpAmount(saleGp)}.`,
    goldDeltaGp: saleGp,
  };
  return {
    ...prev,
    treasuryGp: Math.round(((prev.treasuryGp ?? 24) + saleGp) * 100) / 100,
    vaultItems: (prev.vaultItems ?? []).map((v) =>
      v.id === itemId ? { ...v, sold: true } : v
    ),
    downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40),
  };
}
