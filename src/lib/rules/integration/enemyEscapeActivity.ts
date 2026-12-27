import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,EventResolution,Json} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createEnemyEscapeHandler,nativeEnemyEscapeChoice,ENEMY_ESCAPE} from './enemyEscape';
import {planGroundMovement,type GroundGeometry,type GroundPlan} from './groundMovement';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {creatureDistanceFt,tileKey,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {cannotAct} from '../combat/conditionState';
import {canOfferReaction,weaponReady} from '../../playerRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {STRIKE,resolvePilotStrike} from './atomicStrike';
import {staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';

export const CLINCH_STRIKE_ID='feats:74PGpEAVNS5xUDA3';
/** Wrestler L6 Clinch Strike: unarmed melee weapon ready in reach when a held foe Escapes. */
export function clinchStrikeWeapon(state:readonly Combatant[],grapplerId:string|undefined,escaperId:string):WeaponAttack|undefined{
 const grappler=grapplerId?state.find(c=>c.id===grapplerId):undefined,escaper=state.find(c=>c.id===escaperId);
 if(!grappler||!escaper||grappler.side!=='pc'||grappler.defeated||escaper.defeated||grappler.id===escaper.id)return;
 if(!canOfferReaction(grappler)||cannotAct(grappler)||!ownsPublishedFeat(grappler,CLINCH_STRIKE_ID,['Archetype','Class']))return;
 return grappler.weapons.find(w=>!w.isRanged&&weaponReady(grappler,w)&&w.traits?.some(t=>t.trim().toLowerCase()==='unarmed')&&withinCreatureReach(grappler,escaper,meleeReachFt(grappler,w)));
}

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
  if(result.status!=='continue')return result;
  const escaped=result.changes?.find(c=>c.type==='enemy.escape'&&(c.data.degree==='success'||c.data.degree==='criticalSuccess'));
  if(!escaped)return result;
  let working=applyChanges(structuredClone(state) as Combatant[],result.changes??[],mutate,new Set<string>());
  let changes=[...result.changes??[]],events=[...result.events??[]],trace=[...result.trace??[]];
  const clinchWeapon=clinchStrikeWeapon(working,sourceId,i.action.context.actorId);
  if(clinchWeapon&&sourceId&&g.strike){
   const struck=resolvePilotStrike(working,{id:i.occurrenceId+':clinch-strike',rootId:i.action.context.instance!.rootId,parentId:i.action.context.instance!.id,actorId:sourceId,actionId:STRIKE,mode:'reaction'},i.action.context.actorId,clinchWeapon.id,{...g.strike,outcomeWindows:false},random);
   if(struck.status==='continue'&&struck.changes?.length){
    working=applyChanges(working,struck.changes,mutate,new Set<string>());
    changes=[...changes,...struck.changes];events=[...events,...struck.events??[]];trace=[...trace,...struck.trace??[]];
   }
  }
  if(i.action.context.facts['escape.stride']!==true||escaped.data.degree!=='criticalSuccess'||working.find(c=>c.id===i.action.context.actorId)?.defeated){
   return {...result,changes,events,trace};
  }
  const move=retreat(working,i.action.context.actorId,sourceId,g);
  if(!move)return {...result,changes,events,trace};
  const invocation=child(i,move);
  if(movement.validate(working,invocation).length)return {...result,changes,events,trace};
  const moved=wrap(i,move,movement.begin(working,invocation,random));
  return {...moved,changes:[...changes,...moved.changes??[]],events:[...events,...moved.events??[]],trace:[...trace,...moved.trace??[]]};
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
