import {ownsSeaSwarmer} from '../../ancestryCombatPassives';
import {isDniFeat} from '../../compendium/contentDni';
import {ownedArchetypeGrant} from './archetypeGrants';
import type {Combatant,ImportedFeat,CharacterSheet} from '../../../types/pf2e';
import type {RuleElement,RuleContext} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {implicitClassFeatureEdges,passiveClassEdgeFeat} from '../../compendium/classFeatureIdentity';
import {collectDefaultCombatSources,inspectCombatOwnedFeats,defaultCombatOwnedRules} from './runtimeModifiers';
import {translateDefaultActorValue,OFF_GUARD_PROTECTION_OPTIONS,isNativeProtectionRoot,isNativeAcquisitionRoot,ownedAcquisition,verifiedOwnedRecord,type ActorValueBinding} from './ownedRuleAdmission';
const registry=new RuleRegistry();
type ProgressionOwner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[]};

/** Only implicit roots fully handled by this native projection may execute.
 * A root needing another consumer cannot run partially merely because it
 * appears on a class progression edge. Census uses this same decision. */
export function inspectImplicitClassFeatures(owner:ProgressionOwner){
 const edges=implicitClassFeatureEdges(owner);
 // Choices and grant flags resolve against the whole saved sheet plus every
 // mandatory progression edge, not against the one inspected edge.
 const context={...owner,feats:[...(owner.feats??[]),...edges.flatMap(e=>{const f=passiveClassEdgeFeat(e);return f?[f]:[];})]};
 const acquisition=ownedAcquisition(context);
 return edges.map(edge=>{
  const feat=passiveClassEdgeFeat(edge);
  // Actions the edge grants; credited only by an execution probe (census).
  const grantedActions=feat?acquisition.admit(edge.id).actions:[];
  const inspection=feat?inspectCombatOwnedFeats({...owner,feats:[feat]},context)[0]:undefined;
  const admitted=inspection?.status==='admitted'&&(isNativeProtectionRoot(edge.id)||isNativeAcquisitionRoot(edge.id,context));
  const admission=inspection&&inspection.status!=='admitted'?inspection:
   admitted?inspection!:{status:'implicit-unbound',sourceId:edge.id,blockers:[{key:'source',code:'implicit-class-feature-native-binding-required'}],ruleKeys:inspection?.ruleKeys};
  return {edge,feat:admitted?feat:undefined,admission,grantedActions};
 });
}

/** Source-owned, read-only actor projections through the core registry.
 * Mandatory class progression edges supply identity when the sheet
 * exposes a derived class feature only implicitly. Explicit feats still
 * require a pinned owned ID. */
function ownedActorValues(owner:Combatant,selector:ActorValueBinding['selector'],options:readonly string[]){
 const acquired=[...(owner.feats??[]),...inspectImplicitClassFeatures(owner).flatMap(row=>row.feat?[row.feat]:[])];
 const automatic=collectDefaultCombatSources({...owner,feats:acquired},new Set(),'ActiveEffectLike');
 const elements:RuleElement[]=[];
 for(const source of automatic.catalog.records)for(const [i,rule] of source.system.rules.entries()){
  const occurrence=source.id+'/rule:'+i;
  if(!automatic.ruleIds.has(occurrence)||rule.key!=='ActiveEffectLike')continue;
  const translated=translateDefaultActorValue(rule,OFF_GUARD_PROTECTION_OPTIONS);
  if('code' in translated||translated.data.selector!==selector)continue;
  elements.push({id:JSON.stringify([owner.id,occurrence]),type:'ActiveEffectLike',
   source:{id:source.id,name:source.name,kind:'feat',edition:source.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+automatic.catalog.revision+':'+source.file},
   predicate:translated.predicate,data:translated.data});
 }
 const context:RuleContext={actorId:owner.id,targetIds:[],actionId:'actor-value:'+selector,source:{id:'actor-value:'+selector,kind:'basic',name:'Actor value'},traits:{},facts:{'actor-level':owner.level},
  options:[...options],roll:{id:'actor-value:'+selector,kind:'other',selector,subjectId:owner.id}};
 const result=registry.collect(elements,context);
 return {values:result.actorValues.map(v=>v.value),issues:result.issues,admissionIssues:automatic.admissionIssues};
}
const validOwner=(owner:Combatant)=>owner.side==='pc'&&Number.isSafeInteger(owner.level)&&owner.level>=0&&owner.level<=30;

