import {getEffectiveAC as hazardAC} from '../src/lib/rules/combat/armorClass';
import {classFeatHazardSearch} from '../src/lib/rules/combat/classFeatPassives';
import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {ExplorationScene,Combatant} from '../src/types/pf2e';
import {campaignHazardArea} from '../src/lib/campaigns/hazardSearch';
import {initialSimpleHazardState,disableSimpleHazard,reserveSimpleHazardTrigger,restoreSimpleHazardState,type SimpleHazardState} from '../src/lib/rules/exploration/hazardState';
import {settleReservedHazardStrike,hazardActorPartyId,type HazardSettlementState} from '../src/lib/rules/exploration/hazardSettlement';
import {settleReservedBasicSaveHazard} from '../src/lib/rules/exploration/hazardBasicSave';
import {waryDisarmamentModifiers,waryDisarmamentSource,premonitionOfAvoidanceSource} from '../src/lib/rules/exploration/hazardDefenseFeats';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';

const feat=classifyImportedFeat('Wary Disarmament','Skill',2);
assert.equal(feat.publishedFeatSourceId,waryDisarmamentSource);
const base=createStarterRoster(1).find(p=>p.id==='iconic-merisiel')!;
const sheet={...base,level:3,feats:[feat],skills:{...base.skills,thievery:{profRank:4 as const,modifier:9}}};
const encounter={id:'wary-fixture',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low' as const,xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright' as const,terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const native=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc'&&!c.masterCombatantId)!;
assert.ok(native);
const actor:Combatant={...native,currentHp:100,maxHp:100,conditions:[],feats:[feat],skillRanks:{...native.skillRanks,thievery:4},saves:{...native.saves,reflex:10},wornSaveState:undefined,wornSaveAcquisition:undefined};
const partyId=hazardActorPartyId(actor)!;
assert.ok(partyId);
const bonus=waryDisarmamentModifiers(actor,actor.id);
assert.deepEqual(bonus,[{source:waryDisarmamentSource,type:'circumstance',value:2}]);
assert.deepEqual(waryDisarmamentModifiers(actor,undefined),[]);
assert.deepEqual(waryDisarmamentModifiers(actor,'other'),[]);
assert.deepEqual(waryDisarmamentModifiers({...actor,feats:[]},actor.id),[]);
assert.deepEqual(waryDisarmamentModifiers({...actor,skillRanks:{...actor.skillRanks,thievery:2}},actor.id),[]);
assert.equal(stackModifiers([...bonus,{source:'cover',type:'circumstance',value:4}]).total,4);

const scenes=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes));
const hazardFor=(sourceId:string)=>{
 const scene=scenes.find((n):n is ExplorationScene=>n.type==='exploration'&&!!n.hazardPlacements?.some(h=>h.sourceId===sourceId))!;
 assert.ok(scene);
 const area=campaignHazardArea(scene);
 assert.ok(area);
 return area.hazard;
};
const reserve=(hazard:ReturnType<typeof hazardFor>)=>{
 const discovered={...initialSimpleHazardState(hazard),phase:'discovered' as const};
 const attempt=disableSimpleHazard(hazard,discovered,{id:partyId,currentHp:100,statistic:'thievery',modifier:0,rank:4},true,'wary-disable',()=>1)!;
 assert.equal(attempt.check?.degree,'criticalFailure');
 assert.equal(attempt.state.phase,'trigger-pending');
 const pending=restoreSimpleHazardState(hazard,JSON.parse(JSON.stringify(attempt.state)))!;
 assert.ok(pending.phase==='trigger-pending'&&pending.failedThieveryDisable);
 const entry=reserveSimpleHazardTrigger(hazard,discovered,partyId,'ordinary-entry',true)!;
 assert.equal(entry.failedThieveryDisable,undefined);
 assert.equal(restoreSimpleHazardState(hazard,{...pending,failedThieveryDisable:false}),undefined);
 return {pending,entry};
};
const snapshot=(hazard:SimpleHazardState,combatants=[actor]):RuleSnapshot<HazardSettlementState>=>({revision:0,state:{hazard,combatants},receipts:[]});
const random={next:()=>.51};
const spear=hazardFor('hazards:vlMuFskctUvjJe8X');
assert.ok('strike' in spear);
const {pending,entry}=reserve(spear);
const baseAc=spear.strike.bonus+11;
const authority=(circumstanceBonus?:number)=>({targetId:actor.id,turnOwnerId:actor.id,effectiveAc:baseAc,circumstanceBonus,ordinarySettlementAuthorized:true as const});
const strike=(state:SimpleHazardState,bonus:number,recipient=actor)=>settleReservedHazardStrike(snapshot(state,[recipient]),spear,0,()=>authority(bonus),random)!;
const defended=strike(pending,0);
assert.equal(defended.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'failure');
assert.equal(defended.receipt.events.find(e=>e.type==='check.degree')?.data.dc,baseAc+2);
assert.equal(defended.snapshot.state.combatants[0].currentHp,100);
assert.equal(defended.snapshot.state.hazard.phase,'spent');
assert.equal('failedThieveryDisable' in defended.snapshot.state.hazard,false);
assert.equal(strike(entry,0).receipt.events.find(e=>e.type==='check.degree')?.data.degree,'success');
assert.equal(strike(pending,0,{...actor,feats:[]}).receipt.events.find(e=>e.type==='check.degree')?.data.degree,'success');
assert.equal(strike(pending,1).receipt.events.find(e=>e.type==='check.degree')?.data.dc,baseAc+1);
assert.equal(strike(pending,4).receipt.events.find(e=>e.type==='check.degree')?.data.dc,baseAc);
assert.equal(settleReservedHazardStrike(snapshot(pending),spear,0,()=>authority(undefined),{next:()=>{throw Error('missing AC authority rolled');}}),undefined);
assert.deepEqual(settleReservedHazardStrike(defended.snapshot,spear,defended.snapshot.revision,()=>{throw Error('replay authorized');},{next:()=>{throw Error('replay rolled');}})?.receipt,defended.receipt);

