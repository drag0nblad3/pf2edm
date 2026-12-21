import assert from 'node:assert/strict';
import type { ImportedFeat } from '../src/types/pf2e';
import type { Predicate, RuleSource, RuleContext } from '../src/lib/rules/core/contracts';
import { isPredicate, matchesPredicate } from '../src/lib/rules/core/predicates';
import { evaluateRuntimePredicate, projectOwnedModifiers, type OwnedModifier, type RuntimeContext } from '../src/lib/rules/core/runtimeOwnership';
import { translatePredicate } from '../src/lib/rules/imports/foundryTranslation.mjs';
import { resolveContextualNumber } from '../src/lib/rules/core/contextualNumbers';
import { attachReviewedFeatSource, collectPersistedFeatSources, reconcileFeatSourceLinks, featSelectionKey } from '../src/lib/rules/integration/persistedFeatSources';
const source:RuleSource={id:'feats:fixture',kind:'feat',name:'Fixture',origin:'archive@pinned'};
const ctx:RuleContext={actorId:'caster',targetIds:['recipient'],source,actionId:'spell:fixture',traits:{},options:[],
 facts:{'target:distance':15,'self:level':3,left:[1,5],right:[2,4],empty:[]},roll:{id:'save:1',kind:'save',selector:'will',subjectId:'recipient',opposingId:'caster'}};
