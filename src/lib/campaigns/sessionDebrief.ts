import {consumableUseLabels} from './sessionInventory';
import {usesMilestoneAdvancement,milestoneLevel} from './milestoneAdvancement';
import type { CampaignState, CharacterSheet, CharacterNote, CompletedSessionRecord, ConsumableItem, DebriefScene, HubScene, PerCharacterSessionDelta, SessionModule, StoryChoiceRecord } from '../../types/pf2e';
import {settleNarrativeFlags} from './campaignNarrative';
import type { ResolvedReflection } from '../storyChoices';
import type { XpLedgerEntry, SavedSessionProgress } from './sessionProgress';

export interface SessionDebriefContext {
  campaign: CampaignState;
  session: SessionModule;
  party: CharacterSheet[];
  visitedLeadIds: string[];
  noticedSeeds: string[];
  totalEarnedXp: number;
  lootFound: SavedSessionProgress['lootFound'];
  purchasedConsumablesByPc: Record<string, ConsumableItem[]>;
  consumablesUsedByPc: Record<string, string[]>;
  sessionFlags: string[];
  trialActiveMs: number;
  trialTimingPartial: boolean;
  xpLedger: XpLedgerEntry[];
  visitedNodes: string[];
  adjudicationNotes: string[];
  storyChoices: StoryChoiceRecord[];
  reflection: ResolvedReflection;
}

export const buildSessionReflectionNotes = (party: CharacterSheet[], session: SessionModule, reflectionAnswers: Record<string, string>, reflection: ResolvedReflection): CharacterNote[] =>
    party
      .filter((pc) => reflectionAnswers[pc.id]?.trim())
      .map((pc) => ({
        id: `note-reflection-${session.id}-${pc.id}`,
        characterId: pc.id,
        characterName: pc.name,
        sessionNumber: session.sessionNumber,
        kind: 'reflection' as const,
        prompt: reflection.question,
        text: reflectionAnswers[pc.id].trim(),
        source: session.title,
        createdAt: new Date().toISOString(),
      }));

  // ---------- Build Debrief Record & Per-Character Changes ----------
export function buildCompletedSessionRecord({ campaign, session, party, visitedLeadIds, noticedSeeds, totalEarnedXp, lootFound, purchasedConsumablesByPc, consumablesUsedByPc, sessionFlags, trialActiveMs, trialTimingPartial, xpLedger, visitedNodes, adjudicationNotes, storyChoices, reflection }: SessionDebriefContext, debrief: DebriefScene): CompletedSessionRecord {
    const hubNode = Object.values(session.nodes).find((n): n is HubScene => n.type === 'hub');
    const skippedLeads = hubNode
      ? hubNode.leads.filter((l) => !visitedLeadIds.includes(l.id)).map((l) => l.title)
      : [];

    const allSeedIds = session.foreshadowingSeeds.map((s) => s.id);
    const missedSeeds = allSeedIds.filter((id) => !noticedSeeds.includes(id));

    const milestone = usesMilestoneAdvancement(campaign);
    const earnedXpFinal = milestone ? totalEarnedXp : session.advancementXp ?? (totalEarnedXp > 0 ? totalEarnedXp : debrief.xpAward);

    const earnedFlags = debrief.setsFlag ? [...new Set([...sessionFlags, debrief.setsFlag])] : sessionFlags;
    const ties=settleNarrativeFlags(campaign,earnedFlags,party.map(p=>p.id)).ties;
    const perCharacterDeltas: PerCharacterSessionDelta[] = party.map((pc) => {
      const nextXp = pc.xp + earnedXpFinal;
      const newLevel = milestone ? Math.max(pc.level,milestoneLevel(campaign,session.sessionNumber)) : Math.min(20,pc.level + (nextXp >= 1000 ? 1 : 0));
      const leveledUp = newLevel > pc.level;
      const claimed = lootFound.filter((l) => l.assignedToPcId === pc.id).map((l) => l.name);
      const bought = (purchasedConsumablesByPc[pc.id] ?? []).map((b) => `${b.name} (Purchased)`);
      const used=consumableUseLabels(pc,purchasedConsumablesByPc[pc.id]??[],lootFound,consumablesUsedByPc[pc.id]??[]);

      return {
        characterId: pc.id,
        characterName: pc.name,
        previousLevel: pc.level,
        newLevel,
        leveledUp,
        xpGained: earnedXpFinal,
        goldGained: debrief.goldAwardPerPc,
        lootClaimed: [...claimed, ...bought],
        consumablesUsed: used,
        consumableExpenditures:[...(consumablesUsedByPc[pc.id]??[])],
        reputationChange: `+${debrief.reputationAward} ${debrief.factionAffected}`,
        newNpcTies: ties,
      };
    });

    return {
      sessionId: session.id,
      sessionNumber: session.sessionNumber,
      title: session.title,
      completedAt: new Date().toISOString(),
      trialMetrics: {
        schemaVersion: session.schemaVersion ?? 0,
        activeSeconds: Math.round(trialActiveMs / 1000),
        timingPartial: trialTimingPartial,
        earnedXp: totalEarnedXp,
        combatsCompleted: xpLedger.filter(entry => entry.category === 'combat').length,
        bypassesCompleted: xpLedger.filter(entry => entry.id.startsWith('xp-route-')).length,
      },
      partyIds: party.map((p) => p.id),
      partyNames: party.map((p) => p.name),
      visitedNodes,
      skippedLeads,
      flagsEarned: earnedFlags.filter((f) => !campaign.worldFlags.includes(f)),
      noticedSeeds,
      missedSeeds,
      adjudicationNotes,
      chronicleSummary: debrief.chronicleSummary ?? debrief.baseSummary,
      perCharacterDeltas,
      storyChoices,
      reflectionQuestion: reflection.question,
    };
  }
