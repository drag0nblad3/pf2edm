import type {Json,RuleIssue} from '../core/contracts';
import {degreeAdjustmentsFrom} from '../core/ruleValueHandlers';
import type {SkillKey} from '../../../types/pf2e';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import {translateRule,translatePredicate} from './foundryTranslation.mjs';
import {effectTraitScope,saveActorEffectOptions} from './effectTraitScope';
import {isDniFeat} from '../../compendium/contentDni';
import {translateOwnedDamageDefense} from './ownedDefenseTranslation';
import {translateOwnedGrant,translateUntrainedProficiency} from './ownedGrantTranslation';
import {admissibleOwnedValue,linkedSlugs,translateOwnedAdjustModifier,translateNativeModifierAdjustment} from './ownedValueFacts';
import {translateVitalityRule,translateBreathCapacityRule} from './ownedVitalityTranslation';
import type {FeatOwner,FeatRuleCatalog,SourceRecord} from './runtimeModifiers';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {translateEphemeralOffGuard,allEphemeralOptions,allEphemeralNumericFacts} from './ownedEphemeral';
import {grantFlagProducer,ownedIdentities,ownedRecord,ownerDependentRule,resolveOwnerDependentRules,type OwnedGrantEdge,type SavedChoiceOwner} from './ownedChoiceGrants';

export const SAVE_EFFECT_TRAITS=['emotion','fear','plant','poison','wood','air','electricity','inhaled','disease','fire','auditory','illusion','linguistic','sonic','visual','mental','water','darkness','shadow','trap','cold','olfactory','radiation'] as const;
const registry=new RuleRegistry();
const catalog=inventory as unknown as FeatRuleCatalog;
const records=new Map(catalog.records.map(r=>[r.id,r]));
const saveSelectors=['saving-throw','fortitude','reflex','will'];
const saveOptions=new Map([...effectTraitScope([],SAVE_EFFECT_TRAITS).options,...saveActorEffectOptions()]);
const attackOptions=new Map(['strike','aid','escape'].map(a=>['action:'+a,'action:'+a]));
const acOptions=new Map([['self:effect:rage','self:effect:rage']]);
export const OFF_GUARD_PROTECTION_OPTIONS=new Map(['stunned','unconscious','paralyzed'].map(name=>['self:condition:'+name,'self:condition:'+name]));
export const vitalityDiceSelector='spell-vitality-dice';
export const vitalityDiceOptions=()=>new Map<string,string>(['heal','harm'].map(s=>['item:slug:'+s,'item:slug:'+s]));
/** Both damage and healing selectors must be present: the native vitality
 * spell assembles one shared base formula before choosing recipient mode.
 * Other spell dice domains remain blocked until they have native consumers. */
