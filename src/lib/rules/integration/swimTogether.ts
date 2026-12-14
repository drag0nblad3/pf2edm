import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';

import {computeReachableCells} from '../combat/reachability';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {lookupCreature} from '../../bestiary';

export const SWIM_TOGETHER='creature:sedacthy-swim-together';
const EFFECT='activity.allied-swim';
const root='pathfinder-monster-core:NAKHn3jzuaZTerir';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const text='Requirements The speaker is adjacent to an animal ally\n\n\nEffect The speaker and the animal both Swim, ending their movement adjacent to one another.';
export const swimTogetherDefinition:ActionDefinition={id:SWIM_TOGETHER,source:{id:SWIM_TOGETHER,kind:'creature',name:'Swim Together',origin:root},automation:'automated',traits:{action:[]},costs:[{id:SWIM_TOGETHER+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},effects:[{id:SWIM_TOGETHER+':movement',type:EFFECT,data:{}}]};
const find=(s:readonly Combatant[],id:string)=>s.find(a=>a.id===id);
const live=(a:Combatant)=>!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&!a.masterCombatantId&&!a.mergedFamiliar&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&!combatActionRestrictions(a,{id:'basic:swim',traits:['move']}).length;
function owns(a:Combatant){
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||r?.parentId!==root||r.revision!==revision||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name==='Swim Together'&&v.actions===2&&v.action==='action'&&!v.traits.length&&v.text===text)??[];
 const owned=a.abilities?.filter(v=>v.name==='Swim Together')??[];
 return rows.length===1&&owned.length===1&&owned[0].type==='manual'&&owned[0].actions===2&&owned[0].traits?.length===0&&owned[0].description==='Published rule (manual unless separately automated): '+text;
}
const adjacent=(a:Combatant,b:Combatant)=>creatureDistanceFt(a,b)<=5&&(a.zFt??0)===(b.zFt??0);
function pair(s:readonly Combatant[],actorId:string,allyId:string,g:GroundGeometry,initial:boolean){
 const a=find(s,actorId),b=find(s,allyId);
 if(!a||!b||a.id===b.id||!owns(a)||!live(a)||!live(b)||g.strike?.turnOwnerId!==a.id||a.side!==b.side||!b.traits?.includes('animal')||reviewedSwimSpeed(a)===undefined||reviewedSwimSpeed(b)===undefined)return;
 if(initial&&(!adjacent(a,b)||checkCreatureLine(a,b,g.tileMap,5,true).blocked))return;
 return {a,b};
}
/** Trusted child-only authority. Keep the actual initiative owner in Strike
 * geometry, so off-turn MAP, reactions and round lifecycles stay correct. */