const scope:RuntimeContext={context:ctx,selectors:['will','saving-throw'],knownOptions:[],completeTraits:[]};
const comparison:Predicate={numeric:{operator:'gte',left:{fact:'target:distance'},right:{constant:15}}};
assert.equal(isPredicate(comparison),true);
assert.equal(matchesPredicate(comparison,ctx),true);
assert.equal(matchesPredicate({numeric:{operator:'gt',left:{fact:'left'},right:{fact:'right'}}},ctx),true);
assert.equal(matchesPredicate({numeric:{operator:'lt',left:{fact:'left'},right:{fact:'right'}}},ctx),true);
assert.equal(matchesPredicate({numeric:{operator:'gt',left:{fact:'empty'},right:{constant:0}}},ctx),false);
assert.equal(matchesPredicate({not:{numeric:{operator:'gt',left:{fact:'empty'},right:{constant:0}}}},ctx),true);
const unknown:Predicate={numeric:{operator:'gt',left:{fact:'missing'},right:{constant:0}}};
assert.throws(()=>matchesPredicate({not:unknown},ctx),/Incomplete/);
assert.throws(()=>matchesPredicate({any:[{all:[]},unknown]},ctx),/Incomplete/);
assert.equal(evaluateRuntimePredicate({not:unknown},scope),undefined);
assert.equal(evaluateRuntimePredicate({not:comparison},{...scope,context:{...ctx,facts:{'target:distance':'15'}}}),undefined);
assert.equal(isPredicate({numeric:{operator:'eq',left:{constant:1},right:{constant:1}}}),false);
assert.equal(isPredicate({numeric:{operator:'gt',left:{constant:Infinity},right:{constant:1}}}),false);
assert.equal(translatePredicate([{gte:['target:distance',15]}]).status,'unsupported');
const translated=translatePredicate([{gte:['target:distance','15']}],new Map(),new Map([['target:distance','target:distance']]));
assert.equal(translated.status,'candidate');assert.deepEqual(translated.predicate,{all:[comparison]});
assert.equal(matchesPredicate(translated.predicate as Predicate,ctx),true);
assert.equal(translatePredicate([{not:{gt:['unknown',0]}}],new Map(),new Map([['target:distance','target:distance']])).status,'unsupported');
assert.equal(translatePredicate([{gt:['{actor|level}',0]}],new Map(),new Map([['target:distance','target:distance']])).status,'unsupported');
assert.deepEqual(resolveContextualNumber({op:'max',args:[{constant:1},{op:'floor',args:[{op:'divide',args:[{fact:'self:level'},{constant:2}]}]}]},scope),{ok:true,value:1});
assert.deepEqual(resolveContextualNumber({op:'divide',args:[{constant:1},{constant:0}]},scope),{ok:false,reason:'invalid-intermediate'});
assert.deepEqual(resolveContextualNumber({op:'divide',args:[{constant:1},{constant:2}]},scope),{ok:false,reason:'noninteger-result'});
assert.deepEqual(resolveContextualNumber({op:'multiply',args:[{constant:0},{fact:'missing'}]},scope),{ok:false,reason:'missing-or-nonnumeric-fact'});
assert.deepEqual(resolveContextualNumber('@actor.level',scope),{ok:false,reason:'invalid-expression'});
const cyclic:any={op:'negate',args:[]};cyclic.args=[cyclic];
assert.deepEqual(resolveContextualNumber(cyclic,scope),{ok:false,reason:'expression-budget'});
const feat:ImportedFeat={id:'feat-fixture-1',name:'Fixture',category:'Class',level:1,slot:'Class 1',summary:'fixture',ruleStatus:'custom'};
const approved={documentId:'feats:fixture',revision:'pinned',fingerprint:'a'.repeat(64),ownerId:'recipient',acquisitionId:'acquisition:1',selectionKey:featSelectionKey(feat)};
const linked=attachReviewedFeatSource(feat,'acquisition:1',approved);
const owner={id:'recipient',feats:[linked]};
const sources=collectPersistedFeatSources(owner,[approved]);
assert.deepEqual(sources,{sources:[{ownerId:'recipient',instanceId:'acquisition:1',documentId:'feats:fixture',kind:'intrinsic',activation:'active'}],issues:[]});
assert.deepEqual(collectPersistedFeatSources(JSON.parse(JSON.stringify(owner)),[approved]),sources);
assert.equal(collectPersistedFeatSources(owner,[{...approved,fingerprint:'b'.repeat(64)}]).issues[0].code,'stale-feat-source');
assert.equal(collectPersistedFeatSources({id:'recipient',feats:[{...linked,extra:'different'}]},[approved]).issues[0].code,'stale-feat-source');
assert.equal(collectPersistedFeatSources({id:'recipient',feats:[linked,linked]},[approved]).issues[0].code,'ambiguous-feat-source');
assert.equal(collectPersistedFeatSources({id:'recipient',feats:[feat]},[approved]).sources.length,0);
assert.deepEqual(reconcileFeatSourceLinks([linked],[feat],[approved],'recipient'),[linked]);
assert.equal(reconcileFeatSourceLinks([linked],[{...feat,slot:'Class 2'}],[approved],'recipient')[0].sourceLink,undefined);
assert.equal(reconcileFeatSourceLinks([],[linked],[approved],'recipient')[0].sourceLink,undefined);
assert.equal(reconcileFeatSourceLinks([linked],[feat,feat],[approved],'recipient')[0].sourceLink,undefined);
assert.equal(reconcileFeatSourceLinks([linked],[feat],[{...approved,revision:'new'}],'recipient')[0].sourceLink,undefined);
console.log('Numeric predicates, bounded contextual numbers and persisted reviewed feat links passed.');

const modifier:OwnedModifier={occurrence:{source,revision:'pinned',path:'rule:0'},acquisition:sources.sources[0],ownership:'disjoint',
 modifier:{id:'rule:0',source,selector:'will',type:'status',value:{op:'floor',args:[{op:'divide',args:[{fact:'self:level'},{constant:2}]}]},predicate:comparison}};
assert.equal(projectOwnedModifiers(scope,[modifier]).candidates[0].value,1);
const unresolved:OwnedModifier={...modifier,modifier:{...modifier.modifier,value:{fact:'unbound'}}};
assert.equal(projectOwnedModifiers(scope,[unresolved]).issues[0].code,'unresolved-contextual-value');
assert.equal(projectOwnedModifiers({...scope,context:{...ctx,facts:{...ctx.facts,'target:distance':5}}},[unresolved]).issues.length,0);
assert.equal(projectOwnedModifiers(scope,[modifier,{...unresolved,occurrence:{...modifier.occurrence,path:'rule:1'}}]).candidates.length,0);
console.log('Contextual numeric modifiers use exact owned roll scope and fail closed on missing value facts.');