export function translateVitalityDiceOverride(rule:Record<string,unknown>){
 const override=rule.override;
 const selectors=rule.selector;
 if(Object.keys(rule).some(k=>!['key','override','predicate','selector','ignored'].includes(k))||
    (rule.ignored!==undefined&&rule.ignored!==false)||
    !Array.isArray(selectors)||selectors.length!==2||!selectors.includes('spell-damage')||!selectors.includes('spell-healing')||
    !override||typeof override!=='object'||Array.isArray(override)||Object.keys(override).length!==1||
    !Object.hasOwn(override,'dieSize'))return {code:'unsupported-dice-override-shape'} as const;
 const die=(override as Record<string,unknown>).dieSize;
 if(typeof die!=='string'||!/^d(4|6|8|10|12)$/.test(die))return {code:'unsupported-dice-size'} as const;
 const options=vitalityDiceOptions();
 // A positive slug conjunct ensures there is no unseen non-vitality spell
 // domain to which this rule ought to apply.
 if(!Array.isArray(rule.predicate)||!rule.predicate.some(p=>typeof p==='string'&&options.has(p)))
  return {code:'unbound-dice-spell'} as const;
 const translated=translatePredicate(rule.predicate,options);
 if(translated.status!=='candidate'||!('predicate' in translated)||!isPredicate(translated.predicate))
  return {code:translated.code??'unmapped-dice-predicate'} as const;
 return {sides:Number(die.slice(1)),predicate:translated.predicate} as const;
}
export const CONTEXTUAL_ACTIONS=['climb','tumble-through','escape','aid','gather-information','decipher-writing','perform'] as const;
export const contextualActionOptions=()=>new Map<string,string>(CONTEXTUAL_ACTIONS.map(a=>['action:'+a,'action:'+a]));
export const contextualRankSkills:readonly SkillKey[]=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
export const contextualRankFacts=()=>new Map<string,string>(contextualRankSkills.map(s=>['skill:'+s+':rank','skill.rank.'+s]));
export const initiativeOptions=()=>new Map<string,string>(['perception','stealth','deception','performance','survival','warfare-lore'].flatMap<[string,string]>(s=>[
 [s,'initiative:'+s],['check:statistic:base:'+s,'initiative:'+s]
]));
const contextualSkillSelectors=['skill-check','athletics','acrobatics','diplomacy','arcana','occultism','religion','society','performance'];
// An explicit positive action conjunct confines the broad skill domain to
// a connected native roll consumer.
const scopedSkillPredicate=(p:unknown)=>Array.isArray(p)&&p.some(x=>typeof x==='string'&&contextualActionOptions().has(x));
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const book=(s:string)=>norm(s).replace(/^pathfinder /,'');
// A source with a published class-choice prerequisite needs that authority
// before its declarative rules can run. No rule values are duplicated here.
// Archetype feats whose only default-on rule would otherwise be admitted
// without their dedication. The dedication must be an owned, source-linked feat.
// Its skill prerequisite (expert = rank 4 here) is checked on the actual
// owner; an owner without rank facts fails closed.
const archetypeRootPrerequisites=[{id:'feats:B4nuabUvA1rk7Hej',name:'Multilingual Cipher',root:'feats:u6SDVWbzHnBBPNMo',skill:'society',rank:4},{id:'feats:soHLtpMM9h3AE7PD',name:'Voluminous Vials',root:'feats:CJMkxlxHiHZQYDCz',skill:'crafting',rank:4}] as const;
type RankFacts={skillRanks?:Partial<Record<string,number>>;skills?:Partial<Record<string,number|{profRank?:number}>>};
function ownsArchetypeRoot(owner:FeatOwner,g:typeof archetypeRootPrerequisites[number]){
 const facts=owner as FeatOwner&RankFacts,stat=facts.skills?.[g.skill];
 const rank=facts.skillRanks?.[g.skill]??(typeof stat==='object'?stat.profRank:undefined);
 return typeof rank==='number'&&rank>=g.rank&&
  (owner.feats??[]).some(f=>(f.sourceLink?.documentId??f.publishedFeatSourceId)===g.root&&(f.category==='Archetype'||f.category==='Feature'));
}
const classChoicePrerequisites=[{id:'feats:EOmTf95t03y4IGdp',name:'Draconic Arrogance',className:'barbarian',level:1,choice:/dragon instinct/i}] as const;
function classChoiceFeatEligible(owner:FeatOwner,feat:NonNullable<FeatOwner['feats']>[number],g:typeof classChoicePrerequisites[number]){
 return owner.side==='pc'&&!owner.masterCombatantId&&norm(owner.className??'')===g.className&&
  typeof owner.level==='number'&&owner.level>=g.level&&feat.category==='Class'&&feat.level>=g.level&&feat.level<=owner.level&&
  norm(feat.name)===norm(g.name)&&g.choice.test([owner.playerSubclass,...(owner.playerSpecials??[])].join(' '))&&!isDniFeat(g.name,g.id);
}
/** Stage-one legacy acquisitions: normalize only an unambiguous reviewed
 * class choice, never a conflicting explicit ID or stale source link. */
