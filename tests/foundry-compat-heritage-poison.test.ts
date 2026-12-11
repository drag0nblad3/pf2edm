import assert from 'node:assert/strict';
import {advancePersistentAfflictions,settlePersistentAfflictionExposure} from '../src/lib/rules/integration/afflictionConditions';
import {planAfflictionBoundary,type ReviewedAffliction,type AfflictionBoundary} from '../src/lib/rules/integration/afflictionComposition';
const recipientId='comb-pc-hero',sourceItemId='pathfinder-monster-core:6aaBmiOgqZ5h2IhW/item:K56mdzOHeveTvQ5D';
const exposed=settlePersistentAfflictionExposure([],sourceItemId,{kind:'expose',instanceId:'venom',ownerId:'foe',recipientId,nowSeconds:0},'criticalFailure',()=>1);
assert.equal(exposed.conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,2);
const owners=[{id:'hero',ancestry:'Dwarf',heritage:'Strong-Blooded Dwarf',level:1},{id:'hero',ancestry:'Merfolk',heritage:'Reef Merfolk',level:1},{id:'hero',ancestry:'Vishkanya',heritage:'Venom-Resistant Vishkanya',level:1}];
const advance=(party:typeof owners)=>advancePersistentAfflictions(exposed.conditions,recipientId,6,()=> 'success',()=>1,'poison',undefined,party);
assert.equal(advance([]).conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,1);
for(const owner of owners){
 const result=advance([owner]);
 assert.equal(result.settled,1);
 assert.equal(result.conditions.some(c=>c.affliction||c.afflictionGrant),false);
 assert.equal(advance([{...owner,id:'other'}]).conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,1);
 assert.equal(advance([{...owner,ancestry:'Elf'}]).conditions.find(c=>c.affliction)?.affliction?.occurrence.lifecycle.stage,1);
}
const review:ReviewedAffliction={definition:{id:'virulent-fixture',kind:'poison',virulent:true,stages:Array.from({length:4},()=>({intervalSeconds:6,effectIds:[]}))},effects:[]};
const command:AfflictionBoundary={kind:'advance',nowSeconds:6,occurrence:{ownerId:'foe',recipientId,lifecycle:{instanceId:'virulent',definitionId:'virulent-fixture',stage:4,onsetPending:false,startedAt:0,nextSaveAt:6,consecutiveSuccesses:0}}};
for(const owner of owners){
 assert.equal(planAfflictionBoundary(review,command,[],'success',[owner]).next?.lifecycle.stage,3);
 assert.equal(planAfflictionBoundary(review,command,[],'criticalSuccess',[owner]).next?.lifecycle.stage,2);
 assert.equal(planAfflictionBoundary({...review,definition:{...review.definition,virulent:false}},command,[],'criticalSuccess',[owner]).next?.lifecycle.stage,1);
}
assert.equal(planAfflictionBoundary(review,command,[],'success',[]).next?.lifecycle.stage,4);
console.log('Ongoing poison recovery: three pinned heritages, actual persistent carrier, virulent rule and recipient ownership passed');
