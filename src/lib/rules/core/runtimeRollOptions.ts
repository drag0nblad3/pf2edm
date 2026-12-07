import type { Predicate, RuleIssue } from './contracts';
import { isPredicate } from './predicates';
import { bindRuntimeSourceContext, evaluateRuntimePredicate, sourceOccurrenceId, type RuntimeContext, type RuntimeSource, type SourceOccurrence } from './runtimeOwnership';

export interface RollOptionSuboption {
  readonly value:string;
  readonly predicate?:Predicate;
}
export interface RollOptionPayload {
  readonly option:string;
  readonly toggle:'constant'|'explicit';
  /** Bounded literal suboptions, not a Foundry config lookup or query. */
  readonly suboptions?:readonly RollOptionSuboption[];
}
export interface OwnedRollOption extends RollOptionPayload {
  readonly occurrence:SourceOccurrence;
  readonly acquisition:RuntimeSource;
  readonly selectors:readonly string[];
  readonly predicate?:Predicate;
  readonly ownership:'disjoint'|'native-owned'|'unresolved';
  readonly itemScope?:'source-item';
}
export interface RuntimeToggle {
  readonly ownerId:string;
  readonly occurrenceId:string;
  readonly value:boolean;
  readonly selection?:string;
}
export interface RollOptionProjection {readonly scope:RuntimeContext;readonly issues:readonly RuleIssue[]}
const valid=(s:unknown):s is string=>typeof s==='string'&&s.trim().length>0;
const literalSuboption=(s:unknown):s is string=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(s);
export function rollOptionDependencies(p:Predicate|undefined):string[]{
  if(!p)return [];
  if('all'in p)return p.all.flatMap(rollOptionDependencies);
  if('any'in p)return p.any.flatMap(rollOptionDependencies);
  if('not'in p)return rollOptionDependencies(p.not);
  return 'option'in p?[p.option]:[];
}
/** One dependency scheduler for both compiled ownership and already-bound
 * registry elements. The caller supplies provenance and complete inventory;
 * only this scheduler decides ordering, cycle failure and known outputs. */
export function settleRollOptionDependencies<P>(
  groups:ReadonlyMap<string,readonly P[]>,
  dependenciesOf:(producer:P)=>readonly string[],
  evaluate:(producer:P)=>ReadonlySet<string>,
  options:Set<string>,known:Set<string>,issues:RuleIssue[],
){
  const status=new Map<string,'visiting'|'done'>();
  const resolve=(option:string)=>{
    if(status.get(option)==='done')return;
    if(status.get(option)==='visiting'){
      issues.push({code:'option-cycle',ruleId:option,message:'Cyclic roll option dependency'});return;
    }
    status.set(option,'visiting');
    const producers=groups.get(option)!;
    for(const producer of producers){
      for(const dep of dependenciesOf(producer))if(groups.has(dep)){
        resolve(dep);if(issues.length)return;
      }
      if(issues.length)return;
    }
    for(const producer of producers){
      if(evaluate(producer).has(option))options.add(option);
      if(issues.length)return;
    }
    known.add(option);status.set(option,'done');
  };
  if(!issues.length)for(const option of [...groups.keys()].sort()){
    resolve(option);if(issues.length)break;
  }
}
/** The complete exact output set of one reviewed literal producer, including
 * inactive alternatives. This is inventory metadata, never activation. */
export function rollOptionOutputs(row:RollOptionPayload):readonly string[]|undefined{
  if(!valid(row.option)||!['constant','explicit'].includes(row.toggle))return;
  if(row.suboptions===undefined)return [row.option];
  if(row.toggle!=='explicit'||!Array.isArray(row.suboptions)||!row.suboptions.length||
    row.suboptions.length>128||!Array.from(row.suboptions).every(s=>s&&literalSuboption(s.value)&&
      Object.keys(s).every(k=>['value','predicate'].includes(k))&&(s.predicate===undefined||isPredicate(s.predicate)))||
    new Set(row.suboptions.map(s=>s.value)).size!==row.suboptions.length)return;
  return [row.option,...row.suboptions.map(s=>row.option+':'+s.value)];
}
type Producer={readonly row:OwnedRollOption;readonly id:string;readonly outputs:readonly string[]};
/** Caller inventories the complete reviewed producer set for these exact
 * options in this roll. An empty producer set can mean false only under that
 * contract. No global option completeness, implicit defaults or toggle UI.
 * Acyclic dependencies (including negative edges) settle in dependency order;
 * cycles fail closed rather than selecting an arbitrary fixed point.
 * Literal suboptions set the base option and one explicit selected suffix;
 * all other inventoried alternatives are known false unless another reviewed
 * producer/native option supplies them. No mergeable/config-derived families,
 * disabledValue, alwaysActive, counts, implicit fallback or removeAfterRoll. */