export function canonicalizeReviewedClassFeatOwner(owner:FeatOwner):FeatOwner{
 if(!owner.feats)return owner;
 const feats=owner.feats.map(f=>{
  if(f.publishedFeatSourceId||f.sourceLink||f.id?.startsWith('feats:'))return f;
  const g=classChoicePrerequisites.find(g=>classChoiceFeatEligible(owner,f,g));
  return g?{...f,publishedFeatSourceId:g.id}:f;
 });
 return {...owner,feats};
}

export type ActorValueBinding={selector:'off-guard-protection-level'|'flanking-gang-up'|'versatile-vials-max';mode:'override'|'add'|'upgrade';valueFrom?:'actor-level';value?:number|string};
/** Foundry actor paths with a connected native consumer. This is a table
 * of consumers, not of items: every owned source whose ActiveEffectLike
 * rules match a row runs by default. Unlisted paths stay off (manual). */
const ACTOR_VALUE_BINDINGS:readonly {path:string;mode:string;value:unknown;predicate:boolean;data:ActorValueBinding}[]=[
 {path:'system.attributes.flanking.offGuardable',mode:'override',value:'@actor.level',predicate:true,
  data:{selector:'off-guard-protection-level',mode:'override',valueFrom:'actor-level'}},
 {path:'system.attributes.flanking.canGangUp',mode:'add',value:true,predicate:false,
  data:{selector:'flanking-gang-up',mode:'add',value:1}},
 // Pack Tactics and Squad Tactics: two allies in reach, wherever they stand.
 {path:'system.attributes.flanking.canGangUp',mode:'add',value:2,predicate:false,
  data:{selector:'flanking-gang-up',mode:'add',value:2}},
 {path:'system.resources.versatileVials.max',mode:'upgrade',value:'4 + @item.timesTaken',predicate:false,
  data:{selector:'versatile-vials-max',mode:'upgrade',value:'4 + @item.timesTaken'}},
];
/** Translate exact Foundry path into a semantic native selector, never evaluate it. */
export function translateDefaultActorValue(rule:Record<string,unknown>,options:ReadonlyMap<string,string>){
 const binding=ACTOR_VALUE_BINDINGS.find(b=>b.path===rule.path&&b.mode===rule.mode&&b.value===rule.value);
 if(!binding||Object.keys(rule).some(k=>!['key','mode','path','predicate','value','ignored'].includes(k))||
    (!binding.predicate&&rule.predicate!==undefined)||
    (rule.ignored!==undefined&&rule.ignored!==false))return {code:'unbound-actor-value'} as const;
 const translated=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],new Map(options));
 if(translated.status!=='candidate'||!('predicate' in translated)||!isPredicate(translated.predicate))
   return {code:translated.code??'unmapped-actor-value-predicate'} as const;
 return {predicate:translated.predicate,data:binding.data} as const;
}
/** The native save degree consumer matches the original outcome and does not
 * cascade upgrades. Only conditional, one-step improvements have a complete
 * binding here; unconditional progression remains with its existing owner. */
export function translateDefaultSaveDegree(rule:Record<string,unknown>,options:ReadonlyMap<string,string>){
 const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 if(!selectors.length||new Set(selectors).size!==selectors.length||selectors.some(s=>typeof s!=='string'||!saveSelectors.includes(s))||
    Object.keys(rule).some(k=>!['key','selector','adjustment','predicate','type','ignored'].includes(k))||
    (rule.type!==undefined&&rule.type!=='save'&&rule.type!=='saves')||
    (rule.ignored!==undefined&&rule.ignored!==false))return {code:'unsupported-degree-shape'} as const;
 const adjustment=rule.adjustment;
 if(!adjustment||typeof adjustment!=='object'||Array.isArray(adjustment)||!Object.keys(adjustment).length)
  return {code:'unsupported-degree-adjustment'} as const;
 // Every Foundry degree change (shifts and fixed results) shares the
 // registry's degree vocabulary; the native save settles the first match.
 if(!degreeAdjustmentsFrom({id:'preflight',type:'AdjustDegreeOfSuccess',source:{id:'preflight',kind:'feat',name:'preflight'},data:{}},adjustment as Json))
  return {code:'unsupported-degree-adjustment'} as const;
 if(!Array.isArray(rule.predicate)||!rule.predicate.length)return {code:'unbound-degree-progression'} as const;
 const translated=translatePredicate(rule.predicate,new Map(options));
 if(translated.status!=='candidate'||!('predicate' in translated)||!isPredicate(translated.predicate))
  return {code:translated.code??'unmapped-degree-predicate'} as const;
 return {adjustment:adjustment as Json,predicate:translated.predicate} as const;
}

