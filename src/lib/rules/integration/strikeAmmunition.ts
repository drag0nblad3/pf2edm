import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {CompiledAmmunition} from '../effects/compiledAmmunition';
import {readyAmmunition,shotAmmunition} from '../effects/compiledAmmunition';
import {getBurstCells,getEmanationCells} from '../combat/areaGeometry';
import {footprintCorners,occupiedSquareKeys} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {movementSaveContext} from './deadweightMutagenRules';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {strikePush} from './criticalSpecializationFollowups';

/** Everything a piece of activated ammunition does after its Strike hits,
 * beyond the Strike's own damage: a push, a save, a blast or a hold. One
 * receipt keeps every die, and replaying it runs the same code. */
export const STRIKE_AMMUNITION='strike.ammunition-effect';
export interface StrikeAmmunitionPlan {weaponId:string;targetId:string;critical:boolean;corner?:{x:number;y:number}}
const lasting=(p:CompiledAmmunition)=>!!(p.pushFt||p.save||p.area||p.hold);
/** Planned while the piece is still ready, from the saved Strike. */
export function planStrikeAmmunition(attacker:Combatant,weaponId:string,targetId:string,critical:boolean,corner?:{x:number;y:number}):StrikeAmmunitionPlan|undefined{
 const piece=readyAmmunition(attacker,weaponId)?.piece;
 return piece&&lasting(piece)?{weaponId,targetId,critical,...(corner?{corner}:{})}:undefined;
}
interface Settled {state:Combatant[];events:{type:RuleEvent['type'];targetId:string;data:RuleEvent['data']}[]}
function saveAgainst(c:Combatant,actor:Combatant,piece:CompiledAmmunition,rule:{save:'fortitude'|'reflex'|'will';dc:number;outcomes:unknown},moves:boolean,damaging:boolean,g:StrikeGeometry,roll:DieRoller){
 const natural=checkedDie(roll,20);
 const result=resolveRolledEffectSave(c,rule.save,natural,rule.dc,piece.traits,ancestryRecallSaveModifiers(c,actor),actor.traits,
  {magical:piece.traits.includes('magical'),damaging,originId:actor.id,movement:moves?{...movementSaveContext(rule.outcomes as Parameters<typeof movementSaveContext>[0]),forcedMovement:true}:movementSaveContext(rule.outcomes as Parameters<typeof movementSaveContext>[0]),effectClock:{nowSeconds:g.nowSeconds}});
 return {natural,total:result.rollTotal,degree:result.degree};
}
function run(state:readonly Combatant[],actorId:string,piece:CompiledAmmunition,plan:StrikeAmmunitionPlan,vitality:boolean,id:string,g:StrikeGeometry,roll:DieRoller):Settled{
 let working=[...state];
 const events:Settled['events']=[],actor=state.find(c=>c.id===actorId)!,target=state.find(c=>c.id===plan.targetId)!,magical=piece.traits.includes('magical');
 const live=(cid:string)=>working.find(c=>c.id===cid&&!c.defeated);
 const saved=(c:Combatant,save:string,dc:number,check:{natural:number;total:number;degree:DegreeOfSuccess})=>events.push({type:'check.degree',targetId:c.id,data:{natural:check.natural,dc,total:check.total,degree:check.degree,saveType:save,label:piece.source.name}});
 const settle=(targetId:string,outcome:Parameters<typeof settleSaveOutcome>[1],type:string,degree:DegreeOfSuccess)=>settleSaveOutcome(working,outcome,{originId:actorId,targetId,applicationId:id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,fallbackDamageType:type,criticalDamage:false,saveDegree:degree,
  criticalDamagingSave:degree==='criticalFailure'&&outcome.packets.length>0,magical,tileMap:g.tileMap,damageSource:{directEffectTraits:piece.traits,...(magical?{magical}:{})},regeneration:g.regeneration},roll);
 if(piece.pushFt&&live(target.id))working=[...strikePush(working,actorId,target.id,{feet:piece.pushFt},g,roll).state];
 if(piece.save&&(!piece.save.vitalityOnly||vitality)){
  const c=live(target.id);
  if(c&&!explicitEffectTraitImmunities(c,piece.traits,'limited').length){
   const check=saveAgainst(c,actor,piece,piece.save,false,false,g,roll),outcome=resolveExplicitSaveOutcome(piece.save.outcomes,check.degree,[],{originId:actorId,targetId:c.id});
   saved(c,piece.save.save,piece.save.dc,check);
   working=[...settle(c.id,outcome,'untyped',check.degree).state];
   for(const k of outcome.conditions)if(!explicitConditionImmunity(c,k))events.push({type:'condition.apply',targetId:c.id,data:{condition:k.name,value:k.value??1,label:piece.source.name}});
  }
 }
 if(piece.area){
  const a=piece.area,origin=plan.corner;
  if(a.shape==='burst'&&(!origin||!footprintCorners(target).some(p=>p.x===origin.x&&p.y===origin.y)))throw Error('Invalid blast corner');
  const cells=a.shape==='burst'?getBurstCells(origin!.x,origin!.y,a.feet,g.encounter,g.tileMap):getEmanationCells(target.x,target.y,a.feet,g.encounter,g.tileMap,true,target.size,target.spaceSquares);
  // The target is always caught, whichever corner was chosen.
  const victims=working.filter(c=>!c.defeated&&!c.mergedFamiliar&&!c.burrowDepthFt&&(c.id===target.id?!a.excludesTarget:occupiedSquareKeys(c).some(k=>cells.has(k)))&&Math.abs(c.zFt-target.zFt)<=a.feet).map(c=>c.id);
  const amount=a.damage?rollReviewedFormula(a.damage.formula,sides=>checkedDie(roll,sides)):0;
  for(const vid of victims){
   const c=live(vid);
   if(!c||explicitEffectTraitImmunities(c,piece.traits,'limited').length&&!a.damage)continue;
   const check=saveAgainst(c,actor,piece,a,!!a.push,!!a.damage,g,roll);
   saved(c,a.save,a.dc,check);
   if(a.damage){
    const outcome=resolveExplicitSaveOutcome(a.outcomes,check.degree,[{amount,type:a.damage.type}],{originId:actorId,targetId:vid}),before=c.currentHp,result=settle(vid,outcome,a.damage.type,check.degree);
    working=[...result.state];
    events.push({type:'damage.after',targetId:vid,data:{amount:outcome.packets.reduce((n,p)=>n+p.amount,0),hpLost:Math.max(0,before-(working.find(x=>x.id===vid)?.currentHp??0)),damageType:a.damage.type,label:piece.source.name}});
   }
   const feet=a.push&&(check.degree==='failure'?a.push.failure:check.degree==='criticalFailure'?a.push.criticalFailure:0);
   if(feet)working=[...strikePush(working,target.id,vid,{feet},g,roll).state];
  }
 }
 if(piece.hold){
  const c=live(target.id),h=piece.hold;
  const rounds=rollReviewedFormula(h.rounds,sides=>checkedDie(roll,sides));
  const base={sourceId:actorId,applicationId:id,escapeBound:true as const,spellDC:h.escapeDC};
  const grants:ConditionInstance[]=[{name:'Escape-bound Speed Penalty',...base,conditionSpeedPenaltyFt:-h.speedPenaltyFt,durationRounds:rounds,expiresOnId:actorId,expiresAt:'start'},...(plan.critical&&h.criticalImmobilized?[{name:'Immobilized' as const,...base}]:[])];
  if(c)for(const k of grants.filter(k=>!explicitConditionImmunity(c,k))){
   working=[...settleCombatConditionGrants(working,c.id,[k],undefined,false,g.nowSeconds)];
   events.push({type:'condition.apply',targetId:c.id,data:{condition:k.name,value:1,label:piece.source.name}});
  }
 }
 return {state:working,events};
}
export function settleStrikeAmmunition(state:readonly Combatant[],instance:ActionInstance,plan:StrikeAmmunitionPlan,vitality:boolean,g:StrikeGeometry,random:RandomSource){
 const piece=shotAmmunition(state.find(c=>c.id===instance.actorId)!,plan.weaponId,instance.id)?.piece;
 if(!piece)throw Error('Unbound ammunition effect');
 const dice:number[]=[],roll=dieRollerFromRandom(random),id=instance.id+':ammunition';
 const out=run(state,instance.actorId,piece,plan,vitality,id,g,sides=>{const n=roll(sides);dice.push(n);return n;});
 const change:StateChange={id,type:STRIKE_AMMUNITION,entityId:plan.targetId,source:piece.source,data:{actorId:instance.actorId,weaponId:plan.weaponId,critical:plan.critical,...(vitality?{vitality}:{}),...(plan.corner?{corner:{...plan.corner}}:{}),dice}};
 const events:RuleEvent[]=out.events.map((e,i)=>({id:id+':'+i,type:e.type,transactionId:instance.rootId,actorId:e.type==='check.degree'?e.targetId:instance.actorId,actionId:piece.source.id,targetIds:[e.targetId],data:e.data}));
 return {state:out.state,changes:[change],events};
}
export function applyStrikeAmmunition(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===d.actorId),strikeId=change.id.replace(/:ammunition$/,'');
 const piece=actor&&typeof d.weaponId==='string'?shotAmmunition(actor,d.weaponId,strikeId)?.piece:undefined;
 const attempt=actor?.weaponAttemptsThisTurn?.find(h=>h.id===strikeId+':strike.attempt'&&h.weaponId===d.weaponId&&h.targetId===change.entityId);
 if(!piece||change.type!==STRIKE_AMMUNITION||change.source.id!==piece.source.id||!Array.isArray(d.dice)||!state.some(c=>c.id===change.entityId)||
  attempt?.outcome!==(d.critical===true?'criticalSuccess':'success'))throw Error('Invalid ammunition receipt');
 const tape=[...d.dice as number[]];
 const out=run(state,actor!.id,piece,{weaponId:d.weaponId as string,targetId:change.entityId,critical:d.critical===true,...(d.corner?{corner:d.corner as {x:number;y:number}}:{})},d.vitality===true,change.id,g,sides=>{const n=tape.shift();if(!Number.isSafeInteger(n)||n!<1||n!>sides)throw Error('Invalid ammunition die');return n!;});
 if(tape.length)throw Error('Unused ammunition dice');
 return out.state;
}
