import {checkChapterRecovery} from './campaign-chapter-recovery.cases';
import {checkCompanionVitality} from './campaign-companion-vitality.cases';
import {sceneDowntimeProgress,saveSceneDowntimeProgress} from '../src/lib/campaigns/downtimeVignettes';
import {prepareDowntimeProject} from '../src/lib/campaignDowntime';
import {settleNarrativeFlags} from '../src/lib/campaigns/campaignNarrative';
import {recoverDuringDowntime} from '../src/lib/campaignDowntime';
import {sessionEntryResources,reconcileSessionCasters} from '../src/lib/campaigns/sessionEntryResources';
import assert from 'node:assert/strict';
import type {CampaignState} from '../src/types/pf2e';
import {campaignElapsedSeconds,campaignElapsedEvent,completeSessionGameTime} from '../src/lib/campaigns/campaignElapsedTime';
import {settleCompletedSession} from '../src/lib/campaigns/sessionSettlement';
import {settleDowntimeActivity} from '../src/lib/campaignDowntime';
export function checkCampaignElapsedTime(original:CampaignState,custom:CampaignState){
 checkChapterRecovery(original);
 checkCompanionVitality(original);
 // Campaign game-time history is independent of playtest wall time and save slot.
 {
  const session=original.sessions.find(s=>s.sessionNumber===1)!;
  assert.ok((session.downtimeDays??0)>=3);
  const record:import('../src/types/pf2e').CompletedSessionRecord={
   sessionId:session.id,sessionNumber:session.sessionNumber,title:session.title,completedAt:'2026-01-01T00:00:00Z',
   partyIds:[],partyNames:[],visitedNodes:[],skippedLeads:[],flagsEarned:[],noticedSeeds:[],missedSeeds:[],
   adjudicationNotes:[],chronicleSummary:'',perCharacterDeltas:[],gameTime:completeSessionGameTime({totalMinutes:70})
  };
  assert.equal(campaignElapsedSeconds(original),0);
  assert.equal(campaignElapsedSeconds({...original,activeSessionId:session.id},{sessionId:session.id,clock:{totalMinutes:70}}),4200);
  assert.deepEqual(completeSessionGameTime({totalMinutes:1.1}),{elapsedSeconds:66,downtimeDays:0});
  assert.equal(completeSessionGameTime({totalMinutes:.01}),undefined);
  assert.equal(completeSessionGameTime({totalMinutes:-1}),undefined);
  assert.equal(completeSessionGameTime({totalMinutes:Infinity}),undefined);
  const settled=settleCompletedSession(original,record,[],[],{faction:'Grand Archive',amount:0},{});
  assert.equal(campaignElapsedSeconds(settled),4200);
  assert.equal(settleCompletedSession(settled,record,[],[],{faction:'Grand Archive',amount:0},{}),settled);
  const first=settled.roster[0],second=settled.roster[1];
  const plan=prepareDowntimeProject(settled,first.id,'Research',1,'Study ledger')!;
  const recorded=settleDowntimeActivity(settled,plan.entry,plan.expectedUsed);
  assert.equal(settleDowntimeActivity(recorded,plan.entry,plan.expectedUsed),recorded);
  assert.equal(prepareDowntimeProject({...settled,activeSessionId:'next'},first.id,'Research',1,'Study ledger'),undefined);
  const scene=(id:string,vignetteId:string)=>({id,type:'downtime',vignettes:[{id:vignetteId,responses:[{id:'reply'}]}]}) as import('../src/types/pf2e').DowntimeScene;
  const a=scene('first','v1'),b=scene('second','v2'),ids=[first.id];
  const legacy={[first.id]:{vignetteId:'v1',responseId:'reply'}};
  assert.deepEqual(sceneDowntimeProgress(a,ids,legacy),legacy);
  assert.deepEqual(sceneDowntimeProgress(b,ids,legacy),{});
  const saved=saveSceneDowntimeProgress(a,ids,legacy,legacy);
  const combined=saveSceneDowntimeProgress(b,ids,saved,{[first.id]:{vignetteId:'v2',responseId:'reply'}});
  assert.deepEqual(sceneDowntimeProgress(a,ids,combined),legacy);
  assert.equal(sceneDowntimeProgress(b,ids,combined)[first.id].vignetteId,'v2');
  const flags=['valsin_impressed','valsin_impressed'];
  const consequence=settleNarrativeFlags(original,flags,[first.id]);
  const valsin=consequence.npcs.find(n=>n.id==='npc-ambrus-valsin')!;
  assert.equal(valsin.attitude,'Helpful');
  assert.ok(valsin.recognizedCharacters[first.id]);
  assert.equal(valsin.recognizedCharacters[second.id],original.knownNpcs.find(n=>n.id===valsin.id)?.recognizedCharacters[second.id]);
  assert.equal(consequence.ties.length,1);
  assert.deepEqual(settleNarrativeFlags({...original,worldFlags:[...original.worldFlags,...flags],knownNpcs:consequence.npcs},flags,[second.id]).ties,[]);
  assert.deepEqual(settleNarrativeFlags(custom,flags,[first.id]).ties,[]);
  const injured={...first,currentHp:1,persistentConditions:[{name:'Fatigued' as const}]};
  const rest=recoverDuringDowntime(injured,1);
  assert.ok(rest.currentHp>1);
  assert.equal(rest.persistentConditions?.some(c=>c.name==='Fatigued'),false);
  assert.equal(recoverDuringDowntime({...injured,currentHp:0},1).currentHp,0);
  // Settlement -> serialized roster -> next chapter / restart must not reset
  // focus, daily expenditure or prepared slots without a recovery event.
  const caster=original.roster.find(p=>p.spellcasters.some(sc=>(sc.slotsMax[1]??0)>0))!;
  const sheet={...caster,focusPointsMax:Math.max(1,caster.focusPointsMax),focusPointsCurrent:0,daily:{...caster.daily,investmentsUsed:3,medicOverrideUsed:true},spellcasters:caster.spellcasters.map(sc=>({...sc,slotsUsed:{...sc.slotsUsed,1:1}}))};
  const serialized=JSON.parse(JSON.stringify(sheet)) as typeof sheet;
  const entry=sessionEntryResources([serialized]);
  assert.equal(entry.focus[sheet.id],0);
  assert.equal(entry.daily[sheet.id].investmentsUsed,3);
  assert.equal(entry.daily[sheet.id].medicOverrideUsed,true);
  assert.deepEqual(entry.casters[sheet.id],serialized.spellcasters);
  assert.deepEqual(reconcileSessionCasters(serialized.spellcasters,[]),serialized.spellcasters);
  const rested=recoverDuringDowntime(sheet,1);
  assert.equal(sessionEntryResources([rested]).focus[sheet.id],sheet.focusPointsMax);
  assert.equal(sessionEntryResources([rested]).daily[sheet.id].medicOverrideUsed,undefined);
  assert.ok(sessionEntryResources([rested]).casters[sheet.id].every(sc=>sc.slotsUsed[1]===0||sc.slotsUsed[1]===undefined));
  const activity=(characterId:string,id:string,days:number)=>({id,characterId,timestamp:'2026-01-01T00:00:00Z',afterSessionNumber:session.sessionNumber,activityType:'downtime_project' as const,characterName:'Agent',summary:'Test',daysSpent:days,goldDeltaGp:0});
  const one=settleDowntimeActivity(settled,activity(first.id,'clock-a',2),0);
  assert.equal(campaignElapsedSeconds(one),4200+2*86400);
  const parallel=settleDowntimeActivity(one,activity(second.id,'clock-b',1),0);
  assert.equal(campaignElapsedSeconds(parallel),4200+2*86400);
  const more=settleDowntimeActivity(parallel,activity(second.id,'clock-c',2),1);
  assert.equal(campaignElapsedSeconds(more),4200+3*86400);
  assert.equal(settleDowntimeActivity(more,activity(second.id,'clock-c',2),3),more);
  const restored=JSON.parse(JSON.stringify({...more,downtimeLog:[],activeSessionId:'next'}));
  assert.equal(campaignElapsedSeconds(restored),4200+3*86400);
  const active={sessionId:'next',clock:{totalMinutes:10}};
  assert.deepEqual(campaignElapsedEvent(restored,active,4200+3*86400),{kind:'time',nowSeconds:4800+3*86400});
  assert.equal(campaignElapsedEvent(restored,active,4801+3*86400),undefined);
  assert.equal(campaignElapsedSeconds(restored,{...active,sessionId:'foreign'}),undefined);
  assert.equal(campaignElapsedSeconds({...settled,completedSessions:[{...record,gameTime:undefined}]}),undefined);
  assert.equal(campaignElapsedSeconds({...settled,completedSessions:[record,record]}),undefined);
  assert.equal(campaignElapsedSeconds(custom),0);
 }

}
