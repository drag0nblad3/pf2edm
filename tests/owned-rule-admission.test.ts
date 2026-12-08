import assert from 'node:assert/strict';
import {defaultOwnedSourceIssues,defaultOwnedRules,defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';
import {inheritedEffectSaveModifiers,inheritedEffectSaveDegree} from '../src/lib/rules/imports/inheritedCheckEffects';
import {ownedOffGuardProtectionLevel} from '../src/lib/rules/imports/ownedActorValues';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {RuleContext,RuleElement} from '../src/lib/rules/core/contracts';
import type {Combatant} from '../src/types/pf2e';
import {ownedCombatFlatModifiers,inspectCombatOwnedFeats} from '../src/lib/rules/imports/runtimeModifiers';
import type {FeatOwner,SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
import inventory from '../src/data/compendium/owned-rule-inventory.json';

const ember='feats:l6Atklyi9p93IFRj', anatomy='ancestry-features:mEDTJi7d1bTEiwUD';
const owner:FeatOwner={id:'hero',level:2,feats:[
 {id:'ember',name:'Emberkin',level:1,publishedFeatSourceId:ember,actions:'passive'},
 {id:'anatomy',name:'Unusual Anatomy',level:0,publishedFeatSourceId:anatomy,actions:'passive'},
]};
assert.deepEqual(defaultOwnedRuleDisposition(ember),[]);
assert.deepEqual(defaultOwnedRuleDisposition(anatomy),[]);
const candidates=(who:FeatOwner,save:'fortitude'|'will',traits?:string[])=>inheritedEffectSaveModifiers(who,save,traits).candidates;
assert.equal(candidates(owner,'will',['fire']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'fortitude',['poison']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'will',['poison']).length,0);
assert.equal(candidates(owner,'fortitude',[]).length,0);
assert.equal(candidates(owner,'fortitude',undefined).length,0);
assert.equal(candidates({...owner,feats:[]},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{name:'Reactive Shield'}] as unknown as FeatOwner['feats']},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[...owner.feats!,owner.feats![0]]},'will',['fire']).length,1);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],name:'Wrong'}]},'will',['fire']).length,0);
assert.equal(candidates({...owner,level:0},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],publishedFeatSourceId:undefined}]},'will',['fire']).length,0);
const raw=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===ember)!;
const mixed={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'GrantItem',uuid:'unknown'}]}};
assert.ok(defaultOwnedSourceIssues(mixed).some(i=>i.code==='unsupported-element'));
const unknown={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'FlatModifier',selector:'saving-throw',type:'status',value:1,predicate:['unknown-option']}]}};
assert.ok(defaultOwnedSourceIssues(unknown).some(i=>i.code==='unmapped-option'));
const missingConsumer={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'DamageDice'}]}};
assert.ok(defaultOwnedSourceIssues(missingConsumer).some(i=>i.code==='unbound-element-consumer'));
assert.equal(defaultOwnedRules(owner,new Set([ember]),inventory.revision).records.some(r=>r.id===ember),false);
assert.throws(()=>defaultOwnedRules(owner,new Set(),'stale'),/revision mismatch/);
console.log('Default owned rule admission: published passive save checks, exact ownership, predicates, duplicate grants, whole-source blockers and overrides passed');

const aquatic='ancestry-features:d5TYEND07kwWRBIq', affliction='feats:5oazhjGmSwfPTlh3';
const degreeOwner:FeatOwner={id:'degree-hero',level:5,feats:[
 {id:'aquatic',name:'Aquatic Grace',level:0,publishedFeatSourceId:aquatic,actions:'passive'},
 {id:'affliction',name:'Affliction Resistance',level:5,publishedFeatSourceId:affliction,actions:'passive'},
]};
assert.deepEqual(defaultOwnedRuleDisposition(aquatic),[]);
assert.deepEqual(defaultOwnedRuleDisposition(affliction),[]);
const degree=(who:FeatOwner,traits?:string[],initial:'failure'|'success'='success')=>inheritedEffectSaveDegree(who,'fortitude',initial,traits).degree;
assert.equal(degree(degreeOwner,['water']),'criticalSuccess');
assert.equal(degree(degreeOwner,['poison']),'criticalSuccess');
assert.equal(degree(degreeOwner,['poison'],'failure'),'failure');
assert.equal(degree(degreeOwner,[]),'success');
assert.equal(degree(degreeOwner,undefined),'success');
assert.equal(degree({...degreeOwner,feats:[]},['water']),'success');
assert.equal(degree({...degreeOwner,level:4},['poison']),'success');
assert.equal(candidates(degreeOwner,'fortitude',['poison']).filter(m=>m.value===1).length,1);
assert.equal(inheritedEffectSaveModifiers(degreeOwner,'fortitude',['poison']).issues.length,0);
assert.equal(inheritedEffectSaveDegree({...degreeOwner,feats:[...degreeOwner.feats!,degreeOwner.feats![1]]},'fortitude','success',['poison']).matchingSources.length,1);
const blocked=(inventory.records as unknown as SourceRecord[]).find(r=>r.id==='feats:3SiZ4hrNi8aWjP8J')!;
assert.ok(defaultOwnedSourceIssues(blocked).length>0);
console.log('Default conditional save degree and mixed modifier/degree source tests passed');

