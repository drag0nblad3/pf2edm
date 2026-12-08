import type {RuleIssue} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import {translateRule} from './foundryTranslation.mjs';
import {effectTraitScope} from './effectTraitScope';
import type {FeatOwner,FeatRuleCatalog,SourceRecord} from './runtimeModifiers';
import inventory from '../../../data/compendium/owned-rule-inventory.json';

export const SAVE_EFFECT_TRAITS=['emotion','fear','plant','poison','wood','air','electricity','inhaled','disease','fire','auditory','illusion','linguistic','sonic','visual','mental','water','darkness','shadow','trap'] as const;
const registry=new RuleRegistry();
const catalog=inventory as unknown as FeatRuleCatalog;
const records=new Map(catalog.records.map(r=>[r.id,r]));
const saveSelectors=['saving-throw','fortitude','reflex','will'];
const saveOptions=effectTraitScope([],SAVE_EFFECT_TRAITS).options;
const attackOptions=new Map(['strike','aid','escape'].map(a=>['action:'+a,'action:'+a]));
const acOptions=new Map([['self:effect:rage','self:effect:rage']]);
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const book=(s:string)=>norm(s).replace(/^pathfinder /,'');

/** Whole-root preflight. A registered handler alone does not establish
 * selector, predicate, acquisition or base-stat ownership. All occurrences
 * must have a complete currently native consumer before any is enabled.
 * The first slice owns conditional, typed FlatModifier checks. Other
 * registered keys still need their complete source translators/consumers. */
export function defaultOwnedSourceIssues(source:SourceRecord):RuleIssue[]{
 const issues:RuleIssue[]=[];
 const fail=(code:string,index:number,message:string)=>issues.push({code,ruleId:source.id+'/rule:'+index,message});
 if(source.type!=='feat'||source.parentId!==null||source.system.actionType.value!=='passive'||!['ORC','OGL'].includes(source.publication?.license)){
  fail('owned-source-lifecycle',-1,'Only open licensed standalone passive feat/feature lifecycle is connected');return issues;
 }
 if(!source.system.rules.some(rule=>rule.ignored!==true)){fail('owned-source-empty',-1,'No declarative rule elements');return issues;}
 for(const [index,rule] of source.system.rules.entries()){
  if(rule.ignored===true)continue;
  const kind=typeof rule.key==='string'?rule.key:'unknown';
  if(!registry.hasElementHandler(kind)){fail('unsupported-element',index,'No production handler for '+kind);continue;}
  if(kind!=='FlatModifier'){fail('unbound-element-consumer',index,'No complete default-on source consumer for '+kind);continue;}
  // Unconditional bonuses may already be included in authored/imported
  // sheet bases. Do not blindly add them a second time.
  if(!Array.isArray(rule.predicate)||!rule.predicate.length||!['circumstance','status','item'].includes(String(rule.type))){
   fail('unbound-base-statistic',index,'Conditional typed modifier required until base ownership is known');continue;
  }
  const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
  if(!selectors.length||selectors.some(s=>typeof s!=='string')){fail('unsupported-selector',index,'Invalid selector');continue;}
  for(const selector of selectors as string[]){
   const route=saveSelectors.includes(selector)?{selector:'save',options:saveOptions}:
     selector==='strike-attack-roll'?{selector:'attack',options:attackOptions}:
     selector==='ac'?{selector:'ac',options:acOptions}:undefined;
   if(!route){fail('unbound-selector',index,'No complete consumer for '+selector);continue;}
   const translated=translateRule(source,rule,index,{selectors:new Map([[selector,route.selector]]),selectedSelector:route.selector,options:route.options,allowDisplayLabel:true});
   if(translated.status!=='candidate'||!('modifier' in translated)||!translated.modifier||!Number.isSafeInteger(translated.modifier.value)||!isPredicate(translated.modifier.predicate)){
    fail(translated.code??'unsupported-modifier',index,'message' in translated?String(translated.message):'Unsupported modifier');
   }
  }
 }
 return issues;
}
const dispositions=new Map<string,readonly RuleIssue[]>();
export function defaultOwnedRuleDisposition(id:string):readonly RuleIssue[]|undefined{
 const record=records.get(id);if(!record)return undefined;
 if(!dispositions.has(id))dispositions.set(id,defaultOwnedSourceIssues(record));
 return dispositions.get(id);
}

/** Existing reviewed catalogs are transitional overrides, never required
 * for admission of a new source. Exact duplicate grants collapse by ID.
 * No name-only acquisition or partial-source activation. */
export function defaultOwnedRules(owner:FeatOwner,overrides:ReadonlySet<string>,revision:string){
 if(revision!==catalog.revision)throw Error('Owned rule archive revision mismatch');
 const admitted:SourceRecord[]=[],issues:RuleIssue[]=[],seen=new Set<string>();
 const ruleIds=new Set<string>();
 for(const feat of owner.feats??[]){
  const id=feat.sourceLink?.documentId??feat.publishedFeatSourceId??(typeof feat.id==='string'&&feat.id.startsWith('feats:')?feat.id:undefined);
  if(!id||seen.has(id)||overrides.has(id))continue;
  const record=records.get(id);if(!record)continue;
  if(feat.sourceLink&&(feat.sourceLink.revision!==revision||feat.publishedFeatSourceId&&feat.publishedFeatSourceId!==id)||
     typeof feat.name!=='string'||norm(feat.name)!==norm(record.name)||feat.sourceBook&&(typeof feat.sourceBook!=='string'||book(feat.sourceBook)!==book(record.publication?.title??''))||
     feat.actions!==undefined&&feat.actions!=='passive'||owner.level!==undefined&&(feat.level>owner.level||(record.level??0)>owner.level)){
   issues.push({code:'owned-source-identity',ruleId:id,message:'Acquisition does not match pinned passive source'});continue;
  }
  seen.add(id);
  const blockers=defaultOwnedRuleDisposition(id)!;
  if(blockers.length){issues.push(...blockers);continue;}
  admitted.push(record);
  for(const [i,rule] of record.system.rules.entries())if(rule.ignored!==true)ruleIds.add(id+'/rule:'+i);
 }
 return {records:admitted,ruleIds,issues};
}
