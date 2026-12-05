import type { ImportedFeat,SkillKey,SaveKey } from '../../../types/pf2e';
import type { RuleContext,RuleModifier,RuleIssue } from '../core/contracts';
import { isPredicate,matchesPredicate } from '../core/predicates';
import { stackModifiers,type NumericModifier } from '../resolution/modifiers';
import { translateRule } from './foundryTranslation.mjs';
import catalog from '../../../data/compendium/runtime-feat-rules.json';
import contextualCatalog from '../../../data/compendium/runtime-contextual-feat-rules.json';
import checkCatalog from '../../../data/compendium/runtime-check-feat-rules.json';

export type RuntimeSelector='initiative'|'land-speed'|SkillKey|'perception'|'attack'|'damage'|SaveKey;
export type FeatOwner={id:string;feats?:readonly Pick<ImportedFeat,'id'|'name'|'level'|'actions'|'sourceBook'>[]};
export interface SourceRecord {id:string;name:string;type:string;file:string;parentId:string|null;publication:{title:string;license:string;remaster:boolean};system:{actionType:{value:string};rules:readonly Record<string,unknown>[]}}
export type FeatRuleCatalog={schemaVersion:number;upstream:string;revision:string;records:readonly SourceRecord[]};
const canonical=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const exactIdentity=(f:Pick<ImportedFeat,'name'|'sourceBook'>,r:SourceRecord)=>canonical(f.name)===canonical(r.name)&&(!f.sourceBook||f.sourceBook===r.publication.title);
const selectors=new Map([['initiative','initiative'],['land-speed','land-speed']]);
/** A selector must declare that its base does NOT already include acquired
 * feat modifiers. Do not apply modifiers to final imported sheet statistics. */
export interface SelectorBinding {
 selector:RuntimeSelector;
 baseIncludesFeatModifiers:boolean;
 /** Explicitly complete context options only; unknown options fail closed. */
 options:ReadonlyMap<string,string>;
 activeOptions:readonly string[];
 /** Trusted adapter: exact source selectors that describe this one check. */
 sourceSelectors?:readonly string[];
 /** Optional reviewed occurrence allowlist; sibling mechanics remain visible in the raw catalog. */
 ruleIds?:ReadonlySet<string>;
 allowDisplayLabel?:boolean;
}
export interface RuntimeModifierCollection {modifiers:RuleModifier[];issues:RuleIssue[]}
export function collectFeatModifiers(owner:FeatOwner,binding:SelectorBinding,sourceCatalog:FeatRuleCatalog=catalog):RuntimeModifierCollection{
 const modifiers:RuleModifier[]=[],issues:RuleIssue[]=[];
 const issue=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 if(sourceCatalog.schemaVersion!==1||sourceCatalog.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(sourceCatalog.revision))throw Error('Unverified rule catalog');
 const uniqueSources=new Set<string>(),seenGrants=new Set<string>();
 const selected=binding.sourceSelectors?new Map(binding.sourceSelectors.map(s=>[s,binding.selector])):selectors;
 for(const feat of owner.feats??[]){
   const records=sourceCatalog.records.filter(r=>exactIdentity(feat,r));
   if(!records.length)continue;
   if(records.length!==1){issue('ambiguous-source',feat.id,'Ambiguous exact feat source: '+feat.name);continue;}
   const r=records[0];
   // An unrelated active feat (including a native reaction with no rule
   // elements) is not an unresolved activation for this statistic. Use
   // the same occurrence/selector scope as the translation loop below.
   const appliesToBinding=(raw:Record<string,unknown>,index:number)=>{
     if(binding.ruleIds&&!binding.ruleIds.has(r.id+'/rule:'+index))return false;
     const rawSelector=Array.isArray(raw.selector)?raw.selector:[raw.selector];
     return rawSelector.some(s=>typeof s==='string'&&selected.get(s)===binding.selector);
   };
   if(!r.system.rules.some(appliesToBinding))continue;
   if(uniqueSources.has(r.id)||seenGrants.has(feat.id))continue;
   uniqueSources.add(r.id);seenGrants.add(feat.id);
   if(feat.actions!==undefined&&feat.actions!=='passive'){issue('activation-unknown',r.id,'Not a passive acquired feat');continue;}
   if(r.publication.license!=='ORC'&&r.publication.license!=='OGL'){issue('source-license',r.id,'Source is not open licensed');continue;}
   for(const [index,raw] of r.system.rules.entries()){
     if(!appliesToBinding(raw,index))continue;
     const translated=translateRule(r,raw,index,{selectors:selected,options:binding.options,...(binding.sourceSelectors?{selectedSelector:binding.selector}:{}),allowDisplayLabel:binding.allowDisplayLabel===true});
     if(translated.status==='disabled')continue;
     if(translated.status!=='candidate'||!('modifier' in translated)||!translated.modifier){issue(translated.code??'unsupported',translated.id,'message' in translated?String(translated.message):'Unsupported rule');continue;}
     const m=translated.modifier as RuleModifier;
     if(binding.baseIncludesFeatModifiers){issue('base-already-modified',m.id,'Imported statistic may already contain this feat modifier');continue;}
     if(!Number.isSafeInteger(m.value)||!isPredicate(m.predicate)){issue('invalid-modifier',m.id,'Invalid modifier candidate');continue;}
     modifiers.push({...m,id:JSON.stringify([owner.id,r.id,index]),source:{...m.source,origin:'foundryvtt/pf2e@'+sourceCatalog.revision+':'+r.file}});
   }
 }
 return {modifiers,issues};
}
export function resolveInheritedStatistic(owner:FeatOwner,binding:SelectorBinding,base:number,existing:readonly NumericModifier[]=[],sourceCatalog?:FeatRuleCatalog){
 if(!Number.isSafeInteger(base))throw Error('Invalid base statistic');
 const {modifiers,issues}=collectFeatModifiers(owner,binding,sourceCatalog);
 const numeric=modifiers.map(m=>{
   const context:RuleContext={actorId:owner.id,targetIds:[],actionId:'stat:'+binding.selector,source:m.source,traits:{},options:binding.activeOptions,facts:{}};
   return {source:m.id,type:m.type,value:m.value,applicable:matchesPredicate(m.predicate,context)};
 });
 const stacked=stackModifiers([...existing,...numeric]);
 return {total:base+stacked.total,base,modifiers,issues,trace:stacked.trace};
}
/** Initiative is rolled afresh from Perception or another skill, so its own
 * feat modifiers are not already included. All existing circumstance
 * candidates participate in the same stacking calculation. */
