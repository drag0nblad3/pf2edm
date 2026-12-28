import {projectNativeRollOptions,type NativeRollSnapshot} from '../core/nativeRollOptions';
import {mediumAwareness} from '../combat/levelSixClassFeats';
import {ownsClassChoice} from './classChoiceAuthority';
import type { ImportedFeat,SkillKey,SaveKey } from '../../../types/pf2e';
import type { RuleContext,RuleElement,RuleModifier,RuleIssue } from '../core/contracts';
import { isPredicate } from '../core/predicates';
import { adjustNumericModifiers,stackModifiers,type NumericModifier } from '../resolution/modifiers';
import { RuleRegistry } from '../core/ruleRegistry';
import { translateRule } from './foundryTranslation.mjs';
import {translateUntrainedProficiency} from './ownedGrantTranslation';
import {admissibleOwnedValue,linkedSlugs,ownerFormulaFacts,translateOwnedAdjustModifier,translateNativeModifierAdjustment,type NativeAdjustmentWindow} from './ownedValueFacts';
import type {NumericModifierAdjustment} from '../resolution/modifiers';
import catalog from '../../../data/compendium/runtime-feat-rules.json';
import contextualCatalog from '../../../data/compendium/runtime-contextual-feat-rules.json';
import checkCatalog from '../../../data/compendium/runtime-check-feat-rules.json';

import statisticCatalog from '../../../data/compendium/runtime-owned-statistic-rules.json';
import {isDniFeat} from '../../compendium/contentDni';
import {defaultOwnedRules,inspectOwnedFeat,initiativeOptions,contextualActionOptions,CONTEXTUAL_ACTIONS,contextualRankFacts,contextualRankSkills,translateVitalityDiceOverride,vitalityDiceSelector} from './ownedRuleAdmission';
import {translateEphemeralOffGuard,attackEphemeralScope,suppressEphemeralSource,type AttackEphemeralContext} from './ownedEphemeral';

const registry = new RuleRegistry();
export type RuntimeSelector='ac'|'initiative'|'land-speed'|SkillKey|'perception'|'attack'|'damage'|SaveKey;
export type FeatOwner={id:string;level?:number;side?:string;className?:string;playerSubclass?:string;playerSpecials?:readonly string[];masterCombatantId?:string;feats?:readonly (Pick<ImportedFeat,'id'|'name'|'level'|'actions'|'sourceBook'|'sourceLink'|'publishedFeatSourceId'> & Partial<Pick<ImportedFeat,'category'|'extra'>>)[]};
export interface SourceRecord {id:string;name:string;type:string;file:string;parentId:string|null;level?:number;publication:{title:string;license:string;remaster:boolean};system:{actionType:{value:string};rules:readonly Record<string,unknown>[]}}
export type FeatRuleCatalog={schemaVersion:number;upstream:string;revision:string;records:readonly SourceRecord[]};
import {sourceRecords} from './featSourceRecords';
export {sourceRecords} from './featSourceRecords';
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
 /** Combat statistics require an explicit compendium identity. */
 requireCompendiumId?:boolean;
 /** Explicit trusted check-window bindings by exact producer occurrence. */
 scopedRollOptions?:ReadonlyMap<string,{rawOption:string;activationOption:string}>;
 /** Explicit target of a transient attack-only condition contribution. */
 ephemeralTargetId?:string;
 /** Authoritative numeric domains from the native attack snapshot. */
 numericFacts?:ReadonlyMap<string,string>;
 facts?:RuleContext['facts'];
}
export interface RuntimeModifierCollection {modifiers:RuleModifier[];issues:RuleIssue[];options:readonly string[];adjustments:NumericModifierAdjustment[]}
const attackTargetSelectors=['strike-attack-roll','spell-attack-roll'] as const;
function ephemeralElement(raw:Record<string,unknown>,id:string,source:RuleElement['source'],binding:SelectorBinding):RuleElement|undefined{
 const translated=translateEphemeralOffGuard(raw,binding.options,binding.numericFacts);
 if('code' in translated)return;
 return {id,source,type:'EphemeralEffect',predicate:translated.predicate,data:{selector:'ac',condition:'off-guard'}};
}