const deny='class-features:PNpmVmD21zViDtGC',clarity='feats:NN9sKez7Z9R8q1i9';
assert.deepEqual(defaultOwnedRuleDisposition(deny),[]);
assert.deepEqual(defaultOwnedRuleDisposition(clarity),[]);
const rogue={id:'rogue',side:'pc',className:'Rogue',level:3,feats:[]} as unknown as Combatant;
const protection=(owner:Combatant,conditions:string[]=[])=>ownedOffGuardProtectionLevel(owner,new Set(conditions)).level;
assert.equal(protection(rogue),3);
assert.equal(protection({...rogue,level:2}),undefined);
assert.equal(protection({...rogue,side:'enemy'}),undefined);
assert.equal(protection({...rogue,className:'Wizard'}),undefined);
const vanara={...rogue,className:'Fighter',level:13,feats:[{id:'clarity',name:'Vanara Battle Clarity',level:13,actions:'passive',publishedFeatSourceId:clarity}]} as unknown as Combatant;
assert.equal(protection(vanara),13);
assert.equal(protection(vanara,['stunned']),undefined);
assert.equal(protection(vanara,['unconscious']),undefined);
assert.equal(protection(vanara,['paralyzed']),undefined);
assert.equal(protection({...vanara,level:12}),undefined);
assert.equal(protection({...vanara,feats:[]}),undefined);
assert.equal(protection({...vanara,feats:[...vanara.feats!,vanara.feats![0]]}),13);
const mixedActor=(inventory.records as unknown as SourceRecord[]).find(r=>r.id==='feats:vUQ3XwCT0i3ydX1U')!;
assert.ok(defaultOwnedSourceIssues(mixedActor).length>0);
const context:RuleContext={actorId:'a',targetIds:[],actionId:'actor-value',source:{id:'basic:actor-value',name:'Actor value',kind:'basic'},traits:{},facts:{'actor-level':4},options:[],roll:{id:'actor-value',kind:'other',selector:'off-guard-protection-level',subjectId:'a'}};
const actorElement:RuleElement={id:'test-actor-value',type:'ActiveEffectLike',source:{id:deny,name:'Deny Advantage',kind:'feat'},data:{selector:'off-guard-protection-level',mode:'override',valueFrom:'actor-level'}};
const reg=new RuleRegistry();
assert.equal(reg.collect([actorElement],context).actorValues[0]?.value,4);
assert.equal(reg.collect([actorElement,actorElement],context).actorValues.length,1);
assert.equal(reg.collect([actorElement],{...context,facts:{}}).actorValues.length,0);
assert.equal(reg.collect([{...actorElement,data:{...actorElement.data,selector:'arbitrary-path'}}],context).actorValues.length,0);
assert.equal(reg.collect([{...actorElement,data:{...actorElement.data,valueFrom:'@actor.level+1'}}],context).actorValues.length,0);
console.log('Default actor value projections: published sources, mandatory progression, predicate misses, invalid paths and duplicate grants passed');

const mixedOwner:FeatOwner={...degreeOwner,feats:[...degreeOwner.feats!,{id:'blocked',name:'Shield Your Eyes',level:2,publishedFeatSourceId:'feats:3SiZ4hrNi8aWjP8J',actions:'passive'}]};
const cleanSave=inheritedEffectSaveModifiers(mixedOwner,'fortitude',['poison']);
assert.equal(cleanSave.candidates.filter(m=>m.value===1).length,1);
assert.equal(cleanSave.issues.length,0);
assert.ok(cleanSave.admissionIssues.length>0);
const cleanAttack=ownedCombatFlatModifiers(mixedOwner,'attack');
assert.equal(cleanAttack.issues.length,0);
assert.ok(cleanAttack.admissionIssues.length>0);
assert.equal(inspectCombatOwnedFeats(mixedOwner).at(-1)?.status,'blocked');
const cleanDegree=inheritedEffectSaveDegree(mixedOwner,'fortitude','success',['poison']);
assert.equal(cleanDegree.degree,'criticalSuccess');
assert.equal(cleanDegree.issues.length,0);
assert.ok(cleanDegree.admissionIssues.length>0);
console.log('Manual source blockers remain observable without rejecting unrelated valid rolls');
