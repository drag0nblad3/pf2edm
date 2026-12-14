import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {projectGroundMove,planGroundMovement,type GroundGeometry,type GroundPlan,type StridePoint} from './groundMovement';

export const CONSECUTIVE_STRIDES='activity.consecutive-strides';
type Move=Extract<GroundPlan,{route:'resolver'}>;
export type BoundStrideGrant={sourceId:string;applicationId:string;expiresAtSeconds:number};
export type SequenceMode='stride'|'swim';
export interface ConsecutiveStrideBinding<G=BoundStrideGrant>{
 definition:ActionDefinition;
 grant(actor:Combatant,nowSeconds:number|undefined):G|undefined;
 modes?(i:EffectInvocation):readonly SequenceMode[]|undefined;
 available?(actor:Combatant,geometry:GroundGeometry):boolean;
 initialize?(state:readonly Combatant[],actorId:string,grant:G,rootId:string):readonly StateChange[];
 finish(state:readonly Combatant[],actorId:string,grant:G,rootId:string):readonly StateChange[];
}
type Saved<G>=SequentialContinuation&{kind:'consecutive-strides-v1';points:StridePoint[];grant:G;move?:Move};
const json=(x:unknown)=>JSON.stringify(x);
function points(i:EffectInvocation):StridePoint[]{
 const f=i.action.context.facts;
 return ['first','second'].map(key=>({x:typeof f['activity.'+key+'X']==='number'?Number(f['activity.'+key+'X']):NaN,
 y:typeof f['activity.'+key+'Y']==='number'?Number(f['activity.'+key+'Y']):NaN}));
}
/** Generic paid parent, two ordered subordinate movements. Existing movement handlers
 * own all step legality, reaction windows and hazards; the existing sequential
 * driver owns persistence and child identity. The bound source owns cleanup. */
export function createConsecutiveStrideHandler<G>(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition,binding:ConsecutiveStrideBinding<G>,swim?:ActionDefinition):EffectHandler<Combatant[]>{
 const definition=structuredClone(binding.definition);
 function canonical(i:EffectInvocation){
  return i.action.context.instance?.mode==='ordinary'&&i.targetId===undefined&&i.action.context.targetIds.length===0&&
    json(i.action.definition)===json(definition)&&json(i.effect)===json(definition.effects[0]);
 }
 const modes=(i:EffectInvocation)=>binding.modes?binding.modes(i):['stride','stride'] as const;
 const childDef=(mode:SequenceMode)=>mode==='swim'?swim!:stride;
 const planFor=(selected:readonly SequenceMode[])=>({id:definition.effects[0].id,mapTiming:'sequential' as const,steps:selected.map(mode=>({actionId:childDef(mode).id}))});
 function preflight(state:readonly Combatant[],i:EffectInvocation){
  const actor=state.find(c=>c.id===i.action.context.actorId);
  if(!canonical(i)||!actor||!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return;
  const grant=binding.grant(actor,geometry.strike.nowSeconds),selected=points(i),order=modes(i);
  if(!grant||!order||order.length!==2||order.includes('swim')&&!swim||binding.available&&!binding.available(actor,geometry))return;
  let working=[...state];
  for(let j=0;j<2;j++){const p=selected[j],move=planGroundMovement(working,actor.id,order[j],p.x,p.y,geometry,p.path);if(move.route!=='resolver'||move.path.length<2)return;working=projectGroundMove(working,actor.id,move,geometry);}
  return {grant,selected,order};
 }
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved<G>,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,actor=state.find(c=>c.id===i.action.context.actorId),order=modes(i);
  if(!order||order.length!==2||order.includes('swim')&&!swim)throw Error('Invalid movement order');
  const plan=planFor(order);
  if(!canonical(i)||!parent||!actor||!geometry?.strike||saved.kind!=='consecutive-strides-v1'||
    saved.activity.instanceId!==parent.id||json(saved.activity.plan)!==json(plan)||json(saved.points)!==json(points(i))||
    json(binding.grant(actor,geometry.strike.nowSeconds))!==json(saved.grant))throw Error('Invalid consecutive Stride continuation');
  const child=(id:string,index:number)=>activityChildInvocation(parent,id,childDef(order[index]),movementChildFacts(saved.move!));
  return runSequentialActivity(state,saved,{
   mutate,
   initialize(working){return {changes:binding.initialize?.(working,actor.id,saved.grant,parent.id)??[]};},
   prepare(working,_saved,index){
    const current=working.find(c=>c.id===actor.id);
    if(!current||json(binding.grant(current,geometry.strike!.nowSeconds))!==json(saved.grant))return 'interrupt';
    const p=saved.points[index],move=planGroundMovement(working,actor.id,order[index],p.x,p.y,geometry,p.path);
    if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
    saved.move=move;return 'ready';
   },
   begin(working,_saved,index,id,rng){return movement.begin(working,child(id,index),rng);},
   resume(working,_saved,index,id,value,decision,rng){
    if(!saved.move||!movement.resume)throw Error('Missing pending Stride plan');
    return movement.resume(working,child(id,index),value,decision,rng);
   },
   finished(){delete saved.move;},
   finalize(working){return {changes:binding.finish(working,actor.id,saved.grant,parent.id)};}
  },random,response);
 }
 return {type:definition.effects[0].type,validate(state,i){return preflight(state,i)?[]:[{code:'consecutive-strides-unavailable',ruleId:i.effect.id,message:'Owned active grant and two legal movement steps required'}];},
  begin(state,i,random){const p=preflight(state,i);if(!p)throw Error('Consecutive Strides unavailable');
   return run(state,i,{kind:'consecutive-strides-v1',points:p.selected,grant:p.grant,activity:createActivity(planFor(p.order),i.action.context.instance!.id)},random);},
  resume(state,i,value:Json,decision,random){return run(state,i,structuredClone(value) as unknown as Saved<G>,random,decision);}
 };
}
