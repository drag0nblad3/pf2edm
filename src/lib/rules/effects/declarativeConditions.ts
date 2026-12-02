import {addCondition,conditionValue,type ConditionEffect} from './conditions';
import type {EffectDuration} from './durations';
/** Concrete handler for A's EffectRegistry, revision 6. Structural function
 * parameters keep this independent workstream buildable before A is merged.
 * No competing registry, resolver, event dispatcher or state store.
 * Deliberately restricted to conditions without immediate cross-state changes.
 * F must not mark other condition types automated through this handler. */
const binary=new Set(['blinded','confused','dazzled','deafened','fascinated','fatigued','fleeing','off-guard','paralyzed']);
const valued=new Set(['clumsy','enfeebled','frightened','sickened','slowed','stupefied']);
function record(x:unknown):Record<string,unknown>|null{return typeof x==='object'&&x!==null&&!Array.isArray(x)?x as Record<string,unknown>:null;}
function positive(x:unknown):x is number{return typeof x==='number'&&Number.isSafeInteger(x)&&x>0;}
type ConditionData={name:string;value?:number;recoveryDC?:number;target:'actor'|'targets';duration:EffectDuration};
function parse(data:unknown,actorId:string,targetId:string):ConditionData{
  const d=record(data),clock=record(d?.duration);
  if(!d||!clock||typeof d.name!=='string'||(!binary.has(d.name)&&!valued.has(d.name))||!['actor','targets'].includes(String(d.target)))throw new Error('Unsupported condition definition');
  if(Object.keys(d).some(k=>!['name','value','target','duration','recoveryDC'].includes(k)))throw new Error('Unknown condition data field');
  if(valued.has(d.name)?!positive(d.value):d.value!==undefined)throw new Error('Invalid condition value');
  if(d.name==='sickened'?!positive(d.recoveryDC):d.recoveryDC!==undefined)throw new Error('Invalid recovery DC');
  let duration:EffectDuration;
  if(clock.kind==='until-removed'&&Object.keys(clock).length===1)duration={kind:'until-removed'};
  else if(clock.kind==='turns'&&positive(clock.remaining)&&(clock.owner==='actor'||clock.owner==='target')&&(clock.boundary==='start'||clock.boundary==='end')&&Object.keys(clock).every(k=>['kind','remaining','owner','boundary'].includes(k)))
    duration={kind:'turns',actorId:clock.owner==='actor'?actorId:targetId,boundary:clock.boundary,remaining:clock.remaining};
  else throw new Error('Unsupported condition duration');
  return {name:d.name,target:d.target as ConditionData['target'],duration,...(positive(d.value)?{value:d.value}:{}),...(positive(d.recoveryDC)?{recoveryDC:d.recoveryDC}:{})};
}
/** Source is inferred from the actual A invocation, not authored here. */
type Invocation<Source>={occurrenceId:string;effect:{id:string;data:unknown};action:{definition:{source:Source};context:{actorId:string;targetIds:readonly string[];actionId:string;instance?:{rootId:string}}}};
function targets<Source>(i:Invocation<Source>){
  const d=record(i.effect.data);return d?.target==='actor'?[i.action.context.actorId]:[...i.action.context.targetIds];
}
export function createConditionHandler<S>(read:(state:Readonly<S>,entityId:string)=>readonly ConditionEffect[]|undefined){
  function plan<Source extends {readonly id:string}>(state:Readonly<S>,i:Invocation<Source>){
    const ids=targets(i);
    if(!ids.length||new Set(ids).size!==ids.length)throw new Error('Missing or duplicate condition target');
    return ids.map(entityId=>{
      const previous=read(state,entityId);
      if(!previous)throw new Error('Unknown condition target');
      const d=parse(i.effect.data,i.action.context.actorId,entityId);
      const effect={id:JSON.stringify([i.occurrenceId,entityId]),name:d.name,sourceId:i.action.definition.source.id,duration:d.duration,...(d.value!==undefined?{value:d.value}:{}),...(d.recoveryDC!==undefined?{recoveryDC:d.recoveryDC}:{})};
      const next=addCondition(previous,effect);
      return {entityId,effect,oldValue:conditionValue(previous,d.name),newValue:conditionValue(next,d.name)};
    });
  }
  return {type:'condition.apply',
    validate<Source extends {readonly id:string}>(state:Readonly<S>,i:Invocation<Source>){
      try{plan(state,i);return [];}catch(error){return [{code:'unsupported-condition-effect',ruleId:i.effect.id,source:i.action.definition.source,message:error instanceof Error?error.message:String(error)}];}
    },
    begin<Source extends {readonly id:string}>(state:Readonly<S>,i:Invocation<Source>){
      const planned=plan(state,i),source=i.action.definition.source,root=i.action.context.instance?.rootId;
      if(!root)throw new Error('Missing execution root');
      return {status:'continue' as const,changes:planned.map(p=>({id:JSON.stringify([p.effect.id,'apply']),type:'condition.apply',entityId:p.entityId,source,data:{effect:p.effect}})),
        events:planned.map(p=>({id:JSON.stringify([p.effect.id,'event']),type:'condition.apply' as const,transactionId:root,actorId:i.action.context.actorId,actionId:i.action.context.actionId,targetIds:[p.entityId],data:{name:p.effect.name,oldValue:p.oldValue,newValue:p.newValue}})),
        trace:planned.map(p=>({phase:'effect',ruleId:i.effect.id,outcome:'applied' as const,detail:'Applied '+p.effect.name+' to '+p.entityId,source}))};
    }
  };
}
/** H's mutation port delegates condition.apply changes here. JSON is validated
 * on ingress by the handler; the mutation consumer still checks shape. */
export function applyConditionChange(effects:readonly ConditionEffect[],data:unknown):ConditionEffect[]{
  const d=record(data),e=record(d?.effect);
  if(!e||typeof e.id!=='string'||typeof e.sourceId!=='string'||typeof e.name!=='string'||!record(e.duration))throw new Error('Malformed condition change');
  const clock=record(e.duration)!;
  const symbolic=clock.kind==='turns'?{kind:'turns',owner:'actor',remaining:clock.remaining,boundary:clock.boundary}:clock;
  if(clock.kind==='turns'&&(typeof clock.actorId!=='string'||!clock.actorId))throw new Error('Invalid clock owner');
  const p=parse({name:e.name,target:'actor',duration:symbolic,...(e.value!==undefined?{value:e.value}:{}),...(e.recoveryDC!==undefined?{recoveryDC:e.recoveryDC}:{})},String(clock.actorId??''),'');
  return addCondition(effects,{id:e.id,sourceId:e.sourceId,name:p.name,duration:p.duration,...(p.value!==undefined?{value:p.value}:{}),...(p.recoveryDC!==undefined?{recoveryDC:p.recoveryDC}:{})});
}
