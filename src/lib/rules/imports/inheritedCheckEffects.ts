import type { DegreeOfSuccess,SaveKey,SkillKey } from '../../../types/pf2e';
import type { RuleContext,RuleIssue,RuleElement,RuleSource } from '../core/contracts';
import { isPredicate } from '../core/predicates';
import { applyDegreeAdjustments,type DegreeAdjustment } from '../resolution/checks';
import { resolveInheritedStatistic,sourceRecords,combatFeatCatalog,collectDefaultCombatSources,newCombatFlatRuleIds,type FeatOwner,type FeatRuleCatalog,type SourceRecord } from './runtimeModifiers';
import { RuleRegistry } from '../core/ruleRegistry';
import {SAVE_EFFECT_TRAITS,translateDefaultSaveDegree,canonicalizeReviewedClassFeatOwner} from './ownedRuleAdmission';
import { effectTraitScope,bindSaveActorEffects } from './effectTraitScope';
import { translatePredicate } from './foundryTranslation.mjs';
import raw from '../../../data/compendium/runtime-check-feat-rules.json';

import {ownedCheckDegree} from './ownedCheckRules';
import {ownedClassSaveChoiceElements} from '../../classSaveChoices';

const catalog:FeatRuleCatalog=raw;
const registry=new RuleRegistry();
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const owns=(owner:FeatOwner,source:SourceRecord)=>source.type==='feat'&&!source.parentId&&source.system.actionType.value==='passive'&&
 ['ORC','OGL'].includes(source.publication.license)&&
 owner.feats?.some(f=>norm(f.name)===norm(source.name)&&(!f.sourceBook||f.sourceBook===source.publication.title)&&(f.actions===undefined||f.actions==='passive'));
const acquired=(owner:FeatOwner,id:string)=>catalog.records.some(r=>r.id===id&&owns(owner,r));

const saveModifierIds=new Set([
 // Exact reviewed class and ancestry feat save clauses; sibling mechanics remain manual.
 'feats:iX5HEqRImhKzfPR2/rule:0','feats:0lieFKdwgNVXep7u/rule:0','feats:GNMy7NYfF3AQwHpN/rule:0','feats:qbH9ns3HMYBxIvEQ/rule:0',
 'feats:Nn80wBZYJZxcuKsJ/rule:0','feats:X7s1EtZBb6m4w9u1/rule:0','feats:w1UrOqEYVuJDgRZZ/rule:0',
 'feats:1RygexXEjCKuR3Ps/rule:0','feats:AogIo1gHLdz7DyHx/rule:0',
 'feats:CWt2iIVRra0K3vT7/rule:0','feats:arR15QoJH3xokw12/rule:0',
 'feats:eEVZ19G2BAnHQZpa/rule:0','feats:g3oJlWGHc74qX2z5/rule:0',
 'feats:gJDTS7eeIxZws5Lr/rule:0','feats:ojykhaQkT8IU7ouc/rule:0',
 'feats:aJUXbe9HJVvv0Mxa/rule:0',
 ...newCombatFlatRuleIds,
]);
export const reviewedDegreeIds:ReadonlySet<string>=new Set([
 'feats:GNMy7NYfF3AQwHpN/rule:1','feats:WYEjiUZQJP3uMk4Z/rule:0','feats:uuD8Z9jUG61GmenX/rule:1','feats:uuD8Z9jUG61GmenX/rule:2',
 'feats:vD3l0Xn4hb7xnQic/rule:0','feats:vD3l0Xn4hb7xnQic/rule:1','feats:w1UrOqEYVuJDgRZZ/rule:1','feats:zs2FFGI88zB7EaBT/rule:0',
 'feats:1RygexXEjCKuR3Ps/rule:2','feats:AogIo1gHLdz7DyHx/rule:2',
 'feats:CWt2iIVRra0K3vT7/rule:1','feats:arR15QoJH3xokw12/rule:1',
 'feats:eEVZ19G2BAnHQZpa/rule:1','feats:g3oJlWGHc74qX2z5/rule:2',
 'feats:gJDTS7eeIxZws5Lr/rule:2','feats:ojykhaQkT8IU7ouc/rule:2',
 'feats:aJUXbe9HJVvv0Mxa/rule:1',
 'feats:cT18roxM5P5MWDRT/rule:1','feats:cT18roxM5P5MWDRT/rule:2',
 'feats:eSP2938INGUG9b3w/rule:1','feats:eSP2938INGUG9b3w/rule:3','feats:eSP2938INGUG9b3w/rule:5',
]);