/** One selector route table for every owned statistic element kind. */
function statisticRoute(selector:string,predicate:unknown){
 return saveSelectors.includes(selector)?{selector:'save',options:saveOptions}:
   selector==='strike-attack-roll'?{selector:'attack',options:attackOptions}:
   selector==='ac'?{selector:'ac',options:acOptions}:
   selector==='initiative'?{selector:'initiative',options:initiativeOptions()}:
   contextualSkillSelectors.includes(selector)&&scopedSkillPredicate(predicate)?{selector:'skill-check',options:contextualActionOptions(),numericFacts:contextualRankFacts()}:undefined;
}
/** Whole-root preflight. A registered handler alone does not establish
 * selector, predicate, acquisition or base-stat ownership. All occurrences
 * must have a complete currently native consumer before any is enabled.
 * Typed initiative and action-scoped skill modifiers join conditional
 * combat modifiers and save degree checks.
 * Other registered keys still need their complete source translators/consumers. */
export function defaultOwnedSourceIssues(source:SourceRecord):RuleIssue[]{
 const {issues,deferred}=sourceDisposition(source);
 return [...issues,...deferred.map(index=>({code:'owner-selection-required',ruleId:source.id+'/rule:'+index,message:'Resolved only against a saved owner'}))];
}
/** Static blockers plus the owner-dependent occurrences (choices, selected
 * and flagged grants, grant-flag producers) resolved per saved owner. */
