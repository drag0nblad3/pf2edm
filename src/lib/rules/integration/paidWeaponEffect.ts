import type {Combatant} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {EventResolution,Json,RandomSource,ReactionDecision,ResolutionOutput,StateChange} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import {STRIKE,strikeSource,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';

type Delivery={weaponId:string;attacks:number};
type EffectBegin=(state:readonly Combatant[],random:RandomSource)=>EventResolution;
type EffectResume=(state:readonly Combatant[],value:Json,decision:ReactionDecision,random:RandomSource,history:Readonly<ResolutionOutput>)=>EventResolution;
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
const add=(before:{changes?:readonly StateChange[];events?:ResolutionOutput['events'];trace?:ResolutionOutput['trace']},after:EventResolution):EventResolution=>({...after,changes:[...before.changes??[],...after.changes??[]],events:[...before.events??[],...after.events??[]],trace:[...before.trace??[],...after.trace??[]]});
/** A paid attack delivers a later effect only if it hits. The root owns
 * payment; Strike and subsequent effect each retain their native defensive
 * windows. One common composition for weapon-delivered on-hit effects. */
export function createPaidWeaponEffect(geometry:StrikeGeometry,delivery:Delivery,mutate:MutationPort<Combatant[]>,effect:EffectBegin,resumeEffect:EffectResume){
 const windows=createStrikeWindows(geometry);
 const childId=(a:PreparedAction)=>a.context.instance!.id+':delivery-strike';
 const afterStrike=(state:readonly Combatant[],a:PreparedAction,r:EventResolution,random:RandomSource,history?:Readonly<ResolutionOutput>):EventResolution=>{
  if(r.status==='pending')return {...r,continuation:json({kind:'paid-weapon-strike-v1',inner:r.continuation})};
  if(r.status==='disrupted')return r;
  const actorId=a.context.actorId,targetId=a.context.targetIds[0];
  const check=[...history?.changes??[],...r.changes].find(c=>c.id===childId(a)+':strike.check'&&c.entityId===actorId&&c.data.targetId===targetId&&c.data.weaponId===delivery.weaponId);
  const map:StateChange={id:childId(a)+':delivery-map',entityId:actorId,type:'strike.debit',source:strikeSource,data:{cost:0,map:delivery.attacks,kind:'ordinary'}};
  const changes=[...r.changes,map],working=changes.reduce((s,c)=>mutate(s,c),[...state]);
  // No spell check on a miss, or when the weapon itself dropped the target.
  if(!check?.data.hit||working.find(t=>t.id===targetId)?.defeated||working.find(t=>t.id===actorId)?.defeated)return {...r,changes};
  const e=effect(working,random);
  return add({...r,changes},e.status==='pending'?{...e,continuation:json({kind:'paid-weapon-effect-v1',inner:e.continuation})}:e);
 };
 return {
  begin(state:readonly Combatant[],a:PreparedAction,random:RandomSource):EventResolution{
   const p=a.context.instance,actor=state.find(c=>c.id===a.context.actorId);
   if(!p||!actor||strikePilotIssues(state,actor.id,a.context.targetIds[0],delivery.weaponId,geometry,'subordinate',0,false,STRIKE,true).length)return {status:'disrupted',changes:[],events:[],trace:[]};
   const result=windows.begin(state,a,{instance:{id:childId(a),rootId:p.rootId,parentId:p.id,actionId:STRIKE,actorId:actor.id,mode:'subordinate'},targetId:a.context.targetIds[0],weaponId:delivery.weaponId,activity:{map:actor.attacksThisTurn,deferMap:true,penalty:0,collectDamage:false}},random);
   return afterStrike(state,a,result,random);
  },
  resume(state:readonly Combatant[],a:PreparedAction,value:Json,decision:ReactionDecision,random:RandomSource,history:Readonly<ResolutionOutput>):EventResolution{
   const saved=value as {kind?:string;inner?:Json};
   if(saved.inner===undefined)throw Error('Missing paid weapon activity continuation');
   if(saved.kind==='paid-weapon-strike-v1')return afterStrike(state,a,windows.resume(state,a,saved.inner,decision,random),random,history);
   if(saved.kind!=='paid-weapon-effect-v1'||!history.changes.some(c=>c.id===childId(a)+':strike.check'&&c.data.hit===true)||!history.changes.some(c=>c.id===childId(a)+':delivery-map'))throw Error('Unbound weapon-delivered effect');
   const next=resumeEffect(state,saved.inner,decision,random,history);
   return next.status==='pending'?{...next,continuation:json({kind:'paid-weapon-effect-v1',inner:next.continuation})}:next;
  }
 };
}