export function ownedOffGuardProtectionLevel(owner:Combatant,conditions:ReadonlySet<string>){
 if(!validOwner(owner))return {level:undefined,issues:[],admissionIssues:[]};
 const {values,issues,admissionIssues}=ownedActorValues(owner,'off-guard-protection-level',
  [...OFF_GUARD_PROTECTION_OPTIONS.keys()].filter(k=>conditions.has(k.slice('self:condition:'.length))));
 // Every admitted value currently resolves to the same authoritative
 // owner level; taking the maximum is idempotent for duplicate grants.
 return {level:values.length?Math.max(...values):undefined,issues,admissionIssues};
}

/** Gang Up (Foundry `flanking.canGangUp` true): any ally threatening the
 * target is a flanking partner. Owned source only, never a name match. */
export function ownedGangUp(owner:Combatant):boolean{
 return validOwner(owner)&&ownedActorValues(owner,'flanking-gang-up',[]).values.includes(1);
}

/** With a value of 2, two allies must threaten the target, and only the owner benefits. */
export function ownedPackTactics(owner:Combatant):boolean{
 return ownsSeaSwarmer(owner)||validOwner(owner)&&ownedActorValues(owner,'flanking-gang-up',[]).values.includes(2);
}

// A repeated feat is counted by distinct acquisition slots, not by the
// number of copies of a saved record. The pinned resource rule has repeat
// thresholds at 6/12/18; no extra vials come from merely levelling up.
export function ownedArchetypeVialMaximum(owner:Pick<CharacterSheet,'className'>&Partial<Pick<CharacterSheet,'id'|'level'|'feats'|'skills'>>,base:number):number{
 if(base<=0||!owner.level||owner.className.toLowerCase()==='alchemist'||(owner.skills?.crafting?.profRank??0)<4)return base;
 const actor={...owner,id:owner.id??'daily-preparation',side:'pc' as const};
 const root=ownedArchetypeGrant(actor,'alchemist')?.feat;
 if(!root)return base;
 const automatic=defaultCombatOwnedRules(actor);
 const values:number[]=[];
 for(const source of automatic.records){
  if(isDniFeat(source.name,source.id))continue;
  for(const [i,rule] of source.system.rules.entries()){
   const t=translateDefaultActorValue(rule,OFF_GUARD_PROTECTION_OPTIONS);
   if(rule.key!=='ActiveEffectLike'||'code' in t||t.data.selector!=='versatile-vials-max'||!automatic.ruleIds.has(source.id+'/rule:'+i))continue;
   const rows=(owner.feats??[]).filter(f=>f.category==='Archetype'&&!!f.slot&&f.slot!==root.slot&&f.level>root.level&&f.level>=6&&f.level<=owner.level!&&
     (()=>{const found=verifiedOwnedRecord(actor,f);return found&&!('code' in found)&&found.id===source.id;})());
   const acquisitions=[...new Map(rows.map(f=>[f.slot,f])).values()].sort((a,b)=>a.level-b.level);
   let taken=0;
   for(const f of acquisitions)if(taken<3&&f.level>=6*(taken+1))taken++;
   if(!taken)continue;
   const selector=t.data.selector,element:RuleElement={id:source.id+'/rule:'+i,type:'ActiveEffectLike',
    source:{id:source.id,kind:'feat',name:source.name},predicate:t.predicate,data:t.data};
   const result=registry.collect([element],{actorId:actor.id,targetIds:[],actionId:selector,source:element.source,traits:{},
    facts:{'item:times-taken':taken},options:[],roll:{id:selector,kind:'other',selector,subjectId:actor.id}});
   if(!result.issues.length)values.push(...result.actorValues.map(v=>v.value));
  }
 }
 return Math.max(base,...values);
}
