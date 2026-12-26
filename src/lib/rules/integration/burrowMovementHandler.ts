import {strikePilotIssues} from './atomicStrike';
import {departureReactionPorts} from './movementDepartureReactions';
import {createMovementWindowHandler,type MovementPoint} from './movementWindows';
import type {MutationPort} from '../core/transactions';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {BURROW,burrowDefinition,planBurrowDestination} from './burrowMovement';

export function burrowDepartureIssue(state:readonly Combatant[],actorId:string,g?:GroundGeometry):boolean{
 const a=state.find(c=>c.id===actorId);
 if(!a)return true;
 // The common departure driver handles every supported movement reaction.
 // Do not silently skip a response that cannot use the native Strike.
 return !!g?.strike&&a.burrowDepthFt!==5&&reactiveStrikeCandidates(a,a,state,'departure',(r,p)=>!checkCreatureLine(r,{...a,...p},g.tileMap).blocked,g.strike).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,a.id,weapon.id,g.strike!,'reaction',0).length);
}
export function createBurrowHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:EffectInvocation)=>{const c=i.action.context;return c.instance?.mode==='ordinary'&&!burrowDepartureIssue(state,c.actorId,g)&&planBurrowDestination(state,c.actorId,c.facts['burrow.x'],c.facts['burrow.y'],c.facts['burrow.surface'],g);};
 const position=(state:readonly Combatant[],id:string):MovementPoint|undefined=>{
  const a=state.find(c=>c.id===id);
  return a&&{x:a.x,y:a.y,zFt:a.zFt??0,...(a.burrowDepthFt===5?{layer:'underground' as const}:{})};
 };
 // The existing soil path planner validates the entire bounded placement.
 // Surface departure is the only opportunity: underground travel has no
 // line of effect to surface reactors. Revalidate after a reaction settles.
 const handler=createMovementWindowHandler<Combatant[]>({
  ...departureReactionPorts(g),mutate,
  path(state,i){
   const from=position(state,i.action.context.actorId),p=read(state,i);
   return from&&p?{points:[from,{x:p.x,y:p.y,zFt:from.zFt,...(!p.surface?{layer:'underground' as const}:{})}],cost:p.cost,suppressReactions:from.layer==='underground',kind:'layered'}:null;
  },
  position,
  reactionBudget(state,i,path,penaltyFt){
   const end=path.points.at(-1)!;
   return !!planBurrowDestination(state,i.action.context.actorId,end.x,end.y,end.layer!=='underground',g,penaltyFt);
  },
  canContinue(state,i,next){const p=read(state,i);return !!p&&p.x===next.x&&p.y===next.y&&p.surface===(next.layer===undefined)&&next.zFt===position(state,i.action.context.actorId)?.zFt;},
  move(state,i){const p=read(state,i);if(!p)throw Error('Burrow destination no longer legal');return [{id:i.occurrenceId,type:BURROW,entityId:i.action.context.actorId,source:burrowDefinition.source,data:{...p}}];}
 });
 return {...handler,type:BURROW};
}
