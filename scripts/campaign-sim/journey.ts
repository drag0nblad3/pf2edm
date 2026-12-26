import type {CampaignState,CharacterSheet,ExplorationHotspot,SessionModule,SessionNode,SessionCompletionExtras,StoryChoiceRecord} from '../../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt,requiresExplorationCheck,explorationLock} from '../../src/lib/campaignExploration';
import {reserveExplorationResult} from '../../src/lib/campaigns/explorationAttempts';
import {resolveSceneRoute,sceneExitIssue,combatCompletionFlag} from '../../src/lib/campaigns/sceneRoutes';
import {hubLeadAvailable,hubSegmentsSpent} from '../../src/lib/campaigns/hubProgress';
import {reserveChallengeCompletion} from '../../src/lib/campaigns/challengeSettlement';
import {challengeReward} from '../../src/lib/campaigns/challengeRewards';
import {buildCompletedSessionRecord} from '../../src/lib/campaigns/sessionDebrief';
import {sessionCompletionIssue,settleCompletedSession} from '../../src/lib/campaigns/sessionSettlement';
import {sessionLaunchIssue} from '../../src/lib/campaigns/sessionLaunch';
import {commitCampaignLevelUp,reviewCampaignLevelUp,settleSavedPlanLevel} from '../../src/lib/campaigns/campaignLevelUp';
import {milestoneLevel} from '../../src/lib/campaigns/milestoneAdvancement';
import {migrateCampaignState} from '../../src/lib/campaigns/stateMigration';
import {simulateChallenge,type ChallengeRun} from './challenges';
import {hotspotMinutes,sceneTravel} from '../../src/lib/campaigns/explorationTime';
import {adjustApEncounter} from '../../src/lib/campaigns/apFramework/compiler';
import {getAdventurePathModule} from '../../src/lib/campaigns/apFramework/registry';
import {simulateEncounter,type EncounterRun} from './encounter';
import {settleEmergencyRecovery,wakeStableHeroes,downtimeRecovery} from './recovery';
import {playConversation,playDowntime,type NarrativePlay} from './narrative';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../../src/lib/rules/resolution/checks';
import {applyCombatCarrySettlement} from '../../src/lib/combatCarriedItems';
import {projectCompanionVitality,companionVitality} from '../../src/lib/campaigns/companionVitality';
import {projectSessionConsumables} from '../../src/lib/campaigns/sessionConsumables';
import {chapterEntryRecovery,chapterEntryConditions,captureChapterRecovery} from '../../src/lib/campaigns/chapterRecovery';
import {completeSessionGameTime,campaignElapsedSeconds} from '../../src/lib/campaigns/campaignElapsedTime';
import {advanceMinutes,encounterMinutes,recordForensicMedicine,canTakeDailyRestNow,resolveNodeRestRules,takeDailyRest,nightlyRestHp,nightlyConditionReduction} from '../../src/lib/restTracking';
import {settleNightlyVitality} from '../../src/lib/rules/integration/sessionVitality';
import {refreshSlots,hasSpentResources} from '../../src/lib/spellcasting';
import {refreshDailyResources} from '../../src/lib/dailyResources';
import {recoverOwnedCompanion} from '../../src/lib/pf2eCompanions';
import {reconcileConsumableInventory} from '../../src/lib/inventorySynthesis';
import type {XpLedgerEntry} from '../../src/lib/campaigns/sessionProgress';
import {combatLoot,hotspotLoot,forgeVaultRunes,type SimDrop} from './loot';