assert.equal(collectPersistedFeatSources({id:'other',feats:[linked]},[approved]).issues[0].code,'stale-feat-source');
assert.equal(collectPersistedFeatSources({id:'combatant',sourceCharacterId:'recipient',feats:[linked]},[approved]).sources[0].ownerId,'combatant');
assert.equal(collectPersistedFeatSources({id:'recipient',feats:[{...linked,sourceLink:{...linked.sourceLink!,acquisitionId:'forged'}}]},[approved]).issues[0].code,'stale-feat-source');
assert.throws(()=>attachReviewedFeatSource({...feat,extra:'changed'},'acquisition:1',approved));
assert.equal(reconcileFeatSourceLinks([linked],[feat],[approved],'other')[0].sourceLink,undefined);

const decimalPredicate=translatePredicate([{gt:['target:distance','14.5']}],new Map(),new Map([['target:distance','target:distance']]));
assert.equal(decimalPredicate.status,'candidate');
assert.equal(matchesPredicate(decimalPredicate.predicate as Predicate,ctx),true);

import {compileFoundryFormula,resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
{
 const facts={'self:level':10,'item:rank':3,'item:level':5,'self:ability:str:mod':-2};
 const value=(expr:unknown,expected:number)=>assert.deepEqual(resolveFoundryFormula(expr,facts),{ok:true,value:expected});
 value('ternary(gte(@actor.level,17), 3, ternary(gte(@actor.level,10), 2, 1))',2);
 value('max(1,floor(@actor.level/3))',3);
 value('min(5, ceil(@item.level / 2), @item.rank + 1)',3);
 value('2 + 3 * (5 - 1) / 2 - @actor.abilities.str.mod',10);
 value('@item.rank > 3 ? 9 : @actor.level == 10 ? -1 : 2',-1);
 value('floor(-1.5) + ceil(1.5)',0);
 value({brackets:[{end:9,value:1},{start:10,value:'@item.level'}]},5);
 value({field:'item|system.level.value',brackets:[{start:2,end:5,value:0},{start:6,value:2}]},0);
 value({field:'@item.rank',brackets:[{start:3,end:3,value:'@actor.level'}]},10);
 const ast=compileFoundryFormula('ceil(@actor.level / 2)');
 assert.deepEqual(resolveContextualNumber(JSON.parse(JSON.stringify(ast)),scope),{ok:true,value:2});
 for(const bad of ['@actor.constructor','@actor.abilities.__proto__.mod','process.exit()','1;2','1 +','floor(1,2)',
  '2 ** 4','1/0','1/2','1e6','max(2)','9007199254740991+1','@actor.level > 0 ? 1 : 1/0',
  'ternary(gt(@actor.level,0),2,@actor.abilities.wis.mod)','('.repeat(70)+'1'+')'.repeat(70),
  'floor('.repeat(18)+'1'+')'.repeat(18),{brackets:[{end:3,value:2}]},
  {brackets:[{end:10,value:2},{start:10,value:3}]},{field:'constructor',brackets:[{value:2}]},
  {brackets:[{end:10,value:1},{start:11,value:'bad'}]},{brackets:[{value:3,unknown:true}]}]){
  assert.equal(resolveFoundryFormula(bad,facts).ok,false,JSON.stringify(bad));
 }
 assert.equal(resolveFoundryFormula('@item.rank',Object.create(facts)).ok,false);
}

import {translateUntrainedProficiency} from '../src/lib/rules/imports/ownedGrantTranslation';
import {ancestryHeritageResistances} from '../src/lib/ancestryHeritageRules';
{
 // Foundry Math.clamp(num, min, max), including the pinned argument orders in the inventory.
 const at=(level:number,expr:string)=>resolveFoundryFormula(expr,{'self:level':level});
 assert.deepEqual(at(1,'clamp(floor((@actor.level - 1) / 4),2,4)'),{ok:true,value:2});
 assert.deepEqual(at(13,'clamp(floor((@actor.level - 1) / 4),2,4)'),{ok:true,value:3});
 assert.deepEqual(at(20,'clamp(floor((@actor.level - 1) / 4),2,4)'),{ok:true,value:4});
 for(const bad of ['clamp(1,2)','clamp(1,2,3,4)'])assert.equal(at(5,bad).ok,false,bad);
 // Shared evaluation keeps the closed untrained-proficiency values identical.
 const raw={key:'FlatModifier',selector:'skill-check',type:'proficiency',predicate:['proficiency:untrained']};
 for(let level=1;level<=20;level++){
  assert.equal(translateUntrainedProficiency({...raw,value:'@actor.level'},level),level);
  assert.equal(translateUntrainedProficiency({...raw,value:'@actor.level + clamp(-2,floor((@actor.level - 7) / 2),0)'},level),
   Math.max(0,level+Math.max(-2,Math.min(0,Math.floor((level-7)/2)))));
 }
 assert.equal(translateUntrainedProficiency({...raw,value:'@actor.level*2'},5),10);
 assert.equal(translateUntrainedProficiency({...raw,value:'@actor.abilities.int.mod'},5),undefined);
 // Heritage resistance strings resolve through the same formula path.
 assert.deepEqual(ancestryHeritageResistances({ancestry:'Dwarf',heritage:'Forge Dwarf',level:1}),[{type:'fire',value:1}]);
 assert.deepEqual(ancestryHeritageResistances({ancestry:'Dwarf',heritage:'Forge Dwarf',level:7}),[{type:'fire',value:3}]);
}
console.log('Foundry clamp, untrained proficiency and heritage resistance formulas share one evaluator.');

// Slice 1.2: general RuleRegistry value, defense, adjustment and note handlers.
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {resolveInheritedStatistic,type FeatRuleCatalog} from '../src/lib/rules/imports/runtimeModifiers';
import {admissibleOwnedValue,ownerFormulaFacts,translateOwnedAdjustModifier} from '../src/lib/rules/imports/ownedValueFacts';
import {translateOwnedDamageDefense} from '../src/lib/rules/imports/ownedDefenseTranslation';
import {ownedDamageDefenses} from '../src/lib/rules/imports/ownedDamageDefenses';
{
 const registry=new RuleRegistry();
 const roll=(kind:NonNullable<RuleContext['roll']>['kind'],selector:string):RuleContext=>({actorId:'pc',targetIds:[],source,actionId:'check:'+selector,
  traits:{},options:[],facts:{'self:level':12,'self:skill:thievery:rank':3},roll:{id:'r',kind,selector,subjectId:'pc'}});
 const el=(id:string,type:string,data:Record<string,unknown>)=>({id,type,source,data:data as RuleContext['facts']});
 // Formula and bracket values resolve from roll-local facts; a missing fact fails closed.
 let got=registry.collect([
  el('fm:formula','FlatModifier',{selector:'ac',type:'circumstance',value:'ternary(gte(@actor.system.skills.thievery.rank,3),2,1)',slug:'trap-finder'}),
  el('fm:brackets','FlatModifier',{selector:'ac',type:'status',value:{brackets:[{end:9,value:1},{start:10,value:2}]}}),
  el('fm:missing','FlatModifier',{selector:'ac',type:'item',value:'@actor.system.skills.stealth.rank'}),
  el('fm:badslug','FlatModifier',{selector:'ac',type:'item',value:1,slug:'Bad Slug'}),
 ],roll('other','ac'));
 assert.deepEqual(got.modifiers.map(m=>[m.id,m.value,m.slug]),[['fm:formula',2,'trap-finder'],['fm:brackets',2,undefined]]);
 assert.deepEqual(got.issues.map(i=>i.ruleId),['fm:missing','fm:badslug']);
 // Every Foundry degree change shape, one candidate per adjusted degree.
 got=registry.collect([
  el('ads:to','AdjustDegreeOfSuccess',{selector:'will',adjustment:{success:'to-critical-success',criticalFailure:'one-degree-better'}}),
  el('ads:all','AdjustDegreeOfSuccess',{selector:'will',adjustment:{all:'two-degrees-worse'}}),
  el('ads:legacy','AdjustDegreeOfSuccess',{selector:'will',from:['failure']}),
  el('ads:bad','AdjustDegreeOfSuccess',{selector:'will',adjustment:{all:'one-degree-better',success:'to-failure'}}),
  el('ads:unknown','AdjustDegreeOfSuccess',{selector:'will',adjustment:{failure:'three-degrees-better'}}),
  el('ads:scope','AdjustDegreeOfSuccess',{selector:'fortitude',adjustment:{failure:'one-degree-better'}}),
 ],roll('save','will'));
 assert.deepEqual(got.degreeAdjustments.map(a=>[a.id,a.from,a.shift,a.to]),[
  ['ads:to:success',['success'],undefined,'criticalSuccess'],['ads:to:criticalFailure',['criticalFailure'],1,undefined],
  ['ads:all',['criticalFailure','failure','success','criticalSuccess'],-2,undefined],['ads:legacy',['failure'],1,undefined]]);
 assert.deepEqual(got.issues.map(i=>i.ruleId),['ads:bad','ads:unknown','ads:scope']);
 // AdjustModifier, notes and immunities are typed outputs for native owners.
 got=registry.collect([
  el('am:ok','AdjustModifier',{selector:'intimidation',slug:'intimidating-prowess',mode:'upgrade',value:'max(1,floor(@actor.level/6))'}),
  el('am:mode','AdjustModifier',{selector:'intimidation',slug:'x',mode:'remove',value:0}),
  el('note:ok','Note',{selector:'intimidation',text:'PF2E.SpecificRule.Fixture',title:'{item|name}',outcome:['success','criticalSuccess']}),
  el('note:scope','Note',{selector:'medicine',text:'Elsewhere'}),
  el('note:outcome','Note',{selector:'intimidation',text:'x',outcome:['best']}),
 ],roll('skill','intimidation'));
 assert.deepEqual(got.modifierAdjustments.map(a=>[a.id,a.slug,a.mode,a.value]),[['am:ok','intimidating-prowess','upgrade',2]]);
 assert.deepEqual(got.notes.map(n=>[n.id,n.outcomes]),[['note:ok',['success','criticalSuccess']]]);
 assert.deepEqual(got.issues.map(i=>i.ruleId),['am:mode','note:scope','note:outcome']);
 got=registry.collect([
  el('imm:fire','Immunity',{type:'fire'}),el('imm:bad','Immunity',{type:'Fire Damage'}),
  el('res:formula','Resistance',{type:'physical',value:'floor(@actor.level/2)',exceptions:['adamantine'],doubleVs:['non-magical']}),
  el('weak:double','Weakness',{type:'cold',value:5,doubleVs:['critical']}),
 ],roll('damage','damage-mitigation'));
 assert.deepEqual(got.immunities.map(i=>i.type),['fire']);
 assert.deepEqual(got.damageDefenses.map(d=>[d.id,d.value,d.exceptions,d.doubleVs]),[['res:formula',6,['adamantine'],['non-magical']]]);
 assert.deepEqual(got.issues.map(i=>i.ruleId),['imm:bad','weak:double']);
 assert.equal(registry.collect([el('imm:fire','Immunity',{type:'fire'})],roll('skill','intimidation')).issues.length,1);
}
{
 // Owned pipeline: formula values, linked slugs and sibling AdjustModifier
 // settle in the native statistic stack; foreign targets stay unbound.
 const rules=[
  {key:'FlatModifier',selector:'will',type:'circumstance',slug:'fixture-bonus',predicate:['fear'],value:'ternary(gte(@actor.level,10),2,1)'},
  {key:'AdjustModifier',selector:'will',slug:'fixture-bonus',mode:'upgrade',predicate:['fear'],value:'@actor.system.skills.thievery.rank'},
 ];
 const catalog:FeatRuleCatalog={schemaVersion:1,upstream:'foundryvtt/pf2e',revision:'0'.repeat(40),records:[{id:'feats:fixtureAdjust',name:'Fixture Adjust',type:'feat',
  file:'fixture.json',parentId:null,level:1,publication:{title:'Fixture',license:'ORC',remaster:true},system:{actionType:{value:'passive'},rules}}]};
 const ranked=(o:object)=>o as Parameters<typeof resolveInheritedStatistic>[0];
 const owner={id:'pc',level:12,skillRanks:{thievery:8},feats:[{id:'f1',name:'Fixture Adjust',level:1,publishedFeatSourceId:'feats:fixtureAdjust'}]} as Parameters<typeof resolveInheritedStatistic>[0];
 const binding={selector:'will' as const,baseIncludesFeatModifiers:false,options:new Map([['fear','effect:trait:fear']]),activeOptions:['effect:trait:fear'],requireCompendiumId:true,sourceSelectors:['will']};
 { const r=resolveInheritedStatistic(owner,binding,10,[],catalog); assert.equal(r.total,14,JSON.stringify(r.issues)); }
 assert.equal(resolveInheritedStatistic(ranked({...owner,skillRanks:{thievery:2}}),binding,10,[],catalog).total,12);
 assert.equal(resolveInheritedStatistic(ranked({...owner,level:5,skillRanks:{}}),binding,10,[],catalog).issues.length>0,true);
 assert.equal(resolveInheritedStatistic(owner,{...binding,activeOptions:[]},10,[],catalog).total,10);
 assert.deepEqual(ownerFormulaFacts({level:4,skillRanks:{thievery:4},skills:{stealth:{profRank:6}}}),{'self:level':4,'self:skill:thievery:rank':2,'self:skill:stealth:rank':3});
 assert.equal(admissibleOwnedValue('ternary(gte(@actor.system.skills.thievery.rank,3),2,1)'),true);
 for(const bad of ['@weapon.system.damage.dice','@actor.abilities.str.mod','@actor.flags.system.x',1.5])assert.equal(admissibleOwnedValue(bad),false,String(bad));
 assert.equal('code' in translateOwnedAdjustModifier({key:'AdjustModifier',selector:'stealth-check',slug:'armor-check-penalty',mode:'add',value:1},rules,new Map()),true);
 // Damage-type immunities and level formulas join owned damage defenses.
 assert.deepEqual(translateOwnedDamageDefense({key:'Immunity',type:'fire'},5),{type:'Immunity',data:{type:'fire'},predicate:{all:[]}});
 assert.equal('code' in translateOwnedDamageDefense({key:'Immunity',type:'fear-effects'},5),true);
 assert.deepEqual(translateOwnedDamageDefense({key:'Resistance',type:'all',value:'ternary(gte(@actor.level,20),10,5)'},20),{type:'Resistance',data:{type:'all',value:10},predicate:{all:[]}});
 assert.equal('code' in translateOwnedDamageDefense({key:'Resistance',type:'fire',value:'@actor.abilities.con.mod'},20),true);
 const guardian=ownedDamageDefenses({id:'g',side:'pc',level:20,wearingArmor:true,armorCheck:{sourceId:'equipment:Gq1cZWSKOtJhKd2p',strength:4,checkPenalty:-3,speedPenalty:-10,flexible:false,noisy:false},feats:[{id:'u',name:'Unyielding Force',level:20,actions:'passive',publishedFeatSourceId:'feats:kMB1fIU6SVbHUgXn'} as ImportedFeat]});
 assert.deepEqual(guardian.resistances,[{type:'physical',value:16}],JSON.stringify(guardian));
 assert.deepEqual(ownedDamageDefenses({id:'g',side:'pc',level:20,feats:[{id:'u',name:'Unyielding Force',level:20,actions:'passive',publishedFeatSourceId:'feats:kMB1fIU6SVbHUgXn'} as ImportedFeat]}).resistances,[]);
 assert.deepEqual(guardian.immunities,[]);
}
console.log('General registry handlers: formula values, slugs, degree shapes, modifier adjustments, notes, immunities and owned defenses passed.');
