import assert from 'node:assert/strict';
import type {Combatant,ConditionInstance,SkillKey} from '../src/types/pf2e';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {temporaryMutagenSkillRules,temporarySkillProficiency,bindTemporaryMutagenSkillChoice,projectTemporarySkill,projectCombatTemporarySkill,createdMutagenChoice,storedMutagenChoice,combatTemporaryLores,mutagenLoreSubject,prepareTemporaryMutagenGrant,activationMutagenSkillOptions} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {applyDegreeAdjustments} from '../src/lib/rules/resolution/checks';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {timedConsumableSkillModifiers,timedConsumableWeaponAttackDrawbacks} from '../src/lib/rules/integration/timedConsumableEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
assert.equal(temporarySkillProficiency(10,0),0);
assert.equal(temporarySkillProficiency(10,2),12);
assert.throws(()=>temporarySkillProficiency(0,2));
const ownerId='character',itemId='physical-dose',level=10,attribute=3;
for(const [sourceId,rule] of Object.entries(temporaryMutagenSkillRules)){
 const originalRank=rule.mode==='untrained'?6:0;
 const skill:SkillKey=rule.intOnly?'arcana':'diplomacy';
 const choice={sourceId,itemId,skill,selectedAt:rule.phase};
 const grant=bindTemporaryMutagenSkillChoice(sourceId,itemId,choice,ownerId,originalRank)!;
 assert.ok(grant);
 assert.equal(bindTemporaryMutagenSkillChoice(sourceId,'other-dose',choice,ownerId,originalRank),undefined);
 assert.equal(bindTemporaryMutagenSkillChoice(sourceId,itemId,{...choice,selectedAt:rule.phase==='creation'?'activation':'creation'},ownerId,originalRank),undefined);
 if(rule.intOnly)assert.equal(bindTemporaryMutagenSkillChoice(sourceId,itemId,{...choice,skill:'athletics'},ownerId,originalRank),undefined);
 if(rule.mode==='untrained')assert.equal(bindTemporaryMutagenSkillChoice(sourceId,itemId,choice,ownerId,0),undefined);
 const effect:ConditionInstance={name:'Consumable Effect',sourceId,applicationId:'activation:preventive-dose',value:rule.value,expiresAtSeconds:120+rule.seconds,temporaryMutagenSkill:grant};
 const base=attribute+temporarySkillProficiency(level,originalRank),basis={recipientId:ownerId,level,skill,rank:originalRank,base,attribute};
 const effective=rule.mode==='untrained'?0:2,expected=attribute+temporarySkillProficiency(level,effective);
 assert.deepEqual(projectTemporarySkill([effect],basis),{rank:effective,base:expected,sourceId,proficiencyDelta:expected-base});
 assert.equal(projectTemporarySkill([effect],{...basis,base:base+1}),undefined);
 assert.equal(projectTemporarySkill([effect],{...basis,recipientId:'other'}),undefined);
 assert.equal(projectTemporarySkill([effect,effect],basis),undefined);
 assert.equal(projectTemporarySkill([{...effect,value:999}],basis),undefined);
 assert.equal(projectTemporarySkill([{...effect,durationRounds:1}],basis),undefined);
 assert.equal(projectTemporarySkill([effect],{...basis,rank:8}),undefined);
 const actor:Combatant={...hero,sourceCharacterId:ownerId,level,conditions:[effect],feats:[],playerAttributes:{str:0,dex:0,con:0,int:attribute,wis:0,cha:attribute},skills:{[skill]:base},skillRanks:{[skill]:originalRank}};
 assert.equal(projectCombatTemporarySkill(actor,skill)?.base,expected);
 assert.equal(resolveCombatSkillCheck(actor,skill).total,expected+stackModifiers(timedConsumableSkillModifiers(actor.conditions,skill)).total);
 const mods=(s:string,a?:string)=>stackModifiers(timedConsumableSkillModifiers(actor.conditions,s,a)).total;
 const degree=(s:string,a:string,d:'criticalFailure'|'failure')=>applyDegreeAdjustments(d,skillOutcomeContributions(actor,a,s,2).degreeAdjustments).degree;
 if(rule.mode==='untrained'){
  for(const s of ['deception','diplomacy','intimidation','performance']){assert.equal(mods(s),rule.value);assert.equal(degree(s,'rolled-skill','criticalFailure'),'failure');}
  for(const s of ['arcana','crafting','lore','occultism','society'])assert.equal(mods(s),-2);
  assert.equal(degree('lore','recall-knowledge','failure'),'criticalFailure');assert.equal(degree('lore','recall-knowledge','criticalFailure'),'criticalFailure');
 }else{
  assert.equal(mods('religion','recall-knowledge'),rule.value);assert.equal(mods('arcana'),rule.value);assert.equal(mods('acrobatics'),-2);
  assert.equal(stackModifiers(timedConsumableWeaponAttackDrawbacks(actor.conditions)).total,-2);
  assert.equal(degree('nature','recall-knowledge','criticalFailure'),'failure');
 }
 assert.equal(actor.skillRanks?.[skill],originalRank);assert.equal(actor.skills[skill],base);
 const expired={...actor,conditions:advanceElapsedConditions(actor.conditions,120+rule.seconds)};
 assert.equal(projectCombatTemporarySkill(expired,skill),undefined);
 assert.equal(resolveCombatSkillCheck(expired,skill).total,base);
 if(rule.mode==='at-least-trained'){
  const higher=bindTemporaryMutagenSkillChoice(sourceId,itemId,choice,ownerId,8)!;
  const b=attribute+temporarySkillProficiency(level,8);
  assert.equal(projectTemporarySkill([{...effect,temporaryMutagenSkill:higher}],{...basis,rank:8,base:b})?.base,b);
 }
}
console.log('Temporary mutagen skill rank: exact six source policies, physical item, phase, recipient, known proficiency decomposition, expiry and no permanent mutation');

