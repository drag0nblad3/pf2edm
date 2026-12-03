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


import {effectiveSpellRank,spellIncapacitationApplies,applySpellIncapacitation,resolveSpellSave,resolveSpellAttackModifier,resolveSpellAttackRoll,resolveSpellDC} from '../src/lib/rules/integration/spellChecks';
const rankOne={rank:1,traits:['incapacitation']};
assert.equal(effectiveSpellRank(rankOne,10),1);
assert.equal(effectiveSpellRank({rank:0,isCantrip:true},5),3);
assert.equal(effectiveSpellRank({rank:1,isFocus:true},5),3);
assert.equal(effectiveSpellRank({rank:4,isFocus:true},5),4);
assert.equal(spellIncapacitationApplies(rankOne,10,2),false);
assert.equal(spellIncapacitationApplies(rankOne,10,3),true);
assert.equal(spellIncapacitationApplies({...rankOne,rank:2},10,3),false);
assert.equal(spellIncapacitationApplies({rank:0,traits:[' INCAPACITATION ']},5,6),false);
assert.equal(spellIncapacitationApplies({rank:0,traits:['incapacitation']},5,7),true);
assert.equal(spellIncapacitationApplies({rank:1,traits:['not-incapacitation']},5,7),false);
assert.equal(spellIncapacitationApplies({rank:1},5,7),false);
for(const [initial,save,attack] of [
 ['criticalFailure','failure','criticalFailure'],
 ['failure','success','criticalFailure'],
 ['success','criticalSuccess','failure'],
 ['criticalSuccess','criticalSuccess','success'],
] as const){
 assert.equal(applySpellIncapacitation(rankOne,1,3,'save',initial).degree,save);
 assert.equal(applySpellIncapacitation(rankOne,1,3,'attack',initial).degree,attack);
}
const spellTarget={...pc,level:3};
const spellCaster={id:'caster',level:1,attacksThisTurn:1,conditions:[]} as unknown as Combatant;
const spellSave=resolveSpellSave(spellCaster,spellTarget,rankOne,'will',10,16);
assert.equal(spellSave.rawDegree,'failure');
assert.equal(spellSave.preIncapacitationDegree,'failure');
assert.equal(spellSave.degree,'success');
assert.equal(resolveSpellSave(spellCaster,{...spellTarget,level:2},rankOne,'will',10,16).degree,'failure');
const inherited=resolveSpellSave(spellCaster,spellTarget,{...rankOne,traits:['emotion','incapacitation']},'will',10,16);
assert.equal(inherited.rawDegree,'success');
assert.equal(inherited.preIncapacitationDegree,'criticalSuccess');
assert.equal(inherited.degree,'criticalSuccess');
const attackCaster={...spellCaster,conditions:[
 {name:'Prone' as const},{name:'Frightened' as const,value:1},{name:'Sickened' as const,value:2},
 {name:'Blessed' as const},{name:'Guidance' as const},{name:'Guidance Armed' as const},
]};
const attack=resolveSpellAttackModifier(attackCaster,12,{onOwnTurn:true,guidance:true});
assert.equal(attack.total,4); // 12 -5 MAP -2 status +1 status -2 circumstance
assert.equal(attack.mapPenalty,-5);
assert.equal(attack.trace.filter(t=>t.applied&&t.modifier.type==='status'&&t.modifier.value>0).length,1);
assert.equal(resolveSpellAttackModifier(attackCaster,12,{onOwnTurn:true,guidance:true,ignoreCircumstancePenalties:true}).total,6);
assert.equal(resolveSpellAttackModifier(attackCaster,12,{onOwnTurn:false}).mapPenalty,0);
assert.equal(resolveSpellAttackModifier(attackCaster,12,{onOwnTurn:true,previousAttacks:2}).mapPenalty,-10);
assert.equal(resolveSpellDC(attackCaster,20).total,18);
const rawAttack=resolveSpellAttackRoll({...spellCaster,attacksThisTurn:0},spellTarget,rankOne,10,10,20,{onOwnTurn:true});
assert.equal(rawAttack.rawDegree,'success');
assert.equal(rawAttack.degree,'failure');
assert.equal(resolveSpellAttackRoll({...spellCaster,attacksThisTurn:0},{level:2},rankOne,10,10,20,{onOwnTurn:true}).degree,'success');
assert.equal(resolveSpellAttackRoll({...spellCaster,attacksThisTurn:0},spellTarget,rankOne,10,20,20,{onOwnTurn:true}).degree,'success');
assert.equal(spellCaster.attacksThisTurn,1);
console.log('Shared spell checks: rank, Incapacitation thresholds, raw degrees, saves, typed attack modifiers, MAP and DCs passed.');


import {rollSpellDamagePackets,scaleSpellAttackPackets,scaleBasicPackets} from '../src/lib/spellEffects';
import {resolveDamagePackets} from '../src/lib/damagePackets';
const rolls:string[]=[];
const mixed=rollSpellDamagePackets({damageFormula:'1d12',damageType:'electricity',damageComponents:[
 {formula:'1d12',type:'electricity'},{formula:'1d4',type:'sonic'},
]},f=>{rolls.push(f);return f==='1d12'?8:3;});
assert.deepEqual(rolls,['1d12','1d4']);
assert.deepEqual(mixed,[{amount:8,type:'electricity'},{amount:3,type:'sonic'}]);
assert.deepEqual(scaleBasicPackets(mixed,'success'),[{amount:4,type:'electricity'},{amount:1,type:'sonic'}]);
assert.deepEqual(scaleBasicPackets(mixed,'criticalSuccess'),[]);
assert.deepEqual(scaleBasicPackets(mixed,'criticalFailure'),[{amount:16,type:'electricity'},{amount:6,type:'sonic'}]);
assert.deepEqual(scaleSpellAttackPackets(mixed,'criticalSuccess'),[{amount:16,type:'electricity'},{amount:6,type:'sonic'}]);
assert.deepEqual(scaleSpellAttackPackets(mixed,'failure'),[]);
assert.equal(resolveDamagePackets({...spellTarget,immunities:['electricity']},mixed).total,3);
assert.deepEqual(rollSpellDamagePackets({},()=>{throw Error('No formula: no dice');}),[]);
assert.deepEqual(rollSpellDamagePackets({damageFormula:'2d6',damageType:'fire'},()=>7),[{amount:7,type:'fire'}]);
const precision=rollSpellDamagePackets({damageComponents:[{formula:'1d6',type:'piercing',category:'precision'},{formula:'1d4',type:'fire',category:'persistent'}]},()=>4);
assert.deepEqual(precision,[{amount:4,type:'piercing',precision:4}]);
assert.deepEqual(scaleSpellAttackPackets(precision,'criticalSuccess'),[{amount:8,type:'piercing',precision:8}]);
assert.deepEqual(scaleBasicPackets(precision,'success'),[{amount:2,type:'piercing',precision:2}]);
assert.deepEqual(mixed,[{amount:8,type:'electricity'},{amount:3,type:'sonic'}]);
console.log('Shared spell damage packets: explicit formulas, damage types, degree scaling, precision, immunity and shared roll immutability passed.');