function sourceDisposition(source:SourceRecord):{issues:RuleIssue[];deferred:number[]}{
 const issues:RuleIssue[]=[],deferred:number[]=[];
 const fail=(code:string,index:number,message:string)=>issues.push({code,ruleId:source.id+'/rule:'+index,message});
 if(source.type!=='feat'||source.parentId!==null||source.system.actionType.value!=='passive'||!['ORC','OGL'].includes(source.publication?.license)){
  fail('owned-source-lifecycle',-1,'Only open licensed standalone passive feat/feature lifecycle is connected');return {issues,deferred};
 }
 if(!source.system.rules.some(rule=>rule.ignored!==true)){fail('owned-source-empty',-1,'No declarative rule elements');return {issues,deferred};}
 for(const [index,rule] of source.system.rules.entries()){
  if(rule.ignored===true)continue;
  const kind=typeof rule.key==='string'?rule.key:'unknown';
  // A statically bound pinned grant stays static; other grant shapes resolve per owner.
  if(ownerDependentRule(rule)&&!(kind==='GrantItem'&&!('code' in translateOwnedGrant(source,rule)))){deferred.push(index);continue;}
  if(!registry.hasElementHandler(kind)){fail('unsupported-element',index,'No production handler for '+kind);continue;}
  if(translateVitalityRule(rule,20)||translateBreathCapacityRule(rule,5)!==undefined)continue;
  if(kind==='ActiveEffectLike'){
   const translated=translateDefaultActorValue(rule,OFF_GUARD_PROTECTION_OPTIONS);
   if('code' in translated)fail(translated.code??'unbound-actor-value',index,'No complete actor-value consumer for '+String(rule.path));
   continue;
  }
  if(kind==='AdjustDegreeOfSuccess'){
   const translated=translateDefaultSaveDegree(rule,saveOptions);
   if('code' in translated)fail(translated.code??'unsupported-degree',index,'Unbound save degree adjustment');
   continue;
  }
  if(kind==='EphemeralEffect'){
   const translated=translateEphemeralOffGuard(rule,allEphemeralOptions(),allEphemeralNumericFacts());
   if('code' in translated)fail(translated.code??'unsupported-ephemeral',index,'Unbound target-local ephemeral effect');
   continue;
  }
  if(kind==='DamageDice'){
   const translated=translateVitalityDiceOverride(rule);
   if('code' in translated)fail(translated.code??'unsupported-dice-override',index,'Unbound base die-size override');
   continue;
  }
  if(kind==='Resistance'||kind==='Weakness'||kind==='Immunity'){
   const translated=translateOwnedDamageDefense(rule,20);
   if('code' in translated)fail(translated.code??'unsupported-defense',index,'Unbound damage defense');
   continue;
  }
  if(kind==='GrantItem'){
   const translated=translateOwnedGrant(source,rule);
   if('code' in translated)fail(translated.code??'unsupported-grant',index,'Unbound passive acquisition edge');
   continue;
  }
  if(kind==='AdjustModifier'){
   if(translateNativeModifierAdjustment(rule))continue;
   const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
   if(!selectors.length||selectors.some(s=>typeof s!=='string')){fail('unsupported-selector',index,'Invalid selector');continue;}
   for(const selector of selectors as string[]){
    const route=statisticRoute(selector,rule.predicate);
    if(!route){fail('unbound-selector',index,'No complete consumer for '+selector);continue;}
    const t=translateOwnedAdjustModifier(rule,source.system.rules,route.options,'numericFacts' in route?route.numericFacts:undefined);
    if('code' in t)fail(t.code,index,'Unbound modifier adjustment');
   }
   continue;
  }
  if(kind!=='FlatModifier'){fail('unbound-element-consumer',index,'No complete default-on source consumer for '+kind);continue;}
  if(translateUntrainedProficiency(rule,20)!==undefined)continue;
  // Unconditional bonuses may already be included in authored/imported
  // sheet bases. Do not blindly add them a second time.
  const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
  const initiativeOnly=selectors.length===1&&selectors[0]==='initiative';
  if((!initiativeOnly&&(!Array.isArray(rule.predicate)||!rule.predicate.length))||!['circumstance','status','item'].includes(String(rule.type))){
   fail('unbound-base-statistic',index,'Conditional typed modifier required except for separate initiative rolls');continue;
  }
  if(!selectors.length||selectors.some(s=>typeof s!=='string')){fail('unsupported-selector',index,'Invalid selector');continue;}
  for(const selector of selectors as string[]){
   const route=statisticRoute(selector,rule.predicate);
   if(!route){fail('unbound-selector',index,'No complete consumer for '+selector);continue;}
   const translated=translateRule(source,rule,index,{selectors:new Map([[selector,route.selector]]),selectedSelector:route.selector,options:route.options,numericFacts:'numericFacts' in route?route.numericFacts:undefined,allowDisplayLabel:true,
     allowFormulaValue:true,allowLinkedSlug:typeof rule.slug==='string'&&linkedSlugs(source.system.rules).has(rule.slug)});
   if(translated.status!=='candidate'||!('modifier' in translated)||!translated.modifier||!admissibleOwnedValue(translated.modifier.value)||!isPredicate(translated.modifier.predicate)){
    fail(translated.code??'unsupported-modifier',index,'message' in translated?String(translated.message):'Unsupported modifier');
   }
  }
 }
 return {issues,deferred};
}
/** Implicit class projection currently owns only the protection domain. */
export function isNativeProtectionRoot(id:string):boolean{
 const rules=records.get(id)?.system.rules.filter(r=>r.ignored!==true);
 return !!rules?.length&&rules.every(r=>{
  if(r.key!=='ActiveEffectLike')return false;
  const t=translateDefaultActorValue(r,OFF_GUARD_PROTECTION_OPTIONS);
  return !('code' in t)&&t.data.selector==='off-guard-protection-level';
 });
}
const dispositions=new Map<string,ReturnType<typeof sourceDisposition>>();
const staticDisposition=(record:SourceRecord)=>{
 if(!dispositions.has(record.id))dispositions.set(record.id,sourceDisposition(record));
 return dispositions.get(record.id)!;
};
export function defaultOwnedRuleDisposition(id:string):readonly RuleIssue[]|undefined{
 const record=records.get(id);if(!record)return undefined;
 const d=staticDisposition(record);
 return d.deferred.length?defaultOwnedSourceIssues(record):d.issues;
}

