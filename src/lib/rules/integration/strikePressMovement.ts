import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {BRUTISH_SHOVE,DRAGGING_STRIKE,SLEEK_REPOSITION} from './strikeFeatEligibility';
import {rollStrikePush,replayStrikePush} from './criticalSpecializationFollowups';
import {applyNonTraversalPlacement,forcedMovementPermission,settleForcedMovementPath,type ForcedMovementPoint,type ForcedMovementResult} from '../combat/legacyBoardMovement';
import {repositionOptions} from '../combat/reposition';
import {canPlaceFootprint,creatureDistanceFt,creatureSizeRank,footprintStepFits,getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {isRecord} from '../core/predicates';

/**
 * Movement riders of fighter press Strikes that hit a target no larger than
 * the attacker, settled after the Strike's damage:
 * - Brutish Shove (feats:gt9pvIicabSOe6pB): an automatic Shove, 5 feet or up
 *   to 10 on a critical hit; the fighter may Stride after it the same distance
 *   and direction, without triggering reactions.
 * - Dragging Strike (feats:yAgFDUU8HfVK4KTy): pull the target 5 feet toward
 *   you; you may move the same distance in the same direction (no reactions).
 * - Sleek Reposition (feats:Bm8votckjbge54bl): an automatic Reposition, 5 feet
 *   or up to 10 on a critical hit, within the weapon's reach.
 * The choice is declared with the Strike (choices.pressMove). Without one,
 * a Shove pushes the full distance without following, a Dragging Strike pulls
 * and follows, and a Reposition does not move the target.
 */
export const PRESS_MOVE='strike.press-move';
export type PressMoveKind='shove'|'pull'|'reposition';
export interface PressMoveChoice {readonly feet?:number;readonly follow?:boolean;readonly square?:{readonly x:number;readonly y:number}}
export interface PressMovePlan {readonly kind:PressMoveKind;readonly weaponId:string;readonly critical:boolean;readonly choice?:PressMoveChoice}
const int=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n);
export function pressMoveChoice(v:unknown):PressMoveChoice|undefined{
 if(!isRecord(v)||Object.keys(v).some(k=>!['feet','follow','square'].includes(k)))return;
 if(v.feet!==undefined&&![0,5,10].includes(v.feet as number))return;
 if(v.follow!==undefined&&typeof v.follow!=='boolean')return;
 if(v.square!==undefined&&(!isRecord(v.square)||!int(v.square.x)||!int(v.square.y)||Object.keys(v.square).length!==2))return;
 const sq=v.square as {x:number;y:number}|undefined;
 return {...(v.feet!==undefined?{feet:v.feet as number}:{}),...(v.follow!==undefined?{follow:v.follow as boolean}:{}),...(sq?{square:{x:sq.x,y:sq.y}}:{})};
}
export function pressMoveKind(actionId:string):PressMoveKind|undefined{
 return actionId===BRUTISH_SHOVE?'shove':actionId===DRAGGING_STRIKE?'pull':actionId===SLEEK_REPOSITION?'reposition':undefined;
}
/** The success rider needs a hit against a creature no larger than the attacker. */
export function planPressMove(actionId:string,attacker:Combatant,target:Combatant,weaponId:string,degree:string,choice:PressMoveChoice|undefined):PressMovePlan|undefined{
 const kind=pressMoveKind(actionId);
 if(!kind||degree!=='success'&&degree!=='criticalSuccess'||creatureSizeRank(target.size)>creatureSizeRank(attacker.size))return;
 return {kind,weaponId,critical:degree==='criticalSuccess',...(choice?{choice}:{})};
}
const sources:Record<PressMoveKind,RuleSource>={
 shove:{id:BRUTISH_SHOVE,kind:'feat',name:'Brutish Shove'},
 pull:{id:DRAGGING_STRIKE,kind:'feat',name:'Dragging Strike'},
 reposition:{id:SLEEK_REPOSITION,kind:'feat',name:'Sleek Reposition'}
};
type Pusher=(state:readonly Combatant[],p:{feet:number;vector?:readonly [number,number]})=>ForcedMovementResult&{hits:readonly unknown[];terrain?:Json};
/** A short voluntary move that does not trigger reactions: every intermediate
 * square must be legal, level ground without hazards. */