const delegated=(g:GroundGeometry,allyId:string):GroundGeometry=>({...g,delegatedSwimActorId:allyId});
export type SwimTogetherSelection={allyId:string;firstX:number;firstY:number;secondX:number;secondY:number};
export function swimTogetherRequest(id:string,actorId:string,s:SwimTogetherSelection):ActionRequest{return {id,actorId,actionId:SWIM_TOGETHER,targetIds:[s.allyId],choices:{firstX:s.firstX,firstY:s.firstY,secondX:s.secondX,secondY:s.secondY}};}
type Move=Extract<GroundPlan,{route:'resolver'}>;
function plan(s:readonly Combatant[],id:string,q:SwimTogetherSelection,g:GroundGeometry){
 const p=pair(s,id,q.allyId,g,true);if(!p)return;
 const first=planGroundMovement(s,id,'swim',q.firstX,q.firstY,g);if(first.route!=='resolver'||first.path.length<2)return;
 const working=projectGroundMove(s,id,first,g);
 const childGeometry=delegated(g,q.allyId);
 const second=planGroundMovement(working,q.allyId,'swim',q.secondX,q.secondY,childGeometry);if(second.route!=='resolver'||second.path.length<2)return;
 const final=projectGroundMove(working,q.allyId,second,childGeometry);
 if(!adjacent(find(final,id)!,find(final,q.allyId)!))return;
 return {first,second};
}
const json=(x:unknown)=>JSON.stringify(x);
function selection(i:EffectInvocation):SwimTogetherSelection|undefined{
 const c=i.action.context,f=c.facts;
 if(c.targetIds.length!==1||!['firstX','firstY','secondX','secondY'].every(k=>Number.isSafeInteger(f['activity.'+k])))return;
 return {allyId:c.targetIds[0],firstX:Number(f['activity.firstX']),firstY:Number(f['activity.firstY']),secondX:Number(f['activity.secondX']),secondY:Number(f['activity.secondY'])};
}
type Saved=SequentialContinuation&{kind:'allied-swim-v1';selection:SwimTogetherSelection;move?:Move};
export function createSwimTogetherHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,swim:ActionDefinition,createBoardMovementHandler:(geometry:GroundGeometry)=>EffectHandler<Combatant[]>):EffectHandler<Combatant[]>{
 const activityPlan={id:EFFECT,mapTiming:'sequential' as const,steps:[{actionId:swim.id},{actionId:swim.id}]};
 const canonical=(i:EffectInvocation)=>i.action.context.instance?.mode==='ordinary'&&i.targetId===undefined&&json(i.action.definition)===json(swimTogetherDefinition)&&json(i.effect)===json(swimTogetherDefinition.effects[0]);
 const preflight=(s:readonly Combatant[],i:EffectInvocation)=>{const q=selection(i);return g&&q&&canonical(i)&&plan(s,i.action.context.actorId,q,g)?q:undefined;};
 function run(s:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,q=selection(i);
  if(!g||!parent||!q||!canonical(i)||saved.kind!=='allied-swim-v1'||saved.activity.instanceId!==parent.id||json(saved.activity.plan)!==json(activityPlan)||json(saved.selection)!==json(q))throw Error('Invalid allied swim continuation');
  const id=parent.actorId;
  const geometryFor=(n:number)=>n===0?g:delegated(g,q.allyId);
  const actorFor=(n:number)=>n===0?id:q.allyId;
  const child=(childId:string,n:number)=>activityChildInvocation({...parent,actorId:actorFor(n)},childId,swim,movementChildFacts(saved.move!));
  return runSequentialActivity(s,saved,{
   mutate,
   prepare(working,_saved,n){
    if(!pair(working,id,q.allyId,g,n===0))return 'interrupt';
    const move=planGroundMovement(working,actorFor(n),'swim',n===0?q.firstX:q.secondX,n===0?q.firstY:q.secondY,geometryFor(n));
    if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
    if(n===1&&!adjacent(find(working,id)!,{...find(working,q.allyId)!,x:move.x,y:move.y,zFt:move.zFt}))return 'interrupt';
    saved.move=move;return 'ready';
   },
   begin(working,_saved,n,childId,rng){return createBoardMovementHandler(geometryFor(n)).begin(working,child(childId,n),rng);},
   resume(working,_saved,n,childId,value,decision,rng){if(!saved.move)throw Error('Missing allied Swim path');return createBoardMovementHandler(geometryFor(n)).resume!(working,child(childId,n),value,decision,rng);},
   finished(){delete saved.move;}
  },random,response);
 }
 return {type:EFFECT,validate(s,i){return preflight(s,i)?[]:[{code:'allied-swim-unavailable',ruleId:i.effect.id,message:'Adjacent aquatic animal and two legal adjacent ending positions required'}];},
  begin(s,i,rng){const q=preflight(s,i);if(!q)throw Error('Allied Swim unavailable');return run(s,i,{kind:'allied-swim-v1',selection:q,activity:createActivity(activityPlan,i.action.context.instance!.id)},rng);},
  resume(s,i,value,decision,rng){return run(s,i,structuredClone(value) as unknown as Saved,rng,decision);}
 };
}
/** Bound search: ordinary movement is still preferable unless both allies
 * advance toward the target. No extra action or reaction for the animal. */
export function chooseSwimTogether(a:Combatant,state:readonly Combatant[],target:Combatant,g:GroundGeometry):SwimTogetherSelection|undefined{
 if(a.actionsRemaining<2||!owns(a))return;
 const cells=(actor:Combatant,s:readonly Combatant[])=>[...computeReachableCells(actor,g.encounter,g.tileMap,[...s],'swim')].flatMap(([key,c])=>{const [x,y]=key.split(',').map(Number);return c.path.length>1?[{x,y,d:creatureDistanceFt({...actor,x,y},target)}]:[];}).sort((l,r)=>l.d-r.d||l.x-r.x||l.y-r.y);
 let best=Infinity,selected:SwimTogetherSelection|undefined;
 for(const b of state){if(!pair(state,a.id,b.id,g,true))continue;
  for(const first of cells(a,state).slice(0,8)){if(first.d>=creatureDistanceFt(a,target))continue;
   const move=planGroundMovement(state,a.id,'swim',first.x,first.y,g);if(move.route!=='resolver')continue;
   const working=projectGroundMove(state,a.id,move,g);
   for(const second of cells(b,working).slice(0,12)){if(second.d>=creatureDistanceFt(b,target)||first.d+second.d>=best)continue;
    const q={allyId:b.id,firstX:first.x,firstY:first.y,secondX:second.x,secondY:second.y};
    if(!plan(state,a.id,q,g))continue;
    best=first.d+second.d;selected=q;
   }
  }
 }
 return selected;
}
