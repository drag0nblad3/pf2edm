import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {observeWeaponTraitMutation} from '../src/lib/rules/integration/weaponTraitMutationShadow';
import {computeMAP} from '../src/lib/pf2eRules';
const original=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]});
const weapon=original.weapons.find(w=>!w.isRanged&&!w.traits.some(t=>t.toLowerCase()==='unarmed'));assert.ok(weapon);
// Native weapon identity and sheet serialization are real; the explicit trait
// baseline is controlled so the added/removed semantics can be isolated.
const sheet=JSON.parse(JSON.stringify({...original,weapons:original.weapons.map(w=>w.id===weapon.id?{...w,traits:[]}:w)}));
const target={ownerId:sheet.id,itemId:weapon.id,scope:'weapon'};
const fact={actorId:sheet.id,targetId:'target:next',turnId:'turn:1',onOwnTurn:true,weaponId:weapon.id,weaponTypeId:weapon.id,mode:'melee',grip:'one-hand',baseDamageType:weapon.damageType,baseDie:weapon.damageDie,reachFeet:weapon.reachFt};
const attempt={actorId:sheet.id,targetId:'target:prior',turnId:fact.turnId,weaponId:weapon.id,weaponTypeId:weapon.id,outcome:'failure'};
const row=(token,mode='add',n=0)=>{
 const source={id:'fixture:trait:'+n,kind:'feat',name:'Fixture transition',origin:'fixture'};
 const revision='fixture-v1';
 return {occurrence:{source,revision,path:'system.rules.0'},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId:sheet.id,instanceId:'fixture:acq:'+n,documentId:source.id,kind:'intrinsic',activation:'active'}},
  target,property:'traits',mode,token,priority:20,order:n,ownership:'disjoint'};
};
const context=(item,r)=>({context:{actorId:item.ownerId,targetIds:[],source:r.occurrence.source,actionId:'fixture:weapon-membership',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:item.itemId});
const run=(rows,s=sheet,f=fact,h=[attempt],count=1,flurry=false,scope=context,provenance='fresh-native')=>
 observeWeaponTraitMutation(s,weapon.id,provenance,rows,scope,f,h,count,flurry);
const snapshot=JSON.stringify(sheet);
let cases=0,negative=0;
for(const attacks of [0,1,2,3])for(const flurry of [false,true]){
 const x=run([row('agile')],sheet,fact,[attempt],attacks,flurry);assert.ok(x.ok,JSON.stringify(x));
 assert.equal(x.before.map,computeMAP(attacks,[],flurry));assert.equal(x.after.map,computeMAP(attacks,['agile'],flurry));
 assert.equal(x.before.sneakAttackEligible,false);assert.equal(x.after.sneakAttackEligible,true);cases++;
}
const all=[row('agile'),row('sweep','add',1),row('forceful','add',2),row('backswing','add',3)];
const combined=run(all);assert.ok(combined.ok);assert.deepEqual(combined.before.history,{sameWeaponAttempts:1,sweep:false,forceful:false,backswing:false,twin:false});
assert.deepEqual(combined.after.history,{sameWeaponAttempts:1,sweep:true,forceful:true,backswing:true,twin:false});
assert.deepEqual(run([...all].reverse()),combined);
const offTurn=run(all,sheet,{...fact,onOwnTurn:false});assert.ok(offTurn.ok);assert.deepEqual(offTurn.after.history,{sameWeaponAttempts:0,sweep:false,forceful:false,backswing:false,twin:false});
const otherWeapon=run(all,sheet,fact,[{...attempt,weaponId:'other'}]);assert.ok(otherWeapon.ok);assert.equal(otherWeapon.after.history.sweep,false);
const sameTarget=run(all,sheet,fact,[{...attempt,targetId:fact.targetId,outcome:'success'}]);assert.ok(sameTarget.ok);
assert.deepEqual(sameTarget.after.history,{sameWeaponAttempts:1,sweep:false,forceful:true,backswing:false,twin:false});cases+=4;
const active={...sheet,weapons:sheet.weapons.map(w=>w.id===weapon.id?{...w,traits:['agile','sweep','forceful','backswing']}:w)};
const removed=run(all.map(r=>({...r,mode:'remove'})),active);assert.ok(removed.ok);
assert.equal(removed.before.map,-4);assert.equal(removed.after.map,-5);
assert.equal(removed.after.sneakAttackEligible,false);assert.deepEqual(removed.after.history,combined.before.history);
const expired=run(all.map(r=>({...r,stamp:{...r.stamp,acquisition:{...r.stamp.acquisition,activation:'inactive'}}})));
assert.ok(expired.ok);assert.deepEqual(expired.before,expired.after);cases+=2;
for(const token of ['finesse','reach','fatal-d10','unarmed','propulsive','twin']){
 const x=run([row(token)]);assert.equal(x.ok,false);assert.equal(x.issues[0].code,'unsupported-weapon-transition');negative++;
}
for(const x of [
 run([{...row('agile'),target:{...target,itemId:'foreign'}}]),
 run([{...row('agile'),property:'other-tags'}]),
 run([row('agile')],{...sheet,weapons:[...sheet.weapons,sheet.weapons[0]]}),
 run([row('agile')],sheet,{...fact,actorId:'foreign'}),
 run([row('agile')],sheet,{...fact,weaponId:'foreign'}),
 run([row('agile')],sheet,fact,[attempt],1,false,context,'baked'),
 run([{...row('agile'),predicate:{option:'unknown'}}]),
 run([row('agile')],sheet,fact,[attempt],1,false,()=>undefined)
]){assert.equal(x.ok,false);negative++;}
assert.equal(JSON.stringify(sheet),snapshot);
console.log(JSON.stringify({nativeConsumerShadowCases:cases,negative,traitTransitions:4,productionActivation:false}));
