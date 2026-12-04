import type { CampaignState,CharacterSheet,CompletedSessionRecord,ConsumableItem,DebriefScene,HubScene,PerCharacterSessionDelta,SessionModule,StoryChoiceRecord } from '../../types/pf2e';
import { getBestPcForSkill } from '../pf2eRules';
import type { SkillKey } from '../../types/pf2e';
import { STARSTONE_DEFINITION_ID,starstoneMilestone,starstoneSuppressDefaultMilestone,starstoneNpcTies,starstoneOutfitterAvailable } from '../../data/campaigns/starstone/sessionPolicy';

export interface XpLedgerEntry {
  id: string;
  label: string;
  xp: number;
  category: 'combat' | 'accomplishment' | 'discovery';
}
export function isStarstoneCampaign(campaign:Pick<CampaignState,'campaignDefinitionId'>):boolean{
 return (campaign.campaignDefinitionId??STARSTONE_DEFINITION_ID)===STARSTONE_DEFINITION_ID;
}
export function addXpEntry(entries:XpLedgerEntry[],entry:XpLedgerEntry):XpLedgerEntry[]{
 return entries.some(e=>e.id===entry.id)?entries:[...entries,entry];
}
export function sessionTransitionXp(campaign:Pick<CampaignState,'campaignDefinitionId'>,session:SessionModule,from:string,to:string):XpLedgerEntry|undefined{
 const current=session.nodes[from],target=session.nodes[to];
 if(!current||!target)return undefined;
 if(isStarstoneCampaign(campaign)){
  const award=starstoneMilestone(from,to);
  if(award)return award;
  if(starstoneSuppressDefaultMilestone(from))return undefined;
 }
 if(session.sessionNumber>1){
  if(current.type==='exploration'&&to===current.nextNodeId)return {id:'xp-explore-'+current.id,label:current.title+' (Moderate)',xp:30,category:'accomplishment'};
  if(target.type==='debrief'&&current.type!=='combat'&&current.type!=='downtime')return {id:'xp-climax-resolve-'+current.id,label:current.title+' (Moderate)',xp:30,category:'accomplishment'};
 }
}
export function canAccessSessionMerchant(campaign:Pick<CampaignState,'campaignDefinitionId'>,session:SessionModule,nodeId:string):boolean{
 const node=session.nodes[nodeId];
 return !!node&&((isStarstoneCampaign(campaign)&&starstoneOutfitterAvailable(nodeId))||
  (session.sessionNumber>1&&(node.type==='hub'||node.type==='conversation')));
}
export function resolveSessionSkillActor(party:CharacterSheet[],active:CharacterSheet|undefined,auto:boolean,skill?:SkillKey,bgKeyword?:string):CharacterSheet|undefined{
 if(!auto)return active;
 if(skill)return getBestPcForSkill(party,skill)??party[0];
 if(bgKeyword){
  const kw=bgKeyword.toLowerCase();
  const match=party.find(pc=>`${pc.background} ${pc.backgroundSummary} ${pc.personalHooks} ${pc.className}`.toLowerCase().includes(kw));
  if(match)return match;
 }
 return party[0];
}

interface CompletionInput {
 campaign:Pick<CampaignState,'campaignDefinitionId'|'worldFlags'>;
 session:SessionModule;debrief:DebriefScene;party:CharacterSheet[];
 visitedLeadIds:string[];noticedSeeds:string[];totalEarnedXp:number;
 lootFound:readonly {name:string;assignedToPcId:string}[];
 purchasedConsumablesByPc:Record<string,ConsumableItem[]>;consumablesUsedByPc:Record<string,string[]>;
 sessionFlags:string[];trialActiveMs:number;trialTimingPartial:boolean;xpLedger:XpLedgerEntry[];
 visitedNodes:string[];adjudicationNotes:string[];storyChoices:StoryChoiceRecord[];reflectionQuestion:string;completedAt:string;
}
export function buildCompletedSessionRecord(input:CompletionInput):CompletedSessionRecord {
 const {debrief,session,party,visitedLeadIds,noticedSeeds,totalEarnedXp,lootFound,purchasedConsumablesByPc,consumablesUsedByPc,sessionFlags,campaign,trialActiveMs,trialTimingPartial,xpLedger,visitedNodes,adjudicationNotes,storyChoices,reflectionQuestion,completedAt}=input;
    const hubNode = Object.values(session.nodes).find((n): n is HubScene => n.type === 'hub');
    const skippedLeads = hubNode
      ? hubNode.leads.filter((l) => !visitedLeadIds.includes(l.id)).map((l) => l.title)
      : [];

    const allSeedIds = session.foreshadowingSeeds.map((s) => s.id);
    const missedSeeds = allSeedIds.filter((id) => !noticedSeeds.includes(id));

    const earnedXpFinal = session.advancementXp ?? (totalEarnedXp > 0 ? totalEarnedXp : debrief.xpAward);

    const perCharacterDeltas: PerCharacterSessionDelta[] = party.map((pc) => {
      const nextXp = pc.xp + earnedXpFinal;
      const leveledUp = nextXp >= 1000;
      const newLevel = leveledUp ? pc.level + 1 : pc.level;
      const claimed = lootFound.filter((l) => l.assignedToPcId === pc.id).map((l) => l.name);
      const bought = (purchasedConsumablesByPc[pc.id] ?? []).map((b) => `${b.name} (Purchased)`);
      const used = consumablesUsedByPc[pc.id] ?? [];
      const ties=isStarstoneCampaign(campaign)?starstoneNpcTies(sessionFlags,session.sessionNumber):[];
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
        reputationChange: `+${debrief.reputationAward} ${debrief.factionAffected}`,
        newNpcTies: ties,
      };
    });

    return {
      sessionId: session.id,
      sessionNumber: session.sessionNumber,
      title: session.title,
      completedAt,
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
      flagsEarned: sessionFlags.filter((f) => !campaign.worldFlags.includes(f)),
      noticedSeeds,
      missedSeeds,
      adjudicationNotes,
      chronicleSummary: debrief.baseSummary,
      perCharacterDeltas,
      storyChoices,
      reflectionQuestion,
    };
}
