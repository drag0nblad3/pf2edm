import {ruleEventTypes,type CompiledEntry,type RuleIssue} from './contracts';
import {validElement,validateActionDefinition} from './definitionValidation';
import {isNonemptyString as str,isPredicate,isRecord as record} from './predicates';

const kinds=new Set(['basic','skill','feat','spell','item','creature','condition','class','ancestry','hazard']);
const only=(v:object,keys:readonly string[])=>Object.keys(v).every(k=>keys.includes(k));
const positive=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;

/** Schema and internal-reference check for one Unified IR record. It does not
 * certify that the entry's mechanics execute. */
export function validateCompiledEntry(input:unknown):RuleIssue[]{
 const id=record(input)&&str(input.sourceId)?input.sourceId:'unknown-entry';
 const issues:RuleIssue[]=[];
 const fail=(field:string)=>issues.push({code:'invalid-entry',ruleId:id,message:'Invalid '+field});
 if(!record(input)){fail('entry object');return issues;}
 if(!only(input,['sourceId','sourceKind','status','unresolvedClauses','rules','actions','triggers','resources','worn']))fail('unknown field');
 if(!str(input.sourceId))fail('source ID');
 if(typeof input.sourceKind!=='string'||!kinds.has(input.sourceKind))fail('source kind');
 if(typeof input.status!=='string'||!['automated','partial','uncompiled','dni'].includes(input.status))fail('status');
 const worn=input.worn;
 if(worn!==undefined&&!(input.sourceKind==='item'&&record(worn)&&only(worn,['usage','invested','publication'])&&str(worn.usage)&&str(worn.publication)&&typeof worn.invested==='boolean'))fail('worn use');
 const clauses=input.unresolvedClauses;
 if(!Array.isArray(clauses)||!clauses.every(str))fail('unresolved clauses');
 const {rules,actions,triggers,resources}=input;
 if(!Array.isArray(rules)||!Array.isArray(actions)||!Array.isArray(triggers)||!Array.isArray(resources)){fail('entry arrays');return issues;}
 const seen=new Set<string>();
 const unique=(v:unknown)=>{
  if(!record(v)||!str(v.id))return;
  if(seen.has(v.id))fail('duplicate ID '+v.id);
  seen.add(v.id);
 };
 const owned=(v:unknown)=>record(v)&&record(v.source)&&v.source.id===input.sourceId;
 for(const [i,rule] of rules.entries()){
  if(!validElement(rule)||!owned(rule))fail('rules['+i+']');
  unique(rule);
 }
 const actionIds=new Set<string>();
 for(const [i,action] of actions.entries()){
  if(validateActionDefinition(action).length||!owned(action))fail('actions['+i+']');
  else actionIds.add((action as {id:string}).id);
  unique(action);
 }
 for(const [i,t] of triggers.entries()){
  if(!record(t)||!only(t,['id','event','activation','actionId','predicate'])||!str(t.id)||
    !(ruleEventTypes as readonly unknown[]).includes(t.event)||!['automatic','reaction','free-action'].includes(String(t.activation))||
    !str(t.actionId)||!actionIds.has(t.actionId)||t.predicate!==undefined&&!isPredicate(t.predicate))fail('triggers['+i+']');
  unique(t);
 }
 for(const [i,r] of resources.entries()){
  const recovery=record(r)?r.recovery:undefined;
  if(!record(r)||!only(r,['id','scope','max','recovery'])||!str(r.id)||!['owner','source'].includes(String(r.scope))||!positive(r.max)||
    !record(recovery)||!(recovery.kind==='seconds'?only(recovery,['kind','seconds'])&&positive(recovery.seconds):
      only(recovery,['kind'])&&['daily-preparations','encounter','round','turn','never'].includes(String(recovery.kind))))fail('resources['+i+']');
  unique(r);
 }
 const count=rules.length+actions.length+triggers.length+resources.length;
 if((input.status==='dni'||input.status==='uncompiled')&&count)fail('mechanics on an inactive entry');
 if(Array.isArray(clauses)){
  if(input.status==='automated'&&clauses.length)fail('automated entry with unresolved clauses');
  if(input.status==='partial'&&!clauses.length)fail('partial entry without unresolved clauses');
 }
 return issues;
}

export const isCompiledEntry=(input:unknown):input is CompiledEntry=>validateCompiledEntry(input).length===0;
