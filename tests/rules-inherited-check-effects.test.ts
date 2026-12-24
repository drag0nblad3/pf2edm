import './rules-owned-statistic-elements.cases';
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
 return {id:'feat:'+i,name,level:1,actions:'passive',sourceBook:record.publication.title,publishedFeatSourceId:record.id};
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
const wrongBook={...wrong,feats:wrong.feats?.map(f=>({...f,sourceBook:'Homebrew',publishedFeatSourceId:undefined}))};
assert.equal(resolveContextualFeatCheck(wrongBook,'escape','athletics',7).total,7);
assert.equal(inheritedActionCheckDegree(wrongBook,'escape','athletics','success').degree,'success');
const noFeats={...pc,feats:[] as ImportedFeat[]};
assert.equal(resolveEffectSave(noFeats,'will',['emotion']).total,5);
console.log('Inherited check effects passed.');

const monsterFear=resolveRolledEffectSave(pc,'will',10,16,['fear','emotion']);
assert.equal(monsterFear.total,6);
assert.equal(monsterFear.rawDegree,'success');
assert.equal(monsterFear.degree,'criticalSuccess');
assert.equal(monsterFear.rollTotal,16);
assert.equal(resolveRolledEffectSave(pc,'will',10,16).degree,'failure');
assert.equal(resolveRolledEffectSave(pc,'will',10,16,['fire']).degree,'failure');
assert.equal(resolveRolledEffectSave(pc,'will',10,16,[' EMOTION '],[{source:'cover',type:'circumstance',value:2}]).total,7);
assert.equal(resolveRolledEffectSave({...pc,hasBravery:true},'will',11,16,['fear']).degree,'criticalSuccess');
const brave={...pc,feats:[],hasBravery:true};
assert.equal(applySaveFeatures(brave,'will','success',{traits:[' Fear ']}),'criticalSuccess');
assert.equal(applySaveFeatures(brave,'will','success',{traits:['emotion']}),'success');
assert.equal(applySaveFeatures(brave,'reflex','success',{traits:['fear']}),'success');
assert.equal(applySaveFeatures(brave,'will','failure',{traits:['fear']}),'failure');
assert.equal(applySaveFeatures({...brave,hasBravery:false},'will','success',{traits:['fear']}),'success');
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
console.log('Shared spell checks passed.');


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


import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,applySpellOutcomeConditions} from '../src/lib/rules/integration/spellSaveOutcomes';
import type {SpellEntry,SpellSaveOutcomes} from '../src/types/pf2e';
const outcomeContext={casterId:'caster',casterLevel:5,targetId:'target'};
const explicitTable:SpellSaveOutcomes={
 criticalSuccess:{damageMultiplier:0,conditions:[]},
 success:{damageMultiplier:0,conditions:[{name:'Slowed',value:1,durationRounds:1,expiresOn:'target',expiresAt:'end'}]},
 failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:2}]},
 criticalFailure:{damageMultiplier:1,conditions:[
   {name:'Frightened',value:3},
   {name:'Enfeebled',valuePerRank:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'},
 ],persistent:[{formula:'2d4',type:'fire'},{formula:'1d6',type:'bleed'}]},
};
const outcomeSpell:SpellEntry={id:'test-explicit',name:'Test explicit outcome',rank:0,isCantrip:true,actions:2,tradition:'arcane',targetType:'singleEnemy',rangeFt:30,saveType:'fortitude',description:'Synthetic test only',ruleStatus:'custom',saveOutcomes:explicitTable,
 conditionApplied:{name:'Sickened',value:9,onSuccess:true},persistentDamage:{formula:'9d6',type:'acid'}};
