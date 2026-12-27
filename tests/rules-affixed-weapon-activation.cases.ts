import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {affixedTalismanStock,POTENCY_CRYSTAL_SOURCE} from '../src/lib/rules/integration/talismanStock';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {projectAffixedWeaponRunes,activeAffixedMarker,affixedDamageModifiers,affixedGhostTouch} from '../src/lib/rules/integration/affixedWeaponActivation';
import {activateAffixedOptions,activateAffixedRequest} from '../src/lib/rules/integration/affixedArmorActivation';
import {tickConditionDurations} from '../src/lib/combatEngine';

const dose=affixedTalismanStock(lookupEquipment(POTENCY_CRYSTAL_SOURCE),'crystal-1',1)!;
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
assert.ok(activeAffixedMarker(used,marker));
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
// Talismans that stay on the weapon for a minute.
{
 const ORB='equipment:X345VfEx9DZwO47G',GRUDGE='equipment:SH0WmAdjIaNN3OiN',GHOST='equipment:Uzf9hqwec8fY2j4G';
 const bearing=(source:string,weapon=w):Combatant=>{const stock=affixedTalismanStock(lookupEquipment(source),'lasting-1',1)!;return {...owner,weapons:[weapon],consumables:[stock],carriedItems:[{...owner.carriedItems![0],name:stock.name,consumableId:stock.id,affixedSourceId:source}]};};
 const adamantine={...w,group:'sword' as const,damageSourceInventory:{materials:['adamantine'],propertyRunesKnown:true as const}},holder=bearing(ORB,adamantine);
 const use=(state:Combatant[],material:Parameters<typeof activateAffixedRequest>[3])=>dispatchCombatAction(initialCombatantSnapshot(state),activateAffixedRequest('orb','hero','lasting-1',material),0,g,{next:()=>.5});
 // The player names the metal; it replaces the weapon's own.
 assert.deepEqual(activateAffixedOptions([holder,defender],'hero','lasting-1','hero').map(o=>o.label),['Cold iron','Silver']);
 for(const wrong of [undefined,'adamantine'] as const){const refused=use([holder,defender],wrong);assert.ok(refused.snapshot.state[0].consumables![0].usedThisSession===0&&refused.snapshot.state[0].actionsRemaining===3,'refused: '+wrong);}
 const silvered=use([holder,defender],'silver').snapshot.state[0],mark=silvered.conditions.find(c=>c.sourceId===ORB)!;
 const metal=(c:Combatant)=>projectAffixedWeaponRunes([c])[0].weapons[0].damageSourceInventory?.materials;
 assert.deepEqual(metal(silvered),['silver']);
 assert.deepEqual(silvered.weapons,holder.weapons);
 // Ten of the owner's turns later the weapon is adamantine again.
 let later=[silvered];
 for(let round=1;round<=10;round++){assert.deepEqual(metal(later[0]),['silver'],'round '+round);later=tickConditionDurations(later,['hero'],'start').combatants;}
 assert.deepEqual(metal(later[0]),['adamantine']);
 // A saved fight cannot invent a metal, a creature or an unspent talisman.
 for(const forged of [{...mark,weaponMaterial:'adamantine' as const},{...mark,weaponMaterial:undefined},{...mark,vsId:'enemy'},{...mark,durationRounds:11}])assert.equal(activeAffixedMarker(silvered,forged),false);
 assert.equal(activeAffixedMarker({...silvered,consumables:holder.consumables},mark),false);
 // Grudgestone and Ghostbane Fulu count only against the creature that set them off.
 const marked=(source:string)=>{const a=bearing(source);return {...a,consumables:[{...a.consumables![0],usedThisSession:1}],conditions:[{name:'Consumable Effect',sourceId:source,applicationId:'lasting-1',expiresOnId:'hero',weaponId:w.id,vsId:'enemy',durationRounds:10,expiresAt:'start' as const}]} as Combatant;};
 assert.deepEqual(['enemy','other'].map(id=>affixedDamageModifiers(marked(GRUDGE),w.id,id).map(m=>[m.type,m.value])),[[['status',3]],[]]);
 assert.deepEqual(['enemy','other',undefined].map(id=>affixedGhostTouch(marked(GHOST),w.id,id)),[true,false,false]);
}
console.log('Potency Crystal: pre-roll accept/decline, native damage, stock, replay and end-of-turn expiry.');
