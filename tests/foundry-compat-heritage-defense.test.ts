import assert from 'node:assert/strict';
import type {Combatant,DegreeOfSuccess} from '../src/types/pf2e';
import {resolveRolledEffectSave,maneuverDefenseDC,resolveAthleticsDefenseDC} from '../src/lib/rules/combat/statistics';
import {ancestryFallingDamage,heritageAthleticsDegree,heritageAthleticsModifiers,heritageManeuverDefense} from '../src/lib/ancestryHeritageRules';
const pc=(playerAncestry:string,playerHeritage:string)=>({id:'pc',sourceCharacterId:'pc',side:'pc',playerAncestry,playerHeritage,level:1,feats:[],conditions:[],saves:{fortitude:5,reflex:5,will:5},skills:{},skillRanks:{},freeHands:1,hasCatFall:false} as unknown as Combatant);
const rows=[["Bugbear","Koblak Bugbear","H16ph8CHJG0fpyqA",["emotion"],"success","criticalSuccess"],["Fleshwarp","Discarded Fleshwarp","OtqOC3ElpF444qMe",["transmutation"],"success","criticalSuccess"],["Sprite","Dijiang","TXBsQbzDg1AjJnop",["emotion"],"failure","success"],["Fetchling","Resolute Fetchling","VAo6NnrCEAAOUSkc",["emotion"],"success","criticalSuccess"],["Fleshwarp","Technological Fleshwarp","n2DKA0OQQcfvZRly",["emotion"],"success","criticalSuccess"],["Tengu","Jinxed Tengu","g4FRxyuHndZu4KTo",["curse","misfortune"],"success","criticalSuccess"],["Poppet","Wishborn Poppet","w5801ArZQCU8IXnU",["emotion","fear"],"success","criticalSuccess"]] as const;
for(const [ancestry,heritage,sourceId,traits,from,to] of rows){
 const actor=pc(ancestry,heritage),nat=from==='failure'?8:12;
 for(const trait of traits){
  const result=resolveRolledEffectSave(actor,'will',nat,15,[trait]);
  assert.equal(result.rawDegree,from,sourceId);
  assert.equal(result.degree,to,sourceId);
  assert.equal(resolveRolledEffectSave({...actor,side:'enemy'},'will',nat,15,[trait]).degree,from);
  assert.equal(resolveRolledEffectSave(actor,'will',nat,15,['fire']).degree,from);
 }
}
for(const [a,h] of [['Ghoran','Strong Oak'],['Nagaji','Sacred Nagaji'],['Tripkee','Stickytoe Tripkee']]){
 const actor=pc(a,h);
 assert.equal(maneuverDefenseDC(actor,'reflex','trip')-maneuverDefenseDC({...actor,playerHeritage:'other'},'reflex','trip'),2);
 assert.equal(heritageManeuverDefense(actor,'escape').length,0);
 if(a==='Tripkee')assert.equal(maneuverDefenseDC(actor,'reflex','disarm')-maneuverDefenseDC({...actor,playerHeritage:'other'},'reflex','disarm'),2);
 else assert.equal(resolveAthleticsDefenseDC(actor,'fortitude','grapple')-resolveAthleticsDefenseDC(actor,'fortitude'),2);
}
const wind=pc('Tripkee','Windweb Tripkee');
assert.equal(ancestryFallingDamage(wind,30),0);
assert.equal(ancestryFallingDamage({...wind,freeHands:0},30),15);
assert.equal(ancestryFallingDamage({...wind,side:'enemy'},30),15);
for(const [a,h] of [['Azarketi','River Azarketi'],['Shoony','Paddler Shoony']]){
 const actor=pc(a,h);
 assert.equal(heritageAthleticsDegree(actor,'swim','success'),'criticalSuccess');
 assert.equal(heritageAthleticsDegree(actor,'climb','success'),'success');
}
const lethoci=pc('Kashrishi','Lethoci');
assert.equal(heritageAthleticsDegree(lethoci,'swim','criticalFailure'),'failure');
assert.equal(heritageAthleticsModifiers(lethoci,'swim')[0]?.value,2);
assert.equal(heritageAthleticsModifiers(lethoci,'climb').length,0);
const dream=pc('Faun','Dreaming Faun');
assert.equal(resolveRolledEffectSave(dream,'will',10,15,['dream']).total,7);
console.log('Source-owned heritage save degrees, maneuver defenses, fall prevention and swim contributions passed');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {applySaveFeatures,resolveWillDefenseDC,resolveEffectSave} from '../src/lib/rules/combat/statistics';
const cat:Combatant={...pc('Catfolk','Clawed Catfolk'),level:5,feats:[{...classifyImportedFeat('Well-Groomed','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveEffectSave(cat,'fortitude',['disease']).total,7);
assert.equal(resolveEffectSave(cat,'fortitude',['poison']).total,5);
assert.equal(applySaveFeatures(cat,'fortitude','success',{traits:['disease']}),'criticalSuccess');
assert.equal(applySaveFeatures(cat,'fortitude','criticalFailure',{traits:['disease']}),'criticalFailure');
const courage:Combatant={...pc('Goloma','Vigilant Goloma'),feats:[{...classifyImportedFeat('Goloma Courage','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(resolveEffectSave(courage,'will',['fear']).total,6);
assert.equal(resolveEffectSave(courage,'fortitude',['fear']).total,5);
assert.equal(applySaveFeatures(courage,'fortitude','success',{traits:['fear']}),'criticalSuccess');
assert.equal(resolveWillDefenseDC(courage,'demoralize'),17);
assert.equal(resolveWillDefenseDC(courage,'coerce'),15);
assert.equal(applySaveFeatures(pc('Merfolk','Sailfish Merfolk'),'reflex','success',{traits:['water']}),'criticalSuccess');
assert.equal(applySaveFeatures(pc('Merfolk','Sailfish Merfolk'),'reflex','success',{traits:['cold']}),'success');

const combined:Combatant={...pc('Hobgoblin','Dhampir'),level:5,feats:[
 {...classifyImportedFeat('Cantorian Reinforcement','Ancestry',1),slot:'Ancestry Feat 1'},
 {...classifyImportedFeat('Necromantic Physiology','Ancestry',5),slot:'Ancestry Feat 5'},
]};
assert.equal(applySaveFeatures(combined,'fortitude','criticalFailure',{traits:['disease']}),'failure');
assert.equal(applySaveFeatures(combined,'fortitude','failure',{traits:['disease']}),'failure');
assert.equal(applySaveFeatures(combined,'fortitude','criticalFailure',{traits:['poison']}),'criticalFailure');
