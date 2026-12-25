import {compelledRideable} from '../combat/mountedPair';
import {mountPlan,mountRequest} from './mountAction';
import type {ActionRequest} from '../core/contracts';
import {creatureDistanceFt,getTileElevationFt} from '../combat/gridGeometry';
import {computeReachableCells,reviewedHorizontalFlightCells} from '../combat/reachability';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit} from './combatActionDebit';
import {planGroundMovement,type GroundGeometry} from './groundMovement';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {settleCombatConditionList} from './combatConditionGrants';
import {aquaticBreathRequired} from './aquaticBreath';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,type DieRoller} from '../resolution/checks';

/** Reconcile only grants owned by live sources, and schedule the original
 * source's end-turn release when an air-breathing recipient enters water. */
export function reconcileApproachGrants(state:Combatant[],tiles?:Map<string,GridTile>):Combatant[]{
 if(!state.some(c=>c.conditions.some(g=>g.compelledApproach)))return state;
 return state.map(a=>{
  if(!a.conditions.some(g=>g.compelledApproach))return a;
  const conditions=a.conditions.flatMap(g=>{
   if(!g.compelledApproach)return [g];
   if(!state.some(s=>s.id===g.sourceId&&!s.defeated))return [];
   if(g.compelledApproach.avoidWater&&tiles&&aquaticBreathRequired(a,tiles))return [{...g,durationRounds:1,expiresOnId:g.sourceId,expiresAt:'end' as const}];
   return [g];
  });
  return conditions.length===a.conditions.length&&conditions.every((g,i)=>g===a.conditions[i])?a:settleCombatConditionList(a,conditions);
 });
}

/** Critical approach compulsion permits a repeat of the originating save
 * after the source attacks or suffocation starts. No fabricated DC. */
export function recoverApproachGrants(state:Combatant[],recipientId:string,roll:DieRoller,onSave:(natural:number,total:number,dc:number,degree:string)=>void):Combatant[]{
 return state.map(a=>{
  if(a.id!==recipientId||a.defeated)return a;
  const conditions=a.conditions.flatMap(g=>{
   const p=g.compelledApproach,save=g.effectSave,source=state.find(c=>c.id===g.sourceId&&!c.defeated);
   if(!p||p.avoidWater||p.endsWhenAttacked||!save||!source||!p.retryPending&&a.aquaticBreath?.remaining!==0)return [g];
   const natural=roll(20),check=resolveRolledEffectSave(a,save.save,natural,save.dc,save.traits,[],source.traits,{magical:true});
   const degree=applyIncapacitation({source:{kind:'non-spell',generatingLevel:source.level},targetLevel:a.level,checkRole:'target-resisting',traits:save.traits},check.degree).degree;
   onSave(natural,check.rollTotal,save.dc,degree);
   if(degree==='success'||degree==='criticalSuccess')return [];
   return [{...g,compelledApproach:{avoidWater:false}}];
  });
  return conditions.length===a.conditions.length&&conditions.every((g,i)=>g===a.conditions[i])?a:settleCombatConditionList(a,conditions);
 });
}

/** A compelled creature must spend an available action on real approach
 * movement before ending its turn. Select only ordinary legal native actions;
 * unreachable sources and exhausted/incapacitated recipients can end normally.
 * The board executes the returned request through the shared dispatcher. */
export function activeApproachSource(state:readonly Combatant[],actorId:string){
 const actor=state.find(a=>a.id===actorId);
 const grant=actor?.conditions.find(c=>c.compelledApproach&&c.sourceId);
 const source=grant&&state.find(c=>c.id===grant.sourceId&&!c.defeated);
 if(!actor||!source||cannotAct(actor)||(creatureDistanceFt(actor,source)<=5&&!compelledRideable(actor,source))||
    !['stride','swim','fly','climb','crawl','stand','mount'].some(mode=>planCombatActionDebit(state,actor.id,1,0,mode)))return;
 return {actor,source};
}
export function compelledApproachAction(state:readonly Combatant[],actorId:string,g:GroundGeometry,requestId:string):ActionRequest|undefined{
 const active=activeApproachSource(state,actorId);
 if(!active)return;
 const {actor,source}=active;
 if(creatureDistanceFt(actor,source)<=5){
  if(planCombatActionDebit(state,actor.id,1,0,'mount')&&mountPlan(state,actor.id,source.id,false,g.strike))return mountRequest(requestId,actorId,source.id,false);
  return;
 }
 const now=g.strike?.nowSeconds??g.nowSeconds;
 const candidates:{request:ActionRequest;distance:number;cost:number}[]=[];
 for(const mode of ['stride','swim','fly','climb','crawl'] as const){
  if(!planCombatActionDebit(state,actor.id,1,0,mode))continue;
  const cells=mode==='fly'?reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,state,undefined,now):
   computeReachableCells(actor,g.encounter,g.tileMap,[...state],mode,undefined,false,undefined,5,now);
  for(const [key,cell] of cells){
   const [x,y]=key.split(',').map(Number);
   const distance=creatureDistanceFt({...actor,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},source);
   if(distance>=creatureDistanceFt(actor,source))continue;
   if(planGroundMovement(state,actorId,mode,x,y,g,cell.path).route==='resolver')candidates.push({request:{id:requestId,actorId,actionId:'basic:'+mode,targetIds:[],choices:{x,y,path:[...cell.path]}},distance,cost:cell.cost});
  }
 }
 candidates.sort((a,b)=>a.distance-b.distance||a.cost-b.cost);
 if(candidates.length)return candidates[0].request;
 // If prone and unable to crawl toward the source, get up through Stand.
 if(actor.conditions.some(c=>c.name==='Prone')&&planCombatActionDebit(state,actorId,1,0,'stand')&&!combatActionRestrictions(actor,{id:'basic:stand',traits:['move']}).length)return {id:requestId,actorId,actionId:'basic:stand',targetIds:[]};
}
