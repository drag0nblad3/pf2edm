import {areaApproachChoices,planAreaApproach} from '../../src/lib/campaigns/publishedAreaCampaign';
import {STARSTONE_AREA_HAZARD_BINDINGS} from '../../src/data/campaigns/starstone/hazardPlacements';
import type {CharacterSheet,ExplorationScene,SessionModule} from '../../src/types/pf2e';
import type {SavedSessionProgress} from '../../src/lib/campaigns/sessionProgress';
import {newRestClock} from '../../src/lib/restTracking';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../../src/lib/rules/resolution/checks';
import {hazardSearchChoices,attemptHazardSearch,campaignHazardArea} from '../../src/lib/campaigns/hazardSearch';
import {sideOfficeChoices,ordinarySideOfficeProjection} from '../../src/lib/campaigns/sideOfficeHazard';
import {planHazardAttempt} from '../../src/lib/campaigns/hazardAttemptTransaction';
import {pendingHazardStrike} from '../../src/lib/campaigns/hazardInteraction';
import {settleReservedHazardStrike} from '../../src/lib/rules/exploration/hazardSettlement';
import {settleReservedBasicSaveHazard} from '../../src/lib/rules/exploration/hazardBasicSave';
import {projectHazardCheckpoint} from '../../src/lib/campaigns/hazardCheckpoint';
import {awardHazardResolutionXp} from '../../src/lib/campaigns/hazardRewards';
import {nooseChoices,planNooseAction,nooseCheckpointIssue} from '../../src/lib/campaigns/nooseCampaign';
import {pitEntryChoices,pitTurnChoices,planPitAction,pitCheckpointIssue} from '../../src/lib/campaigns/pitCampaign';
import {frozenChoices,planFrozenAction,frozenCheckpointIssue} from '../../src/lib/campaigns/frozenCampaign';
import {complexHazardChoices,planComplexHazardAction,complexHazardCheckpointIssue} from '../../src/lib/campaigns/complexHazardCampaign';
import {ownedToolkit} from '../../src/lib/equipmentToolkits';
import {ensureCharacterInventory} from '../../src/lib/inventorySynthesis';
import {setInventoryItemCarryState} from '../../src/lib/inventoryState';

export type HazardRun={placementId:string;status:'resolved'|'blocked'|'limit'|'defeat'|'avoided';actions:string[];hp:Record<string,number>;xp:number;reason?:string};
function initial(scene:ExplorationScene,party:CharacterSheet[]):SavedSessionProgress{
 return {currentNodeId:scene.id,visitedNodes:[scene.id],visitedLeadIds:[],timeSegmentsUsed:0,sessionFlags:[],noticedSeeds:[],adjudicationNotes:[],partyIds:party.map(pc=>pc.id),
  partyHp:Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp])),partyConditions:Object.fromEntries(party.map(pc=>[pc.id,pc.persistentConditions??[]])),
  partyCasters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters])),partyFocus:Object.fromEntries(party.map(pc=>[pc.id,pc.focusPointsCurrent])),
  partyHeroPoints:Object.fromEntries(party.map(pc=>[pc.id,1])),partyDaily:Object.fromEntries(party.filter(pc=>pc.daily).map(pc=>[pc.id,pc.daily!])),
  lootFound:[],consumablesUsedByPc:{},restClock:newRestClock(),xpLedger:[],hotspotResults:{},squeezeProgress:{},simpleHazardStates:{},simpleHazardReceipts:{},
  convTurnId:null,convTranscript:[],convCompleted:false,askedOptionIds:[]};
}
function readyTools(party:CharacterSheet[]){
 return party.map(pc=>{
  const kit=ownedToolkit([pc],'thievery');if(!kit)return pc;
  let next=pc;
  for(const item of ensureCharacterInventory(next).filter(i=>i.carryState==='held'&&i.id!==kit.itemId)){
   const r=setInventoryItemCarryState(next,item.id,'stowed');if(r.ok)next=r.sheet;
  }
  const worn=setInventoryItemCarryState(next,kit.itemId,'worn');return worn.ok?worn.sheet:next;
 });
}
/** Independent probe of each bound campaign hazard, using its existing
 * checkpoint owner. A deliberately simple action policy is not a solver
 * for every board puzzle. Do not fabricate successful disables or XP. */