type DegreeScope={selector:SaveKey|SkillKey|'attack';selectors:readonly string[];kind:'save'|'skill'|'attack';options:ReadonlyMap<string,string>;activeOptions:readonly string[]};
type SaveOwner=FeatOwner&{conditions?:readonly {name:string}[]};
function saveScope(owner:SaveOwner,save:SaveKey,traits:readonly string[]|undefined,originTraits?:readonly string[]):DegreeScope{
 const scope=effectTraitScope(traits,SAVE_EFFECT_TRAITS);
 if(traits!==undefined)bindSaveActorEffects(scope,owner.conditions);
 // Keep effect and originating creature/hazard separate; absent context
 // supplies no positive match. Do not broaden generic Foundry admission.
 if(traits?.some(t=>t.trim().toLowerCase()==='possession'))scope.activeOptions.push('effect:trait:possession');
 for(const t of ['undead','haunt'])if(originTraits?.some(v=>v.trim().toLowerCase()===t))scope.activeOptions.push('origin:trait:'+t);
 return {kind:'save',selector:save,selectors:['saving-throw',save],...scope};
}

/** Save bonuses are tied to the effect being resisted, never to the
 * creature's static saving throw DC or a damage type inferred from text. */
export function inheritedEffectSaveModifiers(owner:SaveOwner,save:SaveKey,traits?:readonly string[],only?:ReadonlySet<string>){
 const scope=saveScope(owner,save,traits);
 owner={...owner,...canonicalizeReviewedClassFeatOwner(owner)};
 const automatic=only||traits===undefined?{catalog:combatFeatCatalog,ruleIds:only?new Set([...saveModifierIds].filter(id=>only.has(id))):saveModifierIds,issues:[],admissionIssues:[]}:collectDefaultCombatSources(owner,saveModifierIds);
 const result=resolveInheritedStatistic(owner,{
   selector:save,baseIncludesFeatModifiers:false,options:scope.options,
   activeOptions:scope.activeOptions,sourceSelectors:scope.selectors,
   ruleIds:automatic.ruleIds,allowDisplayLabel:true,requireCompendiumId:true,
 },0,[],automatic.catalog);
 return {candidates:result.trace.map(t=>t.modifier),issues:result.issues,admissionIssues:automatic.admissionIssues};
}

const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
/** Narrow reviewed AdjustDegreeOfSuccess adapter. Match the original result,
 * not a prior upgrade; identical improvements never cascade. General
 * opposing/ordered effects and special fallback clauses require review. */
