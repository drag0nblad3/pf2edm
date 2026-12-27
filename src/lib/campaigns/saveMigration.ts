import type { CampaignState } from '../../types/pf2e';
import { createCampaignState } from '../../data/campaigns/factory';
import { campaignDefinition } from '../../data/campaigns/definitions';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl, resolveRequestedTokenAsset } from '../../data/tokenAssets';
import { resolveCompanionSpriteUri } from '../../data/companionSpriteMetadata';
import { migrateCampaignState } from '../campaignEngine';
import { validCampaignGeneralAcquisitions } from '../rules/integration/campaignGeneralAcquisitions';
import { readSessionProgressRaw } from './storageKeys';
import { migrateApModuleState } from './apFramework/registry';
import { addSkillKitsOnce } from './skillKitUpdate';

function deriveDefaultPartyName(campaign: CampaignState, index: number): string {
  if (campaign.partyName?.trim()) return campaign.partyName.trim();
  const active = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  const names = active.map((c) => c.name.split(' ')[0]);
  if (
    names.length === 4 &&
    names.includes('Valeros') &&
    names.includes('Kyra') &&
    names.includes('Merisiel') &&
    names.includes('Ezren')
  ) {
    return index === 0 ? 'Pathfinder Iconics' : `Pathfinder Iconics #${index + 1}`;
  }
  return names.length > 0 ? `${names[0]}’s Squad` : `Campaign Slot ${index + 1}`;
}

export function sanitizeAndMigrateSlot(parsed: CampaignState, index: number, preserveSessions = false, storage?: Pick<Storage, 'getItem'>): CampaignState {
  const freshDefaults = createCampaignState(campaignDefinition(parsed.campaignDefinitionId).id);

  const sanitizedRoster = parsed.roster.map((pc) => {
    const def = freshDefaults.roster.find((d) => d.id === pc.id);
    const cleanUrl = isLegacyCodeArtUrl(pc.portraitUrl) ? undefined : pc.portraitUrl;
    const nextPortrait =
      resolveRequestedTokenAsset(pc.tokenArtRequest?.id) ||
      cleanUrl ||
      def?.portraitUrl ||
      resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className });
    const nextCompanions = pc.companions?.map((c) => ({
      ...c,
      portraitUrl:
        resolveRequestedTokenAsset(c.tokenArtRequest?.id) ||
        (isLegacyCodeArtUrl(c.portraitUrl) ? undefined : c.portraitUrl) ||
        resolveCompanionSpriteUri(c),
    }));
    return {
      ...pc,
      portraitUrl: nextPortrait,
      companions: nextCompanions,
    };
  });

  const mergedNpcs: CampaignState['knownNpcs'] = [...(parsed.knownNpcs ?? [])].map((existing) => {
    const def = freshDefaults.knownNpcs.find((n) => n.id === existing.id);
    const cleanUrl = isLegacyCodeArtUrl(existing.portraitUrl) ? undefined : existing.portraitUrl;
    return {
      ...existing,
      portraitUrl: cleanUrl || def?.portraitUrl,
    };
  });
  for (const npc of freshDefaults.knownNpcs) {
    if (!mergedNpcs.some((existing) => existing.id === npc.id)) {
      mergedNpcs.push(npc);
    }
  }

  const hasResumableProgress = (sess: CampaignState['sessions'][number] | undefined): boolean => {
    if (preserveSessions) return true;
    if (!sess) return false;
    try {
      const source = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
      const raw = source ? readSessionProgressRaw(source, parsed.id, sess.id) : null;
      // Preserve the saved module even if its checkpoint is unreadable. The
      // resume validator must expose the error rather than replace its schema.
      return raw!==null || parsed.activeSessionId===sess.id;
    } catch {
      return false;
    }
  };

  let upgradedSessions = [...parsed.sessions];
  let activeSessionId = parsed.activeSessionId;
  // Only upgrade built-in sessions belonging to this save's own content pack.
  for (const builtinSession of freshDefaults.sessions) {
    const existing = upgradedSessions.find(session => session.sessionNumber === builtinSession.sessionNumber);
    if (!existing) {
      // Preserve legacy Session 1 deletion behavior and never retrofit Session 0.
      if (builtinSession.sessionNumber !== 1 && builtinSession.sessionNumber !== 0) upgradedSessions.push(builtinSession);
    } else if (existing.authoredBy === 'builtin' && !hasResumableProgress(existing) &&
      (existing.schemaVersion ?? 0) < (builtinSession.schemaVersion ?? 1)) {
      upgradedSessions = upgradedSessions.map(session => session.id === existing.id ? builtinSession : session);
      if (activeSessionId === existing.id) activeSessionId = builtinSession.id;
    }
  }

  const migratedApState = migrateApModuleState(parsed.campaignDefinitionId, parsed.apModuleState);
  const migrated = migrateCampaignState({
    ...parsed,
    partyName: deriveDefaultPartyName(parsed, index),
    lastPlayedAt: parsed.lastPlayedAt || new Date().toISOString(),
    roster: sanitizedRoster,
    arcTitle: parsed.arcTitle || freshDefaults.arcTitle,
    overarchingPlot: parsed.overarchingPlot || freshDefaults.overarchingPlot,
    knownNpcs: mergedNpcs,
    sessions: upgradedSessions,
    activeSessionId,
    ...(migratedApState !== undefined ? { apModuleState: migratedApState } : {}),
  });
  const kitted = addSkillKitsOnce(migrated, storage);
  return {...kitted,reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(kitted)};
}
