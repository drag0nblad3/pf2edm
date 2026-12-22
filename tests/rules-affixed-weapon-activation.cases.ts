import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {potencyCrystalStock,POTENCY_CRYSTAL_SOURCE} from '../src/lib/rules/integration/talismanStock';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {projectAffixedWeaponRunes,activeAffixedRuneMarker} from '../src/lib/rules/integration/affixedWeaponActivation';
import {tickConditionDurations} from '../src/lib/combatEngine';

const dose=potencyCrystalStock(lookupEquipment(POTENCY_CRYSTAL_SOURCE),'crystal-1',1)!;
const w={...sword,attackBonus:12,potency:0,striking:0 as const};
const owner:Combatant={...hero,weapons:[w],consumables:[dose],heldWeaponHands:{[w.id]:1},heldItemHands:{},freeHands:1,
 carriedItems:[{id:'affixed-crystal',name:dose.name,hands:1,drawAllowed:false,consumableId:dose.id,affixedToWeaponId:w.id,affixedSourceId:POTENCY_CRYSTAL_SOURCE}]};
const defender={...enemy,currentHp:100,maxHp:100,ac:20};
const g={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
const request=strikeRequest('crystal-first','hero','enemy',w.id);
const pending=dispatchCombatAction(initialCombatantSnapshot([owner,defender]),request,0,g,{next:()=>.5});
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
assert.equal(pending.snapshot.pending!.random.draws.length,0);
assert.equal(pending.snapshot.pending!.workingState[0].consumables![0].usedThisSession,0);
const prompt=pendingCombatPrompt(pending.snapshot)!;
assert.equal(prompt.choices[0].actionId,POTENCY_CRYSTAL_SOURCE);
const decision=combatPromptDecision(prompt,prompt.choices[0].id);
const accepted=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),decision,pending.snapshot.revision,g,{next:()=>.5});
assert.ok(accepted.route.route==='resolver'&&accepted.route.result.status==='completed',JSON.stringify(accepted.route));
const used=accepted.snapshot.state.find(c=>c.id===owner.id)!;
assert.equal(used.actionsRemaining,2);
assert.equal(used.reactionAvailable,true);
assert.equal(used.consumables![0].usedThisSession,1);
assert.deepEqual(used.weapons,owner.weapons);
const marker=used.conditions.find(c=>c.sourceId===POTENCY_CRYSTAL_SOURCE)!;
assert.ok(activeAffixedRuneMarker(used,marker));
const projected=projectAffixedWeaponRunes([used])[0].weapons[0];
assert.equal(projected.attackBonus,13);
assert.equal(projected.damageDice,2);
const declined=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,g,{next:()=>.5});
assert.ok(declined.route.route==='resolver'&&declined.route.result.status==='completed',JSON.stringify(declined.route));
assert.equal(declined.snapshot.state.find(c=>c.id===owner.id)!.consumables![0].usedThisSession,0);
assert.ok(accepted.snapshot.state.find(c=>c.id===defender.id)!.currentHp<declined.snapshot.state.find(c=>c.id===defender.id)!.currentHp);
assert.deepEqual(resumeCombatAction(accepted.snapshot,decision,pending.snapshot.revision,g,{next:()=>{throw Error('Replay rolled');}}).snapshot,accepted.snapshot);
const again=dispatchCombatAction(accepted.snapshot,strikeRequest('crystal-second','hero','enemy',w.id),accepted.snapshot.revision,g,{next:()=>.5});
assert.ok(again.route.route==='resolver'&&again.route.result.status==='completed',JSON.stringify(again.route));
assert.equal(again.snapshot.state.find(c=>c.id===owner.id)!.consumables![0].usedThisSession,1);
const expired=tickConditionDurations([used],[owner.id],'end').combatants[0];
assert.equal(expired.conditions.some(c=>c.sourceId===POTENCY_CRYSTAL_SOURCE),false);
assert.deepEqual(projectAffixedWeaponRunes([expired])[0].weapons,owner.weapons);
assert.equal(projectAffixedWeaponRunes([{...used,consumables:[dose]}])[0].weapons[0].damageDice,1);
// A creature dodges the final roll, activation included, and only when +2 AC
// changes the result: 23 to hit without the crystal, 24 with it.
{
 const wererat=(ac:number)=>({...defender,ac,recallCreatureId:'pathfinder-monster-core:2k0JX3RFTVRf0KS2',reactionAvailable:true,abilities:[{name:'Nimble Dodge',actions:'reaction',type:'manual',description:''}]}) as Combatant;
 const strike=(ac:number,activate:boolean,dodge=true)=>{
  let run=dispatchCombatAction(initialCombatantSnapshot([owner,wererat(ac)]),request,0,g,{next:()=>.5}),offered=false;
  while(run.snapshot.pending){
   const open=pendingCombatPrompt(run.snapshot)!,own=open.reactorId==='enemy',take=own?dodge:activate;
   offered||=own;
   run=resumeCombatAction(run.snapshot,combatPromptDecision(open,take?open.choices[0].id:null),run.snapshot.revision,g,{next:()=>.5});
  }
  const check=run.snapshot.receipts[0].changes.find(c=>c.type==='strike.check')!.data;
  return [offered,check.ac,check.degree,run.snapshot.state.find(c=>c.id==='enemy')!.reactionAvailable];
 };
 assert.deepEqual(strike(20,false),[false,20,'success',true],'still a hit: keep the reaction');
 assert.deepEqual(strike(24,false),[false,24,'failure',true],'already a miss');
 assert.deepEqual(strike(22,false),[true,24,'failure',false],'a hit becomes a miss');
 assert.deepEqual(strike(22,true),[false,22,'success',true],'the crystal makes the dodge useless');
 assert.deepEqual(strike(23,true),[true,25,'failure',false]);
 assert.deepEqual(strike(13,false),[true,15,'success',false],'a critical hit becomes a hit');
 assert.deepEqual(strike(22,false,false),[true,22,'success',true],'declined');
}
console.log('Potency Crystal: pre-roll accept/decline, native damage, stock, replay and end-of-turn expiry.');