export function collectFeatModifiers(owner:FeatOwner,binding:SelectorBinding,sourceCatalog:FeatRuleCatalog=catalog):RuntimeModifierCollection{
 const elements:RuleElement[]=[],issues:RuleIssue[]=[];
 const scoped=binding.scopedRollOptions;
 const optionMap=new Map(binding.options);
 const activatedSources=new Set<string>();
 for(const [occurrence,entry] of scoped??[]){
   if(!binding.requireCompendiumId||binding.ephemeralTargetId||!binding.ruleIds?.has(occurrence)||!entry.rawOption||!entry.activationOption||entry.activationOption.startsWith('owned-option:'))throw Error('Invalid scoped option binding');
   const derived='owned-option:'+entry.rawOption;
   if(optionMap.has(entry.rawOption)&&optionMap.get(entry.rawOption)!==derived)throw Error('Conflicting scoped option binding');
   optionMap.set(entry.rawOption,derived);
   if(binding.activeOptions.includes(entry.activationOption))activatedSources.add(occurrence.split('/rule:')[0]);
 }
 const issue=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 if(sourceCatalog.schemaVersion!==1||sourceCatalog.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(sourceCatalog.revision))throw Error('Unverified rule catalog');
 const uniqueSources=new Set<string>(),seenGrants=new Set<string>(),seenOccurrences=new Set<string>();
 const selected=binding.sourceSelectors?new Map(binding.sourceSelectors.map(s=>[s,binding.selector])):selectors;
 for(const feat of owner.feats??[]){
   const records=sourceRecords(feat,sourceCatalog,binding);
   // A merged catalog can repeat the same exact record; collapse by canonical
   // identity, not by acquisition slot or the visible feat label.
   const unique=[...new Map(records.map(r=>[r.id,r])).values()];
   if(!unique.length)continue;
   if(unique.length!==1){issue('ambiguous-source',feat.id,'Ambiguous exact feat source: '+feat.name);continue;}
   const r=unique[0];
   const appliesToBinding=(raw:Record<string,unknown>,index:number)=>{
     if(binding.ruleIds&&!binding.ruleIds.has(r.id+'/rule:'+index))return false;
     if(binding.ephemeralTargetId)return raw.key==='EphemeralEffect'&&Array.isArray(raw.selectors)&&
       raw.selectors.some(s=>attackTargetSelectors.some(a=>a===s));
     if(raw.key==='EphemeralEffect')return false;
     if(raw.key==='AdjustModifier'&&(binding.ephemeralTargetId||translateNativeModifierAdjustment(raw)))return false;
     // Check-only proficiency replacement has its own base-ownership guard.
     if(translateUntrainedProficiency(raw,20)!==undefined)return false;
     if(raw.key==='RollOption')return scoped?.has(r.id+'/rule:'+index)===true;
     const rawSelector=Array.isArray(raw.selector)?raw.selector:[raw.selector];
     return rawSelector.some(s=>typeof s==='string'&&selected.get(s)===binding.selector);
   };
   if(!r.system.rules.some(appliesToBinding))continue;
   if(uniqueSources.has(r.id)||(feat.id&&seenGrants.has(feat.id)))continue;
   uniqueSources.add(r.id);if(feat.id)seenGrants.add(feat.id);
   const active=activatedSources.has(r.id);
   const passive=r.system.actionType.value==='passive'&&(feat.actions===undefined||feat.actions==='passive');
   if(r.type!=='feat'||r.parentId||(!passive&&!active)){
     // A reviewed active source outside its exact window contributes nothing.
     if(!scoped||![...scoped.keys()].some(k=>k.startsWith(r.id+'/rule:')))issue('activation-unknown',r.id,'Not a standalone passive feat');
     continue;
   }
   if(active&&!passive&&(r.system.actionType.value==='reaction'?feat.actions!=='reaction':
      r.system.actionType.value==='action'?typeof feat.actions!=='number':true)){
     issue('activation-unknown',r.id,'Acquired action does not match pinned activation');continue;
   }
   if(r.level!==undefined&&owner.level!==undefined&&r.level>owner.level)continue;
   if(owner.level!==undefined&&feat.level>owner.level)continue;
   if(r.publication.license!=='ORC'&&r.publication.license!=='OGL'){issue('source-license',r.id,'Source is not open licensed');continue;}
   const source:RuleElement['source']={id:r.id,kind:'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',
     origin:'foundryvtt/pf2e@'+sourceCatalog.revision+':'+r.file};
   for(const [index,raw] of r.system.rules.entries()){
     if(!appliesToBinding(raw,index))continue;
     const occurrence=r.id+'/rule:'+index;
     if(seenOccurrences.has(occurrence))continue;
     seenOccurrences.add(occurrence);
     const id=JSON.stringify([owner.id,r.id,index]);
     if(raw.ignored===true)continue;
     if(binding.baseIncludesFeatModifiers){issue('base-already-modified',occurrence,'Imported statistic may already contain this feat modifier');continue;}
     if(binding.ephemeralTargetId){
       const element=ephemeralElement(raw,id,source,binding);
       if(element)elements.push(element);
       else issue('unsupported-ephemeral',occurrence,'Unsupported target-local ephemeral rule');
       continue;
     }
     if(raw.key==='RollOption'){
       const entry=scoped?.get(occurrence);
       if(!entry||entry.rawOption!==raw.option){issue('unsupported-roll-option',occurrence,'Mismatched scoped option');continue;}
       const translated=translateRule(r,raw,index,{scopedOptions:new Map([[entry.rawOption,'owned-option:'+entry.rawOption]])});
       if(translated.status!=='candidate'||!('option' in translated)||typeof translated.option!=='string'){
         issue('unsupported-roll-option',occurrence,'Unverified scoped option');continue;
       }
       elements.push({id,source,type:'RollOption',predicate:{option:entry.activationOption},
         data:{selector:binding.selector,option:translated.option}});
       continue;
     }
     if(raw.key==='AdjustModifier'){
       const t=translateOwnedAdjustModifier(raw,r.system.rules,optionMap,binding.numericFacts);
       if('code' in t){issue(t.code,occurrence,'Unsupported modifier adjustment');continue;}
       elements.push({id,source,type:'AdjustModifier',predicate:t.predicate,data:{selector:binding.selector,...t.data}});
       continue;
     }
     const linked=linkedSlugs(r.system.rules);
     const translated=translateRule(r,raw,index,{selectors:selected,options:optionMap,numericFacts:binding.numericFacts,authorizedSourceIds:activatedSources,...(binding.sourceSelectors?{selectedSelector:binding.selector}:{}),allowDisplayLabel:binding.allowDisplayLabel===true,
       allowFormulaValue:true,allowLinkedSlug:typeof raw.slug==='string'&&linked.has(raw.slug)});
     if(translated.status==='disabled')continue;
     if(translated.status!=='candidate'||!('modifier' in translated)||!translated.modifier){issue(translated.code??'unsupported',translated.id,'message' in translated?String(translated.message):'Unsupported rule');continue;}
     const m=translated.modifier as Omit<RuleModifier,'value'>&{value:unknown};
     if(!admissibleOwnedValue(m.value)||!isPredicate(m.predicate)){issue('invalid-modifier',m.id,'Invalid modifier candidate');continue;}
     elements.push({id,source,type:'FlatModifier',predicate:m.predicate,data:{selector:m.selector,type:m.type,value:m.value as number|string,...(m.slug?{slug:m.slug}:{})}});
   }
 }
 const context:RuleContext={actorId:owner.id,targetIds:binding.ephemeralTargetId?[binding.ephemeralTargetId]:[],
   actionId:'stat:'+binding.selector,source:{id:'stat:'+binding.selector,kind:'basic',name:'Statistic'},
   traits:{},options:binding.activeOptions,facts:{...ownerFormulaFacts(owner),...binding.facts},...(scoped?{roll:{id:'stat:'+binding.selector,kind:'other' as const,selector:binding.selector,subjectId:owner.id}}:{})};
 const collected=registry.collect(elements,context,[...new Set([...optionMap.values()].filter(o=>o.startsWith('owned-option:')))]);
 // A slug names this statistic's own candidates; adjustments never reach
 // native or foreign modifiers and apply in source order at one priority.
 const adjustments:NumericModifierAdjustment[]=collected.modifierAdjustments.flatMap(a=>collected.modifiers
   .filter(m=>m.slug===a.slug&&m.source.id===a.source.id).map(m=>({id:a.id+'>'+m.id,priority:0,target:{source:m.id},mode:a.mode,value:a.value,reason:a.source.name})));
 return {modifiers:[...collected.modifiers],issues:[...issues,...collected.issues],options:collected.options,adjustments};
}
export function resolveInheritedStatistic(owner:FeatOwner,binding:SelectorBinding,base:number,existing:readonly NumericModifier[]=[],sourceCatalog?:FeatRuleCatalog){
 if(!Number.isSafeInteger(base))throw Error('Invalid base statistic');
 const {modifiers,issues,adjustments}=collectFeatModifiers(owner,binding,sourceCatalog);
 const numeric=modifiers.map(m=>({source:m.id,type:m.type,value:m.value}));
 const stacked=stackModifiers([...existing,...numeric],adjustments);
 return {total:base+stacked.total,base,modifiers,issues,trace:stacked.trace};
}

