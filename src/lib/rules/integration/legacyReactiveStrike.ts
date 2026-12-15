import {unseenStateFor} from '../combat/conditionState';
import {grindylowExtraReactionEligible} from './grindylowReaction';
import {shieldedStrideActive} from '../combat/classFeatPassives';
import {springTrapActive} from './gunslingerInitiativeDeeds';
import {kroothTailRestricted,reviewedKroothTail} from './krooth';
import { meleeReachFt } from '../combat/sizeEffects';
import { withinCreatureReach } from '../combat/gridGeometry';
import { combatReactionEligible } from './combatReactionDebit';
import { hasActionGrant } from '../imports/actionGrants';
import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import type { RuleEvent, TraitRef } from '../core/contracts';
import { matchReactionTrigger } from '../resolution/reactionTriggers.mjs';
import { weaponReady } from '../../playerRules';

export type LegacyTriggerPhase = 'manipulate'|'ranged'|'departure'|'stationary';
type Point = Pick<Combatant,'x'|'y'|'zFt'>;
/** Project the existing board's authoritative data into Agent E's matcher.
 * This only discovers eligible reactions; the legacy Strike executor still
 * owns their execution and no new reaction resources are created. */
export function reactiveStrikeCandidates(actor:Combatant, from:Point, combatants:readonly Combatant[], phase:LegacyTriggerPhase,
  clearLine:(reactor:Combatant,point:Point)=>boolean,clock?:{turnOwnerId:string|undefined;round:number|undefined;encounter?:{id:string}}):{reactor:Combatant;weapon:WeaponAttack}[]{
  if(phase!=='manipulate'&&springTrapActive(actor,clock?.turnOwnerId,clock?.round))return [];
  const traits:TraitRef[]=phase==='manipulate'?[{id:'manipulate'}]:phase==='departure'||phase==='stationary'?[{id:'move'}]:[];
  const event:RuleEvent={id:'legacy:trigger',transactionId:'legacy:trigger',actorId:actor.id,actionId:'legacy:'+phase,
    targetIds:[],type:phase==='manipulate'?'action.started':phase==='ranged'?'check.before':phase==='departure'?'movement.leave':'action.completed',data:{}};
  const found:{reactor:Combatant;weapon:WeaponAttack}[]=[];
  for(const reactor of combatants){
    // PC and ally belong to the same faction.
    if((reactor.side==='enemy')===(actor.side==='enemy')||!hasActionGrant(reactor,'reaction:reactive-strike')||
      reactor.side==='pc'&&reactor.reserveReactiveStrike||unseenStateFor(actor,reactor)==='undetected'||!clearLine(reactor,from))continue;
    const weapon=reactor.weapons.filter(w=>!w.isRanged&&weaponReady(reactor,w)&&(combatReactionEligible(reactor,{id:'strike',traits:['attack']})||grindylowExtraReactionEligible(reactor,w,clock?.encounter?.id))&&(!kroothTailRestricted(reactor)||reviewedKroothTail(reactor,w))&&
      withinCreatureReach(reactor,{...actor,...from},meleeReachFt(reactor,w)))
      .sort((a,b)=>b.attackBonus-a.attackBonus)[0];
    if(!weapon)continue;
    const match=matchReactionTrigger('reactive-strike',event,reactor.id,{
      actionTraits:traits,inMeleeReach:true,checkKind:phase==='ranged'?'attack':undefined,
      rangedAttack:phase==='ranged',voluntaryMove:phase==='departure'||phase==='stationary',leftSquare:phase==='departure',
    });
    if(match.eligible)found.push({reactor,weapon});
  }
  return found;
}

/** One suppression policy for route classification, legacy execution and previews. */
export function movementSuppressesReactions(actor:Combatant,mode:string,costFt:number,effectiveSpeedFt=actor.speedFt,hasAlternateSpeed=false):boolean{
 if(mode==='step'||mode==='running_reload_step')return true;
 if(costFt>effectiveSpeedFt/2)return false;
 const land=['stride','sudden_charge','running_reload_stride'].includes(mode);
 const mobility=!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='mobility'&&f.level<=actor.level);
 return mobility&&(land||hasAlternateSpeed&&['climb','fly','swim'].includes(mode))||
 shieldedStrideActive(actor)&&(land||hasAlternateSpeed&&['fly','swim'].includes(mode));
}
