import {settleChapterCompiledEffects,chapterEffectCompanions} from './chapterCompiledEffects';
import {chapterRecoveryValid} from './chapterRecovery';
import {completeSessionGameTime} from './campaignElapsedTime';
import {companionVitalityIssue,projectCompanionVitality} from './companionVitality';
import {restrictedSpellSessionAuthority} from '../rules/integration/restrictedSpellSession';
import {settleNarrativeFlags} from './campaignNarrative';
import {sessionInventory,remainingConsumable,vaultRewardValue} from './sessionInventory';
import {usesMilestoneAdvancement,milestoneLevel} from './milestoneAdvancement';
import { reconcileConsumableInventory } from '../inventorySynthesis';
import { ICONIC_LEVEL_CAP } from '../iconicLevelPlans';
import {
  CampaignState,
  CampaignVaultItem,
  CompletedSessionRecord,
  DebriefScene,
  SessionCompletionExtras,
} from '../../types/pf2e';
import { campaignRoadmap } from '../../data/campaigns/definitions';
import {vaultRewards} from './rewardIdentity';
import {deliverVaultItems,poolPartyGold} from './itemDelivery';
import { DEFAULT_STARTING_TREASURY_GP } from './stateMigration';

/** Validate the live expedition boundary before the durable settlement transaction.
 * The pure settlement reducer also serves migration and test fixtures. */
export function sessionCompletionIssue(campaign:CampaignState,record:CompletedSessionRecord):string|undefined{
  const session=campaign.sessions.find(s=>s.id===campaign.activeSessionId);
  if(!session||session.id!==record.sessionId||session.sessionNumber!==record.sessionNumber)return 'This chronicle does not belong to the active expedition.';
  if(campaign.completedSessions.some(c=>c.sessionId===record.sessionId||c.sessionNumber===record.sessionNumber))return 'This chronicle has already been recorded.';
  const ids=campaign.activePartyIds;
  const sameParty=(other:readonly string[])=>other.length===ids.length&&new Set(other).size===ids.length&&ids.every(id=>other.includes(id));
  if(!ids.length||!sameParty(ids)||!ids.every(id=>campaign.roster.some(pc=>pc.id===id))||!sameParty(record.partyIds)||!sameParty(record.perCharacterDeltas.map(d=>d.characterId)))return 'The chronicle party does not match the deployed characters.';
  if(!record.visitedNodes.some(id=>session.nodes[id]?.type==='debrief'))return 'Reach the expedition debrief before recording its chronicle.';
  try{settleChapterCompiledEffects(campaign,record);}catch{return 'Invalid carried effect settlement.';}
  return undefined;
}

/**
 * Merges session completion results into persistent CampaignState:
 * - Updates XP & sets pendingLevelUp when crossing 1000 XP
 * - Credits leftover session purse + debrief gold award into persistent treasuryGp
 * - Stores recovered non-coin loot in persistent vaultItems
 * - Carries forward unused purchased consumables & deducts used ones
 * - Applies automatic NPC attitude & memory updates from earned world flags
 * - Advances currentAct / arcTitle when appropriate
 */