/** Owner-aware acquisition closure. Grant flags come from every source the
 * saved owner reaches; a grant edge is bound when its target is an exact
 * identity already on the sheet (counted on its own) or is itself admitted
 * whole. A rule-less target that is not on the sheet stays blocked. */
export function ownedAcquisition(context:SavedChoiceOwner){
 const identities=ownedIdentities(context);
 const flags=new Map<string,Readonly<Record<string,string>>>();
 const reached=new Set<string>();
 const resolve=(r:SourceRecord)=>resolveOwnerDependentRules(context,r,flags);
 // Fixed point over flags: a producer can be reached only through a choice.
 for(let pass=0,grew=true;grew&&pass<16;pass++){
  grew=false;
  const ids=[...new Set([...identities,...reached])];
  for(const id of ids){
   const r=ownedRecord(id);if(!r)continue;
   if(!reached.has(id)){reached.add(id);grew=true;}
   for(const rule of r.system.rules)if(rule.ignored!==true){const f=grantFlagProducer(rule);if(f&&!flags.has(f.scope)){flags.set(f.scope,f.flags);grew=true;}}
   for(const e of resolve(r).edges)if(!reached.has(e.targetId)&&ownedRecord(e.targetId)){reached.add(e.targetId);grew=true;}
  }
 }
 const memo=new Map<string,{issues:RuleIssue[];edges:OwnedGrantEdge[];actions:string[]}>();
 const admit=(id:string,stack:readonly string[]):{issues:RuleIssue[];edges:OwnedGrantEdge[];actions:string[]}=>{
  if(memo.has(id))return memo.get(id)!;
  const record=ownedRecord(id);
  if(!record)return {issues:[{code:'no-rule-inventory',ruleId:id,message:'No owned rule record'}],edges:[],actions:[]};
  const d=staticDisposition(record),out={issues:[...d.issues],edges:[] as OwnedGrantEdge[],actions:[] as string[]};
  if(d.deferred.length){
   const owner=resolve(record);
   out.issues.push(...owner.issues);
   // Every resolved edge is an ordinary registry GrantItem in acquisition scope.
   const grants=registry.collect(owner.edges.map(e=>({id:JSON.stringify([context.id,id,e.index]),type:'GrantItem',
    source:{id,kind:'feat' as const,name:record.name,edition:record.publication.remaster?'remaster' as const:'legacy' as const,origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file},data:{targetId:e.targetId}})),
    {actorId:context.id,targetIds:[],actionId:'owned:acquisition',source:{id:'owned:acquisition',kind:'basic',name:'Owned acquisition'},traits:{},facts:{},options:[]});
   out.issues.push(...grants.issues);
   for(const edge of owner.edges.filter(e=>grants.itemGrants.some(g=>g.targetId===e.targetId))){
    const rid=id+'/rule:'+edge.index,target=ownedRecord(edge.targetId);
    if(stack.includes(edge.targetId)){out.issues.push({code:'grant-cycle',ruleId:rid,message:'Cyclic grant'});continue;}
    if(target&&typeof context.level==='number'&&(target.level??0)>context.level){out.issues.push({code:'owned-source-level',ruleId:rid,message:'Granted source level exceeds owner level'});continue;}
    if(identities.has(edge.targetId)){out.edges.push(edge);continue;}
    if(!target&&edge.targetId.startsWith('actions:')){out.issues.push({code:'grant-action-probe-required',ruleId:rid,message:'Granted action needs an execution probe'});out.actions.push(edge.targetId);continue;}
    if(!target){out.issues.push({code:'grant-target-unencoded',ruleId:rid,message:'Granted source has no rule elements and no sheet identity'});continue;}
    const child=admit(edge.targetId,[...stack,id]);
    if(child.issues.length)out.issues.push({code:'grant-target-blocked',ruleId:rid,message:'Granted '+target.name+': '+[...new Set(child.issues.map(i=>i.code))].join(', ')});
    else out.edges.push(edge);
   }
  }
  memo.set(id,out);
  return out;
 };
 return {identities,admit:(id:string)=>admit(id,[])};
}

