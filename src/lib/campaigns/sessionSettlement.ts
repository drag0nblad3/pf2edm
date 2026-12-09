import {sessionInventory,remainingConsumable} from './sessionInventory';
import {usesMilestoneAdvancement,milestoneLevel} from './milestoneAdvancement';
import { applyIconicFeatPlan, getIconicPlan, ICONIC_LEVEL_CAP, iconicRankSpells } from '../iconicLevelPlans';
import {
  AttributeKey,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ProficiencyRank,
  SessionCompletionExtras,
  SessionModule,
  SessionValidationReport,
  SkillKey,
  SpellEntry,
} from '../../types/pf2e';
import { campaignDefinition, campaignRoadmap, campaignFlagMetadata, synchronizeCampaignRoadmap, STARSTONE_CAMPAIGN_ID } from '../../data/campaigns/definitions';
import { matchLootToConsumable } from '../../data/outfitterCatalog';
import { DEFAULT_STARTING_TREASURY_GP } from './stateMigration';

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
  const mergedFlags = Array.from(new Set([...prev.worldFlags, ...newFlags]));

  // 1. Update NPCs based on earned world flags
  const updatedNpcs = prev.knownNpcs.map((n) => ({ ...n }));
  for (const flag of [...new Set(newFlags)].filter(flag=>!prev.worldFlags.includes(flag))) {
    const meta = campaignFlagMetadata(prev, flag);
    if (!meta?.npcUpdates) continue;
    for (const upd of meta.npcUpdates) {
      const existing = updatedNpcs.find((n) => n.id === upd.npcId);
      if (existing) {
        if (upd.newAttitude) existing.attitude = upd.newAttitude;
        if (upd.note && !existing.summary.includes(upd.note)) {
          existing.summary = `${existing.summary} ${upd.note}`;
        }
      } else if (upd.addNpcIfMissing) {
        updatedNpcs.push({
          ...upd.addNpcIfMissing,
          recognizedCharacters: {},
        });
      }
    }
  }

  // 2. Update roster XP, pendingLevelUp, HP recovery at Lodge, and persistent consumables
  const remainingLoot=new Map<string,{quantity:number;original:number}>();
  const updatedRoster = prev.roster.map((pc) => {
    const delta = record.perCharacterDeltas.find((d) => d.characterId === pc.id);
    if (!delta) return pc;

    const milestone = usesMilestoneAdvancement(prev);
    const totalXp = pc.xp + delta.xpGained;
    const reachedLevelUp = pc.level < ICONIC_LEVEL_CAP && totalXp >= 1000;
    const finalXp = totalXp;

    const inventory=sessionInventory(pc,extras?.purchasedConsumablesByPc[pc.id]??[],extras?.lootFound??[],extras?.consumablesUsedByPc[pc.id]??delta.consumablesUsed??[]);
    for(const row of inventory)if(row.kind==='loot'&&'dropId' in row)
      remainingLoot.set(row.dropId,{quantity:remainingConsumable(row.item).quantity,original:row.item.quantity});
    const combinedConsumables=inventory.filter(row=>row.kind!=='loot').map(row=>remainingConsumable(row.item)).filter(item=>item.quantity>0);

    return {
      ...pc,
      xp: milestone ? 0 : finalXp,
      pendingLevelUp: milestone ? pc.level < milestoneLevel(prev,record.sessionNumber) : pc.level < ICONIC_LEVEL_CAP && (pc.pendingLevelUp || reachedLevelUp),
      currentHp: Math.max(0,Math.min(pc.maxHp,survivingHp[pc.id] ?? pc.currentHp)),
      persistentConditions: extras?.partyConditions?.[pc.id] ?? pc.persistentConditions,
      shield: pc.shield && {...pc.shield,currentHp:Math.max(0,Math.min(pc.shield.maxHp,extras?.partyShieldHp?.[pc.id]??pc.shield.currentHp))},
      daily: extras?.partyDaily?.[pc.id] ?? pc.daily,
      focusPointsCurrent: pc.focusPointsMax,
      consumables: combinedConsumables,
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
      // Skip pure coin pouches already converted into goldPurseGp during combat
      const isPureCoin = /^\d+\s*gp\b/i.test(drop.name.trim()) || /\bcoin(s| pouch)?\b/i.test(drop.name);
      if (isPureCoin && !drop.equipmentSourceId) continue;
      if ([...existingVault,...newVaultItems].some((v) => v.id === drop.id)) continue;
      const matchedConsumable = drop.equipmentSourceId ? null : matchLootToConsumable(drop.name, drop.id);
      const remainder=remainingLoot.get(drop.id);
      if(remainder?.quantity===0)continue;
      newVaultItems.push({
        id: drop.id,
        name: drop.name,
        gpValue: remainder?Math.round(drop.gpValue*remainder.quantity/remainder.original*100)/100:drop.gpValue,
        ...(remainder?{remainingQuantity:remainder.quantity}:{}),
        description: drop.description,
        originSession: record.sessionNumber,
        assignedToPcId: drop.assignedToPcId || undefined,
        isConsumable: Boolean(matchedConsumable),
        equipmentSourceId: drop.equipmentSourceId,
      });
    }
  }

  // 5. Update Act progress based on highest completed session
  const allCompleted = [...prev.completedSessions, record];
  const maxCompletedSessionNum = Math.max(...allCompleted.map((c) => c.sessionNumber), 0);
  const arc = campaignRoadmap(prev);
  const nextActObj =
    arc.find((a) => a.chapters.some((ch) => ch.sessionNumber === maxCompletedSessionNum + 1)) ??
    arc[arc.length - 1];

  return {
    ...prev,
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
  };
}