function stepAlong(state:readonly Combatant[],actorId:string,offsets:readonly {x:number;y:number}[],g:StrikeGeometry):Combatant[]|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.defeated||a.mountedOnId||a.mountedRiderId||a.conditions.some(c=>['Grabbed','Restrained','Immobilized','Paralyzed','Petrified'].includes(c.name)))return;
 let prev=a;
 for(const o of offsets){
  const next={...a,x:a.x+o.x,y:a.y+o.y};
  if(getTileElevationFt(next.x,next.y,g.tileMap)!==a.zFt||!footprintStepFits(prev,next,g.encounter,g.tileMap)||!canPlaceFootprint(next,g.encounter,g.tileMap,state)||
   occupiedSquareKeys(next).some(k=>{const t=g.tileMap.get(k);return t?.terrain==='hazard'||(t?.elevationFt??0)!==a.zFt;}))return;
  prev=next;
 }
 return applyNonTraversalPlacement(state,actorId,{x:prev.x,y:prev.y,zFt:a.zFt});
}
interface Outcome {state:Combatant[];data:Record<string,Json>;hits:readonly unknown[]}
function run(state:readonly Combatant[],a:Combatant,t:Combatant,p:PressMovePlan,g:StrikeGeometry,pusher:Pusher,followDecision?:boolean):Outcome|undefined{
 const w=a.weapons.find(x=>x.id===p.weaponId);
 if(!w||t.defeated||a.defeated)return;
 if(p.kind==='reposition'){
  const square=p.choice?.square;
  if(!square||forcedMovementPermission(state,t).status!=='allowed')return;
  const max=p.critical?10:5;
  const path=repositionOptions(a,t,meleeReachFt(a,w),max,state,g.encounter,g.tileMap).find(o=>o.x===square.x&&o.y===square.y&&o.distanceFt<=max);
  if(!path)return;
  const moved=settleForcedMovementPath(state,t.id,path.path,g.encounter,g.tileMap),after=moved.find(c=>c.id===t.id);
  if(after?.x!==square.x||after.y!==square.y)return;
  return {state:moved,data:{x:square.x,y:square.y},hits:[]};
 }
 if(p.kind==='shove'){
  const max=p.critical?10:5,feet=Math.min(p.choice?.feet??max,max);
  if(feet<=0)return;
  const r=pusher(state,{feet});
  const moved=r.state.find(c=>c.id===t.id);
  if(r.status!=='moved'||!moved)return;
  const follow=followDecision??p.choice?.follow===true;
  const followed=follow&&!a.defeated?stepAlong(r.state,a.id,(r.path??[]).map(q=>({x:q.x-t.x,y:q.y-t.y})),g):undefined;
  if(followDecision&&!followed)throw Error('Invalid Brutish Shove follow receipt');
  const final=followed??r.state,me=final.find(c=>c.id===a.id)!;
  return {state:final,hits:r.hits,data:{feet,distanceFt:r.distanceFt,x:moved.x,y:moved.y,followed:!!followed,ax:me.x,ay:me.y,...(r.terrain!==undefined?{terrain:r.terrain}:{})}};
 }
 // Pull: both creatures move one square along the target-to-attacker line.
 const v=[Math.sign(a.x-t.x),Math.sign(a.y-t.y)] as const;
 if(!v[0]&&!v[1])return;
 const tryPull=(follow:boolean):Outcome|undefined=>{
  const start=follow?stepAlong(state,a.id,[{x:v[0],y:v[1]}],g):[...state];
  if(!start)return;
  const r=pusher(start,{feet:5,vector:v}),moved=r.state.find(c=>c.id===t.id);
  if(r.status!=='moved'||!moved)return;
  const me=r.state.find(c=>c.id===a.id)!;
  return {state:r.state,hits:r.hits,data:{feet:5,distanceFt:r.distanceFt,x:moved.x,y:moved.y,followed:follow,ax:me.x,ay:me.y,...(r.terrain!==undefined?{terrain:r.terrain}:{})}};
 };
 if(followDecision!==undefined)return tryPull(followDecision);
 return (p.choice?.follow??true)?tryPull(true)??tryPull(false):tryPull(false);
}
export function settlePressMove(state:readonly Combatant[],instance:ActionInstance,targetId:string,p:PressMovePlan,g:StrikeGeometry,random:RandomSource){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId);
 const none={state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 if(!a||!t||sources[p.kind].id!==instance.actionId)return none;
 // A failed follow attempt rolls no terrain dice, so only the accepted push records evidence.
 const out=run(state,a,t,p,g,(s,q)=>rollStrikePush(s,a.id,t.id,q,g,random));
 if(!out)return none;
 const change:StateChange={id:instance.id+':press-move',type:PRESS_MOVE,entityId:t.id,source:sources[p.kind],data:{actorId:a.id,instanceId:instance.id,weaponId:p.weaponId,kind:p.kind,...(p.choice?{choice:JSON.parse(JSON.stringify(p.choice)) as Json}:{}),...out.data}};
 // Like other Strike pushes, the movement emits no rule event; the receipt carries it.
 const events:RuleEvent[]=[];
 return {state:out.state,changes:[change],events};
}
export function applyPressMoveChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId);
 const kind=d.kind as PressMoveKind;
 const attempt=a?.weaponAttemptsThisTurn?.find(h=>h.id===d.instanceId+':strike.attempt'&&h.weaponId===d.weaponId&&h.targetId===change.entityId);
 const choice=d.choice===undefined?undefined:pressMoveChoice(d.choice);
 if(change.type!==PRESS_MOVE||!a||!t||!(kind in sources)||change.source.id!==sources[kind].id||typeof d.weaponId!=='string'||typeof d.instanceId!=='string'||change.id!==d.instanceId+':press-move'||
  !attempt||!['success','criticalSuccess'].includes(attempt.outcome)||d.choice!==undefined&&!choice||creatureSizeRank(t.size)>creatureSizeRank(a.size))throw Error('Invalid press movement receipt');
 const plan:PressMovePlan={kind,weaponId:d.weaponId,critical:attempt.outcome==='criticalSuccess',...(choice?{choice}:{})};
 const out=run(state,a,t,plan,g,(s,q)=>replayStrikePush(s,a.id,t.id,q,g,d.terrain),kind==='reposition'?undefined:d.followed===true);
 const moved=out?.state.find(c=>c.id===t.id),me=out?.state.find(c=>c.id===a.id);
 if(!out||moved?.x!==d.x||moved.y!==d.y||kind!=='reposition'&&(me?.x!==d.ax||me.y!==d.ay))throw Error('Press movement receipt mismatch');
 return out.state;
}
/** Board default for Sleek Reposition: the legal square that puts the target
 * next to the most of the attacker's allies (flanking setups); none if no
 * square helps. A player can still declare any legal square in the request. */
export function defaultSleekSquare(state:readonly Combatant[],a:Combatant,t:Combatant,weaponId:string,g:Pick<StrikeGeometry,'encounter'|'tileMap'>):{x:number;y:number}|undefined{
 const w=a.weapons.find(x=>x.id===weaponId);
 if(!w)return;
 const allies=state.filter(c=>c.side===a.side&&c.id!==a.id&&!c.defeated);
 const score=(x:number,y:number)=>allies.filter(c=>creatureDistanceFt(c,{...t,x,y})<=5).length;
 const best=repositionOptions(a,t,meleeReachFt(a,w),5,state,g.encounter,g.tileMap).map(o=>({x:o.x,y:o.y,s:score(o.x,o.y)})).sort((p,q)=>q.s-p.s)[0];
 return best&&best.s>score(t.x,t.y)?{x:best.x,y:best.y}:undefined;
}
export type {ForcedMovementPoint};