assert.equal(validateSpellSaveOutcomes(outcomeSpell,5),undefined);
assert.deepEqual(resolveSpellSaveOutcome(outcomeSpell,'criticalSuccess',mixed,outcomeContext),{explicit:true,packets:[],conditions:[],persistent:[]});
const onSuccess=resolveSpellSaveOutcome(outcomeSpell,'success',mixed,outcomeContext);
assert.deepEqual(onSuccess.packets,[]);
assert.deepEqual(onSuccess.conditions,[{name:'Slowed',value:1,durationRounds:1,expiresOnId:'target',expiresAt:'end'}]);
const onFailure=resolveSpellSaveOutcome(outcomeSpell,'failure',mixed,outcomeContext);
assert.deepEqual(onFailure.packets,mixed);
assert.deepEqual(onFailure.conditions,[{name:'Frightened',value:2}]);
assert.deepEqual(onFailure.persistent,[]);
const onCrit=resolveSpellSaveOutcome(outcomeSpell,'criticalFailure',mixed,outcomeContext);
assert.deepEqual(onCrit.packets,mixed); // non-basic critical failure explicitly does not double damage
assert.deepEqual(onCrit.conditions,[{name:'Frightened',value:3},{name:'Enfeebled',value:3,durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
assert.deepEqual(onCrit.persistent,[{formula:'2d4',type:'fire'},{formula:'1d6',type:'bleed'}]);
assert.equal(resolveSpellSaveOutcome(outcomeSpell,'criticalFailure',mixed,{...outcomeContext,casterLevel:7}).conditions[1].value,4);
assert.equal(resolveSpellSaveOutcome(outcomeSpell,'success',mixed,{...outcomeContext,targetId:'other'}).conditions[0].expiresOnId,'other');
assert.equal(applySpellOutcomeConditions({...pc,hasBravery:true},onFailure.conditions).conditions[0].value,1);
assert.equal(pc.conditions.length,0);
assert.deepEqual(mixed,[{amount:8,type:'electricity'},{amount:3,type:'sonic'}]);
assert.equal(explicitTable.criticalFailure.conditions[1].valuePerRank,1);
const halfTable={...explicitTable,success:{damageMultiplier:0.5 as const,conditions:[]}};
assert.deepEqual(resolveSpellSaveOutcome({...outcomeSpell,saveOutcomes:halfTable},'success',[{type:'fire',amount:1}],outcomeContext).packets,[{type:'fire',amount:1}]);
for(const invalidTable of [
 null,{}, {...explicitTable,extra:{}},
 {...explicitTable,success:{damageMultiplier:3,conditions:[]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Frightened'}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Frightened',value:1,valuePerRank:1}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Prone',value:1}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Slowed',value:1,expiresOn:'caster'}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Slowed',value:1,durationRounds:0}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Unknown Condition'}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[{name:'Prone'},{name:'Prone'}]}},
 {...explicitTable,success:{damageMultiplier:1,conditions:[],persistent:[{formula:'@actor.level',type:'fire'}]}},
]){
 const invalid={...outcomeSpell,saveOutcomes:invalidTable as unknown as SpellSaveOutcomes};
 assert.ok(validateSpellSaveOutcomes(invalid,5));
 assert.throws(()=>resolveSpellSaveOutcome(invalid,'success',mixed,outcomeContext));
}
assert.ok(validateSpellSaveOutcomes({...outcomeSpell,isSpellAttack:true},5));
assert.ok(validateSpellSaveOutcomes({...outcomeSpell,saveType:undefined},5));
assert.ok(validateSpellSaveOutcomes({...outcomeSpell,rank:11},5));
const legacy:SpellEntry={...outcomeSpell,saveOutcomes:undefined,name:'Fear',conditionApplied:{name:'Frightened',value:2,onSuccess:true},persistentDamage:undefined};
for(const [degree,value] of [['criticalSuccess',0],['success',1],['failure',2],['criticalFailure',3]] as const){
 const result=resolveSpellSaveOutcome(legacy,degree,[],outcomeContext);
 assert.equal(result.explicit,false);
 assert.equal(result.conditions[0]?.value??0,value);
}
const slow={...legacy,name:'Slow',conditionApplied:{name:'Slowed' as const,value:1,durationRounds:10,onSuccess:true}};
assert.equal(resolveSpellSaveOutcome(slow,'success',[],outcomeContext).conditions[0].durationRounds,1);
assert.equal(resolveSpellSaveOutcome(slow,'criticalFailure',[],outcomeContext).conditions[0].value,2);
assert.equal(resolveSpellSaveOutcome(slow,'failure',[],outcomeContext).conditions[0].durationRounds,10);
const frost={...legacy,name:'Frostbite',conditionApplied:undefined};
assert.deepEqual(resolveSpellSaveOutcome(frost,'criticalFailure',[],outcomeContext).conditions,[{name:'Frostbite Weakness',value:3,durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
assert.equal(resolveSpellSaveOutcome(frost,'failure',[],outcomeContext).conditions.length,0);
const voidWarp={...legacy,name:'Void Warp',conditionApplied:{name:'Enfeebled' as const,value:1,durationRounds:1,expiresAt:'start' as const,onCriticalFailureOnly:true}};
assert.equal(resolveSpellSaveOutcome(voidWarp,'failure',[],outcomeContext).conditions.length,0);
assert.equal(resolveSpellSaveOutcome(voidWarp,'criticalFailure',[],outcomeContext).conditions[0].expiresOnId,'caster');
console.log('Explicit spell outcomes: non-basic scaling, per-degree conditions, rank values, independent expiry, persistent riders, validation and legacy parity passed.');


import {isImmuneToSpell,applySpellSaveImmunity,validateSpellImmunity} from '../src/lib/rules/integration/spellImmunity';
import {grantTemporaryImmunity,hasTemporaryImmunity} from '../src/lib/rules/effects/temporaryImmunity';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import type {SpellSaveImmunity} from '../src/types/pf2e';
const immunityRule:SpellSaveImmunity={sourceId:'test:published-family',scope:'same-caster',degrees:['success','criticalSuccess'],duration:{kind:'turns',actor:'target',boundary:'end',remaining:2}};
const immuneSpell={...outcomeSpell,saveImmunity:immunityRule};
const immuneTarget={...pc,id:'immune-target'};
assert.equal(validateSpellImmunity(immuneSpell),undefined);
assert.equal(applySpellSaveImmunity(immuneTarget,immuneSpell,'failure','caster','enc'),immuneTarget);
const immune=applySpellSaveImmunity(immuneTarget,immuneSpell,'success','caster','enc');
assert.equal(isImmuneToSpell(immune,immuneSpell,'caster','enc'),true);
assert.equal(isImmuneToSpell(immune,immuneSpell,'other-caster','enc'),false);
const heightenedImmuneSpell:SpellEntry={...immuneSpell,rank:5,id:'heightened'};
assert.equal(isImmuneToSpell(immune,heightenedImmuneSpell,'caster','enc'),true);
assert.equal(isImmuneToSpell(immune,{...immuneSpell,saveImmunity:{...immunityRule,sourceId:'other-family'}},'caster','enc'),false);
assert.equal(applySpellSaveImmunity(immune,immuneSpell,'criticalSuccess','caster','enc'),immune);
assert.equal(isImmuneToSpell({...immune,id:'other-target'},immuneSpell,'caster','enc'),false);
assert.equal(isImmuneToSpell(JSON.parse(JSON.stringify(immune)),immuneSpell,'caster','enc'),true);
let immunityState=tickConditionDurations([immune],['caster'],'end').combatants[0];
assert.equal(isImmuneToSpell(immunityState,immuneSpell,'caster','enc'),true);
immunityState=tickConditionDurations([immunityState],['immune-target'],'end').combatants[0];
assert.equal(isImmuneToSpell(immunityState,immuneSpell,'caster','enc'),true);
immunityState=tickConditionDurations([immunityState],['immune-target'],'end').combatants[0];
assert.equal(isImmuneToSpell(immunityState,immuneSpell,'caster','enc'),false);
const globalSpell={...immuneSpell,saveImmunity:{...immunityRule,scope:'all-casters' as const,duration:{kind:'encounter' as const}}};
const globalImmune=applySpellSaveImmunity(immuneTarget,globalSpell,'success','caster','enc');
assert.equal(isImmuneToSpell(globalImmune,globalSpell,'other-caster','enc'),true);
assert.equal(isImmuneToSpell(globalImmune,globalSpell,'caster','other-enc'),false);
assert.equal(advanceScopedEffects(globalImmune.sourceScopedEffects??[],{kind:'encounter-end',encounterId:'enc'}).active.length,0);
const elapsedBinding={sourceId:'test:elapsed',scope:'all-casters' as const};
const timed=grantTemporaryImmunity([],elapsedBinding,'target','caster',{kind:'elapsed',expiresAtSeconds:60},{nowSeconds:0});
assert.equal(hasTemporaryImmunity(timed,elapsedBinding,'target','other',{nowSeconds:59}),true);
assert.equal(hasTemporaryImmunity(timed,elapsedBinding,'target','other',{nowSeconds:60}),false);
assert.equal(hasTemporaryImmunity(timed,elapsedBinding,'target','other'),false);
assert.deepEqual(grantTemporaryImmunity(timed,elapsedBinding,'target','caster',{kind:'elapsed',expiresAtSeconds:120},{nowSeconds:20}),timed);
assert.throws(()=>grantTemporaryImmunity([],elapsedBinding,'target','caster',{kind:'elapsed',expiresAtSeconds:60}));
assert.equal(immuneTarget.sourceScopedEffects,undefined);
for(const invalid of [
 {...immunityRule,sourceId:''},
 {...immunityRule,scope:'unknown'},
 {...immunityRule,degrees:[]},
 {...immunityRule,degrees:['success','success']},
 {...immunityRule,duration:{kind:'turns',actor:'caster',boundary:'end',remaining:0}},
 {...immunityRule,duration:{kind:'elapsed',seconds:60}},
]){
 assert.ok(validateSpellImmunity({...immuneSpell,saveImmunity:invalid as SpellSaveImmunity}));
}
assert.ok(validateSpellImmunity({...immuneSpell,isSpellAttack:true}));
console.log('Temporary spell immunity: caster scope, canonical family, independent target clocks, checkpoint round-trip, elapsed expiry and malformed definitions passed.');


import {resolveSpellEntry} from '../src/lib/compendium/spellRules';
import {resolveSpellArea,spellAreaTargets,validateSpellPoint,spellAreaShape} from '../src/lib/rules/integration/spellTargeting';
import type {CombatEncounterData,GridTile} from '../src/types/pf2e';
const geometryBoard={gridWidth:12,gridHeight:12} as CombatEncounterData;
const geometryCaster={id:'caster',x:2,y:2,zFt:0,defeated:false};
const openGeometry=new Map<string,GridTile>();
const burstSpell={targetType:'aoeBurst' as const,rangeFt:30,areaRadiusFt:10};
const coneSpell={targetType:'aoeCone' as const,rangeFt:15,areaRadiusFt:15};
const lineSpell={targetType:'aoeLine' as const,rangeFt:15};
const emanationSpell={targetType:'emanation' as const,rangeFt:15};
const burst=resolveSpellArea(burstSpell,geometryCaster,{x:4,y:2},30,geometryBoard,openGeometry)!;
assert.ok(burst);
assert.deepEqual(burst.origin,{x:4,y:2});
assert.ok(burst.cells.has('4,2'));
assert.ok(burst.cells.has('2,2'));
assert.equal(resolveSpellArea(burstSpell,geometryCaster,{x:11,y:2},30,geometryBoard,openGeometry),undefined);
const walls=new Map<string,GridTile>([['3,2',{x:3,y:2,terrain:'wall'}]]);
assert.equal(resolveSpellArea(burstSpell,geometryCaster,{x:4,y:2},30,geometryBoard,walls),undefined);
assert.equal(resolveSpellArea(burstSpell,geometryCaster,{x:3,y:2},30,geometryBoard,walls),undefined);
const cone=resolveSpellArea(coneSpell,geometryCaster,{x:11,y:2},15,geometryBoard,openGeometry)!;
assert.ok(cone.cells.has('3,2'));
assert.ok(!cone.cells.has('6,2'));
assert.ok(!cone.cells.has('2,2'));
assert.equal(resolveSpellArea(coneSpell,geometryCaster,geometryCaster,15,geometryBoard,openGeometry),undefined);
assert.equal(resolveSpellArea(coneSpell,geometryCaster,{x:-1,y:2},15,geometryBoard,openGeometry),undefined);
const line=resolveSpellArea(lineSpell,geometryCaster,{x:11,y:2},15,geometryBoard,openGeometry)!;
assert.ok(line.cells.has('5,2'));
assert.ok(!line.cells.has('6,2'));
assert.equal(resolveSpellArea(lineSpell,geometryCaster,{x:11,y:2},15,geometryBoard,walls)!.cells.size,0);
const emanation=resolveSpellArea(emanationSpell,geometryCaster,undefined,15,geometryBoard,openGeometry)!;
assert.equal(emanation.cells.has('2,2'),false);
const inclusive=resolveSpellArea(emanationSpell,geometryCaster,undefined,15,geometryBoard,openGeometry,true)!;
assert.equal(inclusive.cells.has('2,2'),true);
const areaActors=[
 geometryCaster,
 {id:'friend',x:4,y:2,defeated:false},
 {id:'enemy',x:5,y:2,defeated:false},
 {id:'defeated',x:4,y:2,defeated:true},
 {id:'outside',x:10,y:10,defeated:false},
];
assert.deepEqual(spellAreaTargets(burst,[...areaActors,areaActors[1]],'caster').map(a=>a.id),['caster','friend','enemy']);
assert.deepEqual(spellAreaTargets(inclusive,areaActors,'caster',true).map(a=>a.id),['caster','friend','enemy']);
assert.deepEqual(spellAreaTargets(inclusive,areaActors,'caster').map(a=>a.id),['friend','enemy']);
assert.equal(validateSpellPoint(geometryCaster,{x:4,y:2},30,geometryBoard,walls).ok,false);
assert.equal(validateSpellPoint(geometryCaster,{x:2,y:2,zFt:40},30,geometryBoard,openGeometry).ok,false);
assert.equal(validateSpellPoint(geometryCaster,{x:2.5,y:2},30,geometryBoard,openGeometry).ok,false);
assert.equal(spellAreaShape({targetType:'singleEnemy',rangeFt:30}),undefined);
{
 // Player Core area templates: bursts from a grid corner, cones/lines/emanations from the caster's space.
 const big={gridWidth:20,gridHeight:20} as CombatEncounterData;
 const b10=resolveSpellArea({targetType:'aoeBurst',rangeFt:60,areaRadiusFt:10},{x:2,y:2},{x:10,y:10},60,big,openGeometry)!;
 assert.equal(b10.cells.size,12); // 4x4 minus the corners
 assert.ok(b10.cells.has('9,9')&&b10.cells.has('8,9')&&b10.cells.has('11,10')&&!b10.cells.has('8,8')&&!b10.cells.has('11,11')&&!b10.cells.has('7,10'));
 const b5=resolveSpellArea({targetType:'aoeBurst',rangeFt:60,areaRadiusFt:5},{x:2,y:2},{x:10,y:10},60,big,openGeometry)!;
 assert.deepEqual([...b5.cells].sort(),['10,10','10,9','9,10','9,9']);
 const diagCone=resolveSpellArea({targetType:'aoeCone',rangeFt:15,areaRadiusFt:15},{x:5,y:5},{x:9,y:9},15,big,openGeometry)!;
 assert.equal(diagCone.cells.size,6);
 const large={x:5,y:5,size:'Large'};
 assert.equal(resolveSpellArea(lineSpell,large,{x:6,y:6},15,big,openGeometry),undefined);
 assert.equal(resolveSpellArea(coneSpell,large,{x:6,y:5},15,big,openGeometry),undefined);
 const offAxis=resolveSpellArea(lineSpell,{x:5,y:5},{x:12,y:7},15,big,openGeometry)!;
 assert.deepEqual([...offAxis.cells],['6,5','7,5','8,5']);
 const opposite=resolveSpellArea(lineSpell,{x:5,y:5},{x:1,y:4},15,big,openGeometry)!;
 assert.deepEqual([...opposite.cells],['4,5','3,5','2,5']);
 const largeAura=resolveSpellArea({targetType:'emanation',rangeFt:5},large,undefined,5,big,openGeometry)!;
 assert.equal(largeAura.cells.size,12); // 4x4 ring around a 2x2 space
 assert.deepEqual(spellAreaTargets(b5,[{id:'ogre',x:8,y:8,size:'Large',defeated:false}],'c').map(a=>a.id),['ogre']);
}
{
 // Height. Every shape on one line of squares east of a Medium caster at 5,5.
 const big={gridWidth:24,gridHeight:24} as CombatEncounterData,caster={id:'c',x:5,y:5,zFt:0,defeated:false};
 type Foe={id:string;x:number;y:number;zFt?:number;size?:string;defeated:boolean};
 const foe=(x:number,zFt:number,size?:string,y=5):Foe=>({id:x+'@'+zFt,x,y,zFt,size,defeated:false});
 const hits=(targetType:'aoeBurst'|'aoeCone'|'aoeLine'|'emanation',feet:number,foes:Foe[],aim?:{x:number;y:number},from:typeof caster&{size?:string}=caster,range=feet,tiles=openGeometry)=>{
  const area=resolveSpellArea({targetType,rangeFt:range,areaRadiusFt:feet},from,aim,range,big,tiles)!;
  return spellAreaTargets(area,foes,'c').map(f=>f.id);
 };
 // Emanation: up as far as sideways, straight overhead, from the top of a tall caster.
 const stack=[foe(6,0),foe(6,10),foe(6,15),foe(5,10),foe(5,15),foe(7,10)];
 assert.deepEqual(hits('emanation',10,stack),['6@0','6@10','5@10']);
 assert.deepEqual(hits('emanation',10,[foe(7,15),foe(7,20)],undefined,{...caster,size:'Large'}),['7@15']);
 // Burst: on the ground it stays low; aimed at a flier it goes up and leaves the ground alone.
 const field=[foe(12,0),foe(13,30),foe(13,0),foe(12,5),foe(12,15)];
 assert.deepEqual(hits('aoeBurst',10,field,{x:12,y:5},caster,60),['12@0','13@0','12@5']);
 assert.deepEqual(hits('aoeBurst',10,[foe(12,30),foe(12,0),foe(13,35),foe(13,45)],{x:13,y:5},caster,60),['12@30','13@35'],'at the height of the creature in the square');
 assert.deepEqual(hits('aoeBurst',10,[foe(12,80),foe(13,0)],{x:12,y:5},caster,60),['13@0'],'not beyond its range');
 assert.deepEqual(hits('aoeBurst',5,[foe(11,-10,'Large'),foe(12,-10)],{x:12,y:5},caster,60),['11@-10','12@-10'],'down in a pit');
 // Cone: 45 degrees around level, or tilted at the creature aimed at.
 const sky=[foe(6,0),foe(6,5),foe(8,5),foe(8,10),foe(7,10)];
 assert.deepEqual(hits('aoeCone',15,sky,{x:9,y:5}),['6@0','8@5']);
 assert.deepEqual(hits('aoeCone',20,sky,{x:9,y:5}),['6@0','8@5','8@10'],'15 feet out and 10 up is 20 feet away');
 assert.deepEqual(hits('aoeCone',15,[foe(6,10),foe(7,0),foe(7,5)],{x:6,y:5}),['6@10','7@0','7@5'],'upward');
 assert.deepEqual(hits('aoeCone',15,[foe(6,0),foe(7,20)],{x:6,y:5},{...caster,zFt:10}),['6@0'],'downward from the air');
 assert.deepEqual(hits('aoeCone',15,[foe(8,15)],{x:8,y:5}),[],'too far on the slant');
 // Line: straight at its aim, over the heads of those in between; downward it runs on along the ground.
 assert.deepEqual(hits('aoeLine',30,[foe(7,0),foe(9,0),foe(9,20),foe(8,15)],{x:12,y:5}),['7@0','9@0']);
 assert.deepEqual(hits('aoeLine',30,[foe(6,0),foe(7,10),foe(9,20)],{x:9,y:5}),['7@10','9@20']);
 assert.deepEqual(hits('aoeLine',30,[foe(6,0),foe(9,0)],{x:6,y:5},{...caster,zFt:10}),['6@0','9@0']);
 // A low step changes nothing, and terrain gives an empty square its height.
 for(const shape of ['aoeCone','aoeLine','emanation'] as const)assert.deepEqual(hits(shape,15,[foe(6,2.5),foe(7,2.5)],shape==='emanation'?undefined:{x:9,y:5}),['6@2.5','7@2.5'],shape);
 const plateau=new Map<string,GridTile>([['12,5',{x:12,y:5,terrain:'open',elevationFt:20} as GridTile]]);
 assert.deepEqual(hits('aoeBurst',5,[foe(11,20),foe(11,0)],{x:12,y:5},caster,60,plateau),['11@20']);
 // A cylinder stands on the ground as tall as its text says, in its circle of squares.
 for(const [name,tall] of [['Flame Strike',40],['Scouring Pulse',60]] as const){
  const spell=resolveSpellEntry(name,5,'divine',9),strike=(foes:Foe[],aim={x:12,y:5})=>spellAreaTargets(resolveSpellArea(spell,caster,aim,120,big,openGeometry)!,foes,'c').map(f=>f.id);
  assert.deepEqual([spell.manualOnly,spell.areaHeightFt,spell.areaRadiusFt],[false,tall,10],name);
  assert.deepEqual(strike([foe(12,0),foe(13,tall-5),foe(13,tall),foe(14,0)]),['12@0','13@'+(tall-5)],name);
  assert.deepEqual(strike([foe(12,0),foe(11,-5),foe(13,tall-5)]),['12@0','11@-5'],name+' reaches down, and is no taller for it');
  assert.deepEqual(strike([foe(12,tall+20),foe(13,0),foe(13,30)]),['12@'+(tall+20),'13@30'],name+' is lifted only as far as its aim');
 }
 assert.equal(resolveSpellEntry('Fireball',3,'arcane',5).areaHeightFt,undefined);
 // An older actor without a height is caught by its squares, as before.
 assert.deepEqual(hits('aoeBurst',5,[{id:'plain',x:12,y:5,defeated:false}],{x:12,y:5},caster,60),['plain']);
}
console.log('Shared spell targeting: range, blocked burst origin, directional aim, emanation, friendly fire, duplicate targets and elevation passed.');

import {templateForCreature,applySubtierTemplate} from '../src/lib/pf2eRules';
import type {EnemyStatblock} from '../src/types/pf2e';
const baseEnemy:EnemyStatblock={id:'template-fixture',name:'Fixture',level:2,traits:[],maxHp:30,ac:18,speedFt:25,perception:8,saves:{fortitude:9,reflex:8,will:7},skills:{},weapons:[],abilities:[],recallKnowledgeDC:16,recallKnowledgeSkills:['nature'],tactics:'brute',spawnX:1,spawnY:1,tokenColor:'#777'};
const elite=applySubtierTemplate(baseEnemy,'elite');
assert.equal(elite.appliedTemplate,'elite');assert.equal(elite.level,3);assert.equal(elite.ac,20);
assert.equal(applySubtierTemplate(elite,'weak'),elite);
assert.equal(templateForCreature(elite,{'template-fixture':'weak'},'elite'),'none');
assert.equal(templateForCreature(baseEnemy,{'template-fixture':'none'},'elite'),'none');
assert.equal(templateForCreature(baseEnemy,undefined,'weak'),'weak');
const malformed='bogus' as 'weak';
assert.equal(templateForCreature(baseEnemy,{'template-fixture':malformed},'elite'),'elite');
assert.equal(applySubtierTemplate(baseEnemy,malformed),baseEnemy);
console.log('Creature template precedence, repeat application and malformed saved choices passed.');


import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellcasterProfile} from '../src/types/pf2e';
const resourceSpell:SpellEntry={id:'synthetic-spell',name:'Synthetic Resource Spell',rank:1,actions:2,tradition:'arcane',targetType:'singleEnemy',rangeFt:30,description:'Test only',ruleStatus:'custom'};
const repertoire:SpellcasterProfile={name:'Test caster',tradition:'arcane',castingType:'spontaneous',ability:'cha',attackBonus:7,spellDC:17,slotsMax:{1:1,2:1},slotsUsed:{},spells:[resourceSpell],signatureSpells:[resourceSpell.name]};
const resourceActor={id:'caster',level:3,spellcasters:[repertoire]};
const signature=buildCastOptions(resourceActor)[0];
const selected={actorId:resourceActor.id,optionKey:signature.key,rank:2};
const higher=planCastResources(resourceActor,selected);
assert.ok(higher.ok);
if(higher.ok){
 assert.equal(higher.spell.rank,2);
 assert.equal(higher.resources.spellcasters?.[0].slotsUsed[2],1);
 assert.equal(higher.resources.spellcasters?.[0].slotsUsed[1],undefined);
 assert.equal(planCastResources({...resourceActor,...higher.resources},selected).ok,false);
 assert.equal(planCastResources({...resourceActor,...higher.resources},{...selected,rank:1}).ok,true);
}
assert.deepEqual(repertoire.slotsUsed,{});
assert.equal(planCastResources(resourceActor,{...selected,actorId:'other'}).ok,false);
assert.equal(planCastResources(resourceActor,{...selected,rank:3}).ok,false);
assert.equal(planCastResources(resourceActor,{...selected,rank:1.5}).ok,false);
assert.equal(planCastResources(resourceActor,{...selected,optionKey:'unknown'}).ok,false);
assert.equal(planCastResources({...resourceActor,spellcasters:[{...repertoire,signatureSpells:[]}]},selected).ok,false);
const prepared:SpellcasterProfile={...repertoire,castingType:'prepared',slotsMax:{1:2},preparedSlots:{1:[{spellName:resourceSpell.name,expended:false},{spellName:resourceSpell.name,expended:true}]},preparedCantrips:[]};
const preparedActor={...resourceActor,spellcasters:[prepared]};
const preparedOption=buildCastOptions(preparedActor)[0];
const preparedPlan=planCastResources(preparedActor,{actorId:'caster',optionKey:preparedOption.key,rank:1});
assert.ok(preparedPlan.ok);
if(preparedPlan.ok){
 assert.equal(preparedPlan.resources.spellcasters?.[0].preparedSlots?.[1].every(s=>s.expended),true);
 assert.equal(prepared.preparedSlots?.[1][0].expended,false);
 assert.equal(planCastResources({...preparedActor,...preparedPlan.resources},{actorId:'caster',optionKey:preparedOption.key,rank:1}).ok,false);
}
const focusActor={id:'caster',level:3,focusPointsCurrent:1,focusSpells:[{...resourceSpell,isFocus:true,tradition:'focus' as const}]};
const focusOption=buildCastOptions(focusActor)[0];
const focusPlan=planCastResources(focusActor,{actorId:'caster',optionKey:focusOption.key,rank:focusOption.spell.rank});
assert.ok(focusPlan.ok);
if(focusPlan.ok)assert.equal(focusPlan.resources.focusPointsCurrent,0);
assert.equal(planCastResources({...focusActor,focusPointsCurrent:0},{actorId:'caster',optionKey:focusOption.key,rank:focusOption.spell.rank}).ok,false);
const innateActor={id:'caster',level:3,spellcasters:[{...repertoire,castingType:'innate' as const,spells:[{...resourceSpell,isInnate:true,innateUsesPerDay:1}]}]};
const innateOption=buildCastOptions(innateActor)[0];
const innatePlan=planCastResources(innateActor,{actorId:'caster',optionKey:innateOption.key,rank:1});
assert.ok(innatePlan.ok);
if(innatePlan.ok){
 assert.equal(innatePlan.resources.daily?.innateUsed?.[innateOption.key],1);
 assert.equal(planCastResources({...innateActor,...innatePlan.resources},{actorId:'caster',optionKey:innateOption.key,rank:1}).ok,false);
}
const atWillActor={...focusActor,focusPointsCurrent:0,focusSpells:[{...resourceSpell,rank:0,isCantrip:true,isFocus:true,tradition:'focus' as const}]};
const atWillOption=buildCastOptions(atWillActor)[0];
const atWillPlan=planCastResources(atWillActor,{actorId:'caster',optionKey:atWillOption.key,rank:0});
assert.ok(atWillPlan.ok);
if(atWillPlan.ok)assert.deepEqual(atWillPlan.resources,{});
import './rules-staff-casting.cases';
console.log('Cast resource planning: authoritative options, rank, signature, prepared copies, focus, innate use, at-will and stale selection passed.');


import {spellActionTraits,spellDisruptionRequirement,rollSpellDisruption,spellEffectImmunity} from '../src/lib/rules/integration/spellDisruption';
const disruptedCaster={...pc,conditions:[{name:'Grabbed' as const},{name:'Deafened' as const},{name:'Stupefied' as const,value:2}]};
const traitSpell={id:'test-spell',traits:['Manipulate','auditory','mental'],isSpellAttack:true};
assert.deepEqual(spellActionTraits(traitSpell),['manipulate','auditory','mental','attack']);
const spellRequirement=spellDisruptionRequirement(disruptedCaster,traitSpell)!;
assert.equal(spellRequirement.dc,7);
assert.deepEqual(spellRequirement.sources,['grabbed','deafened','stupefied']);
let spellFlatRolls=0;
assert.equal(rollSpellDisruption(disruptedCaster,traitSpell,()=>{spellFlatRolls++;return 6;}).success,false);
assert.equal(spellFlatRolls,1);
assert.equal(rollSpellDisruption(disruptedCaster,traitSpell,()=>7).success,true);
assert.equal(spellDisruptionRequirement({...pc,conditions:[{name:'Grabbed'}]},{id:'test'},true)?.dc,5);
assert.equal(spellDisruptionRequirement({...pc,conditions:[{name:'Grabbed'}]},{id:'test'}),null);
assert.equal(spellDisruptionRequirement({...pc,conditions:[{name:'Grabbed'}]},{id:'test',traits:[]},true),null);
assert.equal(spellDisruptionRequirement({...pc,conditions:[{name:'Stupefied',value:3}]},{id:'test',traits:[]})?.dc,8);
assert.equal(rollSpellDisruption(pc,traitSpell,()=>{throw Error('No check expected');}).success,true);
const sensoryTarget={...pc,conditions:[{name:'Blinded' as const},{name:'Deafened' as const}],immunities:['mental']};
assert.deepEqual(spellEffectImmunity(sensoryTarget,{id:'test',traits:['mental','auditory','visual']}),['mental','auditory','visual']);
assert.deepEqual(spellEffectImmunity(sensoryTarget,{id:'test',traits:['sonic','light']}),[]);
assert.deepEqual(spellEffectImmunity(sensoryTarget,{id:'test'}),[]);
console.log('Spell disruption: shared consequence, one highest-DC check, legacy trait policy, stupefied and definite sensory immunity passed.');


import {resolveSpellTargetSelection,spellTargetCount,validateSpellTargetCount} from '../src/lib/rules/integration/spellTargetSelection';
const countCaster={...geometryCaster,side:'pc' as const};
const countActors=[
 {...countCaster},
 {id:'a',side:'enemy' as const,x:3,y:2,zFt:0,defeated:false},
 {id:'b',side:'enemy' as const,x:4,y:2,zFt:0,defeated:false},
 {id:'c',side:'enemy' as const,x:5,y:2,zFt:0,defeated:false},
 {id:'d',side:'enemy' as const,x:8,y:2,zFt:0,defeated:false},
 {id:'friend',side:'pc' as const,x:3,y:3,zFt:0,defeated:false},
 {id:'dead',side:'enemy' as const,x:3,y:3,zFt:0,defeated:true},
];
const countSpell:SpellEntry={...outcomeSpell,name:'Synthetic multi-target',targetType:'multiEnemy',targetCount:{min:2,max:3,pairwiseWithinFt:10}};
const choose=(ids:string[],partial=false,range=30)=>resolveSpellTargetSelection(countCaster,countSpell,ids,countActors,range,geometryBoard,openGeometry,partial);
assert.equal(validateSpellTargetCount(countSpell),undefined);
assert.equal(choose(['a']).ok,false);
assert.equal(choose(['a'],true).ok,true);
const chosenMany=choose(['c','a','b']);
assert.ok(chosenMany.ok);
if(chosenMany.ok)assert.deepEqual(chosenMany.targets.map(a=>a.id),['c','a','b']);
assert.equal(choose(['a','b','c','d']).ok,false);
assert.deepEqual(choose(['a','a']),{ok:false,reason:'duplicate-target'});
assert.deepEqual(choose(['a','d']),{ok:false,reason:'separation'});
assert.deepEqual(choose(['a','d'],false,15),{ok:false,reason:'out-of-range'});
assert.deepEqual(choose(['a','friend']),{ok:false,reason:'invalid-target'});
assert.deepEqual(choose(['a','dead']),{ok:false,reason:'invalid-target'});
assert.deepEqual(choose(['a','unknown']),{ok:false,reason:'invalid-target'});
assert.equal(resolveSpellTargetSelection(countCaster,countSpell,['a','b'],countActors,30,geometryBoard,walls).ok,false);
assert.equal(resolveSpellTargetSelection(countCaster,countSpell,['a','b'],[...countActors,countActors[1]],30,geometryBoard,openGeometry).ok,false);
assert.deepEqual(spellTargetCount({...countSpell,name:'Electric Arc',targetCount:undefined}),{min:1,max:2});
assert.equal(spellTargetCount({...countSpell,targetCount:undefined}),undefined);
assert.ok(validateSpellTargetCount({...countSpell,targetType:'singleEnemy'}));
assert.ok(validateSpellTargetCount({...countSpell,isSpellAttack:true}));
assert.ok(validateSpellTargetCount({...countSpell,targetCount:{min:3,max:2}}));
assert.ok(validateSpellTargetCount({...countSpell,targetCount:{min:1,max:2,pairwiseWithinFt:0}}));
console.log('Explicit spell target selection: distinct IDs, partial selection, exact count, separation, range, faction and legacy Electric Arc passed.');


import {forceBarrageProjectiles,planProjectileAllocation,rollAllocatedProjectiles} from '../src/lib/rules/integration/spellAllocation';
const barrage:SpellEntry={...resourceSpell,name:'Force Barrage',rank:1,actions:'variable',ruleStatus:'automated',rangeFt:120,damageType:'force'};
for(let rank=1;rank<=10;rank++){
 for(const actions of [1,2,3]){
  const rule=forceBarrageProjectiles({...barrage,rank},20,actions)!;
  assert.equal(rule.count,actions*Math.ceil(rank/2));
  assert.equal(rule.formula,'1d4+1');
 }
}
assert.equal(forceBarrageProjectiles({...barrage,ruleStatus:'custom'},1,2),undefined);
assert.equal(forceBarrageProjectiles({...barrage,manualOnly:true},1,2),undefined);
assert.equal(forceBarrageProjectiles({...barrage,rank:11},20,2),undefined);
assert.equal(forceBarrageProjectiles(barrage,1,4),undefined);
assert.equal(forceBarrageProjectiles({...barrage,name:'Magic Missile'},1,3)?.count,3);
const projectiles=forceBarrageProjectiles({...barrage,rank:3},5,2)!;
const allocate=(ids:string[],partial=false)=>planProjectileAllocation(projectiles,countCaster,ids,countActors,120,geometryBoard,openGeometry,partial);
assert.equal(allocate(['a']).ok,false);
assert.equal(allocate(['a'],true).ok,true);
assert.equal(allocate(['a','b','a','friend']).ok,false);
assert.equal(allocate(['a','b','a','dead']).ok,false);
assert.equal(allocate(['a','b','a','c','b']).ok,false);
assert.equal(planProjectileAllocation(projectiles,countCaster,['a','b','a','c'],countActors,120,geometryBoard,walls).ok,false);
const allocations=allocate(['a','b','a','a']);
assert.ok(allocations.ok);
if(allocations.ok){
 assert.deepEqual(allocations.allocations.map(a=>[a.target.id,a.count]),[['a',3],['b',1]]);
 const dice=[2,3,4,5];
 const damage=rollAllocatedProjectiles(projectiles,allocations.allocations,f=>{assert.equal(f,'1d4+1');return dice.shift()!;});
 assert.deepEqual(damage.map(a=>[a.target.id,a.count,a.packet]),[['a',3,{amount:9,type:'force'}],['b',1,{amount:5,type:'force'}]]);
 assert.equal(dice.length,0);
 assert.throws(()=>rollAllocatedProjectiles(projectiles,allocations.allocations.slice(0,1),()=>{throw Error('Should reject before rolling');}),/Invalid projectile allocation/);
}
console.log('Projectile allocation: rank scaling, repeated target assignments, exact counts, per-target aggregation and validation passed.');


import {planMonsterSpellTargets} from '../src/lib/rules/integration/monsterSpellTargeting';
const monsterCaster={...pc,id:'monster-caster',side:'enemy' as const,x:2,y:2,zFt:0,conditions:[],defeated:false};
const monsterVictims=countActors.filter(a=>a.id!=='caster').map(a=>({...pc,...a,side:a.side==='enemy'?'pc' as const:'enemy' as const,currentHp:a.defeated?0:20,maxHp:20,conditions:[]}));
const monsterBoardActors=[monsterCaster,...monsterVictims];
const monsterSpell:SpellEntry={...countSpell,rank:1,rangeFt:30,manualOnly:false,saveType:'reflex',targetCount:{min:2,max:3,pairwiseWithinFt:10}};
const monsterPlan=planMonsterSpellTargets(monsterCaster,monsterSpell,monsterBoardActors,geometryBoard,openGeometry);
assert.ok(monsterPlan);
assert.deepEqual(monsterPlan.targets.map(t=>t.id),['a','b','c']);
assert.equal(planMonsterSpellTargets(monsterCaster,{...monsterSpell,manualOnly:true},monsterBoardActors,geometryBoard,openGeometry),undefined);
assert.equal(planMonsterSpellTargets(monsterCaster,{...monsterSpell,targetCount:{min:5,max:5}},monsterBoardActors,geometryBoard,openGeometry),undefined);
assert.equal(planMonsterSpellTargets(monsterCaster,{...monsterSpell,targetType:'singleEnemy',targetCount:undefined,rangeFt:4},monsterBoardActors,geometryBoard,openGeometry),undefined);
assert.equal(planMonsterSpellTargets(monsterCaster,{...monsterSpell,targetType:'singleEnemy',targetCount:undefined,traits:['mental']},[monsterCaster,...monsterVictims.map(a=>({...a,immunities:['mental']}))],geometryBoard,openGeometry),undefined);
const areaMonsterSpell:SpellEntry={...monsterSpell,targetType:'aoeCone',targetCount:undefined,areaRadiusFt:15};
const coneActors=monsterBoardActors.filter(a=>a.id!=='friend');
const coneMonsterPlan=planMonsterSpellTargets(monsterCaster,areaMonsterSpell,coneActors,geometryBoard,openGeometry);
assert.ok(coneMonsterPlan?.area);
assert.equal(coneMonsterPlan.area.shape,'cone');
assert.deepEqual(coneMonsterPlan.targets.map(t=>t.id),['a','b','c']);
const withFriendly=planMonsterSpellTargets(monsterCaster,areaMonsterSpell,[...coneActors,{...monsterCaster,id:'ally-enemy',x:3,y:2}],geometryBoard,openGeometry);
assert.ok(withFriendly?.targets.some(t=>t.id==='ally-enemy'));
const areaMonsterEmanation={...areaMonsterSpell,targetType:'emanation' as const,rangeFt:30,areaRadiusFt:5};
const emanationPlan=planMonsterSpellTargets(monsterCaster,areaMonsterEmanation,coneActors,geometryBoard,openGeometry);
assert.ok(emanationPlan);
assert.deepEqual(emanationPlan.targets.map(t=>t.id),['a']);
assert.equal(planMonsterSpellTargets(monsterCaster,areaMonsterSpell,coneActors,geometryBoard,walls),undefined);
// Known aim targets and actual area recipients are deliberately distinct.
const concealedVictims=monsterBoardActors.map(a=>a.id==='a'?{...a,conditions:[{name:'Undetected' as const,vsId:monsterCaster.id}]}:a);
const knownDirect={...monsterSpell,targetType:'singleEnemy' as const,targetCount:undefined};
assert.equal(planMonsterSpellTargets(monsterCaster,knownDirect,concealedVictims,geometryBoard,openGeometry)?.aimTargetId,'b');
const observerOther=concealedVictims.map(a=>a.id==='a'?{...a,conditions:[{name:'Undetected' as const,vsId:'another-enemy'}]}:a);
assert.equal(planMonsterSpellTargets(monsterCaster,knownDirect,observerOther,geometryBoard,openGeometry)?.aimTargetId,'a');
const knownCone=planMonsterSpellTargets(monsterCaster,areaMonsterSpell,concealedVictims.filter(a=>a.id!=='friend'),geometryBoard,openGeometry);
assert.ok(knownCone?.targets.some(a=>a.id==='a'),'incidental area recipient must not disappear');
assert.notEqual(knownCone?.aimTargetId,'a');
const fullyUndetected=monsterBoardActors.map(a=>a.side==='pc'?{...a,conditions:[{name:'Undetected' as const,vsId:monsterCaster.id}]}:a);
assert.equal(planMonsterSpellTargets(monsterCaster,knownDirect,fullyUndetected,geometryBoard,openGeometry),undefined);
assert.equal(planMonsterSpellTargets(monsterCaster,areaMonsterSpell,fullyUndetected,geometryBoard,openGeometry),undefined);
const boundCaster={...monsterCaster,conditions:[{name:'Restrained' as const}]};
assert.equal(planMonsterSpellTargets(boundCaster,{...knownDirect,traits:['manipulate']},monsterBoardActors,geometryBoard,openGeometry),undefined);
console.log('Monster spell targeting: explicit counts, geometry, friendly fire, actual area extent, blocked paths and immune targets passed.');


import {planAtomicSaveTargets} from '../src/lib/rules/integration/atomicSpellTargetPlan';
const transactionTargets=(spell:SpellEntry,choice:Parameters<typeof planAtomicSaveTargets>[3],actors:Combatant[]=monsterBoardActors,map=openGeometry)=>planAtomicSaveTargets(actors,monsterCaster.id,spell,choice,geometryBoard,map);
const explicitMulti=transactionTargets(monsterSpell,{kind:'direct',targetIds:['c','a','b']});
assert.ok(explicitMulti.ok);
if(explicitMulti.ok)assert.deepEqual(explicitMulti.plan.targets,[{id:'c',coverBonus:0},{id:'a',coverBonus:0},{id:'b',coverBonus:0}]);
assert.equal(transactionTargets(monsterSpell,{kind:'direct',targetIds:['a']}).ok,false);
assert.equal(transactionTargets(monsterSpell,{kind:'direct',targetIds:['a','a']}).ok,false);
assert.equal(transactionTargets({...monsterSpell,targetCount:undefined},{kind:'direct',targetIds:['a','b']}).ok,false);
assert.equal(transactionTargets(monsterSpell,{kind:'area',aim:{x:4,y:2}}).ok,false);
const directTransactionSpell:SpellEntry={...monsterSpell,targetType:'singleEnemy',targetCount:undefined};
assert.equal(transactionTargets(directTransactionSpell,{kind:'direct',targetIds:['a']}).ok,true);
assert.equal(transactionTargets(directTransactionSpell,{kind:'direct',targetIds:['friend']}).ok,false);
assert.equal(transactionTargets(directTransactionSpell,{kind:'direct',targetIds:['a']},[...monsterBoardActors,monsterBoardActors[1]]).ok,false);
assert.equal(transactionTargets(directTransactionSpell,{kind:'direct',targetIds:['a']},monsterBoardActors,walls).ok,false);
const burstTransactionSpell:SpellEntry={...monsterSpell,targetType:'aoeBurst',targetCount:undefined,areaRadiusFt:10};
const coverActors=monsterBoardActors.map(a=>a.id==='b'?{...a,conditions:[{name:'Taking Cover' as const}]}:a);
const burstTransaction=transactionTargets(burstTransactionSpell,{kind:'area',aim:{x:4,y:2}},coverActors);
assert.ok(burstTransaction.ok);
if(burstTransaction.ok){
 assert.ok(burstTransaction.plan.targets.some(t=>t.id===monsterCaster.id));
 assert.ok(burstTransaction.plan.targets.some(t=>t.id==='friend'));
 assert.ok(!burstTransaction.plan.targets.some(t=>t.id==='dead'||t.id==='d'));
 assert.equal(burstTransaction.plan.targets.find(t=>t.id==='b')?.coverBonus,2);
 assert.deepEqual(burstTransaction.plan.area?.origin,{x:4,y:2});
}
assert.equal(transactionTargets({...burstTransactionSpell,areaRadiusFt:undefined},{kind:'area',aim:{x:4,y:2}}).ok,false);
assert.equal(transactionTargets(burstTransactionSpell,{kind:'area',aim:{x:4,y:2}},monsterBoardActors,walls).ok,false);
assert.equal(transactionTargets(burstTransactionSpell,{kind:'direct',targetIds:['a']}).ok,false);
const emptyBurst=transactionTargets({...burstTransactionSpell,rangeFt:120,areaRadiusFt:5},{kind:'area',aim:{x:10,y:10}});
assert.ok(emptyBurst.ok);
if(emptyBurst.ok)assert.equal(emptyBurst.plan.targets.length,0);
const directionalTransaction=transactionTargets(areaMonsterSpell,{kind:'area',aim:{x:11,y:2}},coneActors);
assert.ok(directionalTransaction.ok);
if(directionalTransaction.ok)assert.deepEqual(directionalTransaction.plan.targets.map(t=>t.id),['a','b','c']);
const emanationTransaction=transactionTargets(areaMonsterEmanation,{kind:'area'},coneActors);
assert.ok(emanationTransaction.ok);
if(emanationTransaction.ok)assert.deepEqual(emanationTransaction.plan.targets.map(t=>t.id),['a']);
assert.equal(transactionTargets(areaMonsterEmanation,{kind:'area',aim:{x:3,y:2}},coneActors).ok,false);
console.log('Atomic save target planning: exact choices, authoritative area recipients, caster/friendly fire, cover, empty area, malformed inputs passed.');


 // Class feat rollout: only explicit effect traits activate the reviewed
 // save clauses. Resistance, aura and Sacred Body are not claimed here.
 for(const save of ['fortitude','reflex','will'] as const){
  for(const [name,trait,value] of [['Poison Resistance','poison',1],['Fire Resistance','fire',1],['Divine Health','poison',2],['Divine Health','disease',2]] as const){
   const actor=owner(name);
   assert.equal(bonus(actor,save,[trait]),value,name);
   assert.equal(bonus(actor,save,[]),0,name);
   assert.equal(bonus(actor,save),0,name);
   assert.equal(bonus(actor,save,['mental']),0,name);
   assert.equal(inheritedEffectSaveModifiers(actor,save,[trait]).issues.length,0,name);
   const defender={...pc,feats:actor.feats} as unknown as Combatant;
   assert.equal(getEffectiveSave(defender,save),pc.saves[save]);
   assert.equal(resolveEffectSave(defender,save,[trait]).total,pc.saves[save]+value);
   assert.equal(resolveRolledEffectSave(defender,save,10,pc.saves[save]+10+value,[trait]).degree,name==='Divine Health'?'criticalSuccess':'success');
  }
 }
 const divine=owner('Divine Health','Poison Resistance','Divine Health');
 assert.equal(bonus(divine,'fortitude',['disease','poison']),2);
 assert.equal(inheritedEffectSaveDegree(divine,'will','success',['disease','poison']).matchingSources.length,1);
 assert.equal(inheritedEffectSaveDegree(divine,'will','criticalFailure',['disease']).degree,'criticalFailure');
 const poisoned={...pc,feats:divine.feats} as unknown as Combatant;
 assert.equal(resolveEffectSave(poisoned,'will',['poison'],[{source:'other-status',type:'status',value:3},{source:'other-circumstance',type:'circumstance',value:1}]).total,9);
 const wrongDivine={...divine,feats:divine.feats?.map(f=>({...f,sourceBook:'Homebrew',publishedFeatSourceId:undefined}))};
 assert.equal(bonus(wrongDivine,'will',['poison']),0);
 assert.equal(inheritedEffectSaveDegree(wrongDivine,'will','success',['poison']).degree,'success');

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
const wrongCold={...owner('Cold Minded'),feats:owner('Cold Minded').feats?.map(f=>({...f,sourceBook:'Homebrew',publishedFeatSourceId:undefined}))};
assert.equal(bonus(wrongCold,'will',['emotion']),0);
assert.equal(inheritedEffectSaveDegree(wrongCold,'will','success',['emotion']).degree,'success');

// Well-Versed: actual effect traits, typed stacking, no static DC changes.
const versed=owner('Well-Versed');
for(const save of ['fortitude','reflex','will'] as const){
 for(const trait of ['auditory','illusion','linguistic','sonic','visual']){
  assert.equal(bonus(versed,save,[trait]),1);
  assert.equal(inheritedEffectSaveModifiers(versed,save,[trait]).issues.length,0);
 }
 assert.equal(bonus(versed,save,['mental']),0);
 assert.equal(bonus(versed,save),0);
 assert.equal(bonus(versed,save,['auditory','visual']),1);
 const defender={...pc,feats:versed.feats} as unknown as Combatant;
 assert.equal(getEffectiveSave(defender,save),pc.saves[save]);
 assert.equal(resolveEffectSave(defender,save,['sonic']).total,pc.saves[save]+1);
 assert.equal(resolveEffectSave(defender,save,['sonic'],[{source:'other',type:'circumstance',value:2}]).total,pc.saves[save]+2);
}

import {inheritedResistance,druidFireResistance,resistanceValue,resistanceActorOptions} from '../src/lib/rules/imports/inheritedResistance';
const fireOwner={...pc,side:'pc',className:'Druid',level:4,feats:[{...owner('Fire Resistance').feats![0],category:'Class',level:4}]} as Combatant;
assert.equal(druidFireResistance(fireOwner),2);
assert.equal(resolveDamagePackets(fireOwner,[{type:'fire',amount:9}]).total,7);
assert.equal(resolveDamagePackets(fireOwner,[{type:'cold',amount:9}]).total,9);
assert.equal(resolveDamagePackets({...fireOwner,resistances:[{type:'fire',value:3}]},[{type:'fire',amount:9}]).total,6);
assert.equal(druidFireResistance({...fireOwner,level:3}),0);
assert.equal(druidFireResistance({...fireOwner,side:'enemy'}),0);
assert.equal(druidFireResistance({...fireOwner,feats:[]}),0);
assert.equal(resistanceValue('floor(@actor.level/2)',5),2);
assert.equal(resistanceValue('max(1,floor(@actor.level/2))',1),1);
assert.equal(resistanceValue('@actor.level',4),4);
// Level formulas share the core evaluator; other actor paths fail closed.
assert.equal(resistanceValue('@actor.level+9',4),13);
assert.equal(resistanceValue('@actor.abilities.con.mod',4),undefined);
assert.equal(resistanceValue('@actor.level-9',4),undefined);
assert.equal(inheritedResistance(fireOwner,'feats:UtRW3hYBTFG8HQLh'),0);
const mentalOwner={...fireOwner,className:'Psychic',feats:[{...fireOwner.feats![0],name:'Mental Buffer',level:1,publishedFeatSourceId:'feats:UtRW3hYBTFG8HQLh'}],psychicPsyche:{activeTurns:1}} as Combatant;
assert.equal(inheritedResistance(mentalOwner,'feats:UtRW3hYBTFG8HQLh'),4);
assert.equal(inheritedResistance({...mentalOwner,conditions:[{name:'Unconscious'}]},'feats:UtRW3hYBTFG8HQLh'),2);
assert.deepEqual(resistanceActorOptions({...fireOwner,conditions:[{name:'Raging'}]}).activeOptions,['self:effect:rage']);
 // Source-declared conditional save options go through the ordinary typed stack.
 {
  const modifier={type:'status' as const,value:-2,whenAny:['self:condition:prone','self:persistent-damage:bleed']};
  const spell={rank:2,saveModifiers:[modifier]};
  const clean={...pc,conditions:[],feats:[]};
  const prone={...clean,conditions:[{name:'Prone' as const}]};
  const bleed={...clean,conditions:[{name:'Persistent Damage' as const,damageType:'bleed',damageFormula:'1'}]};
  const both={...clean,conditions:[...prone.conditions,...bleed.conditions]};
  const other={...clean,conditions:[{name:'Persistent Damage' as const,damageType:'fire',damageFormula:'1'}]};
  for(const [target,expected] of [[clean,7],[prone,5],[bleed,5],[both,5],[other,7]] as const)
    assert.equal(resolveSpellSave(spellCaster,target,spell,'fortitude',10,18).total,expected);
  assert.equal(resolveSpellSave(spellCaster,{...both,conditions:[...both.conditions,{name:'Sickened',value:3}]},spell,'fortitude',10,18).total,4);
  assert.throws(()=>resolveSpellSave(spellCaster,clean,{...spell,saveModifiers:[{...modifier,whenAny:['unknown:flag']}]},'fortitude',10,18));
 }

// Death Speaker changes target-side immunity for owned undead-directed effects.
{
 const speaker={...pc,className:'Necromancer',level:1,feats:[{id:'feats:Olqa9St9mtKsRKN6',publishedFeatSourceId:'feats:Olqa9St9mtKsRKN6',name:'Death Speaker',level:1,category:'Class' as const,actions:'passive' as const,ruleStatus:'resolved' as const,summary:''}]};
 const undead={...pc,traits:['undead','mindless'],immunities:['mental','fear','emotion','poison']};
 const effect={id:'death-speaker-mental',traits:['mental','fear','emotion','poison']};
 assert.deepEqual(spellEffectImmunity(undead,effect,speaker),['poison']);
 assert.ok(spellEffectImmunity(undead,effect,{...speaker,feats:[]}).includes('mental'));
 assert.ok(spellEffectImmunity({...undead,traits:['construct','mindless']},effect,speaker).includes('mental'));
 assert.ok(spellEffectImmunity(undead,effect,{...speaker,className:'Wizard'}).includes('fear'));
 assert.ok(spellEffectImmunity({...undead,immunities:[]},{id:'mindless',traits:['mental']}).includes('mindless'));
}
