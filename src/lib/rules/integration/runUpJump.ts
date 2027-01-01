import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {computeReachableCells,type ReachableCell} from '../combat/reachability';
import {tileKey,getTileElevationFt,diagonalSteps,countPathDiagonals} from '../combat/gridGeometry';
import {jumpCells} from '../combat/jumping';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {runSequentialActivity} from './sequentialActivity';
import {createActivity} from '../resolution/activities.mjs';

export const LONG_JUMP='activity:long-jump';
export const LONG_JUMP_LEAP='subordinate:long-jump-leap';
export const longJumpDefinition:ActionDefinition={
 id:LONG_JUMP,source:{id:'actions:JUvAvruz7yRQXfz2',kind:'basic',name:'Long Jump'},automation:'automated',
 traits:{action:[{id:'move'}]},costs:[{id:LONG_JUMP+':actions',resource:'actions',amount:2}],
 target:{min:0,max:0,kind:'self'},effects:[{id:LONG_JUMP+':resolve',type:'activity.run-up-jump',data:{}}]
};
// Not a registered player action: only the paid parent can invoke this leaf.
const checkedLeap:ActionDefinition={id:LONG_JUMP_LEAP,source:longJumpDefinition.source,automation:'automated',
 traits:{action:[{id:'move'}]},costs:[],target:{min:0,max:0,kind:'self'},
 effects:[{id:LONG_JUMP_LEAP+':movement',type:'ground.move',data:{}}]};
const SPRINGING_LEAPER='feats:3HuiLoQuJKLAh5rV';
type Point={x:number;y:number};
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Selection={actorId:string;x:number;y:number};
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const;
function runway(actor:Combatant,dx:number,dy:number){
 return [0,1,2].map(i=>tileKey(actor.x+i*dx,actor.y+i*dy));
}
function ray(actor:Combatant,destination:Point){
 const x=destination.x-actor.x,y=destination.y-actor.y;
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||Math.max(Math.abs(x),Math.abs(y))<=2||x&&y&&Math.abs(x)!==Math.abs(y))return;
 return [Math.sign(x),Math.sign(y)] as const;
}
/** Springing Leaper (feats:3HuiLoQuJKLAh5rV): the jump may leave the line of the run-up. */
const turnsInAir=(actor:Combatant)=>ownsPublishedFeat(actor,SPRINGING_LEAPER,['Ancestry']);
type RunUp=ReachableCell&{dx:number;dy:number};
/** The ordinary grid slice chooses a straight two-square run-up, then a
 * legal horizontal landing in that same direction. No feat or fake Stride.
 * Where several run-ups reach a landing, the shortest movement is used, as for a Stride. */
function runUps(actor:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>,state:readonly Combatant[]){
 const result=new Map<string,RunUp>(),free=turnsInAir(actor);
 for(const [dx,dy] of dirs){
  const path=runway(actor,dx,dy),x=actor.x+2*dx,y=actor.y+2*dy;
  const first=computeReachableCells(actor,encounter,tiles,[...state],'stride',undefined,false,path).get(tileKey(x,y));
  if(!first||path.some(key=>{const t=tiles.get(key);return (t?.elevationFt??0)!==actor.zFt;}))continue;
  const projected={...actor,x,y,zFt:getTileElevationFt(x,y,tiles),diagonalStepsThisTurn:diagonalSteps(actor)+countPathDiagonals(path)};
  for(const [key,cell] of jumpCells(projected,'long_jump',encounter,tiles,state.map(c=>c.id===actor.id?projected:c))){
   const [lx,ly]=key.split(',').map(Number),direction=ray(actor,{x:lx,y:ly}),ahead=direction?.[0]===dx&&direction[1]===dy,cost=first.cost+cell.cost,known=result.get(key);
   if(!ahead&&(!free||lx===actor.x&&ly===actor.y)||known&&known.cost<=cost)continue;
   result.set(key,{cost,path:[...path,...cell.path.slice(1)],dx,dy});
  }
 }
 return result;
}
export function runUpJumpCells(actor:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>,state:readonly Combatant[]):Map<string,ReachableCell>{
 return runUps(actor,encounter,tiles,state);
}
export function longJumpRequest(id:string,actorId:string,x:number,y:number):ActionRequest{
 return {id,actorId,actionId:LONG_JUMP,targetIds:[],choices:{x,y}};
}
function plan(state:readonly Combatant[],s:Selection,geometry?:GroundGeometry){
 const actor=state.find(c=>c.id===s.actorId);
 if(!actor||!geometry?.movementConsequences||geometry.movementConsequences.turnOwnerId!==actor.id)return;
 const way=runUps(actor,geometry.encounter,geometry.tileMap,state).get(tileKey(s.x,s.y));if(!way)return;
 const {dx,dy}=way,path=runway(actor,dx,dy);
 const first=planGroundMovement(state,actor.id,'stride',actor.x+dx*2,actor.y+dy*2,geometry,path);
 if(first.route!=='resolver')return;
 const projected=projectGroundMove(state,actor.id,first,geometry);
 const second=planGroundMovement(projected,actor.id,'long_jump',s.x,s.y,geometry);
 if(second.route!=='resolver')return;
 return {first,second};
}
type Saved={kind:'run-up-jump-v1';activity:ReturnType<typeof createActivity>;selection:Selection;first:Move;move:Move;child?:{id:string;continuation:Json}};
export function createRunUpJumpHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):Selection=>({actorId:i.action.context.actorId,x:Number(i.action.context.facts['jump.x']??NaN),y:Number(i.action.context.facts['jump.y']??NaN)});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>plan(state,select(i),geometry)?[]:[{code:'unsupported-run-up-jump',ruleId:LONG_JUMP,message:'Requires a legal straight run-up and landing on your turn',source:longJumpDefinition.source}];
 const program={id:'run-up-jump',mapTiming:'sequential',steps:[{actionId:stride.id,binding:{intent:'move'}},{actionId:checkedLeap.id,binding:{intent:'move'}}]} as const;
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!geometry||saved.activity.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(program)||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid run-up jump continuation');
  const child=(id:string,index:number)=>activityChildInvocation(parent,id,index===0?stride:checkedLeap,movementChildFacts(saved.move));
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index===0){saved.move=saved.first;return 'ready';}
    const actor=working.find(c=>c.id===s.actorId);
    if(!actor||actor.x!==saved.first.x||actor.y!==saved.first.y||actor.zFt!==saved.first.zFt)return 'interrupt';
    const next=planGroundMovement(working,s.actorId,'long_jump',s.x,s.y,geometry);
    if(next.route!=='resolver')return 'interrupt';
    saved.move=next;return 'ready';
   },
   begin(working,_saved,index,id,rng){const invocation=child(id,index);return movement.validate(working,invocation).length?{status:'disrupted',changes:[],events:[],trace:[]}:movement.begin(working,invocation,rng);},
   resume(working,_saved,index,id,continuation,decision,rng){return movement.resume!(working,child(id,index),continuation,decision,rng);}
  },random,response);
 }
 return {type:'activity.run-up-jump',validate,
  begin(state,i,random){const selection=select(i),p=plan(state,selection,geometry);if(!p)throw Error('Run-up jump unavailable');return run(state,i,{kind:'run-up-jump-v1',activity:createActivity(program,i.action.context.instance!.id),selection,first:p.first,move:p.first},random);},
  resume(state,i,value,decision,random){const saved=structuredClone(value) as unknown as Saved;if(saved?.kind!=='run-up-jump-v1')throw Error('Invalid run-up jump continuation');return run(state,i,saved,random,decision);}
 };
}