/** Attempts at a fight or challenge before the journey auto-wins it. */
export const FIGHT_ATTEMPTS=3;
export const activeParty=(state:CampaignState)=>state.roster.filter(pc=>state.activePartyIds.includes(pc.id));
export type RouteRun={status:'settled'|'blocked';scenes:string[];actualChecks:number;fixtures:{nodeId:string;kind:string;detail?:string}[];reason?:string;state:CampaignState;combatRuns?:{nodeId:string;run:EncounterRun}[];challengeRuns?:ChallengeRun[];runeTransfers?:string[]};
/** Actual milestone transactions, never force level or edit ability scores. */
export function advanceEarned(state:CampaignState):{state:CampaignState;reason?:string}{
 const level=milestoneLevel(state);
 for(const id of state.activePartyIds){
  while(state.roster.find(pc=>pc.id===id)!.level<level){
   const pc=state.roster.find(p=>p.id===id)!;
   const review=reviewCampaignLevelUp(state,pc);
   if(!review.ok)return {state,reason:pc.name+' level '+(pc.level+1)+': '+review.reason};
   const next=commitCampaignLevelUp(state,id,undefined,undefined,'2026-12-11T00:00:00Z');
   if(next===state||next.roster.find(p=>p.id===id)?.level!==pc.level+1)return {state,reason:pc.name+' advancement failed'};
   state=next;
  }
 }
 return {state};
}
/** Independent encounter probes after an upstream journey blocker use real
 * saved-plan advancement, never fake stats. This does NOT earn milestones. */
export function isolatedParty(state:CampaignState,level:number):{party:CharacterSheet[];state:CampaignState;reason?:string}{
 const party:CharacterSheet[]=[];
 for(const pc of activeParty(state)){
  let current=pc;
  if(current.level>level)return {party:[],state,reason:'Cannot downlevel '+pc.name};
  while(current.level<level){
   const next=settleSavedPlanLevel(current,!!state.variantRules?.freeArchetype);
   if(!next.ok)return {party:[],state,reason:pc.name+' level '+(current.level+1)+': '+next.reason};
   current=next.character;
  }
  // An independent probe starts rested: it must not inherit the HP the
  // continuous journey had when it stopped (the roster records that).
  party.push({...current,currentHp:current.maxHp});
 }
 return {party,state:{...state,roster:state.roster.map(pc=>party.find(p=>p.id===pc.id)??pc)}};
}
/** One ordinary route. Combat/challenge/dialogue/downtime receipts are
 * explicitly labelled fixtures. No synthetic success for unresolved skills. */
