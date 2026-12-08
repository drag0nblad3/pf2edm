import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {RuleElement,RuleContext} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {implicitClassFeatureEdges,passiveClassEdgeFeat} from '../../compendium/classFeatureIdentity';
import {collectDefaultCombatSources,inspectCombatOwnedFeats} from './runtimeModifiers';
import {translateDefaultActorValue,OFF_GUARD_PROTECTION_OPTIONS} from './ownedRuleAdmission';
const registry=new RuleRegistry();
type ProgressionOwner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[]};

/** Only implicit roots fully handled by this native projection may execute.
 * A root needing another consumer cannot run partially merely because it
 * appears on a class progression edge. Census uses this same decision. */
export function inspectImplicitClassFeatures(owner:ProgressionOwner){
 return implicitClassFeatureEdges(owner).map(edge=>{
  const feat=passiveClassEdgeFeat(edge);
  const inspection=feat?inspectCombatOwnedFeats({...owner,feats:[feat]})[0]:undefined;
  const admitted=inspection?.status==='admitted'&&inspection.ruleKeys?.length===1&&inspection.ruleKeys[0]==='ActiveEffectLike';
  const admission=inspection&&inspection.status!=='admitted'?inspection:
   admitted?inspection!:{status:'implicit-unbound',sourceId:edge.id,blockers:[{key:'source',code:'implicit-class-feature-native-binding-required'}],ruleKeys:inspection?.ruleKeys};
  return {edge,feat:admitted?feat:undefined,admission};
 });
}

/** Source-owned, read-only actor projections. Mandatory class progression
 * edges supply identity when the sheet exposes a derived class feature
 * only implicitly. Explicit feats still require a pinned owned ID. */
export function ownedOffGuardProtectionLevel(owner:Combatant,conditions:ReadonlySet<string>){
 if(owner.side!=='pc'||!Number.isSafeInteger(owner.level)||owner.level<0||owner.level>30)return {level:undefined,issues:[],admissionIssues:[]};
 const acquired=[...(owner.feats??[]),...inspectImplicitClassFeatures(owner).flatMap(row=>row.feat?[row.feat]:[])];
 const automatic=collectDefaultCombatSources({...owner,feats:acquired},new Set(),'ActiveEffectLike');
 const elements:RuleElement[]=[];
 for(const source of automatic.catalog.records)for(const [i,rule] of source.system.rules.entries()){
  const occurrence=source.id+'/rule:'+i;
  if(!automatic.ruleIds.has(occurrence)||rule.key!=='ActiveEffectLike')continue;
  const translated=translateDefaultActorValue(rule,OFF_GUARD_PROTECTION_OPTIONS);
  if('code' in translated)continue;
  elements.push({id:JSON.stringify([owner.id,occurrence]),type:'ActiveEffectLike',
   source:{id:source.id,name:source.name,kind:'feat',edition:source.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+automatic.catalog.revision+':'+source.file},
   predicate:translated.predicate,data:translated.data});
 }
 const selector='off-guard-protection-level';
 const context:RuleContext={actorId:owner.id,targetIds:[],actionId:'actor-value:'+selector,source:{id:'actor-value:'+selector,kind:'basic',name:'Actor protection'},traits:{},facts:{'actor-level':owner.level},
  options:[...OFF_GUARD_PROTECTION_OPTIONS.keys()].filter(k=>conditions.has(k.slice('self:condition:'.length))),
  roll:{id:'actor-value:'+selector,kind:'other',selector,subjectId:owner.id}};
 const result=registry.collect(elements,context);
 // Every admitted value currently resolves to the same authoritative
 // owner level; taking the maximum is idempotent for duplicate grants.
 const values=result.actorValues.map(v=>v.value);
 return {level:values.length?Math.max(...values):undefined,issues:result.issues,admissionIssues:automatic.admissionIssues};
}
