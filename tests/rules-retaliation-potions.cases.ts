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
