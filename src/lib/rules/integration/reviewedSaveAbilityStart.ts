import {OVERFLOW_USE} from './kineticistJunctions';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,EventResolution,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import type {MutationPort} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {createCastReactionStart} from './spellCastReaction';
import {rootManipulateReactionIssue,rootReactionWindowsEnabled} from './manipulateReactionDriver';
import type {Countercast} from './preparedCounteractReaction';
import {projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {rollAbilityRecharge} from './abilityResources';
import {isOwnedSaveAbility,isEnemySaveSpell,type SaveAbility} from './reviewedSaveAbilityDefinition';

const ground=(g:StrikeGeometry)=>({encounter:g.encounter,tileMap:g.tileMap,strike:g});
/** A Manipulate save ability (an enemy's cast cantrip included) next to a
 * Reactive Strike threat uses the shared casting window, like player casts;
 * only a threat the shared driver cannot execute keeps it unavailable. */
export function saveAbilityReactionIssue(state:readonly Combatant[],actor:Combatant,d:SaveAbility,g:StrikeGeometry){
 return d.traits.includes('manipulate')?rootManipulateReactionIssue(state,actor,ground(g)):undefined;
}

/** Start phase: record authored use and frequency, open the Reactive Strike
 * window for a Manipulate ability, then roll the owner's disruption check. */
export function createSaveAbilityStart(d:SaveAbility,r:ActionRequest,g:StrikeGeometry,mutate:MutationPort<Combatant[]>,hostileExpiry?:(state:readonly Combatant[])=>StateChange[],countercast?:Countercast){
 const event=(data:RuleEvent['data']):RuleEvent=>({id:r.id+':disruption',type:'check.after',transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:r.targetIds,data});
 const disruption=(state:readonly Combatant[],random:RandomSource):EventResolution=>{
  const actor=state.find(a=>a.id===r.actorId)!;
  const requirement=actionDisruption(projectCombatConditions(actor),{id:d.id,traits:d.traits,castsSpell:isEnemySaveSpell(d)});
  if(!requirement)return {status:'continue',changes:hostileExpiry?.(state)??[],events:[],trace:[]};
  const flat=resolveFlatCheck(requirement.dc,dieRollerFromRandom(random));
  return {status:flat.success?'continue':'disrupted',changes:flat.success?hostileExpiry?.(state)??[]:[],events:[event({success:flat.success})],trace:[]};
 };
 const cast=countercast||d.traits.includes('manipulate')||d.traits.includes('concentrate')&&rootReactionWindowsEnabled(g)?createCastReactionStart(ground(g),r,d.traits.includes('manipulate')||d.traits.includes('concentrate')&&rootReactionWindowsEnabled(g)&&'concentrate',false,mutate,disruption,countercast):undefined;
 return {
  onStart(state:readonly Combatant[],action:PreparedAction,random:RandomSource):EventResolution{
   const actor=state.find(a=>a.id===r.actorId)!,roll=dieRollerFromRandom(random),changes:StateChange[]=[];
   if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined){
    const delay=rollAbilityRecharge(d.nativeAbility.frequency??'unlimited',roll);
    changes.push({id:r.id+':authored-use',entityId:actor.id,type:'ability.authored-use',source:d.source,data:delay===undefined?{}:{delay}});
   }
   if(isOwnedSaveAbility(d)&&d.traits.includes('overflow'))changes.push({id:r.id+':overflow-use',entityId:actor.id,type:'ability.overflow-use',source:d.source,data:{key:OVERFLOW_USE}});
   if(d.frequency!=='unlimited'){
    const delay=rollAbilityRecharge(d.frequency,roll);
    changes.push({id:r.id+':frequency',entityId:actor.id,type:'ability.frequency',source:d.source,data:delay===undefined?{}:{delay}});
   }
   const working=changes.reduce((s,c)=>mutate(s,c),[...state]);
   const next=cast?cast.open(working,action,random):disruption(working,random);
   return {...next,changes:[...changes,...next.changes??[]]};
  },
  resumeStart:cast?.resume,
 };
}