/** Both compact catalogs use the same pinned archive and canonical IDs. */
export const combatFeatCatalog:FeatRuleCatalog={...checkCatalog,records:[
 ...checkCatalog.records,...statisticCatalog.records
]};
const reviewedOverrides=new Set([...catalog.records,...contextualCatalog.records,...checkCatalog.records,...statisticCatalog.records].map(r=>r.id));
export function defaultCombatOwnedRules(owner:FeatOwner){
 return {...defaultOwnedRules(owner,reviewedOverrides,combatFeatCatalog.revision),revision:combatFeatCatalog.revision};
}
/** Shared default-on admission feeds the existing statistic collector, not a
 * parallel executor. Explicit scoped/legacy override calls stay unchanged. */
export function collectDefaultCombatSources(owner:FeatOwner,ruleIds:ReadonlySet<string>,kind='FlatModifier'){
 const automatic=defaultOwnedRules(owner,reviewedOverrides,combatFeatCatalog.revision);
 return {catalog:{...combatFeatCatalog,records:[...combatFeatCatalog.records,...automatic.records]},
  ruleIds:new Set([...ruleIds,...automatic.records.flatMap(r=>r.system.rules.flatMap((rule,i)=>(rule.key===kind||kind==='FlatModifier'&&rule.key==='AdjustModifier')&&automatic.ruleIds.has(r.id+'/rule:'+i)?[r.id+'/rule:'+i]:[]))]),
  // Excluded roots are manual admission diagnostics, not failed native rolls.
  issues:[] as RuleIssue[],admissionIssues:automatic.issues};
}

