import {IMPLEMENTS_INTERRUPTION,exploitsWith,takesUp} from './implementAdept';
import {hasStoredReaction} from './sustainedGifts';
import { exclusiveScopedEffect } from '../effects/sourceScopedEffects';
import {unseenStateFor} from '../combat/conditionState';
import {extraStrikeReactionEligible} from './extraReactions';
import {mobileShot} from '../combat/levelSixClassFeats';
import {shieldedStrideActive} from '../combat/classFeatPassives';
import {springTrapActive} from './gunslingerInitiativeDeeds';
import {reactionWeaponAllowed} from './reactionStrikeWeapon';
import { meleeReachFt } from '../combat/sizeEffects';
import { withinCreatureReach,isNear} from '../combat/gridGeometry';
import { combatReactionEligible } from './combatReactionDebit';
import { compiledReactions, hasActionGrant } from '../imports/actionGrants';
import type { Combatant, WeaponAttack } from '../../../types/pf2e';
import type { EffectDefinition, RuleEventType, TraitRef } from '../core/contracts';
import {entryReactionBindings,type EntryTriggerBinding} from '../core/entryTriggers';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {compiledEntry} from '../imports/compiledEntries';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {DegreeOfSuccess} from '../../../types/pf2e';
import { weaponReady } from '../../playerRules';

/** Snap Shot (ranger 6): a ranged weapon may make a reaction's melee Strike, as if it had a reach of 5 feet. */
const SNAP_SHOT={source:'feats:0UdHPOv3DX8TY9yb',name:'Snap Shot',className:'ranger',level:6} as const;
/** Mobile Shot Stance lets a loaded ranged weapon make a Reactive Strike within 5 feet too. */
const snapsShot=(a:Combatant,w:WeaponAttack)=>w.isRanged&&!w.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&(ownsReviewedClassFeat(a,SNAP_SHOT,true)||mobileShot(a)&&(w.reload===0||w.loaded));
const SHIELDED_ATTRITION_SOURCE = 'feats:IQGx2nSNsyPGtzYt';

/** 'concentrate' is for an action that has that trait without manipulate. */
export type LegacyTriggerPhase = 'manipulate'|'concentrate'|'ranged'|'departure'|'stationary';
type Point = Pick<Combatant,'x'|'y'|'zFt'>;
/** Project the board's authoritative data into the compiled triggers.
 * This only discovers eligible reactions; the legacy Strike executor still
 * owns their execution and no new reaction resources are created. */
type ReactionStrike={actionId:string;bindings:readonly EntryTriggerBinding[];disrupts:EffectDefinition|undefined};
/** Read once; an entry that is no longer a reaction Strike is a build error. */
const reactionStrikes:readonly ReactionStrike[]=compiledReactions.map(({actionId,entryId},order)=>{
 const bindings=entryReactionBindings({entry:compiledEntry(entryId),ownerId:actionId,applicationId:actionId,order});
 const effects=bindings[0]?.action.effects??[];
 if(!bindings.length||effects[0]?.type!=='reaction.melee-strike'||effects.slice(1).some(e=>e.type!=='action.disrupt')||effects.length>2)
  throw Error('Not a compiled reaction Strike: '+entryId);
 return {actionId,bindings,disrupts:effects[1]};
});
/** A critical hit from this reaction disrupts a trigger of this phase. */
/** The id of a Reactive Strike offered by a reaction window: its event, reactor and weapon. Other Strikes made as reactions carry more. */
export function madeAsReactiveStrike(changeId:string):boolean{
 try{const parts:unknown=JSON.parse(changeId.replace(/:strike\.check$/,''));return Array.isArray(parts)&&parts.length===3;}catch{return false;}
}
export function reactionStrikeDisrupts(actionId:string,phase:'manipulate'|'move'):boolean{
 if(actionId===IMPLEMENTS_INTERRUPTION)return true;
 const disrupts=reactionStrikes.find(r=>r.actionId===actionId)?.disrupts;
 return !!disrupts&&(disrupts.data.triggerTrait===undefined||disrupts.data.triggerTrait===phase);
}
/** Outcome-sensitive departures share the ordinary reaction Strike port. The
 * source's stance is a live requirement, not granted by selecting a reaction. */
const departureOutcomes=[{actionId:'feats:46mkvetP7cdi7LO0',source:'feats:46mkvetP7cdi7LO0',name:'Not So Fast!',className:'guardian',level:4,
 requiredStance:'feats:UKXaMhb9qlPYw1HD',speedPenalty:{success:10,failure:5,criticalSuccess:0,criticalFailure:0},disruptOnCritical:true}] as const;
