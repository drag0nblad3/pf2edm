import {ADVENTURERS_KIT_ID} from '../src/data/campaigns/adventurersKit';
import {addInventoryItem} from '../src/lib/inventoryState';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {matchLootToConsumable} from '../src/data/outfitterCatalog';
import {sessionConsumableLightPlans} from '../src/lib/campaigns/sessionIllumination';
import {illuminationGrant} from '../src/lib/rules/integration/illumination';
import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {sessionTorchPlan,sessionLightPlan} from '../src/lib/campaigns/sessionIllumination';
import {TORCH_SOURCE,FLINT_SOURCE,activeIllumination,carriedIlluminationLights,projectAttachedLights,lightHandCount} from '../src/lib/rules/integration/illumination';
import {exactConsumableUse,projectSessionConsumables} from '../src/lib/campaigns/sessionConsumables';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {availableHands} from '../src/lib/playerEquipmentRules';
import type {Combatant} from '../src/types/pf2e';

const party=createStarterRoster(1),pc=party[0];
const inventory=ensureCharacterInventory(pc);
const bearer={...pc,weapons:[],shield:undefined,inventory:inventory.map(i=>({...i,carryState:i.carryState==='held'?'stowed' as const:i.carryState}))};
const stock=bearer.consumables.find(i=>i.equipmentSourceId===TORCH_SOURCE)!;
assert.ok(stock);
assert.equal(stock.quantity,5);
const plan=sessionTorchPlan(bearer,[bearer],bearer.consumables,60)!;
assert.ok(plan);
assert.equal(plan.grant.expiresAtSeconds,3666);
assert.equal(lightHandCount([plan.grant]),1);
assert.equal(projectSessionConsumables([stock],[exactConsumableUse(stock)])[0].usedThisSession,1);
assert.equal(sessionTorchPlan({...bearer,persistentConditions:[plan.grant]},[bearer],bearer.consumables,60),undefined);
assert.equal(sessionTorchPlan({...bearer,inventory:bearer.inventory.map(i=>i.equipmentSourceId===FLINT_SOURCE?{...i,carryState:'dropped' as const}:i)},[],bearer.consumables,60),undefined);
const actor={id:'test',x:5,y:7,currentHp:10,conditions:[plan.grant],heldWeaponHands:{},shieldHeld:false} as Combatant;
assert.equal(availableHands(actor),1);
assert.equal(carriedIlluminationLights([actor])[0].x,5);
assert.equal(carriedIlluminationLights([{...actor,x:9}])[0].x,9);
assert.equal(projectAttachedLights([{id:'fixed',x:0,y:0,brightRadiusFt:20,dimRadiusFt:40,attachedToCombatantId:actor.id}],[actor])[0].x,5);
assert.equal(activeIllumination([plan.grant],3666).length,0);
assert.deepEqual(advanceElapsedConditions([plan.grant],3666),[]);
assert.equal(availableHands({...actor,conditions:[]}),2);
console.log('Source-backed expedition torch stock, ignition, moving illumination, occupied hand and elapsed expiry.');


// The additional expedition items use the same exact owned stock and hand
// lifecycle, with source-specific radii and elapsed durations.
for(const [sourceId,bright,dim,seconds,magical] of [
 ['equipment:Ti4gWILk69LPxKuU',0,10,28800,false],
 ['equipment:y4WJY8rCbY6d1MET',20,60,21600,false],
 ['equipment:25Otz4JdRm7Dus6N',30,30,3600,true],
 ['equipment:hd8D1Dm6aVhMYpEL',10,20,60,false],
] as const){
 const source=lookupEquipment(sourceId)!;
 const loot=matchLootToConsumable(source.n,'light-loot');
 assert.equal(loot?.equipmentSourceId,sourceId);
 const acquired=addInventoryItem(bearer,{name:source.n,equipmentSourceId:sourceId,quantity:2,carryState:'stowed'});
 assert.ok(acquired.ok);
 const owner={...acquired.sheet,persistentConditions:[]};
 const dose=owner.consumables.find(i=>i.equipmentSourceId===sourceId)!;
 assert.ok(dose);
 const plans=sessionConsumableLightPlans(owner,[owner],owner.consumables,60);
 const p=plans.find(x=>x.item.id===dose.id)!;
 assert.ok(p,source.n);
 assert.equal(p.grant.expiresAtSeconds,66+seconds);
 const g=illuminationGrant(p.grant)!;
 assert.equal(g.brightRadiusFt,bright);
 assert.equal(g.dimRadiusFt,dim);
 assert.equal(g.magical,magical);
 assert.equal(lightHandCount([p.grant]),1);
 assert.equal(projectSessionConsumables([dose],[exactConsumableUse(dose)])[0].usedThisSession,1);
 const lit={...actor,conditions:[p.grant]};
 assert.equal(carriedIlluminationLights([lit])[0].label,source.n);
 assert.equal(carriedIlluminationLights([{...lit,x:12}])[0].x,12);
 assert.equal(availableHands(lit),1);
 assert.equal(carriedIlluminationLights([{...lit,currentHp:0}]).length,0);
 assert.deepEqual(advanceElapsedConditions([p.grant],66+seconds),[]);
 assert.equal(sessionConsumableLightPlans({...owner,persistentConditions:[p.grant]},[owner],owner.consumables,66).length,0);
 const withoutFlint={...owner,inventory:ensureCharacterInventory(owner).map(i=>i.equipmentSourceId===FLINT_SOURCE||i.equipmentSourceId===ADVENTURERS_KIT_ID?{...i,carryState:'dropped' as const}:i)};
 assert.equal(sessionConsumableLightPlans(withoutFlint,[withoutFlint],owner.consumables,60).some(x=>x.item.id===dose.id),source.n!=='Candle');
 if(source.n==='Candle'){
  const kitOnly={...owner,inventory:ensureCharacterInventory(owner).map(i=>i.equipmentSourceId===FLINT_SOURCE?{...i,carryState:'dropped' as const}:i)};
  assert.ok(sessionConsumableLightPlans(kitOnly,[kitOnly],owner.consumables,60).some(x=>x.item.id===dose.id));
 }
 if(source.n==='One-Hour Flower'){
  for(const [t,r] of [[1265,30],[1266,20],[2466,10]] as const){
   const conditions=advanceElapsedConditions([p.grant],t);
   const light=carriedIlluminationLights([{...lit,conditions}])[0];
   assert.equal(light.brightRadiusFt,r);
   assert.equal(light.dimRadiusFt,r);
  }
 }
}
console.log('Candle, glow rod, flower and sparkler: acquisition, ignition, source-bound illumination, exact stock, moving radius and elapsed expiry.');
