import assert from 'node:assert/strict';
import {reviewedRetaliationPotion,retaliationGrant,planRetaliationDamage,type RetaliationContact} from '../src/lib/rules/integration/retaliationPotions';

const families=[
 ['acid','apGQcVMSRprFEeKt','omRmCbkQoK5YmCGv','OWPOTwMsrYma9d0v'],
 ['cold','zExWH2EsY9STTORq','Uq3rnsAHbLKyW49E','M6pES1Nck1S6SWX9'],
 ['electricity','w0S1SIRsHgGdRh1d','TG4SnQCGOsgQfrE1','oDfucsKeWpJmmWN1'],
 ['fire','ugIxgGIkJh2aXE2N','67KiGZtoTMbl7nv2','AgBIZtwciSsCZeNN'],
] as const;
const contact={eventId:'hit:1',originId:'attacker',recipientId:'drinker',nowSeconds:120};
for(const [element,...ids] of families){
 for(const [i,id] of ids.entries()){
  const sourceId='equipment:'+id, row=reviewedRetaliationPotion(sourceId);
  assert.ok(row,sourceId);
  assert.equal(row.element,element,sourceId);
  assert.equal(row.level,[1,3,6][i]);
  const grant=retaliationGrant(sourceId,'drinker','dose:'+id,100)!;
  assert.equal(grant.expiresAtSeconds,160);
  for(const kind of ['unarmed-hit','touch-spell-contact','other-proven-touch'] as const){
   const plans=planRetaliationDamage([grant],{...contact,kind});
   assert.equal(plans.length,1);
   assert.equal(plans[0].formula,['1','1d4','2d4'][i]);
   assert.equal(plans[0].damageType,element);
   assert.equal(plans[0].targetId,'attacker');
   assert.equal(plans[0].originId,'drinker');
   assert.equal(plans[0].sourceId,sourceId);
   assert.deepEqual(planRetaliationDamage([grant,grant],{...contact,kind}),plans);
  }
  for(const kind of ['miss','ranged-hit','area-effect','retaliation-damage'] as const)
   assert.deepEqual(planRetaliationDamage([grant],{...contact,kind}),[]);
  const hit={...contact,kind:'melee-weapon-hit',adjacent:true} as const;
  assert.equal(planRetaliationDamage([grant],hit).length,i===2?1:0);
  assert.deepEqual(planRetaliationDamage([grant],{...hit,adjacent:false}),[]);
  const touch:RetaliationContact={...contact,kind:'unarmed-hit'};
  assert.deepEqual(planRetaliationDamage([grant],{...touch,nowSeconds:160}),[]);
  assert.deepEqual(planRetaliationDamage([grant],{...touch,nowSeconds:99}),[]);
  assert.deepEqual(planRetaliationDamage([grant],{...touch,originId:'drinker'}),[]);
  assert.deepEqual(planRetaliationDamage([{...grant,recipientId:'other'}],touch),[]);
  assert.deepEqual(planRetaliationDamage([{...grant,expiresAtSeconds:999}],touch),[]);
 }
 const grants=ids.map(id=>retaliationGrant('equipment:'+id,'drinker','dose:'+id,100)!);
 const plans=planRetaliationDamage(grants,{...contact,kind:'unarmed-hit'});
 assert.equal(plans.length,1);
 assert.equal(plans[0].formula,'2d4');
 assert.deepEqual(planRetaliationDamage([...grants].reverse(),{...contact,kind:'unarmed-hit'}),plans);
}
const mixed=families.map(([,id])=>retaliationGrant('equipment:'+id,'drinker','dose:'+id,100)!);
assert.equal(planRetaliationDamage(mixed,{...contact,kind:'unarmed-hit'}).length,4);
assert.equal(retaliationGrant('equipment:unknown','drinker','x',100),undefined);
assert.equal(retaliationGrant('equipment:'+families[0][1],'drinker','x',-1),undefined);
console.log('Retaliation potion source and contact plans passed (no live activation).');

import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';

for(const [element,...ids] of families){
 for(const [i,id] of ids.entries()){
  const source=lookupEquipment('equipment:'+id)!;
  const dose=reviewedOrdinaryDoseStock(source,'retaliation-dose',1);
  assert.ok(dose,source.n);
  const owner:Combatant={...hero,currentHp:100,maxHp:100,consumables:[dose],heldWeaponHands:{},heldItemHands:{'held-dose':1},freeHands:1,
   carriedItems:[{id:'held-dose',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}]};
  const init=initialCombatantSnapshot([owner]);
  const drink=routeNativeHealingConsumable(init,'drink:'+id,owner.id,dose.id,{...geometry.strike,nowSeconds:100},{next:()=>{throw Error('Retaliation drink should not roll');}});
  if(drink.kind!=='native'||drink.result.status!=='completed')throw Error('Retaliation drink failed: '+id);
  const after=drink.result.snapshot.state[0];
  assert.equal(after.actionsRemaining,2);
  assert.equal(after.currentHp,100);
  assert.equal(after.consumables?.[0].usedThisSession,1);
  assert.equal(after.heldItemHands?.['held-dose'],undefined);
  const effect=after.conditions.find(c=>c.sourceId===source.id)!;
  assert.equal(effect.expiresAtSeconds,160);
  assert.ok(persistentElapsedCondition(effect));
  const unarmed={...sword,traits:['unarmed'],weaponCategory:'unarmed' as const,group:'brawling' as const,damageType:'bludgeoning' as const};
  const foe:Combatant={...enemy,currentHp:100,maxHp:100,weapons:[unarmed]};
  const run=(attacker:Combatant,nowSeconds:number,tag:string)=>{
    const ground={...geometry,strike:{...geometry.strike,turnOwnerId:attacker.id,nowSeconds}};
    const initial=initialCombatantSnapshot([attacker,after]);
    const request=strikeRequest('retaliation:'+id+':'+tag,attacker.id,after.id,attacker.weapons[0].id);
    const done=dispatchCombatAction(initial,request,0,ground,{next:()=>.5});
    assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
    const changes=done.snapshot.receipts[0].changes.filter(c=>c.type==='strike.contact-retaliation');
    const hp=done.snapshot.state.find(c=>c.id===attacker.id)!.currentHp;
    const repeated=dispatchCombatAction(done.snapshot,request,0,ground,{next:()=>{throw Error('Replayed retaliation rolled');}});
    assert.deepEqual(repeated.snapshot,done.snapshot);
    return {hp,changes};
  };
  const amount=[1,3,6][i];
  const touch=run(foe,101,'touch');
  assert.equal(touch.hp,100-amount,source.n);
  assert.equal(touch.changes.length,1);
  assert.equal(touch.changes[0].source.id,source.id);
  assert.equal(touch.changes[0].data.damageType,element);
  const immune=run({...foe,immunities:[element]},101,'immune');
  assert.equal(immune.hp,100);
  const weapon=run({...foe,weapons:[sword]},101,'weapon');
  assert.equal(weapon.hp,100-(i===2?amount:0));
  assert.equal(run(foe,160,'expired').hp,100);
 }
}
console.log('Retaliation potions: native drink, ordinary Strike contact, immunity, expiry and replay.');