export function movementStrikeOutcome(actionId:string,degree?:DegreeOfSuccess){
 const profile=departureOutcomes.find(p=>p.actionId===actionId);
 return profile?{disrupt:degree==='criticalSuccess'&&profile.disruptOnCritical,penaltyFt:degree?profile.speedPenalty[degree]:0}:undefined;
}
const phaseEvents={manipulate:'action.started',concentrate:'action.started',ranged:'check.before',departure:'movement.leave',stationary:'action.completed'} as const satisfies Record<LegacyTriggerPhase,RuleEventType>;
const phaseOptions:Record<LegacyTriggerPhase,readonly string[]>={
 manipulate:[],concentrate:[],ranged:[o.attack,o.ranged],departure:[o.voluntaryMove],stationary:[o.voluntaryMove,o.stationary],
};
export function reactiveStrikeCandidates(actor:Combatant, from:Point, combatants:readonly Combatant[], phase:LegacyTriggerPhase,
  clearLine:(reactor:Combatant,point:Point)=>boolean,clock?:{turnOwnerId:string|undefined;round:number|undefined;encounter?:{id:string}}):{reactor:Combatant;weapon:WeaponAttack;actionId:string}[]{
  if(phase==='ranged'&&mobileShot(actor))return [];
  if(phase!=='manipulate'&&phase!=='concentrate'&&springTrapActive(actor,clock?.turnOwnerId,clock?.round))return [];
  const traits:TraitRef[]=phase==='manipulate'?[{id:'manipulate'}]:phase==='concentrate'?[{id:'concentrate'}]:phase==='departure'||phase==='stationary'?[{id:'move'}]:[];
  const offered=reactionStrikes.map(r=>({...r,bindings:r.bindings.filter(b=>b.trigger.event===phaseEvents[phase])})).filter(r=>r.bindings.length);
  const found:{reactor:Combatant;weapon:WeaponAttack;actionId:string}[]=[];
  for(const reactor of combatants){
    // PC and ally belong to the same faction.
    if((reactor.side==='enemy')===(actor.side==='enemy')||
      reactor.side==='pc'&&reactor.reserveReactiveStrike||unseenStateFor(actor,reactor)==='undetected'||!clearLine(reactor,from))continue;
    if(phase==='departure'||phase==='stationary'){
      if(actor.unprovokedIds?.includes(reactor.id))continue;
      const attrition=exclusiveScopedEffect(reactor.sourceScopedEffects??[],reactor.id,SHIELDED_ATTRITION_SOURCE);
      if(attrition&&attrition.targetId&&attrition.targetId!==actor.id){
        const guardian=combatants.find(c=>c.id===attrition.targetId);
        if(guardian&&(guardian.side==='enemy')===(actor.side==='enemy'))continue;
      }
    }
    // Implement's Interruption: the weapon implement alone, in its own reach or within 10 feet.
    const implement=phase!=='ranged'&&exploitsWith(reactor,'weapon',actor.id)&&combatReactionEligible(reactor,{id:'strike',traits:['attack','magical']})?reactor.weapons.find(w=>w.id===reactor.thaumaturgeImplementWeaponId&&weaponReady(takesUp(reactor,'weapon'),w)&&
      (w.isRanged?isNear(reactor,{...actor,...from},10):withinCreatureReach(reactor,{...actor,...from},meleeReachFt(reactor,w)))):undefined;
    if(implement)found.push({reactor,weapon:implement,actionId:IMPLEMENTS_INTERRUPTION});
    // Reach is settled per weapon below, before any offer is returned.
    const options=[o.inReach,...phaseOptions[phase],...(reactor.huntedPreyId===actor.id?[o.prey]:[])];
    const strikes=offered.filter(r=>hasActionGrant(reactor,r.actionId)&&r.bindings.some(b=>matchesPredicate(b.trigger.predicate,
      {source:b.action.source,actionId:r.actionId,actorId:actor.id,targetIds:[],traits:{action:traits},options,facts:{}})));
    const departures=phase==='departure'&&combatReactionEligible(reactor,{id:'strike',traits:['attack']})?departureOutcomes.filter(p=>ownsReviewedClassFeat(reactor,p,true)&&reactor.stanceState?.active?.id===p.requiredStance):[];
    if(!strikes.length&&!departures.length)continue;
    const weapon=reactor.weapons.filter(w=>(!w.isRanged||snapsShot(reactor,w))&&weaponReady(reactor,w)&&(combatReactionEligible(reactor,{id:'strike',traits:['attack']})||extraStrikeReactionEligible(reactor,w,clock?.encounter?.id)||hasStoredReaction(reactor,'reaction:reactive-strike')&&strikes.some(r=>r.actionId==='reaction:reactive-strike')&&combatReactionEligible(reactor,{id:'strike',traits:['attack']},true))&&reactionWeaponAllowed(reactor,w)&&
      withinCreatureReach(reactor,{...actor,...from},w.isRanged?5:meleeReachFt(reactor,w)))
      .sort((a,b)=>Number(a.isRanged)-Number(b.isRanged)||b.attackBonus-a.attackBonus)[0];
    if(!weapon)continue;
    for(const r of [...strikes,...departures])found.push({reactor,weapon,actionId:r.actionId});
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
