import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat, SaveKey } from '../src/types/pf2e';
import { resolveContextualFeatCheck,type FeatOwner } from '../src/lib/rules/imports/runtimeModifiers';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree,inheritedActionCheckDegree,receivedAidBonus,waivesAidFailurePenalty } from '../src/lib/rules/imports/inheritedCheckEffects';
import { resolveEffectSave,getEffectiveSave,applySaveFeatures,resolveRolledEffectSave } from '../src/lib/combatEngine';
import { stackModifiers } from '../src/lib/rules/resolution/modifiers';
import catalog from '../src/data/compendium/runtime-check-feat-rules.json';
const owner=(...names:string[]):FeatOwner=>({id:'hero',feats:names.map((name,i)=>{
 const record=catalog.records.find(r=>r.name===name)!;
 assert.ok(record,name);
 return {id:'feat:'+i,name,level:1,actions:'passive',sourceBook:record.publication.title};
})});
const bonus=(actor:FeatOwner,save:SaveKey,traits?:string[])=>stackModifiers(inheritedEffectSaveModifiers(actor,save,traits).candidates).total;
for(const name of ['Undaunted','Forlorn','Lawbringer','Emotional Partitions','Emotionless']){
 const actor=owner(name);
 for(const save of ['fortitude','reflex','will'] as const){
  assert.equal(bonus(actor,save,['emotion']),1,name);
  assert.equal(inheritedEffectSaveDegree(actor,save,'success',['emotion']).degree,'criticalSuccess',name);
  assert.equal(inheritedEffectSaveDegree(actor,save,'failure',['emotion']).degree,'failure',name);
  assert.equal(bonus(actor,save,['mental']),0,name);
  assert.equal(bonus(actor,save),0,name);
  assert.equal(inheritedEffectSaveDegree(actor,save,'success').degree,'success',name);
 }
}
assert.equal(bonus(owner('Emotionless'),'will',['fear']),1);
assert.equal(bonus(owner('Emotionless'),'will',['fear','emotion']),1);
assert.equal(bonus(owner('Adhyabhau'),'will',['emotion']),1);
assert.equal(bonus(owner('Adhyabhau'),'reflex',['emotion']),0);
assert.equal(inheritedEffectSaveDegree(owner('Adhyabhau'),'reflex','success',['emotion']).degree,'success');
for(const [name,trait,improves] of [['Grove-Harbored','wood',false],['Grove-Harbored','poison',true],['Wind Tempered','electricity',false],['Wind Tempered','air',true],['Breath Control','inhaled',true]] as const){
 const actor=owner(name);
 assert.equal(bonus(actor,'fortitude',[trait]),1);
 assert.equal(inheritedEffectSaveDegree(actor,'fortitude','success',[trait]).degree,improves?'criticalSuccess':'success');
}
const combined=owner('Undaunted','Forlorn','Undaunted');
assert.equal(bonus(combined,'will',['emotion']),1);
assert.equal(inheritedEffectSaveDegree(combined,'will','success',['emotion']).matchingSources.length,2);
const pc={id:'hero',side:'pc',saves:{fortitude:7,reflex:6,will:5},conditions:[],feats:combined.feats} as unknown as Combatant;
assert.equal(getEffectiveSave(pc,'will'),5);
assert.equal(resolveEffectSave(pc,'will',['emotion']).total,6);
assert.equal(resolveEffectSave(pc,'will',['emotion'],[{source:'cover',type:'circumstance',value:2},{source:'status',type:'status',value:1}]).total,8);
assert.equal(applySaveFeatures(pc,'will','success',{traits:['emotion']}),'criticalSuccess');
assert.equal(applySaveFeatures({...pc,hasBravery:true},'will','success',{fear:true,traits:['emotion','fear']}),'criticalSuccess');
assert.equal(applySaveFeatures(pc,'will','success',{fear:true}),'success');
for(const selector of ['athletics','acrobatics','attack'] as const){
 const squire=owner('Reliable Squire');
 assert.equal(resolveContextualFeatCheck(squire,'aid',selector,7).total,9);
 assert.equal(inheritedActionCheckDegree(squire,'aid',selector,'criticalFailure').degree,'failure');
 assert.equal(inheritedActionCheckDegree(squire,'escape',selector,'criticalFailure').degree,'criticalFailure');
 const musetouched=owner('Musetouched');
 assert.equal(resolveContextualFeatCheck(musetouched,'escape',selector,7).total,8);
 assert.equal(inheritedActionCheckDegree(musetouched,'escape',selector,'criticalFailure').degree,'failure');
 assert.equal(inheritedActionCheckDegree(musetouched,'escape',selector,'success').degree,'criticalSuccess');
 assert.equal(inheritedActionCheckDegree(musetouched,'aid',selector,'criticalFailure').degree,'criticalFailure');
}
assert.equal(receivedAidBonus(owner('Intuitive Cooperation')),2);
assert.equal(receivedAidBonus(owner('Helpful Poppet')),0);
assert.equal(waivesAidFailurePenalty(owner('Helpful Poppet')),true);
assert.equal(waivesAidFailurePenalty(owner('Reliable Squire')),false);
assert.equal(resolveContextualFeatCheck(owner('Intuitive Cooperation'),'aid','athletics',7,[{source:'recipient',type:'circumstance',value:2}]).total,9);
const wrong=owner('Musetouched');
const wrongBook={...wrong,feats:wrong.feats?.map(f=>({...f,sourceBook:'Homebrew'}))};
assert.equal(resolveContextualFeatCheck(wrongBook,'escape','athletics',7).total,7);
assert.equal(inheritedActionCheckDegree(wrongBook,'escape','athletics','success').degree,'success');
const noFeats={...pc,feats:[] as ImportedFeat[]};
assert.equal(resolveEffectSave(noFeats,'will',['emotion']).total,5);
console.log('Inherited check effects: save traits, scope, stacking, degrees, Aid and Escape passed.');

