import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import {chosenAncestryResistances} from '../src/lib/ancestryCombatPassives';
import {characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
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

}