// Adjust only a native candidate that actually exists. The statistic owner
// supplies its qualified window (including the published predicate facts).
export function ownedNativeModifierValue(owner:FeatOwner,window:NativeAdjustmentWindow,value:number):number{
 if(owner.side!=='pc'||owner.masterCombatantId||!Number.isSafeInteger(owner.level)||!Number.isSafeInteger(value))return value;
 const automatic=defaultCombatOwnedRules(owner);
 const elements:RuleElement[]=[];
 for(const r of automatic.records){
  if(isDniFeat(r.name,r.id))continue;
  for(const [i,raw] of r.system.rules.entries()){
   const t=translateNativeModifierAdjustment(raw);
   if(!t||t.window!==window||!automatic.ruleIds.has(r.id+'/rule:'+i))continue;
   elements.push({id:JSON.stringify([owner.id,r.id,i]),type:'AdjustModifier',
    source:{id:r.id,name:r.name,kind:'feat',edition:r.publication.remaster?'remaster':'legacy'},
    predicate:t.predicate,data:{selector:window,...t.data}});
  }
 }
 if(!elements.length)return value;
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],actionId:window,
  source:{id:window,name:'Native modifier',kind:'basic'},traits:{},facts:{},
  options:window==='bow-range-penalty'?['item:group:bow']:[],
  roll:{id:window,kind:'other',selector:window,subjectId:owner.id}});
 if(result.issues.length)return value;
 const adjustments=result.modifierAdjustments.map(a=>({id:a.id,priority:0,target:{source:window},mode:a.mode,value:a.value,reason:a.source.name}));
 const adjusted=adjustNumericModifiers([{source:window,type:'untyped',value}],adjustments).candidates[0]?.value??value;
 return window==='bow-range-penalty'?Math.min(0,adjusted):adjusted;
}

/** Shared vitality damage/healing formula assembly; only admitted whole
 * roots are evaluated. Distinct conflicting overrides fail closed rather
 * than silently applying arbitrary order or stacking an extra die. */