const latch=hazardFor('hazards:491qhVbjsHnOuMZW');
assert.ok(!('strike' in latch));
const latchStates=reserve(latch);
const area={triggeringActorId:actor.id,recipients:[{actorId:actor.id,coverBonus:0 as const}],allRecipientsAndResponsesAuthorized:true as const};
const save=(state:SimpleHazardState,recipient=actor)=>settleReservedBasicSaveHazard(snapshot(state,[recipient]),latch,0,area,random)!;
const protectedSave=save(latchStates.pending);
const unprotectedSave=save(latchStates.entry);
assert.equal(protectedSave.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'success');
assert.equal(unprotectedSave.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'failure');
assert.equal(save(latchStates.pending,{...actor,feats:[]}).receipt.events.find(e=>e.type==='check.degree')?.data.degree,'failure');
assert.ok(protectedSave.snapshot.state.combatants[0].currentHp>unprotectedSave.snapshot.state.combatants[0].currentHp);
assert.equal('failedThieveryDisable' in protectedSave.snapshot.state.hazard,false);
assert.deepEqual(settleReservedBasicSaveHazard(protectedSave.snapshot,latch,protectedSave.snapshot.revision,area,{next:()=>{throw Error('replay rolled');}})?.receipt,protectedSave.receipt);

// Premonition of Avoidance: the player is asked just before the hazard save;
// yes spends the reaction for +2 circumstance, no (or no prompt) changes nothing.
{
 const premonition=classifyImportedFeat('Premonition of Avoidance','Class',1);
 assert.equal(premonition.publishedFeatSourceId,premonitionOfAvoidanceSource);
 const cleric={...actor,feats:[premonition],reactionAvailable:true};
 const asked:string[]=[];
 const run=(recipient:Combatant,answer?:boolean)=>settleReservedBasicSaveHazard(snapshot(latchStates.entry,[recipient]),latch,0,{...area,triggeringActorId:recipient.id,recipients:[{actorId:recipient.id,coverBonus:0}],
  ...(answer===undefined?{}:{chooseReaction:(id:string,r:string)=>{asked.push(id+':'+r);return answer;}})},random)!;
 const used=run(cleric,true);
 assert.deepEqual(asked,[cleric.id+':premonition-of-avoidance']);
 assert.equal(used.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'success');
 assert.equal(used.snapshot.state.combatants[0].reactionAvailable,false);
 assert.equal(used.receipt.changes.find(c=>c.type==='hazard.basic-save.settlement')?.data.reaction,'premonition-of-avoidance');
 for(const r of [run(cleric,false),run(cleric)]){
  assert.equal(r.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'failure');
  assert.equal(r.snapshot.state.combatants[0].reactionAvailable,true);
 }
 asked.length=0;
 assert.equal(run({...cleric,reactionAvailable:false},true).receipt.events.find(e=>e.type==='check.degree')?.data.degree,'failure');
 assert.deepEqual(asked,[],'not asked without a reaction');
}
{
 // Hazard Finder (ranger 8): +1 circumstance to find any hazard, and to saves and AC against it.
 const finder={...actor,className:'Ranger',level:8,feats:[classifyImportedFeat('Hazard Finder','Class',8)]} as Combatant;
 const passes=(recipient:Combatant)=>Array.from({length:20},(_,i)=>settleReservedBasicSaveHazard(snapshot(latchStates.entry,[recipient]),latch,0,{...area,triggeringActorId:recipient.id,recipients:[{actorId:recipient.id,coverBonus:0}]},{next:()=>i/20+.01})!)
  .filter(r=>String(r.receipt.events.find(e=>e.type==='check.degree')!.data.degree).toLowerCase().includes('success')).length;
 const slow={...finder,saves:{...finder.saves,reflex:5}};
 assert.equal(passes(slow)-passes({...slow,feats:[]}),1,'one more face of the die passes');
 const ac=(c:Combatant,trapAttack:boolean)=>hazardAC(c,null,[c],new Map(),{ranged:true,trapAttack}).ac;
 assert.equal(ac(finder,true)-ac({...finder,feats:[]},true),1);
 assert.equal(ac(finder,false),ac({...finder,feats:[]},false),'only against hazards');
 for(const traits of [['trap'],['environmental']])assert.deepEqual(classFeatHazardSearch(finder,traits),{automatic:true,modifiers:[{source:'feats:16MOW7deoOoDwE9z',type:'circumstance',value:1}]});
 assert.equal(classFeatHazardSearch({...finder,level:7},['trap']).automatic,false);
}
