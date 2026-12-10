import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {createManipulateReactionDriver,rootManipulateReactionIssue} from './manipulateReactionDriver';
import type {GroundGeometry} from './groundMovement';
import {combatActionRestrictions} from './combatConditionProjection';

export const MANIPULATE_SEQUENCE='activity.manipulate-sequence';
type Step='draw-carried-consumable'|'consume-carried-consumable'|'recover-penalty';
const supported=new Set<Step>(['draw-carried-consumable','consume-carried-consumable','recover-penalty']);
/** A pre-effect sequence for activities whose intermediate interactions
 * have no independently modelled persistent mutation. The subsequent
 * registered effects own the actual resource expenditure and outcome.
 * Do not use for activities that must commit a separate equipment move. */
export function manipulateSequenceEffect(id:string,steps:readonly Step[]):EffectDefinition{
 if(!id||!steps.length||steps.length>3||steps.some(s=>!supported.has(s)))throw Error('Unsupported Manipulate sequence');
 return {id,type:MANIPULATE_SEQUENCE,data:{steps:[...steps]}};
}
type Saved=SequentialContinuation&{kind:'manipulate-sequence-v1';occurrenceId:string};
type Lookup=(id:string)=>ActionDefinition|undefined;
type Admission=(state:readonly Combatant[],i:EffectInvocation)=>boolean;
const json=(v:unknown)=>JSON.stringify(v);
export function createManipulateSequenceHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,lookup:Lookup,admit:Admission):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 function plan(i:EffectInvocation){
  const root=i.action.context.instance,definition=lookup(i.action.definition.id);
  const effect=definition?.effects.find(e=>e.id===i.effect.id&&e.type===MANIPULATE_SEQUENCE);
  const steps=effect?.data.steps;
  if(!root||root.mode!=='ordinary'||i.targetId!==undefined||!definition||json(definition)!==json(i.action.definition)||
    !effect||json(effect)!==json(i.effect)||!Array.isArray(steps)||!steps.length||steps.length>3||
    steps.some(s=>typeof s!=='string'||!supported.has(s as Step)))throw Error('Unbound Manipulate sequence');
  return {id:effect.id,mapTiming:'sequential' as const,steps:steps.map(s=>({actionId:'subordinate:manipulate:'+s}))};
 }
 function ready(state:readonly Combatant[],i:EffectInvocation){
  const actor=state.find(c=>c.id===i.action.context.actorId);
  return !!geometry?.strike&&!!actor&&!actor.defeated&&actor.currentHp>0&&
   actor.id===geometry.strike.turnOwnerId&&!combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length&&
   !rootManipulateReactionIssue(state,actor,geometry)&&admit(state,i);
 }
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
  try{plan(i);if(ready(state,i))return [];}catch(e){return [{code:'invalid-manipulate-sequence',ruleId:i.effect.id,message:String(e)}];}
  return [{code:'unavailable-manipulate-sequence',ruleId:i.effect.id,message:'Source, actor or native reaction response unavailable'}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance!,canonical=plan(i);
  if(saved.kind!=='manipulate-sequence-v1'||saved.occurrenceId!==i.occurrenceId||
    saved.activity?.instanceId!==parent.id||json(saved.activity.plan)!==json(canonical))throw Error('Invalid Manipulate sequence continuation');
  function settle(working:readonly Combatant[],result:EventResolution):EventResolution{
   if(result.status!=='continue')return result;
   const after=applyChanges([...working],result.changes??[],mutate,new Set());
   return ready(after,i)?result:{...result,status:'disrupted'};
  }
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working){return ready(working,i)?'ready':'interrupt';},
   begin(working,_saved,index,id,rng){
    const actionId=canonical.steps[index].actionId;
    const instance={id,rootId:parent.rootId,parentId:parent.id,actorId:parent.actorId,actionId,mode:'subordinate' as const};
    const event:RuleEvent={id:id+':manipulate',transactionId:parent.rootId,type:'action.started',actorId:parent.actorId,
     actionId,instance,targetIds:[],data:{window:'equipment-manipulate'}};
    const result=driver.open(working,i.action,event,rng).resolution as EventResolution;
    return settle(working,{...result,events:[event,...result.events??[]]});
   },
   resume(working,_saved,_index,_id,continuation,decision,rng){
    return settle(working,driver.resume(working,i.action,continuation,decision,rng).resolution as EventResolution);
   }
  },random,response);
 }
 return {type:MANIPULATE_SEQUENCE,validate,
  begin(state,i,random){
   if(validate(state,i).length)throw Error('Manipulate sequence unavailable');
   return run(state,i,{kind:'manipulate-sequence-v1',occurrenceId:i.occurrenceId,activity:createActivity(plan(i),i.action.context.instance!.id)},random);
  },
  resume(state,i,value:Json,decision,random){
   return run(state,i,structuredClone(value) as unknown as Saved,random,decision);
  }
 };
}