export function ownedVitalityDiceSize(owner:FeatOwner,spell:'heal'|'harm'){
 const automatic=defaultOwnedRules(owner,reviewedOverrides,combatFeatCatalog.revision);
 const elements:RuleElement[]=[];
 for(const r of automatic.records){
  const source:RuleElement['source']={id:r.id,kind:'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',
    origin:'foundryvtt/pf2e@'+combatFeatCatalog.revision+':'+r.file};
  for(const [i,raw] of r.system.rules.entries()){
   if(raw.key!=='DamageDice'||!automatic.ruleIds.has(r.id+'/rule:'+i))continue;
   const t=translateVitalityDiceOverride(raw);
   if('code' in t)continue; // same preflight; never translate an unsupported shape
   elements.push({id:JSON.stringify([owner.id,r.id,i]),source,type:'DamageDice',predicate:t.predicate,data:{selector:vitalityDiceSelector,overrideSides:t.sides}});
  }
 }
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],source:{id:'spell:'+spell,name:spell,kind:'spell'},
  actionId:'spell:'+spell,traits:{},facts:{},options:['item:slug:'+spell],roll:{id:'base:'+spell,kind:'other',selector:vitalityDiceSelector,subjectId:owner.id}});
 const sizes=new Set(result.diceSizeOverrides.map(o=>o.sides));
 const issues=[...result.issues];
 if(sizes.size>1)issues.push({code:'conflicting-dice-overrides',ruleId:'spell:'+spell,message:'Competing base die-size overrides'});
 return {sides:sizes.size===1?result.diceSizeOverrides[0].sides:undefined,issues,admissionIssues:automatic.issues,contributions:result.diceSizeOverrides};
}
/** Campaign reports consume the exact same owner and exception set. */
export function inspectCombatOwnedFeats(owner:FeatOwner,context:FeatOwner=owner){
 return (owner.feats??[]).map(feat=>inspectOwnedFeat(owner,feat,reviewedOverrides,combatFeatCatalog.revision,context));
}
export const newCombatFlatRuleIds:readonly string[]=statisticCatalog.records.flatMap(r=>
 r.system.rules.flatMap((rule,index)=>rule.key==='FlatModifier'?[r.id+'/rule:'+index]:[]));

/** Strike and incoming AC use only explicitly known context. The ordinary
 * sheet base can already contain unconditional bonuses, so this bounded
 * source catalog contains contextual clauses only. */
export function ownedCombatFlatModifiers(owner:FeatOwner,selector:'attack'|'ac',context:{raging?:boolean;snapshot?:NativeRollSnapshot;facts?:RuleContext['facts']}={}){
 const native=projectNativeRollOptions({...context.snapshot,actionSlug:selector==='attack'?'strike':undefined});
 const options=new Map(native.knownOptions.map(key=>[key,key]));
 const activeOptions=native.options;
 if(selector==='ac'&&context.raging!==undefined){options.set('self:effect:rage','self:effect:rage');if(context.raging)activeOptions.push('self:effect:rage');}
 if(selector==='attack')for(const action of ['strike','aid','escape']){const key='action:'+action;options.set(key,key);}
 const overrideIds=new Set([...newCombatFlatRuleIds,...reviewedCheckRules]);
 const automatic=selector==='ac'&&context.raging===undefined?{catalog:combatFeatCatalog,ruleIds:overrideIds,issues:[],admissionIssues:[]}:collectDefaultCombatSources(owner,overrideIds);
 const result=resolveInheritedStatistic(owner,{
   selector,baseIncludesFeatModifiers:false,sourceSelectors:selector==='ac'?['ac']:['attack','attack-roll','strike-attack-roll'],
   options,activeOptions,facts:{...context.facts,...native.facts},requireCompendiumId:true,allowDisplayLabel:true,
   ruleIds:automatic.ruleIds
 },0,[],automatic.catalog);
 return {candidates:result.trace.map(t=>t.modifier),issues:result.issues,admissionIssues:automatic.admissionIssues};
}

/** Off-guard is resolved from the attacker's owned effects against exactly
 * this target. Geometry supplies effective (including source-scoped) conditions. */
const reviewedEphemeralIds=new Set(statisticCatalog.records.flatMap(r=>r.system.rules.flatMap((rule,i)=>rule.key==='EphemeralEffect'?[r.id+'/rule:'+i]:[])));
export function ownedAttackTargetOffGuard(owner:FeatOwner,targetId:string,conditions:{has(name:string):boolean},ruleIds?:ReadonlySet<string>,context?:AttackEphemeralContext):boolean{
 const scope=attackEphemeralScope(owner.id,targetId,conditions,context);
 const automatic=ruleIds?undefined:collectDefaultCombatSources(owner,reviewedEphemeralIds,'EphemeralEffect');
 const result=collectFeatModifiers(owner,{selector:'ac',baseIncludesFeatModifiers:false,...scope,
   requireCompendiumId:true,ephemeralTargetId:targetId,ruleIds:ruleIds??automatic?.ruleIds},automatic?.catalog??statisticCatalog);
 return result.modifiers.some(m=>m.selector==='ac'&&m.type==='circumstance'&&m.value===-2&&!suppressEphemeralSource(m.source.id,context));
}
/** Initiative is rolled afresh from Perception or another skill, so its own
 * feat modifiers are not already included. All existing circumstance
 * candidates participate in the same stacking calculation. */