export function simulateRoute(state:CampaignState,session:SessionModule,native?:{seed:number;maxRounds:number}):RouteRun{
 let party=activeParty(state);
 const combatRuns:{nodeId:string;run:EncounterRun}[]=[],challengeRuns:ChallengeRun[]=[],noticedSeeds:string[]=[],consumablesUsedByPc:Record<string,string[]>={};
 let recovery=chapterEntryRecovery(state,session,party);
 let clock=recovery.clock,immunity=recovery.battleMedicineImmunity;
 if(native){
  const conditions=chapterEntryConditions(party,clock);
  party=party.map(pc=>({...pc,persistentConditions:conditions[pc.id],heroPoints:1,battleMedicineImmuneFrom:immunity[pc.id]??[]}));
 }
 const restedScenes=new Set<string>();
 const lootFound:SimDrop[]=[];let lootCoinGp=0;
 const storyChoices:StoryChoiceRecord[]=[];
 const scenes:string[]=[],fixtures:RouteRun['fixtures']=[],flags=[...state.worldFlags],leads:string[]=[],ledger:XpLedgerEntry[]=[];
 let actualChecks=0,id=session.startNodeId;
 const blocked=(reason:string):RouteRun=>({status:'blocked',scenes,actualChecks,fixtures,reason,state,combatRuns,challengeRuns});
 const launch=sessionLaunchIssue(state,session,party);
 if(launch)return blocked('Launch: '+launch);
 const active={...state,activeSessionId:session.id};
 try{
  for(let step=0;step<Math.max(100,Object.keys(session.nodes).length*5);step++){
   const authored:SessionNode=session.nodes[id];
  // The fight as the app stages it, with what the campaign's flags change.
  const node:SessionNode=authored.type==='combat'?{...authored,encounter:adjustApEncounter(getAdventurePathModule(active.campaignDefinitionId),active,authored.encounter,flags)}:authored;
   if(!node)return blocked('Unknown scene '+id);
   scenes.push(id);
   if(node.type==='debrief'){
    let record=buildCompletedSessionRecord({campaign:active,session,party,visitedLeadIds:leads,noticedSeeds,totalEarnedXp:ledger.reduce((n,x)=>n+x.xp,0),lootFound,purchasedConsumablesByPc:{},consumablesUsedByPc,sessionFlags:flags,trialActiveMs:0,trialTimingPartial:false,xpLedger:ledger,visitedNodes:scenes,adjudicationNotes:[],storyChoices,reflection:{id:'simulation-fixture',question:'What happened?',reason:'diagnostic'}},node);
    if(native){
     const gameTime=completeSessionGameTime(clock);
     if(!gameTime)return blocked('Invalid simulated elapsed time');
     record={...record,gameTime,recoveryState:captureChapterRecovery(clock,immunity)};
    }
    const issue=sessionCompletionIssue(active,record);if(issue)return blocked('Debrief: '+issue);
    const hp=Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp]));
    const extras:SessionCompletionExtras|undefined=native?{
     partyConditions:Object.fromEntries(party.map(pc=>[pc.id,pc.persistentConditions??[]])),
     partyShieldHp:Object.fromEntries(party.filter(pc=>pc.shield).map(pc=>[pc.id,pc.shield!.currentHp])),
     partyDaily:Object.fromEntries(party.filter(pc=>pc.daily).map(pc=>[pc.id,pc.daily!])),
     partyFocus:Object.fromEntries(party.map(pc=>[pc.id,pc.focusPointsCurrent])),
     partyCasters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters])),
     partyCompanionHp:companionVitality(party),remainingGoldGp:Math.round(((state.treasuryGp??0)+lootCoinGp)*100)/100,debriefGoldAwardPerPc:node.goldAwardPerPc,
     lootFound,purchasedConsumablesByPc:{},consumablesUsedByPc
    }:undefined;
    const settled=settleCompletedSession(active,record,flags,noticedSeeds,{faction:node.factionAffected,amount:node.reputationAward},hp,extras);
    if(settled.completedSessions.length!==state.completedSessions.length+1)return blocked('Debrief did not settle');
    const earned=advanceEarned(settled);
    if(earned.reason)return {...blocked('Advancement: '+earned.reason),state:earned.state};
    // Between chapters: etch recovered weapon runes at the Grand Lodge.
    const forged=native?forgeVaultRunes(downtimeRecovery(earned.state)):{campaign:earned.state,summaries:[]};
    return {status:'settled',scenes,actualChecks,fixtures,combatRuns,challengeRuns,runeTransfers:forged.summaries,state:migrateCampaignState(JSON.parse(JSON.stringify(forged.campaign)))};
   }
   // Only use an authored legal full-rest window, and keep the production
   // nightly HP recovery (not full heal), slot/daily reset and elapsed time.
   // Preparation choices remain the party's existing choices.
   if(native&&node.type!=='combat'&&!restedScenes.has(id)&&
      party.some(pc=>pc.currentHp<pc.maxHp||pc.focusPointsCurrent<pc.focusPointsMax||pc.spellcasters.some(sc=>hasSpentResources(sc)))&&
      !party.some(pc=>pc.persistentConditions?.some(c=>c.name==='Dying'))&&canTakeDailyRestNow(clock,resolveNodeRestRules(node)).allowed){
    restedScenes.add(id);
    party=party.map(pc=>{
     const rest=settleNightlyVitality(pc,pc.currentHp,pc.persistentConditions??[],nightlyRestHp(pc),nightlyConditionReduction(pc));
     return {...pc,currentHp:rest.hp,persistentConditions:rest.conditions,spellcasters:pc.spellcasters.map(refreshSlots),
      focusPointsCurrent:pc.focusPointsMax,daily:refreshDailyResources(pc,pc.daily),companions:pc.companions?.map(c=>recoverOwnedCompanion(c,pc.level)),
      battleMedicineImmuneFrom:[],battleMedicineImmuneUntilRound:{}};
    });
    clock=takeDailyRest(clock,'Simulation: legal daily rest and preparations');immunity={};
   }
   const ref={current:{} as Record<string,string>};
   const exitState=()=>({flags,visitedLeadIds:leads,discoveredMarkerIds:[],hotspotResults:ref.current,xpLedger:ledger});
   let target:string|undefined,authorizedLeadId:string|undefined;
   if(node.type==='hub'){
    // Native journeys visit every lead the hub's time budget allows, not
    // just the minimum, so optional scenes are played too.
    const lead=node.leads.find(l=>!leads.includes(l.id)&&hubLeadAvailable(node,l,leads,flags));
    if(hubSegmentsSpent(node,leads)<(node.minTimeSegmentsRequired??0)||native&&lead){
     if(!lead)return blocked(id+': no legal remaining lead');
     target=lead.targetNodeId;authorizedLeadId=lead.id;
    }else target=node.climaxNodeId;
   }else{
    const nextNodeId=node.type==='infiltration'?node.cleanNextNodeId:node.nextNodeId;
    if(!nextNodeId)return blocked(id+': no next scene');
    target=nextNodeId;
    if(node.type==='exploration'){
     const attempt=(h:ExplorationHotspot)=>{
      if(h.utilitySpell||h.squeeze||h.animalEmpathy||ref.current[h.id])return false;
      const check=resolveExplorationCheck(h,party,'auto');
      if(requiresExplorationCheck(h)&&!check)return false;
      const result=resolveExplorationAttempt(h,check,()=>10);
      if(!result||!reserveExplorationResult(ref,node,h.id,result.narrative))return false;
      if(result.check)actualChecks++;
      if(native)clock=advanceMinutes(clock,hotspotMinutes(h,check?.actor),'Simulated exploration attempt');
      if(result.succeeded&&h.setFlagOnSuccess&&!flags.includes(h.setFlagOnSuccess))flags.push(h.setFlagOnSuccess);
      if(result.succeeded&&native){const loot=hotspotLoot(session.id,id,h,check?.actor?.id??party[0].id);lootFound.push(...loot.drops);lootCoinGp+=loot.coinGp;}
      return true;
     };
     for(const group of node.requiredAttemptGroups??[])if(!node.hotspots.filter(h=>h.exclusiveGroup===group).some(attempt))return blocked(id+': no legal skill in required group '+group);
     for(const h of node.hotspots){if(!explorationLock(node,ref.current)&&Object.keys(ref.current).length)break;attempt(h);}
     const lock=explorationLock(node,ref.current);
     if(lock)return blocked(id+': '+lock);
     if(node.hazardPlacements?.length)fixtures.push({nodeId:id,kind:'hazard-not-attempted'});
    }else if(node.type==='combat'){
     if(native){
      // The roster stays authoritative for spell acquisition; temporary
      // encounter resources are carried in the actual deployed party.
      const startSeconds=campaignElapsedSeconds(active,{sessionId:session.id,clock});
      if(startSeconds===undefined)return blocked('Missing elapsed campaign clock for '+id);
      // Like a player reloading: replay a lost or stuck fight from the same
      // start, then auto-win it (a labelled fixture) so the journey reaches
      // every later chapter. The party keeps its pre-fight state.
      let result:EncounterRun|undefined;
      // Tyler (2026-12-12): a won fight that kills a hero is a failed attempt.
      const killed=(r:EncounterRun)=>Object.values(r.settlement?.conditionsByPc??{}).some(cs=>cs.some(c=>c.name==='Dead'));
      const won=(r?:EncounterRun)=>r?.status==='victory'&&!!r.settlement&&!killed(r);
      for(let attempt=0;attempt<FIGHT_ATTEMPTS&&!won(result);attempt++){
       result=simulateEncounter(active,party,node.encounter,flags,(native.seed+combatRuns.length)>>>0,native.maxRounds,startSeconds);
       combatRuns.push({nodeId:id,run:result});
      }
      const before={party,clock,immunity,uses:structuredClone(consumablesUsedByPc)};
      const autoWin=(last:string)=>{
       fixtures.push({nodeId:id,kind:'combat-auto-win',detail:FIGHT_ATTEMPTS+' attempts; last '+last});
       const loot=combatLoot(session.id,id,node.encounter,{} as Parameters<typeof combatLoot>[3],party);lootFound.push(...loot.drops);lootCoinGp+=loot.coinGp;
       clock=advanceMinutes(clock,encounterMinutes(result?.round??1),'Simulated encounter (auto-win)');
      };
      if(!won(result)||!result?.settlement){
       autoWin(result&&killed(result)?'victory with a hero dead':result?.status+(result?.reason?': '+result.reason.slice(0,200):''));
      }else{
      const payload=result.settlement;
      const nextImmunity=payload.battleMedicineImmunity??immunity;
      clock=recordForensicMedicine(clock,immunity,nextImmunity,party,clock.totalMinutes);
      clock=advanceMinutes(clock,encounterMinutes(result.round),'Simulated encounter');
      immunity=nextImmunity;
      const uses=payload.consumableExpendituresByPc??payload.consumablesUsedByPc;
      for(const [owner,entries] of Object.entries(uses))(consumablesUsedByPc[owner]??=[]).push(...entries);
      party=party.map(pc=>{
       const owner=pc.id;
       const carry=payload.carryByPc?.[owner];
       const physical=carry?applyCombatCarrySettlement(pc,carry):pc;
       const projected=projectCompanionVitality(physical,payload.companionHpByPc?.[owner]);
       const stock=projectSessionConsumables(projected.consumables,uses[owner]??[]);
       return {...reconcileConsumableInventory(projected,stock),
        currentHp:payload.survivingHp[owner]??pc.currentHp,
        persistentConditions:payload.conditionsByPc?.[owner]??pc.persistentConditions,
        spellcasters:payload.spellcastersByPc?.[owner]??pc.spellcasters,
        focusPointsCurrent:payload.focusByPc?.[owner]??pc.focusPointsCurrent,
        daily:payload.dailyByPc?.[owner]??pc.daily,
        heroPoints:payload.heroPointsByPc?.[owner]??pc.heroPoints,
        battleMedicineImmuneFrom:immunity[owner]??[],
        shield:pc.shield?{...pc.shield,currentHp:payload.shieldHpByPc?.[owner]??pc.shield.currentHp}:undefined
       };
      });
      // Live play cannot leave the encounter until Dying is resolved
      // (Session Vitality gate); use the same production recovery owner.
      if(party.some(pc=>pc.currentHp<=0||pc.persistentConditions?.some(c=>c.name==='Dying'))){
       const recovered=settleEmergencyRecovery(party,dieRollerFromRandom(new SeededRandom((native.seed+7919*combatRuns.length)>>>0)));
       party=recovered.party;
       for(const [owner,entries] of Object.entries(recovered.used))(consumablesUsedByPc[owner]??=[]).push(...entries);
       clock=advanceMinutes(clock,0.1*recovered.rounds,'Simulated recovery rounds');
       if(recovered.reason)return blocked(id+': '+recovered.reason);
       const awake=wakeStableHeroes(party);party=awake.party;
       if(awake.woke)clock=advanceMinutes(clock,10,'Simulated wait: stable heroes wake (Unconscious)');
      }
      if(party.some(pc=>pc.persistentConditions?.some(c=>c.name==='Dead'))){
       // Died during recovery: same rule, from the pre-fight state.
       party=before.party;clock=before.clock;immunity=before.immunity;for(const k of Object.keys(consumablesUsedByPc))delete consumablesUsedByPc[k];Object.assign(consumablesUsedByPc,before.uses);
       autoWin('victory, then a hero died during recovery');
      }else{
      if(payload.completedObjectiveFlags?.length)flags.push(...payload.completedObjectiveFlags);
      const loot=combatLoot(session.id,id,node.encounter,payload,party);lootFound.push(...loot.drops);lootCoinGp+=loot.coinGp;
      const done=result.completedObjectiveIds??[],missed=(node.encounter.objectives??[]).filter(o=>!done.includes(o.id));
      if(missed.length)fixtures.push({nodeId:id,kind:'secondary-objectives-incomplete',detail:missed.map(o=>o.id).join(' ')});
      }
      }
     }else fixtures.push({nodeId:id,kind:'combat-victory'});
     flags.push(combatCompletionFlag(session.id,id),node.victoryFlag);
     ledger.push({id:'xp-combat-'+id,label:node.title,xp:node.encounter.xpReward??0,category:'combat'});
    }else if(node.type==='influence'||node.type==='chase'||node.type==='infiltration'){
     let clean=true;
     if(native){
      let run:ChallengeRun|undefined;
      for(let attempt=0;attempt<FIGHT_ATTEMPTS&&run?.status!=='completed';attempt++){
       run=simulateChallenge(node,party,(native.seed+100+challengeRuns.length)>>>0);
       challengeRuns.push(run);
      }
      if(!run)return blocked(id+': challenge not attempted');
      if(run.status!=='completed'){
       // Same reload-then-auto-complete rule as fights, on the clean path.
       fixtures.push({nodeId:id,kind:node.type+'-auto-complete',detail:FIGHT_ATTEMPTS+' attempts; last '+run.outcome+(run.reason?': '+run.reason.slice(0,200):'')});
       run={...run,status:'completed',outcome:node.type==='infiltration'?'clean':node.type==='chase'?'won':run.outcome};
      }
      clean=node.type==='infiltration'?run.outcome==='clean':node.type==='chase'?run.outcome==='won':true;
      if(node.type==='infiltration')target=clean?node.cleanNextNodeId:node.blownNextNodeId;
      flags.push(...run.flags);noticedSeeds.push(...run.noticedSeeds);actualChecks+=run.checks;
      clock=advanceMinutes(clock,run.minutes,'Simulated '+node.type);
      if(node.type==='infiltration')fixtures.push({nodeId:id,kind:'infiltration-loot-not-projected'});
     }else fixtures.push({nodeId:id,kind:node.type+'-completion'});
     const receipt=reserveChallengeCompletion(node,id,flags,clean);
     if(!receipt)return blocked(id+': challenge completion gate');
     flags.push(...receipt);ledger.push(challengeReward(state,node,clean));
    }else if(native&&(node.type==='conversation'||node.type==='downtime')){
     const known=[...(state.choiceLog??[]),...storyChoices];
     const play:NarrativePlay=node.type==='conversation'?playConversation(session,node,party,flags,known,dieRollerFromRandom(new SeededRandom((native.seed+31*scenes.length)>>>0))):playDowntime(session,node,party,flags,known);
     for(const f of play.flags)if(!flags.includes(f))flags.push(f);
     noticedSeeds.push(...play.seeds.filter(x=>!noticedSeeds.includes(x)));storyChoices.push(...play.choices);actualChecks+=play.checks;
     clock=advanceMinutes(clock,play.minutes,'Simulated '+node.type);
     if(!play.options)fixtures.push({nodeId:id,kind:node.type+'-no-open-option'});
    }else fixtures.push({nodeId:id,kind:node.type+'-not-executed'});
   }
   const issue=sceneExitIssue(session,id,target,exitState(),authorizedLeadId);
   if(issue)return blocked(id+' -> '+target+': '+issue);
   if(authorizedLeadId)leads.push(authorizedLeadId);
   const route=resolveSceneRoute(session,id,target,flags);
   flags.push(...route.earned);
   if(native){
    const to=session.nodes[route.targetId];if(!to)return blocked('Missing route destination '+route.targetId);
    clock=advanceMinutes(clock,sceneTravel(node,to,scenes.includes(to.id)).minutes,'Simulated scene travel');
    const conditions=chapterEntryConditions(party,clock);
    party=party.map(pc=>({...pc,persistentConditions:conditions[pc.id]}));
   }
   id=route.targetId;
  }
  return blocked('Scene traversal budget exhausted at '+id);
 }catch(error){return blocked(id+': '+(error instanceof Error?error.message:String(error)));}
}