function inheritedDegree(owner:FeatOwner,initial:DegreeOfSuccess,scope:DegreeScope){
 const issues:RuleIssue[]=[],elements:RuleElement[]=scope.kind==='save'?ownedClassSaveChoiceElements(owner,scope.selector as SaveKey):[];
 const automatic=scope.kind==='save'&&scope.options.size?collectDefaultCombatSources(owner,reviewedDegreeIds,'AdjustDegreeOfSuccess'):undefined;
 const degreeCatalog=automatic?{...catalog,records:[...catalog.records,...automatic.catalog.records.filter(r=>r.system.rules.some((rule,i)=>rule.key==='AdjustDegreeOfSuccess'&&automatic.ruleIds.has(r.id+'/rule:'+i)&&!reviewedDegreeIds.has(r.id+'/rule:'+i)))]}:catalog;
 const degreeIds=automatic?.ruleIds??reviewedDegreeIds;
 // Excluded whole roots remain manual, not execution failures.
 const ownedIds=new Set<string>();
 for(const feat of owner.feats??[]){
   const records=sourceRecords(feat,degreeCatalog,{requireCompendiumId:true});
   if(records.length!==1 || (feat.actions!==undefined&&feat.actions!=='passive') ||
      (owner.level!==undefined&&feat.level>owner.level))continue;
   ownedIds.add(records[0].id);
 }
 for(const r of degreeCatalog.records){
   if(!ownedIds.has(r.id)||r.type!=='feat'||r.parentId||r.system.actionType.value!=='passive'||
      !['ORC','OGL'].includes(r.publication.license)||
      (owner.level!==undefined&&r.level!==undefined&&r.level>owner.level))continue;
   for(const [index,rule] of r.system.rules.entries()){
     const id=r.id+'/rule:'+index;
     if(!degreeIds.has(id))continue;
     if(rule.key!=='AdjustDegreeOfSuccess'||rule.ignored===true)continue;
     const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
     if(!selectors.some(s=>typeof s==='string'&&scope.selectors.includes(s)))continue;
     const fail=(message:string)=>issues.push({code:'unsupported-degree-rule',ruleId:id,message});
     if(!reviewedDegreeIds.has(id)){
       const translated=translateDefaultSaveDegree(rule,scope.options);
       if('code' in translated){fail(translated.code??'Unbound default degree');continue;}
       const source:RuleSource={id:r.id,kind:'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+degreeCatalog.revision+':'+r.file};
       elements.push({id:JSON.stringify([owner.id,id]),type:'AdjustDegreeOfSuccess',source,predicate:translated.predicate,data:{selector:scope.selector,adjustment:translated.adjustment}});
       continue;
     }
     if(Object.keys(rule).some(k=>!['key','selector','adjustment','predicate','type','ignored'].includes(k))||
       rule.ignored!==undefined&&rule.ignored!==false||
       selectors.some(s=>typeof s!=='string'||/[{}@]/.test(s))||
       rule.type!==undefined&&rule.type!==scope.kind&&!(scope.kind==='save'&&rule.type==='saves')){
       fail('Unreviewed adjustment field or check kind');continue;
     }
     const adjustment=rule.adjustment;
     if(!adjustment||typeof adjustment!=='object'||Array.isArray(adjustment)||!Object.keys(adjustment).length||
       Object.entries(adjustment).some(([k,v])=>!degrees.includes(k as DegreeOfSuccess)||v!=='one-degree-better')){
       fail('Only reviewed one-step improvements are implemented');continue;
     }
     // The exact reviewed source occurrences above contain positive-only
     // action/trait predicates. Reject new negative or dynamic constructs.
     const positive=(p:unknown):boolean=>typeof p==='string'||
       (!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&
       ('or' in p||'and' in p)&&Object.values(p).every(v=>Array.isArray(v)&&v.every(positive)));
     const predicate=rule.predicate??[];
     if(!Array.isArray(predicate)||!predicate.every(positive)){fail('Unsupported predicate shape');continue;}
     const translated=translatePredicate(predicate,new Map(scope.options));
     if(translated.status!=='candidate'||!('predicate' in translated)||!isPredicate(translated.predicate)){
       fail('Unbound predicate');continue;
     }
     const source:RuleSource={id:r.id,kind:'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+r.file};
     elements.push({id:JSON.stringify([owner.id,id]),type:'AdjustDegreeOfSuccess',source,
       predicate:translated.predicate,data:{selector:scope.selector,from:Object.keys(adjustment)}});
   }
 }
 const context:RuleContext={actorId:owner.id,targetIds:[],actionId:'check:'+scope.kind,
   source:{id:'check:'+scope.kind,kind:'basic',name:'Check'},traits:{},facts:{},options:scope.activeOptions,
   roll:{id:'check:'+scope.kind,kind:scope.kind,selector:scope.selector,subjectId:owner.id}};
 const collected=registry.collect(elements,context);
 const matches:DegreeAdjustment[]=collected.degreeAdjustments.filter(a=>a.from.includes(initial))
   .map(a=>a.to!==undefined?{source:a.id,from:initial,to:a.to}:{source:a.id,from:initial,shift:a.shift!});
 const resolved=applyDegreeAdjustments(initial,matches.slice(0,1));
 return {...resolved,issues:[...issues,...collected.issues],admissionIssues:automatic?.admissionIssues??[],matchingSources:matches.map(m=>m.source)};
}
export function inheritedEffectSaveDegree(owner:SaveOwner,save:SaveKey,initial:DegreeOfSuccess,traits?:readonly string[],originTraits?:readonly string[]){
 return inheritedDegree(owner,initial,saveScope(owner,save,traits,originTraits));
}
export function inheritedActionCheckDegree(owner:FeatOwner,action:'aid'|'escape',selector:SkillKey|'attack',initial:DegreeOfSuccess){
 const reviewed=inheritedDegree(owner,initial,{
   kind:selector==='attack'?'attack':'skill',selector,
   selectors:selector==='attack'?['attack','attack-roll','check']:['skill-check',selector,'check'],
   options:new Map([['action:aid','action:aid'],['action:escape','action:escape']]),activeOptions:['action:'+action],
 });
 return reviewed.degree!==initial||selector==='attack'?reviewed:{...reviewed,degree:ownedCheckDegree(owner,{kind:'skill',statistic:selector,action},initial).degree};
}

/** These two extra effects are explicitly reviewed from the pinned prose,
 * not inferred from the FlatModifier rule. The ally bonus competes with the
 * aider's own circumstance bonus. Helpful Poppet waives the penalty rather
 * than changing the actual degree. */
export function receivedAidBonus(helped:FeatOwner):number{
 return acquired(helped,'feats:AjdmoGFoSIyx1mxd')?2:0;
}
export function waivesAidFailurePenalty(aider:FeatOwner):boolean{
 return acquired(aider,'feats:ARBIhYAREcytOIaL');
}
