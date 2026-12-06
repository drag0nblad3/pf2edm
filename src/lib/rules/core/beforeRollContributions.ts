import type { RuleIssue, RuleTrace } from './contracts';
import { collectDeferredContributions, projectOwnedModifiers, type ModifierProjection,
 type OwnedModifier, type RuntimeContext, type RuntimeContribution } from './runtimeOwnership';
import { projectOwnedRollOptions, rollOptionOutputs, type OwnedRollOption, type RuntimeToggle } from './runtimeRollOptions';

export interface BeforeRollProjection {
 readonly scope:RuntimeContext;
 readonly projection:ModifierProjection;
 readonly deferredTrace:readonly RuleTrace[];
}
/** Common read-only before-roll handoff. The caller must provide independently
 * reviewed acquisition/occurrence identities, disjoint ownership and the
 * COMPLETE applicable producer census, including inactive producers.
 * Only subject-owned roll contributions are handled here; opposing, action
 * actor or lifecycle effects require a separately reviewed native handler.
 * No request data, state mutation, RNG, action costs or gameplay activation.
 * Resolve options first, then numeric modifiers, atomically on any issue. */
export function projectBeforeRollContributions(scope:RuntimeContext,rows:readonly RuntimeContribution[],
 completeOutputs:readonly string[],toggles:readonly RuntimeToggle[]):BeforeRollProjection{
 const subject=scope.context.roll?.subjectId,selector=scope.context.roll?.selector;
 const failed=(issues:readonly RuleIssue[],deferredTrace:readonly RuleTrace[]=[]):BeforeRollProjection=>
  ({scope,projection:{candidates:[],issues},deferredTrace});
 if(!subject||!selector||!scope.selectors.includes(selector))
  return failed([{code:'unbound-roll',ruleId:scope.context.actionId,message:'Trusted concrete roll required'}]);
 // Inactive producers are part of the reviewed output census too. Validate
 // matching rows before preflight can suppress them; do not establish known
 // absence merely because an inactive producer was omitted from the census.
 for(const row of rows){
  if(row.phase!=='before-roll'||row.kind!=='roll-option'||row.scope.ownerRole!=='subject'||
   row.scope.domain!=='roll'||row.acquisition.ownerId!==subject||
   !row.scope.selectors.some(s=>scope.selectors.includes(s)))continue;
  if(!rollOptionOutputs(row.payload)?.every(output=>completeOutputs.includes(output)))
   return failed([{code:'invalid-option-producer',ruleId:row.occurrence.path,message:'Incomplete reviewed output inventory',source:row.occurrence.source}]);
 }
 const collected=collectDeferredContributions({phase:'before-roll',scope,subjectId:subject,domains:{}},rows);
 if(collected.issues.length)return failed(collected.issues,collected.trace);
 const options:OwnedRollOption[]=[],modifiers:OwnedModifier[]=[],issues:RuleIssue[]=[];
 for(const {id,row} of collected.deferred){
  if(row.scope.ownerRole!=='subject'||row.scope.domain!=='roll'||row.acquisition.ownerId!==subject){
   issues.push({code:'unsupported-before-roll-role',ruleId:id,message:'No subject-owned roll handler for this scope',source:row.occurrence.source});
   continue;
  }
  const common={occurrence:row.occurrence,acquisition:row.acquisition,ownership:row.ownership,itemScope:row.scope.itemScope};
  if(row.kind==='roll-option'){
   if(!rollOptionOutputs(row.payload)?.every(output=>completeOutputs.includes(output))){
    issues.push({code:'invalid-option-producer',ruleId:id,message:'Incomplete reviewed output inventory',source:row.occurrence.source});
    continue;
   }
   options.push({...common,...row.payload,selectors:row.scope.selectors,predicate:row.predicate});
  }else if(row.kind==='modifier'){
   modifiers.push({...common,modifier:{id,source:row.occurrence.source,selector,
     ...row.payload,predicate:row.predicate}});
  }else issues.push({code:'unsupported-contribution-kind',ruleId:id,message:'No native before-roll projector'});
 }
 if(issues.length)return failed(issues,collected.trace);
 const projected=projectOwnedRollOptions(scope,options,completeOutputs,toggles);
 if(projected.issues.length)return failed(projected.issues,collected.trace);
 const projection=projectOwnedModifiers(projected.scope,modifiers);
 if(projection.issues.length)return failed(projection.issues,collected.trace);
 return {scope:projected.scope,projection,deferredTrace:collected.trace};
}
