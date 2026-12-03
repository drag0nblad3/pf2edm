import type { Predicate, RuleIssue } from './contracts';
import { isPredicate } from './predicates';
import { evaluateRuntimePredicate, sourceOccurrenceId, type RuntimeContext, type RuntimeSource, type SourceOccurrence } from './runtimeOwnership';

export interface OwnedRollOption {
  readonly occurrence:SourceOccurrence;
  readonly acquisition:RuntimeSource;
  readonly option:string;
  readonly selectors:readonly string[];
  readonly predicate?:Predicate;
  readonly toggle:'constant'|'explicit';
  readonly ownership:'disjoint'|'native-owned'|'unresolved';
}
export interface RuntimeToggle {
  readonly ownerId:string;
  readonly occurrenceId:string;
  readonly value:boolean;
}
export interface RollOptionProjection {readonly scope:RuntimeContext;readonly issues:readonly RuleIssue[]}
const valid=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0;
function dependencies(p:Predicate|undefined):string[]{
  if(!p)return [];
  if('all'in p)return p.all.flatMap(dependencies);
  if('any'in p)return p.any.flatMap(dependencies);
  if('not'in p)return dependencies(p.not);
  return 'option'in p?[p.option]:[];
}
/** Caller inventories the complete reviewed producer set for these exact
 * options in this roll. An empty producer set can mean false only under that
 * contract. No global option completeness, implicit defaults or toggle UI.
 * Acyclic dependencies (including negative edges) settle in dependency order;
 * cycles fail closed rather than selecting an arbitrary fixed point. */
export function projectOwnedRollOptions(scope:RuntimeContext,rows:readonly OwnedRollOption[],
  completeOutputs:readonly string[],toggles:readonly RuntimeToggle[]):RollOptionProjection{
  const issues:RuleIssue[]=[];
  const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
  const subject=scope.context.roll?.subjectId;
  if(!valid(subject)||!scope.selectors.includes(scope.context.roll!.selector)){
    fail('unbound-roll',scope.context.actionId,'Explicit roll subject and selector required');return {scope,issues};
  }
  const outputSet=new Set(completeOutputs);
  if(!completeOutputs.every(valid)||outputSet.size!==completeOutputs.length){
    fail('invalid-option-inventory',scope.context.actionId,'Complete outputs must be distinct exact options');return {scope,issues};
  }
  const groups=new Map<string,{row:OwnedRollOption;id:string}[]>();
  for(const option of outputSet)groups.set(option,[]);
  const seen=new Set<string>();
  for(const row of rows){
    if(row.acquisition.ownerId!==subject||!row.selectors.some(s=>scope.selectors.includes(s)))continue;
    let id:string;
    try{id=sourceOccurrenceId(row.occurrence,row.acquisition);}catch{
      fail('invalid-option-source',row.occurrence.path,'Invalid source provenance');continue;
    }
    if(seen.has(id)){fail('duplicate-option-source',id,'Duplicate producer occurrence');continue;}
    seen.add(id);
    if(!groups.has(row.option)||!valid(row.option)||!['constant','explicit'].includes(row.toggle)||
      (row.predicate!==undefined&&!isPredicate(row.predicate))){
      fail('invalid-option-producer',id,'Uninventoried option or invalid predicate/toggle');continue;
    }
    if(row.acquisition.activation==='inactive')continue;
    if(row.acquisition.activation!=='active'||row.ownership!=='disjoint'){
      fail('unresolved-option-producer',id,'Activation or native ownership unresolved');continue;
    }
    groups.get(row.option)!.push({row,id});
  }
  const options=new Set(scope.context.options),known=new Set(scope.knownOptions);
  // Positive native inputs can coexist only under explicit disjoint review;
  // a known-false native input is not a proof that imported producers are absent.
  const status=new Map<string,'visiting'|'done'>();
  const resolve=(option:string)=>{
    if(status.get(option)==='done')return;
    if(status.get(option)==='visiting'){fail('option-cycle',option,'Cyclic roll option dependency');return;}
    status.set(option,'visiting');
    const producers=groups.get(option)!;
    for(const {row} of producers)for(const dep of dependencies(row.predicate))if(groups.has(dep))resolve(dep);
    if(issues.length)return;
    for(const {row,id} of producers){
      const bound:RuntimeContext={...scope,knownOptions:[...known],context:{...scope.context,source:row.occurrence.source,options:[...options]}};
      const applies=evaluateRuntimePredicate(row.predicate,bound);
      if(applies===undefined){fail('unknown-option-predicate',id,'Predicate context incomplete');continue;}
      if(!applies)continue;
      if(row.toggle==='constant'){options.add(option);continue;}
      const matches=toggles.filter(t=>t.ownerId===subject&&t.occurrenceId===id);
      if(matches.length!==1||typeof matches[0].value!=='boolean'){
        fail('unconfirmed-option-toggle',id,'Explicit occurrence-scoped toggle required');continue;
      }
      if(matches[0].value)options.add(option);
    }
    known.add(option);status.set(option,'done');
  };
  if(!issues.length)for(const option of [...outputSet].sort())resolve(option);
  return issues.length?{scope,issues}:{scope:{...scope,knownOptions:[...known].sort(),
    context:{...scope.context,options:[...options].sort()}},issues};
}
