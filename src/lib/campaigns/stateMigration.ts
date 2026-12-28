import {usesMilestoneAdvancement,milestoneLevel} from './milestoneAdvancement';
import { ICONIC_LEVEL_CAP } from '../iconicLevelPlans';
import {
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
} from '../../types/pf2e';
import { campaignDefinition, synchronizeCampaignRoadmap, STARSTONE_CAMPAIGN_ID } from '../../data/campaigns/definitions';
import {deliverVaultItems,poolPartyGold} from './itemDelivery';
import {armedFromInventory} from '../inventoryTransfer';
import {calculateRoster} from '../characterStatistics';
import {countWornItems} from '../rules/imports/wornItemModifiers';
import {vaultRewards} from './rewardIdentity';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../../data/tokenAssets';
import { resolveCompanionSpriteUri } from '../../data/companionSpriteMetadata';
import { applyClassSpellRules } from '../spellcasting';
import { applyPf2eLevelUp } from './characterAdvancement';

export const DEFAULT_STARTING_TREASURY_GP = 24;

/**
 * Migrates older localStorage CampaignState saves cleanly without losing progress.
 */
export function migrateCampaignState(raw: CampaignState): CampaignState {
  const syncedArc = synchronizeCampaignRoadmap(raw);
  const milestoneCampaign={...raw,campaignArc:syncedArc};

  const migratedRoster = raw.roster.map((pc) => {
    const resolvedPortrait =
      (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl) ? pc.portraitUrl : undefined) ??
      resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className });

    const migratedCompanions = pc.companions?.map((comp) => ({
      ...comp,
      portraitUrl:
        (comp.portraitUrl && !isLegacyCodeArtUrl(comp.portraitUrl) ? comp.portraitUrl : undefined) ??
        resolveCompanionSpriteUri(comp),
    }));

    const migratedSpellcasters = pc.spellcasters?.map((sc) => ({
      ...sc,
      spells: sc.spells.map((sp) => {
        const n = sp.name.trim().toLowerCase();
        if ((n === 'breathe fire' || n === 'burning hands') && sp.targetType !== 'aoeCone') {
          return { ...sp, targetType: 'aoeCone' as const, rangeFt: 15, areaRadiusFt: 15 };
        }
        return sp;
      }),
    }));

    const basePc: CharacterSheet = {
      ...pc,
      portraitUrl: resolvedPortrait,
      companions: migratedCompanions,
      spellcasters: migratedSpellcasters ?? pc.spellcasters,
      xp: usesMilestoneAdvancement(raw) ? 0 : pc.xp,
      pendingLevelUp: usesMilestoneAdvancement(raw) ? pc.level < milestoneLevel(milestoneCampaign) : pc.level < ICONIC_LEVEL_CAP && (pc.pendingLevelUp ?? pc.xp >= 1000),
    };

    if (campaignDefinition(raw.campaignDefinitionId).id === STARSTONE_CAMPAIGN_ID && !raw.sessions.some(s=>s.sessionNumber===0) && basePc.source === 'iconic' && basePc.level === 1) {
      const upgraded = applyPf2eLevelUp(applyClassSpellRules(basePc));
      return {
        ...upgraded,
        xp: basePc.xp,
        pendingLevelUp: upgraded.level < milestoneLevel(milestoneCampaign),
      };
    }

    return applyClassSpellRules(basePc);
  });

  const migratedKnownNpcs = (raw.knownNpcs ?? []).map((npc) => {
    const resolvedPortrait =
      (npc.portraitUrl && !isLegacyCodeArtUrl(npc.portraitUrl) ? npc.portraitUrl : undefined) ??
      resolveGeneratedTokenUrl({ id: npc.id, name: npc.name, role: npc.role });
    return resolvedPortrait && resolvedPortrait !== npc.portraitUrl
      ? { ...npc, portraitUrl: resolvedPortrait }
      : npc;
  });

  // Saves from before items and coin were shared at once hand over what was waiting.
  return calculateRoster(poolPartyGold(deliverVaultItems({
    ...raw,
    campaignDefinitionId: campaignDefinition(raw.campaignDefinitionId).id,
    roster: migratedRoster.map(pc=>countWornItems(armedFromInventory(pc))),
    knownNpcs: migratedKnownNpcs,
    treasuryGp: typeof raw.treasuryGp === 'number' ? raw.treasuryGp : DEFAULT_STARTING_TREASURY_GP,
    vaultItems: Array.isArray(raw.vaultItems) ? raw.vaultItems.flatMap(vaultRewards) : [],
    downtimeLog: Array.isArray(raw.downtimeLog) ? raw.downtimeLog : [],
    choiceLog: Array.isArray(raw.choiceLog) ? raw.choiceLog : [],
    characterNotes: Array.isArray(raw.characterNotes) ? raw.characterNotes : [],
    campaignArc: syncedArc,
  })));
}