/** A root whose every rule is acquisition (choices, grants, grant flags),
 * down to targets that are on the sheet or are themselves pure acquisition.
 * The acquisition graph is then its complete native consumer. */
export function isNativeAcquisitionRoot(id:string,context:SavedChoiceOwner):boolean{
 const acquisition=ownedAcquisition(context);
 const pure=(rid:string,stack:readonly string[]):boolean=>{
  const r=ownedRecord(rid);
  const rules=r?.system.rules.filter(x=>x.ignored!==true)??[];
  if(!r||!rules.length||stack.includes(rid)||!rules.every(ownerDependentRule))return false;
  const a=acquisition.admit(rid);
  return !a.issues.length&&a.edges.every(e=>acquisition.identities.has(e.targetId)||pure(e.targetId,[...stack,rid]));
 };
 return pure(id,[]);
}
type VerifiedOwned={id:string;record:SourceRecord}|{id:string;code:string;message:string};
export const ownedInventoryRevision:string=catalog.revision;
/** The pinned rule record behind one acquired feat or feature, after its
 * identity, level, class choice and archetype facts agree. Undefined when
 * the feat names no source that carries rules. */
export function verifiedOwnedRecord(owner:FeatOwner,feat:NonNullable<FeatOwner['feats']>[number]):VerifiedOwned|undefined{
 const id=feat.sourceLink?.documentId??feat.publishedFeatSourceId??(typeof feat.id==='string'&&feat.id.startsWith('feats:')?feat.id:undefined);
 const record=id?records.get(id):undefined;
 if(!id||!record)return undefined;
 const invalid=(code:string,message:string)=>({id,code,message});
 if(feat.sourceLink&&(feat.sourceLink.revision!==catalog.revision||feat.publishedFeatSourceId&&feat.publishedFeatSourceId!==id))
  return invalid('owned-source-revision','Pinned source link revision or ID disagrees');
 if(typeof feat.name!=='string'||norm(feat.name)!==norm(record.name)||feat.sourceBook&&(typeof feat.sourceBook!=='string'||book(feat.sourceBook)!==book(record.publication?.title??'')))
  return invalid('owned-source-identity','Acquisition name or publication disagrees with pinned source');
 if(owner.level!==undefined&&(feat.level>owner.level||(record.level??0)>owner.level))
  return invalid('owned-source-level','Acquisition or published feature level exceeds current owner level');
 const classChoice=classChoicePrerequisites.find(g=>g.id===id);
 if(classChoice&&!classChoiceFeatEligible(owner,feat,classChoice))
  return invalid('owned-source-prerequisite','Required class choice or feat acquisition is not present');
 const archetypeRoot=archetypeRootPrerequisites.find(g=>g.id===id);
 if(archetypeRoot&&!ownsArchetypeRoot(owner,archetypeRoot))
  return invalid('owned-source-prerequisite','Required archetype dedication or skill rank is not present');
 return {id,record};
}
/** Existing reviewed catalogs are transitional overrides, never required
 * for admission of a new source. Exact duplicate grants collapse by ID.
 * No name-only acquisition or partial-source activation. */
