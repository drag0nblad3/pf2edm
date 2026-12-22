import assert from 'node:assert/strict';
import type {Combatant,ConditionInstance,SkillKey} from '../src/types/pf2e';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {compiledMutagens,mutagenSkillRule} from '../src/lib/rules/effects/compiledMutagens';
import {temporarySkillProficiency,bindTemporaryMutagenSkillChoice,projectTemporarySkill,projectCombatTemporarySkill,createdMutagenChoice,storedMutagenChoice,combatTemporaryLores,mutagenLoreSubject,prepareTemporaryMutagenGrant,activationMutagenSkillOptions} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {applyDegreeAdjustments} from '../src/lib/rules/resolution/checks';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {timedConsumableSkillModifiers,timedConsumableWeaponAttackDrawbacks} from '../src/lib/rules/integration/timedConsumableEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
import {activeReviewedMutagens,reviewedMutagenBulkReduction} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {settledEncounterVitality} from '../src/lib/rules/integration/sessionVitality';
assert.equal(temporarySkillProficiency(10,0),0);
assert.equal(temporarySkillProficiency(10,2),12);
assert.throws(()=>temporarySkillProficiency(0,2));
const ownerId='character',itemId='physical-dose',level=10,attribute=3;
const temporaryMutagenSkillRules=Object.fromEntries(Object.keys(compiledMutagens).flatMap(id=>{const rule=mutagenSkillRule(id);return rule?[[id,rule]]:[];}));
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
 // Combat exit -> serialized session -> next encounter's normal statistic.
 const persisted=JSON.parse(JSON.stringify(settledEncounterVitality(actor).conditions)) as ConditionInstance[];
 const resumed={...actor,conditions:advanceElapsedConditions(persisted,121)};
 assert.deepEqual(resumed.conditions,[effect]);
 assert.equal(projectCombatTemporarySkill(resumed,skill)?.base,expected);
 assert.equal(resolveCombatSkillCheck(resumed,skill).total,resolveCombatSkillCheck(actor,skill).total);
 assert.equal(projectCombatTemporarySkill({...resumed,conditions:advanceElapsedConditions(persisted,120+rule.seconds)},skill),undefined);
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
const resumedLore={...loreActor,conditions:JSON.parse(JSON.stringify(settledEncounterVitality(loreActor).conditions)) as ConditionInstance[]};
assert.deepEqual(combatTemporaryLores(resumedLore),combatTemporaryLores(loreActor));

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

const serialized=JSON.parse(JSON.stringify(cognitiveItem));
assert.deepEqual(storedMutagenChoice(serialized),stored);
const prepared=prepareTemporaryMutagenGrant(serialized,target)!;
assert.ok(prepared);
assert.equal(timedConsumableGrant(serialized,120,target.id),undefined);
const grant=timedConsumableGrant(serialized,120,target.id,prepared)!;
assert.equal(grant.expiresAtSeconds,3720);
assert.equal(activeReviewedMutagens([grant]).length,1);
assert.deepEqual(reviewedMutagenBulkReduction([grant]),{encumbered:2,maximum:4});
assert.equal(activeReviewedMutagens([{...grant,temporaryMutagenSkill:undefined}]).length,0);
assert.equal(timedConsumableGrant(serialized,undefined,target.id,prepared),undefined);
const boardOwner:Combatant={...target,consumables:[silverItem],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:silverItem.name,hands:1,drawAllowed:true,consumableId:silverItem.id}],freeHands:1};
const snapshot=initialCombatantSnapshot([boardOwner]),geometry={...defensiveGeometry.strike!,turnOwnerId:boardOwner.id,nowSeconds:120};
const noRoll={next:()=>{throw Error('Uncontested choice dose must not roll');}};
for(const [sourceId,rule] of Object.entries(temporaryMutagenSkillRules).filter(([,r])=>r.phase==='activation')){
 const item={...silverItem,equipmentSourceId:sourceId};
 const owner={...boardOwner,consumables:[item]};
 const initial=initialCombatantSnapshot([owner]);
 const reject=routeNativeHealingConsumable(initial,'silver-invalid:'+sourceId,owner.id,item.id,geometry,noRoll,undefined,owner.id,'arcana');
 assert.equal(reject.kind,'unsupported');
 assert.equal(initial.state[0].consumables?.[0].usedThisSession,0);
 const clockless=routeNativeHealingConsumable(initial,'silver-clock:'+sourceId,owner.id,item.id,{...geometry,nowSeconds:undefined},noRoll,undefined,owner.id,'diplomacy');
 assert.equal(clockless.kind,'unsupported');
 const paid=routeNativeHealingConsumable(initial,'silver-paid:'+sourceId,owner.id,item.id,geometry,noRoll,undefined,owner.id,'diplomacy');
 if(paid.kind!=='native'||paid.result.status!=='completed')throw Error('Choice activation failed: '+sourceId);
 const after=paid.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,owner.actionsRemaining-1);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(projectCombatTemporarySkill(after,'diplomacy')?.rank,0);
 assert.equal(resolveCombatSkillCheck(after,'diplomacy').total,3+rule.value);
 assert.equal(projectCombatTemporarySkill({...after,conditions:advanceElapsedConditions(after.conditions,120+rule.seconds)},'diplomacy'),undefined);
}