export type InitiativeStatistic='perception'|'stealth'|'deception'|'performance'|'survival'|'warfare-lore';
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
/** Legacy identity fallback stays confined to exception catalogs.
 * Exact default-on contributions stack once with existing native candidates. */
function resolveDefaultScopedStatistic(owner:FeatOwner,binding:SelectorBinding,base:number,existing:readonly NumericModifier[],legacy:FeatRuleCatalog){
 if(!Number.isSafeInteger(base))throw Error('Invalid base statistic');
 const old=collectFeatModifiers(owner,binding,legacy);
 const automatic=defaultOwnedRules(owner,reviewedOverrides,combatFeatCatalog.revision);
 const flatIds=new Set(automatic.records.flatMap(r=>r.system.rules.flatMap((rule,i)=>(rule.key==='FlatModifier'||rule.key==='AdjustModifier')&&automatic.ruleIds.has(r.id+'/rule:'+i)?[r.id+'/rule:'+i]:[])));
 const next=collectFeatModifiers(owner,{...binding,requireCompendiumId:true,allowDisplayLabel:true,ruleIds:flatIds},
   {...combatFeatCatalog,records:automatic.records});
 const modifiers=[...old.modifiers,...next.modifiers];
 const stacked=stackModifiers([...existing,...modifiers.map(m=>({source:m.id,type:m.type,value:m.value}))],[...old.adjustments,...next.adjustments]);
 return {total:base+stacked.total,base,modifiers,issues:[...old.issues,...next.issues],admissionIssues:automatic.issues,trace:stacked.trace};
}
export function resolveInitiativeModifier(owner:FeatOwner,base:number,existing:readonly NumericModifier[]=[],statistic?:InitiativeStatistic){
 // Both Foundry spellings describe the base statistic used for initiative.
 // Do not infer a complete option domain if the caller cannot establish it.
 const options=statistic?initiativeOptions():new Map<string,string>();
 // Ten Paces is a beneficial no-cost initiative candidate; drawing and
 // the first-action Step still require their separate trigger authority.
 const tenPaces=statistic&&ownsClassChoice(owner,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:qRLRrHf0kzaJ7xt0',action:{id:'actions:EeM0Czaep7G5ZSh5',cost:'free'}});
 return resolveDefaultScopedStatistic(owner,{selector:'initiative',baseIncludesFeatModifiers:false,options,activeOptions:statistic?['initiative:'+statistic]:[],sourceSelectors:['initiative']},base,[...existing,...mediumAwareness({...owner,side:owner.side??'pc'},statistic==='perception'),...(tenPaces?[{source:'actions:EeM0Czaep7G5ZSh5',type:'circumstance' as const,value:2}]:[])],initiativeCatalog);
}

export type ContextualFeatAction=typeof CONTEXTUAL_ACTIONS[number];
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
type RankedOwner=FeatOwner&{skillRanks?:Partial<Record<SkillKey,number>>;skills?:Partial<Record<SkillKey,number|{profRank:number}>>};
export function resolveContextualFeatCheck(owner:RankedOwner,action:ContextualFeatAction,selector:SkillKey|'attack',base:number,existing:readonly NumericModifier[]=[]){
 const options=contextualActionOptions(),facts:Record<string,number>={};
 for(const s of contextualRankSkills){const stat=owner.skills?.[s],rank=owner.skillRanks?.[s]??(typeof stat==='object'?stat.profRank:undefined);
  if(rank!==undefined&&[0,2,4,6,8].includes(rank))facts['skill.rank.'+s]=rank/2;
 }
 const stat=selector==='attack'?undefined:owner.skills?.[selector];
 const proficiency=selector==='attack'?undefined:owner.skillRanks?.[selector]??(typeof stat==='object'?stat.profRank:undefined);
 const native=projectNativeRollOptions({actionSlug:action,proficiency});
 for(const option of native.knownOptions)options.set(option,option);
 return resolveDefaultScopedStatistic(owner,{
   selector,baseIncludesFeatModifiers:false,options,activeOptions:native.options,numericFacts:contextualRankFacts(),facts:{...facts,...native.facts},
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