export type InitiativeStatistic='perception'|'stealth'|'deception';
/** Read-only native encounter initialization observation. Not a persisted
 * acquisition proof or a second roll executor. The base is the actual
 * exploration-adjusted statistic before separate initiative modifiers. */
export interface NativeInitiativeObservation {
 readonly characterId:string;
 readonly combatantId:string;
 readonly statistic:InitiativeStatistic;
 readonly die:number;
 readonly total:number;
 readonly result:ReturnType<typeof resolveInitiativeModifier>;
}
const initiativeCatalog:FeatRuleCatalog={...catalog,records:[...new Map([...catalog.records,...contextualCatalog.records].map(r=>[r.id,r])).values()]};
export function resolveInitiativeModifier(owner:FeatOwner,base:number,existing:readonly NumericModifier[]=[],statistic?:InitiativeStatistic){
 // Both Foundry spellings describe the base statistic used for initiative.
 // Do not infer a complete option domain if the caller cannot establish it.
 const options=statistic?new Map([['perception','initiative:perception'],['stealth','initiative:stealth'],['deception','initiative:deception'],['check:statistic:base:deception','initiative:deception'],['check:statistic:base:perception','initiative:perception'],['check:statistic:base:stealth','initiative:stealth']]):new Map<string,string>();
 return resolveInheritedStatistic(owner,{selector:'initiative',baseIncludesFeatModifiers:false,options,activeOptions:statistic?['initiative:'+statistic]:[],sourceSelectors:['initiative']},base,existing,initiativeCatalog);
}

export type ContextualFeatAction='climb'|'tumble-through'|'escape'|'aid';
const reviewedCheckRules=new Set([
 'feats:eSP2938INGUG9b3w/rule:0', // Musetouched
 'feats:cT18roxM5P5MWDRT/rule:0', // Reliable Squire
 'feats:ARBIhYAREcytOIaL/rule:0', // Helpful Poppet
 'feats:AjdmoGFoSIyx1mxd/rule:0', // Intuitive Cooperation
 'feats:1XuytsxHDUMgyVH1/rule:1', // Climbing Tail
 'feats:AlhyF8LCW011w9kq/rule:0', // Bouncy Goblin
 'feats:aZIdjtIYlLtJJP3g/rule:1', // Amorphous Aspect: skill-based Escape
 'feats:Hf57bgbPJMkPqsfq/rule:0', // It Takes a Village
 'feats:lwLcUHQMOqfaNND4/rule:0', // Cooperative Nature
]);
/** These reviewed action-specific bonuses are not included in ordinary sheet
 * skill modifiers. Bind only the executing check, not all its sibling domains. */
export function resolveContextualFeatCheck(owner:FeatOwner,action:ContextualFeatAction,selector:SkillKey|'attack',base:number,existing:readonly NumericModifier[]=[]){
 const actions:ContextualFeatAction[]=['climb','tumble-through','escape','aid'];
 const options=new Map(actions.map(a=>['action:'+a,'action:'+a]));
 return resolveInheritedStatistic(owner,{
   selector,baseIncludesFeatModifiers:false,options,activeOptions:['action:'+action],
   sourceSelectors:selector==='attack'?['check','attack','attack-roll']:['check','skill-check',selector],
   ruleIds:reviewedCheckRules,allowDisplayLabel:true
 },base,existing,{...contextualCatalog,records:[...contextualCatalog.records,...checkCatalog.records]});
}
/** Eye of Ozem is also a Scout improvement for other party members. */
export function hasImprovedScout(owner:FeatOwner):boolean {
 return collectFeatModifiers(owner,{
   selector:'initiative',baseIncludesFeatModifiers:false,
   options:new Map([['perception','initiative:perception'],['check:statistic:base:perception','initiative:perception']]),
   activeOptions:['initiative:perception'],sourceSelectors:['initiative'],
   ruleIds:new Set(['feats:FVDozRTuCQQzD97D/rule:0'])
 },contextualCatalog).modifiers.length>0;
}
