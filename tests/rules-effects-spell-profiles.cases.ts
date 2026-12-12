import assert from 'node:assert/strict';
import type {SpellEntry,SpellSaveOutcomes} from '../src/types/pf2e';
import {availableCastCosts,resolveCastVariant,validateCastVariants} from '../src/lib/rules/integration/spellCastVariants';
import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellcasterProfile} from '../src/types/pf2e';
import {resolveSpellRankProfile,materializeSpellRankProfile} from '../src/lib/rules/integration/spellRankProfiles';
import {heightenSpell} from '../src/lib/spellcasting';

export function runSpellProfileCases(){
const emptyOutcome={damageMultiplier:0 as const,conditions:[]};
const variantOutcomes:SpellSaveOutcomes={criticalSuccess:emptyOutcome,success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const variantSpell:SpellEntry={id:'variant-fixture',name:'Synthetic Variant',rank:2,actions:'variable',tradition:'arcane',targetType:'singleEnemy',rangeFt:30,damageFormula:'1d6',damageType:'fire',description:'Synthetic test',ruleStatus:'custom',traits:['manipulate'],castVariants:{rank:2,variants:[
 {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'2d8'},
 {actions:3,targetType:'aoeBurst',rangeFt:60,areaRadiusFt:15,saveType:'reflex',damageFormula:'4d6',damageType:'fire',saveOutcomes:variantOutcomes},
]}};
assert.deepEqual(availableCastCosts(variantSpell,3),[1,3]);
assert.equal(validateCastVariants(variantSpell,3),undefined);
const healVariant=resolveCastVariant(variantSpell,1,3);
assert.ok(healVariant.ok);
if(healVariant.ok){
 assert.equal(healVariant.spell.actions,1);
 assert.equal(healVariant.spell.rangeFt,5);
 assert.equal(healVariant.spell.healFormula,'2d8');
 assert.equal(healVariant.spell.damageFormula,undefined);
 assert.equal(healVariant.spell.castVariants,undefined);
 assert.equal(healVariant.spell.id,variantSpell.id);
 assert.deepEqual(healVariant.spell.traits,variantSpell.traits);
}
const areaVariant=resolveCastVariant(variantSpell,3,3);
assert.ok(areaVariant.ok);
if(areaVariant.ok){
 assert.equal(areaVariant.spell.areaRadiusFt,15);
 assert.equal(areaVariant.spell.saveType,'reflex');
 assert.equal(areaVariant.spell.damageFormula,'4d6');
 assert.equal(areaVariant.spell.healFormula,undefined);
 assert.deepEqual(areaVariant.spell.saveOutcomes,variantOutcomes);
}
assert.equal(resolveCastVariant(variantSpell,2,3).ok,false);
assert.equal(resolveCastVariant({...variantSpell,rank:3},1,5).ok,false);
assert.equal(resolveCastVariant({...variantSpell,rank:0,isCantrip:true},1,5).ok,false);
assert.deepEqual(availableCastCosts({...variantSpell,rank:0,isCantrip:true},3),[1,3]);
assert.equal(variantSpell.damageFormula,'1d6');
for(const malformed of [
 {...variantSpell.castVariants!,variants:[]},
 {...variantSpell.castVariants!,variants:[variantSpell.castVariants!.variants[0],variantSpell.castVariants!.variants[0]]},
 {rank:2,variants:[{actions:1,targetType:'aoeBurst',rangeFt:30,saveType:'reflex',saveOutcomes:variantOutcomes}]},
 {rank:2,variants:[{actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'2d6',damageType:'fire'}]},
 {rank:2,variants:[{actions:1,targetType:'singleEnemy',rangeFt:30,isSpellAttack:true,damageFormula:'@actor.level',damageType:'fire'}]},
 {rank:2,variants:[{actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'2d8',unknown:true}]},
]){
 const invalid={...variantSpell,castVariants:malformed as SpellEntry['castVariants']};
 assert.ok(validateCastVariants(invalid,3));
 assert.deepEqual(availableCastCosts(invalid,3),[]);
}
assert.deepEqual(availableCastCosts({...variantSpell,castVariants:undefined,actions:2},3),[2]);
assert.deepEqual(availableCastCosts({...variantSpell,castVariants:undefined,name:'Heal Animal'},3),[1,2]);
assert.equal(resolveCastVariant({...variantSpell,castVariants:undefined,actions:2},1,3).ok,false);
console.log('Explicit cast variants: exact action count, rank, replacement semantics, invalid definitions and legacy costs passed.');


const variantCasterProfile:SpellcasterProfile={name:'Variant tester',tradition:'arcane',castingType:'spontaneous',ability:'cha',attackBonus:9,spellDC:19,slotsMax:{2:1,3:1},slotsUsed:{},spells:[variantSpell],signatureSpells:[variantSpell.name]};
const variantCaster={id:'variant-caster',level:5,spellcasters:[variantCasterProfile]};
const variantOption=buildCastOptions(variantCaster)[0];
const variantSelection={actorId:variantCaster.id,optionKey:variantOption.key,rank:2,actionCost:3 as const};
const execution=planCastExecution(variantCaster,variantSelection);
assert.ok(execution.ok);
if(execution.ok){
 assert.equal(execution.spell.targetType,'aoeBurst');
 assert.equal(execution.spell.actions,3);
 assert.equal(execution.spell.damageFormula,'4d6');
 assert.equal(execution.resources.spellcasters?.[0].slotsUsed[2],1);
 assert.equal(planCastExecution({...variantCaster,...execution.resources},variantSelection).ok,false);
}
const healingExecution=planCastExecution(variantCaster,{...variantSelection,actionCost:1});
assert.ok(healingExecution.ok);
if(healingExecution.ok)assert.equal(healingExecution.spell.healFormula,'2d8');
const illegalExecution=planCastExecution(variantCaster,{...variantSelection,actionCost:2});
assert.equal(illegalExecution.ok,false);
assert.equal('resources' in illegalExecution,false);
const staleRankExecution=planCastExecution(variantCaster,{...variantSelection,rank:3});
assert.equal(staleRankExecution.ok,false);
assert.equal('resources' in staleRankExecution,false);
assert.deepEqual(variantCasterProfile.slotsUsed,{});
console.log('Live cast execution plan: selected variant, slot debit, stale rank and unsupported action cost passed.');


const rankProfileSpell:SpellEntry={...variantSpell,rank:2,castVariants:undefined,rankProfiles:[
 {rank:2,mode:'fixed',variants:[{actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'2d6',damageType:'fire',saveOutcomes:variantOutcomes}]},
 {rank:3,mode:'variable',variants:[
  {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'3d8'},
  {actions:3,targetType:'aoeBurst',rangeFt:60,areaRadiusFt:20,saveType:'reflex',damageFormula:'6d6',damageType:'fire',saveOutcomes:variantOutcomes}
 ]},
 {rank:4,mode:'fixed',variants:[{actions:2,targetType:'multiEnemy',targetCount:{min:2,max:4,pairwiseWithinFt:15},rangeFt:90,saveType:'will',saveOutcomes:variantOutcomes}]}
]};
const rankTwo=materializeSpellRankProfile(rankProfileSpell,2);
assert.equal(rankTwo.actions,2);
assert.equal(rankTwo.damageFormula,'2d6');
assert.equal(rankTwo.castVariants,undefined);
const rankThree=heightenSpell(rankTwo,3);
assert.equal(rankThree.actions,'variable');
assert.deepEqual(availableCastCosts(rankThree,5),[1,3]);
assert.equal(rankThree.castVariants?.rank,3);
const rankThreeBurst=resolveCastVariant(rankThree,3,5);
assert.ok(rankThreeBurst.ok);
if(rankThreeBurst.ok){
 assert.equal(rankThreeBurst.spell.areaRadiusFt,20);
 assert.equal(rankThreeBurst.spell.damageFormula,'6d6');
 assert.equal(rankThreeBurst.spell.healFormula,undefined);
}
const rankFour=heightenSpell(rankThree,4);
assert.equal(rankFour.saveType,'will');
assert.equal(rankFour.damageFormula,undefined);
assert.equal(rankFour.areaRadiusFt,undefined);
assert.equal(rankFour.healFormula,undefined);
assert.deepEqual(rankFour.targetCount,{min:2,max:4,pairwiseWithinFt:15});
assert.equal(rankFour.id,rankProfileSpell.id);
assert.equal(rankFour.rankProfiles,rankProfileSpell.rankProfiles);
const missingRank=heightenSpell(rankFour,5);
assert.deepEqual(availableCastCosts(missingRank,9),[]);
assert.equal(resolveSpellRankProfile(rankFour,5).ok,false);
assert.equal(heightenSpell(missingRank,2).damageFormula,'2d6');
assert.equal(resolveSpellRankProfile({...rankProfileSpell,rankProfiles:[...rankProfileSpell.rankProfiles!,rankProfileSpell.rankProfiles![0]]},2).ok,false);
assert.equal(resolveSpellRankProfile({...rankProfileSpell,rankProfiles:[...rankProfileSpell.rankProfiles!,{rank:5,mode:'fixed',variants:[]}]},2).ok,false);
assert.equal(rankProfileSpell.damageFormula,'1d6');
const rankProfileCaster={...variantCaster,spellcasters:[{...variantCasterProfile,spells:[rankProfileSpell],signatureSpells:[rankProfileSpell.name],slotsMax:{2:1,3:1,4:1,5:1}}]};
const rankProfileOption=buildCastOptions(rankProfileCaster)[0];
const higherRankPlan=planCastExecution(rankProfileCaster,{actorId:rankProfileCaster.id,optionKey:rankProfileOption.key,rank:3,actionCost:3});
assert.ok(higherRankPlan.ok);
if(higherRankPlan.ok){
 assert.equal(higherRankPlan.spell.damageFormula,'6d6');
 assert.equal(higherRankPlan.resources.spellcasters?.[0].slotsUsed[3],1);
}
const absentRankPlan=planCastExecution(rankProfileCaster,{actorId:rankProfileCaster.id,optionKey:rankProfileOption.key,rank:5,actionCost:2});
assert.equal(absentRankPlan.ok,false);
assert.equal('resources' in absentRankPlan,false);
const autoRankCantrip={...rankProfileSpell,rank:0,isCantrip:true};
const cantripProjection=materializeSpellRankProfile(autoRankCantrip,4);
assert.equal(cantripProjection.rank,0);
assert.equal(cantripProjection.rangeFt,90);
assert.deepEqual(availableCastCosts(cantripProjection,7),[2]);
console.log('Reviewed rank profiles: fixed and variable costs, complete replacement, auto-heightening projection, exact ranks, resource planning and fail-closed missing rows passed.');

}
