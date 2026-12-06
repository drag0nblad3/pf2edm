import type {ActionDefinition,Predicate,RuleException,RuleIssue,RuleSource} from '../core/contracts';
import {validException} from '../core/definitionValidation';
import {evaluateRuntimePredicate,type RuntimeContext} from '../core/runtimeOwnership';

/** Independently reviewed acquisition/effect occurrence. Cost IDs are
 * exact definition IDs, never a trait-wide exemption or a resource slug. */
export interface ReviewedCostRule {
 occurrenceId:string;
 ownerId:string;
 source:RuleSource;
 actionId:string;
 costId:string;
 resource:string;
 activation:'active'|'inactive'|'unknown';
 priority:number;
 predicate?:Predicate;
 operation:{type:'suppress'}|{type:'replace';value:number};
}
export function projectReviewedCostExceptions(definition:ActionDefinition,scope:RuntimeContext,rows:readonly ReviewedCostRule[]):{exceptions:RuleException[];issues:RuleIssue[]}{
 const exceptions:RuleException[]=[],issues:RuleIssue[]=[],seen=new Set<string>();
 const fail=(row:ReviewedCostRule,message:string)=>issues.push({code:'reviewed-cost-binding',ruleId:row.occurrenceId,source:row.source,message});
 if(scope.context.actionId!==definition.id||scope.context.source.id!==definition.source.id)return {exceptions,issues:[{code:'reviewed-cost-context',ruleId:definition.id,message:'Cost context differs from definition'}]};
 for(const row of rows){
  if(row.actionId!==definition.id||row.ownerId!==scope.context.actorId)continue;
  const exception:RuleException={id:row.occurrenceId,source:row.source,domain:'cost',targetRuleId:row.costId,priority:row.priority,operation:row.operation,...(row.predicate===undefined?{}:{predicate:row.predicate})};
  if(!validException(exception)||seen.has(row.occurrenceId)||!['active','inactive','unknown'].includes(row.activation)||
    row.operation.type==='replace'&&(!Number.isSafeInteger(row.operation.value)||row.operation.value<0)||
    !definition.costs.some(c=>c.id===row.costId&&c.resource===row.resource)){
   fail(row,'Invalid or duplicate exact cost binding');continue;
  }
  seen.add(row.occurrenceId);
  if(row.activation==='inactive')continue;
  if(row.activation==='unknown'){fail(row,'Unknown cost source activation');continue;}
  const applicable=evaluateRuntimePredicate(row.predicate,scope);
  if(applicable===undefined){fail(row,'Incomplete cost predicate');continue;}
  if(applicable){
   // Native ActionResolver owns conflict precedence, payment and interruption.
   const {predicate:_,...resolved}=exception;exceptions.push(resolved);
  }
 }
 return {exceptions,issues};
}
