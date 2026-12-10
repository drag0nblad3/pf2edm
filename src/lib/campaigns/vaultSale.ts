import type {CampaignState,DowntimeActivityRecord} from '../../types/pf2e';
import {merchantCopper} from './merchantAccounting';
import {vaultResaleGp,formatGpAmount} from '../campaignEngine';

/** Commit the sale using the current vault, not the UI's stale item. */
export function sellCampaignVaultItem(prev:CampaignState,itemId:string):CampaignState{
  if(prev.activeSessionId)return prev;
  const matches=(prev.vaultItems??[]).filter(v=>v.id===itemId);
  if(matches.length!==1||matches[0].sold||matches[0].claimedByPcId)return prev;
  const item=matches[0];
  const saleGp = vaultResaleGp(item),price=merchantCopper(saleGp),balance=merchantCopper(prev.treasuryGp??24);
  if(price===undefined||balance===undefined||!Number.isSafeInteger(price+balance))return prev;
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
    treasuryGp: (balance+price)/100,
    vaultItems: (prev.vaultItems ?? []).map((v) =>
      v.id === itemId ? { ...v, sold: true } : v
    ),
    downtimeLog: [entry, ...(prev.downtimeLog ?? [])].slice(0, 40),
  };
}

/** Assignment uses live party and vault ownership, not a stale roster selection. */
export function assignCampaignVaultItem(prev:CampaignState,itemId:string,pcId:string):CampaignState{
 if(prev.activeSessionId||pcId&&(!prev.activePartyIds.includes(pcId)||!prev.roster.some(pc=>pc.id===pcId)))return prev;
 const matches=(prev.vaultItems??[]).filter(v=>v.id===itemId);
 if(matches.length!==1||matches[0].sold||matches[0].claimedByPcId)return prev;
 return {...prev,vaultItems:prev.vaultItems!.map(v=>v.id===itemId?{...v,assignedToPcId:pcId||undefined}:v)};
}