export function defaultOwnedRules(owner:FeatOwner,overrides:ReadonlySet<string>,revision:string,context:FeatOwner=owner){
 if(revision!==catalog.revision)throw Error('Owned rule archive revision mismatch');
 let acquisition:ReturnType<typeof ownedAcquisition>|undefined;
 const granted:string[]=[];
 const admitted:SourceRecord[]=[],issues:RuleIssue[]=[],seen=new Set<string>();
 const ruleIds=new Set<string>();
 for(const feat of owner.feats??[]){
  const found=verifiedOwnedRecord(owner,feat);
  if(!found||seen.has(found.id)||overrides.has(found.id))continue;
  const id=found.id;
  if('code' in found){issues.push({code:found.code,ruleId:id,message:found.message});continue;}
  const record=found.record;
  const invalid=(code:string,message:string)=>issues.push({code,ruleId:id,message});
  if(feat.actions!==undefined&&feat.actions!=='passive'){
   invalid('owned-source-activation','Owned action requires an activation consumer');continue;
  }
  seen.add(id);
  let blockers:readonly RuleIssue[];
  if(staticDisposition(record).deferred.length){
   acquisition??=ownedAcquisition(context);
   const a=acquisition.admit(id);blockers=a.issues;
   if(!blockers.length)granted.push(...a.edges.filter(e=>!acquisition!.identities.has(e.targetId)).map(e=>e.targetId));
  }else blockers=staticDisposition(record).issues;
  if(blockers.length){issues.push(...blockers);continue;}
  admitted.push(record);
  for(const [i,rule] of record.system.rules.entries())if(rule.ignored!==true)ruleIds.add(id+'/rule:'+i);
 }
 // Admitted grants make their (whole, admitted) targets owned sources too.
 for(let i=0;i<granted.length;i++){
  const id=granted[i];if(seen.has(id)||overrides.has(id))continue;
  seen.add(id);const record=ownedRecord(id);if(!record)continue;
  admitted.push(record);
  for(const [j,rule] of record.system.rules.entries())if(rule.ignored!==true)ruleIds.add(id+'/rule:'+j);
  if(staticDisposition(record).deferred.length)granted.push(...acquisition!.admit(id).edges.filter(e=>!acquisition!.identities.has(e.targetId)).map(e=>e.targetId));
 }
 return {records:admitted,ruleIds,issues};
}

/** Read-only diagnostics from the same admission decision used at runtime.
 * No name matching, no alternative eligibility policy. */
export function inspectOwnedFeat(owner:FeatOwner,feat:NonNullable<FeatOwner['feats']>[number],overrides:ReadonlySet<string>,revision:string,context:FeatOwner=owner){
 const id=feat.sourceLink?.documentId??feat.publishedFeatSourceId??(typeof feat.id==='string'&&feat.id.startsWith('feats:')?feat.id:undefined);
 if(!id)return {status:'missing-identity',blockers:[]};
 const record=records.get(id);
 if(!record)return {status:'no-rule-inventory',sourceId:id,blockers:[]};
 const ruleKeys=[...new Set(record.system.rules.filter(rule=>rule.ignored!==true).map(rule=>String(rule.key??'unknown')))];
 if(overrides.has(id))return {status:'transitional-override',sourceId:id,blockers:[],ruleKeys};
 const result=defaultOwnedRules({...owner,feats:[feat]},overrides,revision,context);
 const blockers=result.issues.map(issue=>{
  const index=Number(issue.ruleId?.split('/rule:')[1]);
  return {code:issue.code,key:Number.isSafeInteger(index)&&index>=0?String(record.system.rules[index]?.key??'unknown'):'source',occurrence:issue.ruleId,message:issue.message};
 });
 return {status:result.records.length?'admitted':'blocked',sourceId:id,blockers,ruleKeys};
}
/** Owns this class or archetype feat; `categories` widens it for skill and general feats. */
export const ownsPublishedFeat=(a:Pick<import('../../../types/pf2e').Combatant,'side'|'masterCombatantId'|'feats'|'level'>&Parameters<typeof verifiedOwnedRecord>[0],id:string,categories:readonly string[]=['Class','Archetype'])=>a.side==='pc'&&!a.masterCombatantId&&!!a.feats?.some(f=>{
 const found=verifiedOwnedRecord(a,f);
 // The inventory lists only feats with rules of their own; the others are known by their published id.
 return (found?!('code' in found)&&found.id===id:f.publishedFeatSourceId===id&&f.level<=a.level)&&categories.includes(f.category);
});
