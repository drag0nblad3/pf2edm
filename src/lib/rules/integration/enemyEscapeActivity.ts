import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EventResolution,Json} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createEnemyEscapeHandler,nativeEnemyEscapeChoice,ENEMY_ESCAPE} from './enemyEscape';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {creatureDistanceFt,tileKey} from '../combat/gridGeometry';
import {staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';

type Move=Extract<GroundPlan,{route:'resolver'}>;
type Saved={kind:'enemy-escape-stride-v1';parentId:string;move:Move;child:Json;authorityKey?:string};
/** The enemy elects an optional Stride only after actually Escaping. A legal
 * one-square path must cost no more than 5 feet, not merely end 5 feet away.
 * No live restraint source, no tactical retreat; preserve legacy requests. */
function retreat(state:readonly Combatant[],actorId:string,sourceId:string|undefined,g:GroundGeometry):Move|undefined{
 const actor=state.find(a=>a.id===actorId),source=state.find(a=>a.id===sourceId&&!a.defeated);
 if(!actor||!source||actor.id===source.id)return;
 const start=creatureDistanceFt(actor,source),options:Move[]=[];
 for(let y=actor.y-1;y<=actor.y+1;y++)for(let x=actor.x-1;x<=actor.x+1;x++){
  if(x===actor.x&&y===actor.y)continue;
  const move=planGroundMovement(state,actorId,'stride',x,y,g);
  if(move.route==='resolver'&&move.cost<=5&&move.path.length===2&&!move.suppressReactions&&creatureDistanceFt({...actor,x,y,zFt:move.zFt},source)>start)options.push(move);
 }
 return options.sort((a,b)=>creatureDistanceFt({...actor,x:b.x,y:b.y,zFt:b.zFt},source)-creatureDistanceFt({...actor,x:a.x,y:a.y,zFt:a.zFt},source)||a.cost-b.cost||a.x-b.x||a.y-b.y)[0];
}
export function createEnemyEscapeActivity(g:GroundGeometry,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const base=createEnemyEscapeHandler(g.strike!);
 const key=staticRegenerationAuthorityKey(g.strike?.regeneration);
 const child=(i:EffectInvocation,move:Move)=>activityChildInvocation(i.action.context.instance!,i.occurrenceId+':stride',stride,movementChildFacts(move));
 const wrap=(i:EffectInvocation,move:Move,r:EventResolution):EventResolution=>r.status==='pending'?{...r,continuation:{kind:'enemy-escape-stride-v1',parentId:i.action.context.instance!.id,move,child:r.continuation,...(key?{authorityKey:key}:{})} as unknown as Json}:r;
 return {type:ENEMY_ESCAPE,validate:base.validate,begin(state,i,random){
  const sourceId=nativeEnemyEscapeChoice(state,i.action.context.actorId)?.choice.condition.sourceId;
  const result=base.begin(state,i,random);
  if(i.action.context.facts['escape.stride']!==true||result.status!=='continue'||!result.changes?.some(c=>c.type==='enemy.escape'&&c.data.degree==='criticalSuccess'))return result;
  const working=applyChanges(structuredClone(state) as Combatant[],result.changes,mutate,new Set<string>());
  const move=retreat(working,i.action.context.actorId,sourceId,g);
  if(!move)return result;
  const invocation=child(i,move);
  if(movement.validate(working,invocation).length)return result;
  const moved=wrap(i,move,movement.begin(working,invocation,random));
  return {...moved,changes:[...result.changes,...moved.changes??[]],events:[...result.events??[],...moved.events??[]],trace:[...result.trace??[],...moved.trace??[]]};
 },resume(state,i,value,decision,random){
  const saved=value as unknown as Saved,move=saved?.move,a=state.find(c=>c.id===i.action.context.actorId);
  if(!a||i.action.context.facts['escape.stride']!==true||saved.kind!=='enemy-escape-stride-v1'||saved.parentId!==i.action.context.instance?.id||saved.authorityKey!==key||!move||move.route!=='resolver'||move.cost<=0||move.cost>5||move.suppressReactions||move.path.length!==2||move.path[0]!==tileKey(move.fromX,move.fromY)||move.path[1]!==tileKey(move.x,move.y)||Math.max(Math.abs(move.x-move.fromX),Math.abs(move.y-move.fromY))!==1||!movement.resume)throw Error('Invalid Escape Stride continuation');
  // Bind the inner movement continuation to the same one-square plan.
  const inner=saved.child as unknown as {path?:{points?:{x:number;y:number;zFt:number}[];cost?:number;suppressReactions?:boolean};index?:number;progress?:{spentFt:number}};
  const points=inner?.path?.points;
  if(!points||points.length!==2||inner.index!==1||inner.path?.cost!==move.cost||inner.path.suppressReactions!==false||inner.progress?.spentFt!==0||
   tileKey(points[0].x,points[0].y)!==move.path[0]||tileKey(points[1].x,points[1].y)!==move.path[1]||
   points[0].zFt!==a.zFt||points[1].zFt!==move.zFt||a.x!==move.fromX||a.y!==move.fromY)throw Error('Escape Stride child differs from authorized route');
  return wrap(i,move,movement.resume(state,child(i,move),saved.child,decision,random));
 }};
}
