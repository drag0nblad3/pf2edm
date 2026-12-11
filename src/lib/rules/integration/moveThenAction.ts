import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation,EffectRegistry} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';

export const MOVE_THEN_ACTION='activity.move-then-action';
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Selection={x:number;y:number;path?:string[];targetIds:string[]};
type Saved=SequentialContinuation&{kind:'move-then-action-v1';selection:Selection;move:Move};
type Ports=ReturnType<EffectRegistry<Combatant[]>['ports']>;
const json=(x:unknown)=>JSON.stringify(x);

/** One paid parent, then existing Stride and registered child effects.
 * The source owns its admission and choices; movement, reactions and treatment
 * are not reimplemented here. Child costs are waived, not its requirements. */
export function createMoveThenActionHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,
 movement:EffectHandler<Combatant[]>,stride:ActionDefinition,lookup:(id:string)=>ActionDefinition|undefined,
 ports:()=>Ports,owns:(actor:Combatant,definition:ActionDefinition)=>boolean):EffectHandler<Combatant[]>{
 const selection=(i:EffectInvocation):Selection=>{
   const f=i.action.context.facts,p=f['activity.path'];
   return {x:typeof f['activity.x']==='number'?f['activity.x']:NaN,y:typeof f['activity.y']==='number'?f['activity.y']:NaN,
     ...(Array.isArray(p)&&p.every(k=>typeof k==='string')?{path:p as string[]}:{}),targetIds:[...i.action.context.targetIds]};
 };
 const child=(i:EffectInvocation)=>{
   const id=i.effect.data.actionId,canonical=lookup(i.action.definition.id);
   if(typeof id!=='string'||i.action.context.instance?.mode!=='ordinary'||i.targetId!==undefined||
     !canonical||json(canonical)!==json(i.action.definition)||!canonical.effects.some(e=>json(e)===json(i.effect)))return;
   const d=lookup(id);
   if(!d||d.effects.some(e=>e.type===MOVE_THEN_ACTION||e.scope||e.when||e.read)||d.costs.length!==1||
      d.costs[0].resource!=='actions'||d.costs[0].amount>=3)return;
   return d;
 };
 const plan=(i:EffectInvocation,d:ActionDefinition)=>({id:i.effect.id,mapTiming:'sequential' as const,steps:[{actionId:stride.id},{actionId:d.id}]});
 const invocation=(i:EffectInvocation,d:ActionDefinition,id:string,s:Selection)=>{
   const a=activityChildInvocation(i.action.context.instance!,id,d,{...i.action.context.facts});
   return {...a.action,context:{...a.action.context,targetIds:s.targetIds}};
 };
 function preflight(state:readonly Combatant[],i:EffectInvocation){
   const actor=state.find(c=>c.id===i.action.context.actorId),d=child(i),s=selection(i);
   if(!actor||!d||!geometry?.strike||geometry.strike.turnOwnerId!==actor.id||!owns(actor,i.action.definition)||
      (i.action.definition.traits.action??[]).some(t=>t.id==='flourish')&&actor.flourishUsed||
      s.targetIds.length<d.target.min||s.targetIds.length>d.target.max)return;
   const move=planGroundMovement(state,actor.id,'stride',s.x,s.y,geometry,s.path);
   if(move.route!=='resolver'||move.path.length<2)return;
   const projected=projectGroundMove(state,actor.id,move,geometry);
   if(ports().effectSupport!(projected,invocation(i,d,json([i.action.context.instance!.id,1]),s)).length)return;
   return {d,s,move};
 }
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>preflight(state,i)?[]:[
   {code:'move-then-action-unavailable',ruleId:i.effect.id,message:'Owned activity, reachable Stride and legal follow-up required'}];
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,d=child(i),s=selection(i);
   if(!parent||!d||!geometry?.strike||saved.kind!=='move-then-action-v1'||saved.activity.instanceId!==parent.id||
      json(saved.activity.plan)!==json(plan(i,d))||json(saved.selection)!==json(s))throw Error('Invalid move then action continuation');
   const moveChild=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));
   const effects=ports();
   return runSequentialActivity(state,saved,{
     mutate,
     initialize(){return {changes:(i.action.definition.traits.action??[]).some(t=>t.id==='flourish')?
       [{id:parent.id+':flourish',entityId:parent.actorId,type:'strike.flourish',source:i.action.definition.source,data:{}}]:[]};},
     prepare(working,_saved,index){
       if(index===0){
         const move=planGroundMovement(working,parent.actorId,'stride',s.x,s.y,geometry,s.path);
         if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
         saved.move=move;return 'ready';
       }
       return effects.effectSupport!(working,invocation(i,d,json([parent.id,1]),s)).length?'interrupt':'ready';
     },
     begin(working,_saved,index,id,rng){
       return index===0?movement.begin(working,moveChild(id),rng):effects.resolvePhased!(working,invocation(i,d,id,s),rng);
     },
     resume(working,_saved,index,id,value,decision,rng){
       return index===0?movement.resume!(working,moveChild(id),value,decision,rng):
         effects.resumeResolution!(working,invocation(i,d,id,s),value,decision,rng);
     }
   },random,response);
 }
 return {type:MOVE_THEN_ACTION,validate,
   begin(state,i,random){
     const p=preflight(state,i);if(!p)throw Error('Move then action unavailable');
     return run(state,i,{kind:'move-then-action-v1',selection:p.s,move:p.move,
       activity:createActivity(plan(i,p.d),i.action.context.instance!.id)},random);
   },
   resume(state,i,value:Json,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}
 };
}