// Non-spell adapters pass explicit ability traits; unknown traits do not
// grant a bonus or improve a degree. Static save DCs remain untouched.
const monsterFear=resolveRolledEffectSave(pc,'will',10,16,['fear','emotion']);
assert.equal(monsterFear.total,6);
assert.equal(monsterFear.rawDegree,'success');
assert.equal(monsterFear.degree,'criticalSuccess');
assert.equal(monsterFear.rollTotal,16);
assert.equal(resolveRolledEffectSave(pc,'will',10,16).degree,'failure');
assert.equal(resolveRolledEffectSave(pc,'will',10,16,['fire']).degree,'failure');
assert.equal(resolveRolledEffectSave(pc,'will',10,16,[' EMOTION '],[{source:'cover',type:'circumstance',value:2}]).total,7);
assert.equal(resolveRolledEffectSave({...pc,hasBravery:true},'will',11,16,['fear']).degree,'criticalSuccess');
assert.equal(getEffectiveSave(pc,'will'),5);

 // Wave 01: existing source-scoped check bindings, not full feat automation.
for(const save of ['fortitude','reflex','will'] as const){
 const cold=owner('Cold Minded');
 assert.equal(bonus(cold,save,['emotion']),1);
 assert.equal(bonus(cold,save,['fear']),0);
 assert.equal(inheritedEffectSaveDegree(cold,save,'success',['emotion']).degree,'criticalSuccess');
 assert.equal(inheritedEffectSaveDegree(cold,save,'failure',['emotion']).degree,'failure');
 assert.equal(inheritedEffectSaveDegree(cold,save,'success').degree,'success');
 const irrepressible=owner('Irrepressible (Nephilim)');
 assert.equal(bonus(irrepressible,save,['emotion']),0);
 assert.equal(inheritedEffectSaveDegree(irrepressible,save,'success',['emotion']).degree,'criticalSuccess');
 assert.equal(inheritedEffectSaveDegree(irrepressible,save,'success',['fear']).degree,'success');
 assert.equal(bonus(owner('Stone Face'),save,['fear']),1);
 assert.equal(bonus(owner('Stone Face'),save,['emotion']),0);
 assert.equal(bonus(owner('Plumekith'),save,['air']),2);
 assert.equal(bonus(owner('Plumekith'),save,['electricity']),0);
 assert.equal(inheritedEffectSaveDegree(owner('Grim Insight'),save,'success',['fear']).degree,'criticalSuccess');
 assert.equal(inheritedEffectSaveDegree(owner('Grim Insight'),save,'failure',['fear']).degree,'failure');
}
for(const selector of ['athletics','acrobatics','attack'] as const){
 const halfling=owner('Unfettered Halfling');
 assert.equal(inheritedActionCheckDegree(halfling,'escape',selector,'success').degree,'criticalSuccess');
 assert.equal(inheritedActionCheckDegree(halfling,'escape',selector,'failure').degree,'failure');
 assert.equal(inheritedActionCheckDegree(halfling,'aid',selector,'success').degree,'success');
 const mentor=owner('Proud Mentor');
 assert.equal(inheritedActionCheckDegree(mentor,'aid',selector,'criticalFailure').degree,'failure');
 assert.equal(inheritedActionCheckDegree(mentor,'escape',selector,'criticalFailure').degree,'criticalFailure');
}
const waveActor:Combatant={...pc,feats:[...(owner('Cold Minded','Stone Face','Plumekith','Grim Insight').feats??[])] as ImportedFeat[]};
assert.equal(getEffectiveSave(waveActor,'will'),5);
assert.equal(resolveEffectSave(waveActor,'will',['air','emotion']).total,7);
assert.equal(resolveEffectSave(waveActor,'will',['air','emotion'],[{source:'cover',type:'circumstance',value:3}]).total,8);
assert.equal(resolveEffectSave(waveActor,'will').total,5);
assert.equal(applySaveFeatures(waveActor,'will','success',{traits:['emotion','fear']}),'criticalSuccess');
const wrongCold={...owner('Cold Minded'),feats:owner('Cold Minded').feats?.map(f=>({...f,sourceBook:'Homebrew'}))};
assert.equal(bonus(wrongCold,'will',['emotion']),0);
assert.equal(inheritedEffectSaveDegree(wrongCold,'will','success',['emotion']).degree,'success');
