import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant} from '../src/types/pf2e';
import {setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
import {resolveRolledEffectSave,getEffectiveSave} from '../src/lib/combatEngine';
export function runAirborneDefenseCases(base:CharacterSheet,keys:readonly ('fortitude'|'reflex'|'will')[],spawn:(s:CharacterSheet)=>Combatant,decode:(a:Combatant,s:CharacterSheet)=>Combatant){
 // Source-correct exposure scope: a disease trait alone is insufficient.
{
 const make=(name:string,id:string)=>{const sheet:CharacterSheet={...base,equipment:[name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};const active=setWornItemRule(sheet,id,true);return {actor:spawn(active),plain:spawn(sheet),active};};
 const mask=make('Basic Face Mask','equipment:IGgK7NAdfyAPm8V0'),resp=make('Bootstrap Respirator','equipment:2APHVWkqnFvecrfx');
 for(const save of keys){
  const roll=(actor:Combatant,traits:string[],affliction?:{kind:'exposure'}|{kind:'stage';intervalSeconds:number})=>resolveRolledEffectSave(actor,save,10,20,traits,[],undefined,{affliction}).total;
  const traits=['disease','inhaled'];
  assert.equal(roll(mask.actor,traits,{kind:'exposure'}),roll(mask.plain,traits,{kind:'exposure'})+1);
  assert.equal(roll(decode(mask.actor,mask.active),traits,{kind:'exposure'}),roll(mask.actor,traits,{kind:'exposure'}));
  assert.equal(roll(mask.actor,traits,{kind:'stage',intervalSeconds:600}),roll(mask.plain,traits,{kind:'stage',intervalSeconds:600}));
  assert.equal(roll(mask.actor,traits),roll(mask.plain,traits));
  for(const other of [['disease'],['inhaled'],['poison','inhaled'],['disease','initial-disease-exposure']])assert.equal(roll(mask.actor,other,{kind:'exposure'}),roll(mask.plain,other,{kind:'exposure'}));
  for(const relevant of [['olfactory'],['inhaled'],['disease','inhaled'],['olfactory','inhaled']])assert.equal(roll(resp.actor,relevant),roll(resp.plain,relevant)+1);
  for(const other of [[],['disease'],['poison'],['visual']])assert.equal(roll(resp.actor,other),roll(resp.plain,other));
  assert.equal(getEffectiveSave(mask.actor,save),getEffectiveSave(mask.plain,save));
  assert.equal(getEffectiveSave(resp.actor,save),getEffectiveSave(resp.plain,save));
 }
}
// All higher Everair tiers share the same printed passive clause.
for(const [id,tier] of [["equipment:DIBJnuEG85FYwqnM","Moderate"],["equipment:nZygpiYsx4AlQKle","Major"],["equipment:pVjtw5KSQF1YF4Jp","Greater"]]){
 const sheet:CharacterSheet={...base,equipment:['Everair Mask ('+tier+')'],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,id,true),actor=spawn(active),plain=spawn(sheet);
 const roll=(a:Combatant,traits:string[])=>resolveRolledEffectSave(a,'fortitude',10,20,traits).total;
 assert.equal(roll(actor,['inhaled','poison']),roll(plain,['inhaled','poison'])+1);
 assert.equal(roll(actor,['inhaled','disease']),roll(plain,['inhaled','disease']));
 assert.equal(roll(spawn(setWornItemRule(active,id,false)),['inhaled','poison']),roll(plain,['inhaled','poison']));
}
{
 const sheet:CharacterSheet={...base,equipment:["Metuak's Pendant"],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]};
 const active=setWornItemRule(sheet,'equipment:SUnKoeqNBsGvUAGe',true),actor=spawn(active),plain=spawn(sheet);
 const roll=(a:Combatant,traits:string[],conditions:string[],originTraits?:string[])=>resolveRolledEffectSave(a,'will',10,20,traits,[],originTraits,{movement:{inflictedConditions:conditions}}).total;
 for(const condition of ['Confused','Controlled','Frightened','Stupefied']){
  assert.equal(roll(actor,['mental'],[condition]),roll(plain,['mental'],[condition])+1);
  assert.equal(roll(actor,['mental'],[condition],['fiend']),roll(plain,['mental'],[condition],['fiend'])+2);
 }
 assert.equal(roll(actor,['mental'],['Dazzled'],['fiend']),roll(plain,['mental'],['Dazzled'],['fiend']));
 assert.equal(roll(actor,['fear'],['Frightened'],['fiend']),roll(plain,['fear'],['Frightened'],['fiend']));
 assert.equal(roll(actor,['mental','fiend'],['Frightened']),roll(plain,['mental','fiend'],['Frightened'])+1);
 assert.equal(roll(decode(actor,active),['mental'],['Confused'],['fiend']),roll(actor,['mental'],['Confused'],['fiend']));
}
console.log('Contextual airborne and mental defenses: existing and additional worn sources');
}