const sourceId='equipment:ZGojRKG1yYiVWemR',doseId='lore-dose';
const stored=createdMutagenChoice(sourceId,doseId,'lore:Sailing Lore')!;
assert.equal(stored.skill,'lore:sailing');
assert.equal(mutagenLoreSubject('Esoteric Lore'),undefined);
assert.equal(createdMutagenChoice(sourceId,doseId,'athletics'),undefined);
assert.equal(storedMutagenChoice({id:doseId,name:'Cognitive',equipmentSourceId:sourceId,category:'elixir',quantity:1,usedThisSession:0,mutagenSkillChoice:stored})?.skill,'lore:sailing');
assert.equal(storedMutagenChoice({id:'different',name:'Cognitive',equipmentSourceId:sourceId,category:'elixir',quantity:1,usedThisSession:0,mutagenSkillChoice:stored}),undefined);
const newLoreGrant=bindTemporaryMutagenSkillChoice(sourceId,doseId,stored,'character',0)!;
const loreEffect:ConditionInstance={name:'Consumable Effect',sourceId,applicationId:'activation:preventive-dose',value:3,expiresAtSeconds:3600,temporaryMutagenSkill:newLoreGrant};
const loreActor:Combatant={...hero,sourceCharacterId:'character',level:10,playerAttributes:{str:0,dex:0,con:0,int:3,wis:0,cha:0},lores:[],conditions:[loreEffect]};
assert.deepEqual(combatTemporaryLores(loreActor),[{name:'sailing Lore',modifier:15,profRank:2}]);
assert.deepEqual(loreActor.lores,[]);
assert.deepEqual(combatTemporaryLores({...loreActor,conditions:[]}),[]);
const conflicting={...loreActor,lores:[{name:'Sailing Lore',modifier:3,profRank:0 as const},{name:'sailing',modifier:3,profRank:0 as const}]};
assert.deepEqual(combatTemporaryLores(conflicting),conflicting.lores);

const silver='equipment:YwRAHWW8yUI07sy9';
const silverItem={id:'silver-dose',name:'Silvertongue',equipmentSourceId:silver,category:'elixir' as const,quantity:1,usedThisSession:0};
const target:Combatant={...hero,sourceCharacterId:'character',level:10,conditions:[],companionKind:undefined,masterCombatantId:undefined,playerAttributes:{str:0,dex:0,con:0,int:3,wis:0,cha:3},skills:{diplomacy:15,arcana:3},skillRanks:{diplomacy:2,arcana:0},lores:[{name:'Sailing Lore',modifier:15,profRank:2}]};
assert.deepEqual(activationMutagenSkillOptions(silverItem,target).map(s=>s.key).sort(),['diplomacy','lore:sailing']);
assert.equal(prepareTemporaryMutagenGrant(silverItem,target,'diplomacy')?.originalRank,2);
assert.equal(prepareTemporaryMutagenGrant(silverItem,target,'arcana'),undefined);
assert.equal(prepareTemporaryMutagenGrant(silverItem,target,'lore:sailing')?.originalRank,2);
assert.equal(prepareTemporaryMutagenGrant(silverItem,target,undefined),undefined);
assert.equal(prepareTemporaryMutagenGrant({...silverItem,mutagenSkillChoice:stored},target,'diplomacy'),undefined);
const cognitiveItem={id:doseId,name:'Cognitive',equipmentSourceId:sourceId,category:'elixir' as const,quantity:1,usedThisSession:0,mutagenSkillChoice:stored};
assert.equal(prepareTemporaryMutagenGrant(cognitiveItem,target)?.originalRank,2);
assert.equal(prepareTemporaryMutagenGrant(cognitiveItem,target,'arcana'),undefined);