export function projectOwnedRollOptions(scope:RuntimeContext,rows:readonly OwnedRollOption[],
  completeOutputs:readonly string[],toggles:readonly RuntimeToggle[]):RollOptionProjection{
  const issues:RuleIssue[]=[];
  const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
  const subject=scope.context.roll?.subjectId;
  if(!valid(subject)||!valid(scope.context.roll?.id)||!scope.selectors.includes(scope.context.roll!.selector)){
    fail('unbound-roll',scope.context.actionId,'Explicit roll subject and selector required');return {scope,issues};
  }
  const outputSet=new Set(completeOutputs);
  // Bound the reviewed dependency graph, rather than risk unbounded recursion.
  if(!completeOutputs.every(valid)||outputSet.size!==completeOutputs.length||outputSet.size>1024||rows.length>4096){
    fail('invalid-option-inventory',scope.context.actionId,'Complete outputs must be distinct bounded exact options');return {scope,issues};
  }
  const groups=new Map<string,Producer[]>();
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
    const outputs=rollOptionOutputs(row);
    if(!outputs||!outputs.every(o=>groups.has(o))||
      (row.predicate!==undefined&&!isPredicate(row.predicate))){
      fail('invalid-option-producer',id,'Uninventoried output or invalid predicate/toggle/suboption');continue;
    }
    if(row.acquisition.activation==='inactive')continue;
    if(row.acquisition.activation!=='active'||row.ownership!=='disjoint'){
      fail('unresolved-option-producer',id,'Activation or native ownership unresolved');continue;
    }
    if(row.itemScope!==undefined){
      if(row.itemScope!=='source-item'||!valid(row.acquisition.itemInstanceId)||!valid(scope.itemInstanceId)){
        fail('unbound-option-item',id,'Source and selected item identities required');continue;
      }
      if(row.acquisition.itemInstanceId!==scope.itemInstanceId)continue;
    }
    const producer:Producer={row,id,outputs};
    for(const output of outputs)groups.get(output)!.push(producer);
  }
  const options=new Set(scope.context.options),known=new Set(scope.knownOptions);
  // Positive native inputs can coexist only under explicit disjoint review;
  // a known-false native input is not proof that imported producers are absent.
  const evaluated=new Map<string,ReadonlySet<string>>();
  const evaluate=(producer:Producer):ReadonlySet<string>=>{
    const {row,id}=producer;
    const cached=evaluated.get(id);if(cached)return cached;
    const emitted=new Set<string>();
    const bound=bindRuntimeSourceContext({...scope,knownOptions:[...known],context:{...scope.context,options:[...options]}},row.occurrence,row.acquisition);
    const applies=evaluateRuntimePredicate(row.predicate,bound);
    if(applies===undefined){fail('unknown-option-predicate',id,'Predicate context incomplete');return emitted;}
    if(applies){
      if(row.toggle==='constant')emitted.add(row.option);
      else{
        const matches=toggles.filter(t=>t.ownerId===subject&&t.occurrenceId===id);
        if(matches.length!==1||typeof matches[0].value!=='boolean'){
          fail('unconfirmed-option-toggle',id,'Explicit occurrence-scoped toggle required');return emitted;
        }
        const toggle=matches[0];
        if(row.suboptions){
          // Deliberately require the selected literal to remain legal. Never
          // silently substitute a different option or invent a selection.
          if(toggle.value){
            const selected=row.suboptions.find(s=>s.value===toggle.selection);
            if(!selected){fail('unconfirmed-option-selection',id,'Explicit valid suboption selection required');return emitted;}
            const available=evaluateRuntimePredicate(selected.predicate,bound);
            if(available!==true){
              fail(available===undefined?'unknown-suboption-predicate':'unavailable-option-selection',id,'Selected suboption is not authoritatively available');return emitted;
            }
            emitted.add(row.option);emitted.add(row.option+':'+selected.value);
          }
        }else{
          if(toggle.selection!==undefined){fail('invalid-option-selection',id,'Selection supplied for a toggle without suboptions');return emitted;}
          if(toggle.value)emitted.add(row.option);
        }
      }
    }
    evaluated.set(id,emitted);
    return emitted;
  };
  settleRollOptionDependencies(groups,({row})=>[
    ...rollOptionDependencies(row.predicate),...(row.suboptions??[]).flatMap(s=>rollOptionDependencies(s.predicate)),
  ],evaluate,options,known,issues);
  return issues.length?{scope,issues}:{scope:{...scope,knownOptions:[...known].sort(),
    context:{...scope.context,options:[...options].sort()}},issues};
}
