import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import {ancestryAidCheckModifiers,ancestryEscapeModifiers,ancestryTargetDamage,chosenAncestryResistances} from '../src/lib/ancestryCombatPassives';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {preparedAncestryResistances,validAncestryPreparationChoices} from '../src/lib/ancestryPreparedChoices';
import {resolveCombatPerceptionCheck,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
export function runChosenAncestryResistanceCases(acquired:(name:string,level:number)=>ImportedFeat,earth:Combatant){
for(const [ancestry,heritage,name,options] of [
 ['Human','Nephilim','Nephilim Resistance',['acid','cold','electricity','fire','sonic']],
 ['Automaton','Mage Automaton','Magical Resistance',['cold','electricity','sonic']],
] as const){
 const root=acquired(name,5);
 const sheet={ancestry,heritage,level:5,feats:[root],versatileChoices:undefined};
 for(const extra of options){
  const pc={...sheet,feats:[{...root,extra}]};
  assert.deepEqual(chosenAncestryResistances(pc),[{type:extra,value:5}]);
  assert.ok(characterAncestryResistances(pc).some(r=>r.type===extra&&r.value===5));
  assert.deepEqual(chosenAncestryResistances({...pc,level:4}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,ancestry:'Human',heritage:'Versatile Human'}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,feats:[{...root,extra,sourceLink:undefined,publishedFeatSourceId:undefined}]}),[]);
  assert.deepEqual(chosenAncestryResistances({...pc,feats:[...pc.feats,...pc.feats]}),[]);
 }
 assert.deepEqual(chosenAncestryResistances(sheet),[]);
 assert.deepEqual(chosenAncestryResistances({...sheet,feats:[{...root,extra:'physical'}]}),[]);
}
assert.equal(resolveRolledEffectSave(earth,'reflex',10,15,[],[],undefined,{movement:{forcedMovement:true}}).total,7);
assert.equal(resolveRolledEffectSave(earth,'reflex',10,15,[],[],undefined,{movement:{inflictsProne:true}}).total,5);
assert.equal(resolveRolledEffectSave({...earth,feats:[]},'reflex',10,15,[],[],undefined,{movement:{forcedMovement:true}}).total,5);

const planar=acquired('Planar Resilience',5);
const key='feats:29lo48f8TrU5kdwh';
const prepared={ancestry:'Jotunborn',heritage:'Other',level:5,feats:[planar],versatileChoices:undefined};
const cold={...prepared,daily:{ancestryPreparationChoices:{[key]:'cold'}}};
const fire={...cold,daily:{ancestryPreparationChoices:{[key]:'fire'}}};
assert.deepEqual(preparedAncestryResistances(cold),[{type:'cold',value:2}]);
assert.deepEqual(preparedAncestryResistances(fire),[{type:'fire',value:2}]);
assert.ok(characterAncestryResistances(fire).some(r=>r.type==='fire'&&r.value===2));
assert.deepEqual(preparedAncestryResistances({...fire,level:8}),[{type:'fire',value:4}]);
assert.deepEqual(preparedAncestryResistances({...fire,level:4}),[]);
assert.deepEqual(preparedAncestryResistances({...fire,feats:[]}),[]);
assert.deepEqual(preparedAncestryResistances(prepared),[]);
assert.deepEqual(validAncestryPreparationChoices(prepared,{[key]:'acid',unknown:'fire'}),{});
const owner=(ancestry:string,heritage:string,name:string,level=1):Combatant=>({...earth,side:'pc',playerAncestry:ancestry,playerHeritage:heritage,level,feats:[acquired(name,level)],perception:5});
const slayer=owner('Human','Dhampir','Undead Slayer',5);
assert.equal(ancestryTargetDamage(slayer,{traits:['undead']},2)[0]?.value,2);
assert.equal(ancestryTargetDamage(slayer,{traits:['undead','vampire']},2)[0]?.value,4);
assert.equal(ancestryTargetDamage(slayer,{traits:['humanoid']},2).length,0);
const amorphous=owner('Human','Nephilim','Amorphous Aspect',5);
assert.equal(ancestryEscapeModifiers(amorphous,'escape')[0]?.value,1);
assert.equal(ancestryEscapeModifiers(amorphous,'trip').length,0);
const village=owner('Nagaji','Other','It Takes a Village');
const pack=owner('Kholo','Other','Pack Hunter');
const plain={...village,feats:[]};
assert.equal(ancestryAidCheckModifiers(village,plain)[0]?.value,4);
assert.equal(ancestryAidCheckModifiers(pack,plain)[0]?.value,2);
assert.equal(ancestryAidCheckModifiers(plain,pack)[0]?.value,2);
assert.equal(ancestryAidCheckModifiers(plain,village).length,0);
for(const actor of [owner('Human','Dhampir','Straveika'),owner('Athamaru','Other','Community-Minded')]){
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'sense-motive'}).total,6);
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'seek'}).total,5);
 assert.equal(resolveCombatPerceptionCheck(actor,{action:'sense-motive',initiative:true}).total,5);
 assert.equal(resolveCombatPerceptionCheck({...actor,feats:[]},{action:'sense-motive'}).total,5);
}

}
