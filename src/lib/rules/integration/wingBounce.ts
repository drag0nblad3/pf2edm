import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {hasCondition} from '../combat/conditionState';
import {ancestryFlight} from '../combat/ancestryFlight';
import {reviewedFlySpeed,reviewedHorizontalFlightCells} from '../combat/reachability';
import {jumpCells} from '../combat/jumping';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import {createOrdinaryAthleticsHandler,ordinaryAthleticsDefinitions,wingBounceTripAvailable} from './ordinaryAthleticsActions';

export const WING_BOUNCE='activity:wing-bounce';
const source={id:'feats:HXjDDIannDMNxMIz',kind:'feat' as const,name:'Wing Bounce'};
export const wingBounceDefinition:ActionDefinition={id:WING_BOUNCE,source,automation:'automated',traits:{action:[]},
 costs:[{id:WING_BOUNCE+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:0,max:1},
 effects:[{id:WING_BOUNCE+':effect',type:'activity.wing-bounce',data:{}}]};
type Mode='leap'|'fly';
type Point={x:number;y:number;mode:Mode};
export type WingBounceSelection={actorId:string;targetId?:string;first:Point;second?:Point};
type Move=Extract<GroundPlan,{route:'resolver'}>;
export function wingBounceRequest(id:string,s:WingBounceSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:WING_BOUNCE,targetIds:s.targetId?[s.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,firstMode:s.first.mode,...(s.second?{secondX:s.second.x,secondY:s.second.y,secondMode:s.second.mode}:{})}};
}
function movePlan(state:readonly Combatant[],id:string,p:Point,g:GroundGeometry):Move|undefined{
 const actor=state.find(c=>c.id===id);
 if(!actor||!ownedArchetypeGrant(actor,'wingBounce')||g.strike?.turnOwnerId!==actor.id||
 (p.mode!=='leap'&&p.mode!=='fly')||p.mode==='fly'&&(reviewedFlySpeed(actor)===undefined||!!ancestryFlight(actor)))return;
 const move=planGroundMovement(state,id,p.mode,p.x,p.y,g);
 return move.route==='resolver'&&move.path.length>1?move:undefined;
}
/** Same live admission used by the board selector; no roll or mutation. */
export function wingBounceLandings(state:readonly Combatant[],actorId:string,mode:Mode,g:GroundGeometry):Point[]{
 const actor=state.find(c=>c.id===actorId);if(!actor||!ownedArchetypeGrant(actor,'wingBounce')||g.strike?.turnOwnerId!==actor.id)return [];
 const cells=mode==='leap'?jumpCells(actor,'leap',g.encounter,g.tileMap,state):mode==='fly'&&!ancestryFlight(actor)?reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,state):new Map();
 return Array.from(cells.keys()).flatMap(key=>{const [x,y]=key.split(',').map(Number),point={x,y,mode};return movePlan(state,actorId,point,g)?[point]:[];});
}
export function planWingBounce(state:readonly Combatant[],s:WingBounceSelection,g?:GroundGeometry){
 if(!g?.strike||s.second&&!s.targetId)return;
 const first=movePlan(state,s.actorId,s.first,g);if(!first)return;
 const projected=projectGroundMove(state,s.actorId,first,g);
 if(s.targetId&&!wingBounceTripAvailable(projected,s.actorId,s.targetId,g.strike))return;
 if(s.second&&!movePlan(projected,s.actorId,s.second,g))return;
 return first;
}
type Saved=SequentialContinuation&{kind:'wing-bounce-v1';selection:WingBounceSelection;move:Move;wasProne?:boolean};
export function createWingBounceHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,definitions:Record<Mode,ActionDefinition>):EffectHandler<Combatant[]>{
 const trip=g?.strike?createOrdinaryAthleticsHandler(g.strike):undefined;
 const tripDefinition=ordinaryAthleticsDefinitions.find(d=>d.id==='basic:trip')!;
 const select=(i:EffectInvocation):WingBounceSelection=>{
  const f=i.action.context.facts,p=(prefix:string):Point=>({x:Number(f['activity.'+prefix+'X']??NaN),y:Number(f['activity.'+prefix+'Y']??NaN),mode:f['activity.'+prefix+'Mode'] as Mode});
  return {actorId:i.action.context.actorId,...(i.action.context.targetIds[0]?{targetId:i.action.context.targetIds[0]}:{}),first:p('first'),...(f['activity.secondMode']!==undefined||f['activity.secondX']!==undefined||f['activity.secondY']!==undefined?{second:p('second')}:{})};
 };
 const program=(s:WingBounceSelection)=>({id:WING_BOUNCE,mapTiming:'sequential' as const,steps:[{actionId:definitions[s.first.mode].id},...(s.targetId?[{actionId:tripDefinition.id,optional:true}]:[]),...(s.second?[{actionId:definitions[s.second.mode].id,optional:true}]:[])]});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>planWingBounce(state,select(i),g)?[]:[{code:'wing-bounce-unavailable',ruleId:WING_BOUNCE,source,message:'Requires owned Wing Bounce, legal landing and any selected Trip/second landing'}];
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const s=select(i),parent=i.action.context.instance;
  if(!g?.strike||!trip||!parent||saved.kind!=='wing-bounce-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(s)!==JSON.stringify(saved.selection)||JSON.stringify(program(s))!==JSON.stringify(saved.activity.plan))throw Error('Invalid Wing Bounce continuation');
  const child=(id:string,index:number)=>activityChildInvocation(parent,id,definitions[(index===0?s.first:s.second!).mode],movementChildFacts(saved.move));
  const tripChild=(id:string)=>{const invocation=activityChildInvocation(parent,id,tripDefinition,{});return {...invocation,action:{...invocation.action,context:{...invocation.action.context,targetIds:[s.targetId!]}}};};
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===1){const target=working.find(c=>c.id===s.targetId);if(!target||!wingBounceTripAvailable(working,s.actorId,target.id,g.strike))return 'skip';saved.wasProne=hasCondition(target,'Prone');return 'ready';}
    if(index===2){const target=working.find(c=>c.id===s.targetId);if(saved.wasProne!==false||!target||!hasCondition(target,'Prone'))return 'skip';}
    const next=movePlan(working,s.actorId,index===0?s.first:s.second!,g);
    if(!next)return index===0?'interrupt':'skip';
    saved.move=next;return 'ready';
   },
   begin(working,_saved,index,id,rng){if(index===1){const invocation=tripChild(id);return trip.validate(working,invocation).length?{status:'disrupted',changes:[],events:[],trace:[]}:trip.begin(working,invocation,rng);}
    const invocation=child(id,index);return movement.validate(working,invocation).length?{status:'disrupted',changes:[],events:[],trace:[]}:movement.begin(working,invocation,rng);},
   resume(working,_saved,index,id,value,decision,rng){if(index===1)throw Error('Unexpected pending Trip');return movement.resume!(working,child(id,index),value,decision,rng);}
  },random,response);
 }
 return {type:'activity.wing-bounce',validate,begin(state,i,random){const s=select(i),move=planWingBounce(state,s,g);if(!move)throw Error('Wing Bounce unavailable');return run(state,i,{kind:'wing-bounce-v1',selection:s,move,activity:createActivity(program(s),i.action.context.instance!.id)},random);},resume(state,i,value,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}};
}