export function settleCompletedSession(
  prev: CampaignState,
  record: CompletedSessionRecord,
  newFlags: string[],
  noticedSeedIds: string[],
  reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
  survivingHp: Record<string, number>,
  extras?: SessionCompletionExtras
): CampaignState {
  // A repeated completion cannot award time, XP, treasure or reputation twice.
  if(prev.completedSessions.some(c=>c.sessionId===record.sessionId))return prev;
  if(record.recoveryState!==undefined&&(!chapterRecoveryValid(record.recoveryState)||completeSessionGameTime(record.recoveryState.clock)?.elapsedSeconds!==record.gameTime?.elapsedSeconds||!record.gameTime||record.gameTime.downtimeDays!==0||Object.keys(record.recoveryState.downtimeRecoveryByPc??{}).length>0||(record.recoveryState.clock.awakeMinutesByPc&&(Object.keys(record.recoveryState.clock.awakeMinutesByPc).length!==record.partyIds.length||record.partyIds.some(id=>!Object.hasOwn(record.recoveryState!.clock.awakeMinutesByPc!,id))))))throw Error('Invalid chapter recovery settlement');
  if(extras?.partyCompanionHp){const issue=companionVitalityIssue(prev.roster.filter(pc=>record.partyIds.includes(pc.id)),extras.partyCompanionHp);if(issue)throw Error(issue);}
  const mergedFlags = Array.from(new Set([...prev.worldFlags, ...newFlags]));
  if(extras?.partyCasters){
    const party=prev.roster.filter(pc=>record.partyIds.includes(pc.id)).map(pc=>({...pc,spellcasters:extras.partyCasters![pc.id]??pc.spellcasters}));
    const check=restrictedSpellSessionAuthority(prev,party);
    if(!check.ok)throw Error('Session caster settlement rejected: '+check.reason);
  }

  const updatedNpcs=settleNarrativeFlags(prev,newFlags,record.partyIds).npcs;

  // 2. Update roster XP, pendingLevelUp, HP recovery at Lodge, and persistent consumables
  const remainingLoot=new Map<string,{quantity:number;original:number}>();
  const updatedRoster = prev.roster.map((pc) => {
    const delta = record.perCharacterDeltas.find((d) => d.characterId === pc.id);
    if (!delta) return pc;

    const milestone = usesMilestoneAdvancement(prev);
    const totalXp = pc.xp + delta.xpGained;
    const reachedLevelUp = pc.level < ICONIC_LEVEL_CAP && totalXp >= 1000;
    const finalXp = totalXp;

    const inventory=sessionInventory(pc,extras?.purchasedConsumablesByPc[pc.id]??[],extras?.lootFound??[],extras?.consumablesUsedByPc[pc.id]??delta.consumableExpenditures??delta.consumablesUsed??[]);
    for(const row of inventory)if(row.kind==='loot'&&'dropId' in row)
      remainingLoot.set(row.dropId,{quantity:remainingConsumable(row.item).quantity,original:row.item.quantity});
    const combinedConsumables=inventory.filter(row=>row.kind!=='loot').map(row=>remainingConsumable(row.item)).filter(item=>item.quantity>0);

    return {
      ...projectCompanionVitality(reconcileConsumableInventory(pc,combinedConsumables),extras?.partyCompanionHp?.[pc.id]),
      xp: milestone ? 0 : finalXp,
      pendingLevelUp: milestone ? pc.level < milestoneLevel(prev,record.sessionNumber) : pc.level < ICONIC_LEVEL_CAP && (pc.pendingLevelUp || reachedLevelUp),
      currentHp: Math.max(0,Math.min(pc.maxHp,survivingHp[pc.id] ?? pc.currentHp)),
      persistentConditions: extras?.partyConditions?.[pc.id] ?? pc.persistentConditions,
      shield: pc.shield && {...pc.shield,currentHp:Math.max(0,Math.min(pc.shield.maxHp,extras?.partyShieldHp?.[pc.id]??pc.shield.currentHp)),temporaryPatch:(extras?.partyShieldPatches?.[pc.id]??pc.shield.temporaryPatch)?true as const:undefined},
      daily: extras?.partyDaily?.[pc.id] ?? pc.daily,
      focusPointsCurrent: Math.max(0,Math.min(pc.focusPointsMax,extras?.partyFocus?.[pc.id]??pc.focusPointsCurrent)),
      spellcasters:extras?.partyCasters?.[pc.id]??pc.spellcasters,
      sessionsPlayed: Array.from(new Set([...pc.sessionsPlayed, record.sessionNumber])),
    };
  });

  // 3. Persist Treasury Gold (remaining session purse + debrief gold award per PC)
  const debriefTotalGold =
    extras != null
      ? extras.debriefGoldAwardPerPc * Math.max(1, record.partyIds.length)
      : record.perCharacterDeltas.reduce((sum, d) => sum + d.goldGained, 0);
  const baseCarryoverGold =
    extras != null ? extras.remainingGoldGp : (prev.treasuryGp ?? DEFAULT_STARTING_TREASURY_GP);
  const nextTreasuryGp = Math.round((baseCarryoverGold + debriefTotalGold) * 100) / 100;

  // 4. Persist non-coin recovered loot into the Party Vault
  const existingVault = prev.vaultItems ?? [];
  const newVaultItems: CampaignVaultItem[] = [];
  if (extras?.lootFound) {
    for (const drop of extras.lootFound) {
      if(drop.delivered)continue;
      const value=vaultRewardValue(drop);
      if(value===null)continue;
      if ([...existingVault,...newVaultItems].some((v) => v.id === drop.id)) continue;
      const remainder=remainingLoot.get(drop.id);
      if(remainder?.quantity===0)continue;
      newVaultItems.push(...vaultRewards({
        id: drop.id,
        name: drop.name,
        gpValue: remainder?Math.round(value*remainder.quantity/remainder.original*100)/100:value,
        ...(remainder?{remainingQuantity:remainder.quantity}:{}),
        description: drop.description,
        originSession: record.sessionNumber,
        assignedToPcId: drop.assignedToPcId || undefined,
        isConsumable: false,
        equipmentSourceId: drop.equipmentSourceId,
        quantity:remainder?.quantity??drop.quantity,
      }));
    }
  }

  // 5. Update Act progress based on highest completed session
  const carried=settleChapterCompiledEffects(prev,record);
  const allCompleted = [...prev.completedSessions, carried===undefined?record:{...record,partyCompiledEffects:carried,partyCompiledEffectCompanions:chapterEffectCompanions(prev,record)}];
  const maxCompletedSessionNum = Math.max(...allCompleted.map((c) => c.sessionNumber), 0);
  const arc = campaignRoadmap(prev);
  const nextActObj =
    arc.find((a) => a.chapters.some((ch) => ch.sessionNumber === maxCompletedSessionNum + 1)) ??
    arc[arc.length - 1];

  const {expedition:_handedOver,...before}=prev;
  // Finds that never reached a hero's pack go there now; the rest is treasure.
  return poolPartyGold(deliverVaultItems({
    ...before,
    currentAct: nextActObj?.actNumber ?? prev.currentAct,
    arcTitle: nextActObj?.title ?? prev.arcTitle,
    activeSessionId: null,
    worldFlags: mergedFlags,
    knownNpcs: updatedNpcs,
    treasuryGp: nextTreasuryGp,
    vaultItems: [...newVaultItems, ...existingVault],
    foreshadowingLedger: prev.foreshadowingLedger.map((seed) =>
      noticedSeedIds.includes(seed.id) ? { ...seed, status: 'noticed' } : seed
    ),
    factionReputation: {
      ...prev.factionReputation,
      [reputationGain.faction]:
        (prev.factionReputation[reputationGain.faction] ?? 0) + reputationGain.amount,
    },
    roster: updatedRoster,
    completedSessions: allCompleted,
    choiceLog: [...(prev.choiceLog ?? []), ...(extras?.storyChoices ?? record.storyChoices ?? [])],
    characterNotes: [
      ...(prev.characterNotes ?? []).filter(
        (n) => !(extras?.characterNotes ?? []).some((incoming) => incoming.id === n.id)
      ),
      ...(extras?.characterNotes ?? []),
    ],
  }));
}
