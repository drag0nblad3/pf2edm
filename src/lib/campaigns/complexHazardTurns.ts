import type {Combatant} from '../../types/pf2e';
import {planPersistentDamageBatch} from '../rules/integration/persistentDamage';
import {applyCombatDamage} from '../rules/integration/combatDamage';
import {getConditionValue,recoverLiveActorTurn,tickConditionDurations,reduceLiveCondition} from '../rules/combat/conditionState';
import {ownedRecoveryCheckDC,settleDyingRecovery,settleHeroicRecovery} from '../rules/integration/dyingState';
import {resolveCheck,type DieRoller} from '../rules/resolution/checks';
import {advanceCombatOwnedEffects} from '../rules/integration/liveCompiledEffects';
import {ancestryFrightenedReduction} from '../ancestryFeatEffects';

/** Ordinary isolated-hazard turn boundaries use existing persistent damage,
 * Dying, frightened, elapsed duration and action recovery owners. There
 * are no companion turns, summons, regeneration or alternate initiative
 * authorities admitted by the campaign actor projection. */
export function startHazardPcTurn(actors:Combatant[],id:string,roll:DieRoller,heroic=false){
 let next=tickConditionDurations(actors,[id],'start').combatants;
 return next.map(a=>{
  if(a.id!==id)return a;
  let actor=a;
  if(!actor.defeated&&getConditionValue(actor,'Dying')>0){
   if(heroic){const settled=settleHeroicRecovery(actor);if(settled)actor=settled;}
   else actor=settleDyingRecovery(actor,resolveCheck({baseModifier:0,dc:ownedRecoveryCheckDC(actor,getConditionValue(actor,'Dying'))},roll).degree).actor;
  }
  return {...recoverLiveActorTurn(actor),reactionAvailable:false,attacksThisTurn:0,diagonalStepsThisTurn:0};
 });
}
export function endHazardPcTurn(actors:Combatant[],id:string,roll:DieRoller,nowSeconds?:number){
 const actor=actors.find(a=>a.id===id);
 if(!actor)return actors;
 const ticks=actor.defeated?[]:planPersistentDamageBatch(actor.conditions,roll);
 let next=ticks.length?applyCombatDamage(actors,{targetId:id,rawDamage:ticks.reduce((sum,t)=>sum+t.rawDamage,0),damageType:ticks[0].type,
  extra:{nowSeconds,packets:ticks.map(t=>({type:t.type,amount:t.rawDamage})),persistentRecovery:ticks.map(t=>t.condition)}},id,roll).state:actors;
 next=next.map(a=>a.id===id?{...a,actionsRemaining:0,quickenedAction:false,reactionAvailable:false,
  conditions:reduceLiveCondition(a.conditions,'Frightened',ancestryFrightenedReduction(a))}:a);
 return tickConditionDurations(next,[id],'end').combatants;
}
export function advanceHazardPcClock(actors:Combatant[],nowSeconds:number){
 return actors.map(a=>advanceCombatOwnedEffects(a,{kind:'time',nowSeconds}));
}
