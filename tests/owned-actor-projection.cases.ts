import assert from 'node:assert/strict';
import {ownedOffGuardProtectionLevel,inspectImplicitClassFeatures} from '../src/lib/rules/imports/ownedActorValues';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {RuleContext,RuleElement} from '../src/lib/rules/core/contracts';
import type {Combatant} from '../src/types/pf2e';
import type {SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
import {defaultOwnedRuleDisposition,defaultOwnedSourceIssues} from '../src/lib/rules/imports/ownedRuleAdmission';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import inventory from '../src/data/compendium/owned-rule-inventory.json';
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


assert.ok(inspectImplicitClassFeatures(rogue).some(x=>x.edge.id===deny&&x.admission.status==='admitted'));
const attacker={id:'attacker',side:'pc',className:'Rogue',level:3,initiativeStatistic:'stealth',firstRoundActive:true,firstTurnStarted:true,
 conditions:[],x:1,y:1,zFt:0,feats:[{id:'surprise',name:'Surprise Attack',level:1,actions:'passive',publishedFeatSourceId:'class-features:w6rMqmGzhUahdnA7'}]} as unknown as Combatant;
const target={...rogue,id:'defender',firstRoundActive:true,firstTurnStarted:false,conditions:[],x:2,y:1,zFt:0};
assert.equal(isOffGuardAgainst(target,attacker,[attacker,target]).offGuard,false);
const highAttacker={...attacker,level:4};
assert.equal(isOffGuardAgainst(target,highAttacker,[highAttacker,target]).offGuard,true);
const explicit={...target,conditions:[{name:'Off-Guard'}]} as Combatant;
assert.equal(isOffGuardAgainst(explicit,attacker,[attacker,explicit]).offGuard,true);
console.log('Native actor protection composes with linked EphemeralEffect and explicit off-guard');

import {compileVitalityRoot,translateVitalityRule} from '../src/lib/rules/imports/ownedVitalityTranslation';
const vitalityRecord=(id:string)=>(inventory.records as unknown as SourceRecord[]).find(r=>r.id===id)!;
const tough=vitalityRecord('feats:AmP0qu7c5dlBSath');
const timeless=vitalityRecord('feats:cSI344GrI2K2XMae');
const vitalityCandidate=compileVitalityRoot(tough,inventory.revision,'a',4);
assert.deepEqual(vitalityCandidate.issues,[]);
assert.equal(vitalityCandidate.elements.length,2);
const hpContext:RuleContext={...context,roll:{id:'hp',kind:'other',selector:'maximum-hp',subjectId:'a'}};
const recoveryContext:RuleContext={...context,roll:{id:'recovery',kind:'other',selector:'recovery-dc-base',subjectId:'a'}};
const hpElements=vitalityCandidate.elements.filter(e=>e.type==='FlatModifier');
const recoveryElements=vitalityCandidate.elements.filter(e=>e.type==='ActiveEffectLike');
assert.equal(reg.collect(hpElements,hpContext).modifiers[0]?.value,4);
assert.equal(reg.collect([...hpElements,...hpElements],hpContext).modifiers.length,1);
assert.equal(reg.collect(recoveryElements,recoveryContext).actorValues[0]?.value,1);
assert.equal(reg.collect(recoveryElements,hpContext).actorValues.length,0);
assert.equal(reg.collect(recoveryElements,{...recoveryContext,targetIds:['b']}).actorValues.length,0);
assert.equal(reg.collect([{...recoveryElements[0],data:{...recoveryElements[0].data,value:-1}}],recoveryContext).actorValues.length,0);
const second=compileVitalityRoot(timeless,inventory.revision,'a',20);
assert.deepEqual(second.issues,[]);
assert.equal(reg.collect(second.elements,recoveryContext).actorValues[0]?.value,1);
assert.equal(compileVitalityRoot(timeless,inventory.revision,'a',19).elements.length,0);
assert.equal(compileVitalityRoot({...tough,system:{...tough.system,rules:[...tough.system.rules,{key:'GrantItem',uuid:'unknown'}]}},inventory.revision,'a',4).elements.length,0);
assert.equal(translateVitalityRule({...tough.system.rules[0],value:'@actor.level+1'},4),undefined);
assert.equal(translateVitalityRule({...tough.system.rules[1],predicate:['feat:toughness']},4),undefined);
// Native HP and recovery consumers now share the whole-source gate.
assert.deepEqual(defaultOwnedRuleDisposition(tough.id),[]);
console.log('Vitality root candidates: actual Toughness and Timelessness, bounded actor-level HP and recovery subtraction, whole-root rejection and exact admission passed');

// Gang Up: Foundry ActiveEffectLike `flanking.canGangUp` add true, admitted
// by the shared default-on gate (no per-item list) and consumed by flanking.
import {ownedGangUp} from '../src/lib/rules/imports/ownedActorValues';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
const gangUpId='feats:XRahcvEPEAEdGUn8';
assert.deepEqual(defaultOwnedRuleDisposition(gangUpId),[]);
// Pack Tactics' two allies are read by flanking (ownedPackTactics). Side by Side's animal companion has no consumer yet.
assert.deepEqual(defaultOwnedRuleDisposition((inventory.records as unknown as SourceRecord[]).find(r=>r.name==='Pack Tactics')!.id),[]);
for(const name of ['Side by Side (Ranger)']){
 const rec=(inventory.records as unknown as SourceRecord[]).find(r=>r.name===name)!;
 assert.ok(defaultOwnedRuleDisposition(rec.id)!.some(i=>i.code==='unbound-actor-value'),name);
}
const blade={id:'blade',name:'Shortsword',isRanged:false,reachFt:5,traits:[]};
const gangFeat={id:'gang',name:'Gang Up',level:6,actions:'passive',publishedFeatSourceId:gangUpId};
const ganger={id:'ganger',side:'pc',className:'Rogue',level:6,size:'Medium',conditions:[],x:4,y:1,zFt:0,weapons:[blade],feats:[gangFeat]} as unknown as Combatant;
const ally={...ganger,id:'ally',className:'Fighter',feats:[],x:5,y:2} as unknown as Combatant;
const foe={...ganger,id:'foe',side:'enemy',className:undefined,feats:[],x:5,y:1} as unknown as Combatant;
assert.equal(ownedGangUp(ganger),true);
assert.equal(ownedGangUp({...ganger,feats:[]}),false);
assert.equal(ownedGangUp({...ganger,level:5}),false,'acquisition above owner level is not admitted');
assert.equal(ownedGangUp({...ganger,feats:[{...gangFeat,publishedFeatSourceId:undefined,id:'gang'}]} as unknown as Combatant),false,'name alone never admits');
assert.equal(ownedGangUp({...ganger,side:'enemy'}),false);
const field2=[ganger,ally,foe];
assert.equal(isFlankedBy(foe,ganger,field2),true,'adjacent ally threatening the foe is enough with Gang Up');
assert.equal(isFlankedBy(foe,{...ganger,feats:[]},field2),false,'without Gang Up the ally must be opposite');
assert.equal(isFlankedBy(foe,{...ganger,feats:[],hasGangUp:true} as Combatant,field2),false,'legacy name flag no longer grants Gang Up');
const farAlly={...ally,x:8,y:8};
assert.equal(isFlankedBy(foe,ganger,[ganger,farAlly,foe]),false,'ally must threaten the foe');
const reg2=new RuleRegistry();
const gangCtx:RuleContext={...context,roll:{id:'g',kind:'other',selector:'flanking-gang-up',subjectId:'a'}};
const gangEl:RuleElement={id:'g1',type:'ActiveEffectLike',source:{id:gangUpId,name:'Gang Up',kind:'feat'},data:{selector:'flanking-gang-up',mode:'add',value:1}};
assert.equal(reg2.collect([gangEl],gangCtx).actorValues.length,1);
// 2 is Pack Tactics; nothing prints another number.
assert.deepEqual([2,3].map(value=>reg2.collect([{...gangEl,data:{...gangEl.data,value}}],gangCtx).actorValues.length),[1,0]);
assert.equal(reg2.collect([gangEl],{...gangCtx,targetIds:['x']}).actorValues.length,0);
console.log('Gang Up: default-on ActiveEffectLike binding, flanking consumer, narrower partner lists blocked');
// Allies benefit only when flanking with the Gang Up owner, not each other.
const plainAttacker={...ally,id:'plain',x:5,y:0} as unknown as Combatant;
assert.equal(isFlankedBy(foe,plainAttacker,[plainAttacker,ganger,foe]),true,'ally flanks with the Gang Up owner');
const other={...ally,id:'other',x:4,y:0} as unknown as Combatant;
assert.equal(isFlankedBy(foe,plainAttacker,[plainAttacker,other,foe]),false,'allies do not gang up with each other');
console.log('Gang Up: allies flank with the owner, not with each other');