export function simulateHazard(session:SessionModule,scene:ExplorationScene,placementId:string,sourceParty:CharacterSheet[],seed:number,maxSteps=100):HazardRun{
 let party=structuredClone(sourceParty);
 let p=initial(scene,party);
 const rng=new SeededRandom(seed),roll=dieRollerFromRandom(rng),actions:string[]=[];
 const report=(status:HazardRun['status'],reason?:string):HazardRun=>({placementId,status,actions,hp:p.partyHp,xp:p.xpLedger?.filter(x=>x.id==='xp-hazard-'+placementId).reduce((n,x)=>n+x.xp,0)??0,...(reason?{reason}:{})});
 const tx=()=>scene.id+':hazard:'+seed+':'+actions.length;
 const apply=(next:SavedSessionProgress|undefined,label:string)=>{
  if(!next)return false;
  p=next;actions.push(label);return true;
 };
 const done=()=>['disabled','spent','cooldown'].includes(p.simpleHazardStates?.[placementId]?.phase??'')&&!p.nooseEncounter&&!p.frozenEncounter&&!p.complexHazardEncounter;
 try{
  const searchers=party.map(pc=>({...pc,explorationActivity:'Search' as const}));
  const search=hazardSearchChoices(scene,{states:p.simpleHazardStates??{},flags:p.sessionFlags},searchers,p.partyConditions??{});
  if(search?.actors.length){
   const result=attemptHazardSearch(scene,{states:p.simpleHazardStates??{},flags:p.sessionFlags},searchers,p.partyConditions??{},search.actors[0].id,roll);
   if(result&&result.placementId===placementId){p.simpleHazardStates={...p.simpleHazardStates,[placementId]:result.state};p.sessionFlags.push(result.flag);actions.push(result.discovered?'Search: discovered':'Search: missed');}
  }
  const binding=STARSTONE_AREA_HAZARD_BINDINGS[placementId];
  if(binding?.sceneId===scene.id){
   const scout=areaApproachChoices(scene,p,party).find(c=>c.action.formation==='scout'&&!c.action.disable);
   if(!scout)return report('blocked','No eligible scout for area hazard');
   const entry=planAreaApproach(session,p,party,scout.action,tx(),rng);
   if(!apply(entry?.progress,scout.label)||!done())return report('blocked','Area hazard entry did not settle');
   return report(party.every(pc=>p.partyHp[pc.id]<=0)?'defeat':'resolved');
  }
  const area=campaignHazardArea(scene);
  if(area?.placementId===placementId){
   party=readyTools(party);
   const choices=sideOfficeChoices(scene,p,party);
   const disabler=party.find(pc=>choices.some(c=>c.id===pc.id&&c.disable));
   const scout=disabler??party.find(pc=>choices.some(c=>c.id===pc.id));
   if(!scout)return report('blocked','No admitted actor for native hazard interaction');
   const attempt=disabler?planHazardAttempt(session,p,{kind:'disable',actor:disabler,authority:{accessAndToolkitReady:true,triggerSettlementReady:true},transactionId:tx()},roll):undefined;
   if(attempt){apply(attempt.progress,'Disable a Device: '+attempt.check?.degree);}
   if(p.simpleHazardStates?.[placementId]?.phase==='disabled'){
    const awarded=awardHazardResolutionXp(p,area.placement,party);if(!awarded)return report('blocked','Hazard XP settlement rejected');p=awarded;return report('resolved');
   }
   if(p.simpleHazardStates?.[placementId]?.phase!=='trigger-pending'){
    const entry=planHazardAttempt(session,p,{kind:'entry',actor:scout,transactionId:tx(),pressureConfirmed:true,latchContactConfirmed:true,triggerSettlementReady:true},roll);
    if(!apply(entry?.progress,'Enter authored trigger area'))return report('blocked','Native trigger reservation unavailable');
   }
   const ready=pendingHazardStrike(session,p,party,ordinarySideOfficeProjection);
   if(!ready)return report('blocked','Reserved hazard response unavailable');
   const {native,snapshot}=ready,hazard=native.area.hazard;
   const result='strike' in hazard?settleReservedHazardStrike(snapshot,hazard,snapshot.revision,()=>native.authority,rng):native.basicArea?settleReservedBasicSaveHazard(snapshot,hazard,snapshot.revision,native.basicArea,rng):undefined;
   const projected=result&&projectHazardCheckpoint(p,hazard,snapshot,result,native.nowSeconds);
   if(!projected||!apply(projected.progress,'Settle native hazard effect'))return report('blocked','Native hazard effect settlement rejected');
   const awarded=awardHazardResolutionXp(p,area.placement,party);if(awarded)p=awarded;
   return report(Object.values(p.partyHp).some(h=>h>0)?'resolved':'defeat');
  }
  // Each of these owners exposes only legal choices from the current
  // checkpoint. Use the exact advertised action and re-evaluate after it.
  const noose=nooseChoices(scene,p,party);
  if(noose.length&&placementId==='hazard-s2-culvert-noose'){
   const enter=noose.find(c=>c.action.kind==='enter');
   if(!enter||!apply(planNooseAction(session,p,party,enter.action,tx(),rng),enter.label))return report('blocked','Noose entry unavailable');
   for(let step=0;step<maxSteps&&p.nooseEncounter;step++){
    const options=nooseChoices(scene,p,party),choice=options.find(c=>c.action.kind==='escape')??options.find(c=>c.action.kind==='strike-object')??options.find(c=>c.action.kind==='end');
    if(!choice||!apply(planNooseAction(session,p,party,choice.action,tx(),rng),choice.label))return report('blocked','Noose action unavailable');
    const issue=nooseCheckpointIssue(session,p,party.map(pc=>pc.id));if(issue)return report('blocked',issue);
   }
   return report(p.nooseEncounter?'limit':done()?'resolved':'blocked');
  }
  if(placementId==='hazard-s6-salvage-drowning-pit'){
   const entry=pitEntryChoices(scene,p,party)[0];
   if(!entry||!apply(planPitAction(session,p,party,{kind:'enter',actorId:entry.id,transactionId:tx(),grabEdge:entry.grabEdge},roll),'Pit entry'))return report('blocked','Pit entry unavailable');
   for(let step=0;step<maxSteps&&p.pitEncounter&&!p.pitEncounter.resolved;step++){
    const options=pitTurnChoices(p,party);
    const choice=['stand','haul','open','force','swim','climb','seek','seal','strike-object','end'].flatMap(kind=>options.filter(c=>c.action.kind===kind))[0];
    if(!choice||!apply(planPitAction(session,p,party,choice.action,roll),choice.label))return report('blocked','Pit action unavailable');
    const issue=pitCheckpointIssue(session,p,party.map(pc=>pc.id));if(issue)return report('blocked',issue);
   }
   return report(p.pitEncounter?.resolved?(p.partyHp[p.pitEncounter.scoutId]<=0?'defeat':p.xpLedger?.some(x=>x.id==='xp-hazard-'+placementId)?'resolved':'avoided'):'limit');
  }
  const frozen=frozenChoices(scene,p,party);
  if(placementId==='hazard-s18-frozen-moment'&&frozen.length){
   const first=frozen.find(c=>c.action.kind==='disable')??frozen.find(c=>c.action.kind==='counteract')??frozen.find(c=>c.action.kind==='touch');
   if(!first||!apply(planFrozenAction(session,p,party,first.action,tx(),rng),first.label))return report('blocked','Frozen hazard activation unavailable');
   for(let step=0;step<maxSteps&&p.frozenEncounter;step++){
    const options=frozenChoices(scene,p,party),choice=options.find(c=>c.action.kind==='counteract')??options.find(c=>c.action.kind==='wait');
    if(!choice||!apply(planFrozenAction(session,p,party,choice.action,tx(),rng),choice.label))return report('blocked','Frozen hazard action unavailable');
    const issue=frozenCheckpointIssue(session,p,party.map(pc=>pc.id));if(issue)return report('blocked',issue);
   }
   return report(p.frozenEncounter?'limit':done()?'resolved':'blocked');
  }
  const complex=complexHazardChoices(scene,p,party);
  if(['hazard-s14-royal-flensing-blades','hazard-s22-memorial-symphony'].includes(placementId)&&complex.length){
   const first=complex.find(c=>c.action.kind==='pre-disable')??complex.find(c=>c.action.kind==='pre-counteract')??complex.find(c=>c.action.kind==='enter');
   if(!first||!apply(planComplexHazardAction(session,p,party,first.action,tx(),rng),first.label))return report('blocked','Complex hazard activation unavailable');
   for(let step=0;step<maxSteps&&p.complexHazardEncounter;step++){
    const options=complexHazardChoices(scene,p,party);
    const choice=options.find(c=>c.action.kind==='stand')??options.find(c=>c.action.kind==='disable')??options.find(c=>c.action.kind==='end');
    if(!choice||!apply(planComplexHazardAction(session,p,party,choice.action,tx(),rng),choice.label))return report('blocked','Complex hazard action unavailable');
    const issue=complexHazardCheckpointIssue(session,p,party.map(pc=>pc.id));if(issue)return report('blocked',issue);
   }
   return report(Object.values(p.partyHp).every(h=>h<=0)?'defeat':p.complexHazardEncounter?'limit':done()?'resolved':'blocked');
  }
  return report('blocked','No supported campaign hazard interaction owner admitted this placement');
 }catch(e){return report('blocked',e instanceof Error?e.message:String(e));}
}
