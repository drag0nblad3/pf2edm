import {heldBy} from '../integration/conditionDependencies';
import {GHOST_WRANGLER_SOURCE} from './classFeatPassives';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {disarmingStance} from './levelSixClassFeats';
import {bullyingStaffSizeLimit} from '../integration/staffAcrobat';
import {deadweightSizeLimit} from '../integration/deadweightMutagenRules';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {creatureSizeRank} from './gridGeometry';
import {settleCombatConditionGrants} from '../integration/combatConditionGrants';
import links from '../../../data/compendium/feats-source-links.json';

import {ATHLETICS_MANEUVER_OUTCOMES} from './athleticsOutcomeDefinitions';
export {ATHLETICS_MANEUVER_OUTCOMES} from './athleticsOutcomeDefinitions';

const titanSource='feats:KxaYlC50zzHysJj8';
export function athleticsTargetSizeLimit(actor:Pick<Combatant,'level'|'feats'|'skillRanks'>&Partial<Pick<Combatant,'side'>>){
 const rank=actor.skillRanks?.athletics??0;
 const titan=rank>=2&&(!!ownedArchetypeGrant({...actor,side:actor.side??'pc'},'wrestler')||actor.feats?.some(f=>f.slot!=='Granted by Wrestler Dedication'&&f.level>=1&&f.level<=actor.level&&
   (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===titanSource&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===titanSource):
   (f.publishedFeatSourceId??f.id)===titanSource)));
 return titan?(rank>=8?3:2):1;
}
/** Only the maneuver's size comparison changes, never actual footprint/reach. */
export function maneuverSizeRank(actor:Partial<Combatant>,action?:string):number{
 const rank=creatureSizeRank(actor.size);
 const larger=(action===undefined||['disarm','grapple','reposition','shove','trip','swallow-whole'].includes(action))&&actor.wornArmorCategory==='heavy'&&
  ownsReviewedClassFeat(actor,{source:'feats:BrBDJxzIUFpmCG1V',name:'Larger Than Life (Guardian)',className:'guardian',level:1},true);
 return larger?Math.min(5,rank+1):rank;
}
const incorporeal=(c:Partial<Combatant>)=>!!c.traits?.some(t=>t.trim().toLowerCase()==='incorporeal');
/** Strength-based checks do not cross between corporeal and incorporeal
 * creatures. Ghost Wrangler lets its user reach across for a round. */
export const strengthReaches=(actor:Partial<Combatant>,target:Partial<Combatant>)=>incorporeal(actor)===incorporeal(target)||
 !!actor.sourceScopedEffects?.some(e=>e.sourceId===GHOST_WRANGLER_SOURCE&&e.ownerId===actor.id);
export function athleticsTargetSizeAllowed(actor:Pick<Combatant,'level'|'feats'|'skillRanks'|'size'>&Partial<Combatant>,target:Pick<Combatant,'size'>&Partial<Combatant>,action?:string){
 return strengthReaches(actor,target)&&maneuverSizeRank(target,action)-maneuverSizeRank(actor,action)<=Math.max(athleticsTargetSizeLimit(actor),deadweightSizeLimit(actor.conditions??[],action),bullyingStaffSizeLimit(actor,action),action==='disarm'&&disarmingStance(actor as Combatant)?2:1);
}
export function targetHasDisarmableWeapon(target:Combatant):boolean{
 return target.weapons.some(w=>!w.traits.some(t=>t.trim().toLowerCase()==='unarmed'));
}
export function heldByGrappler(target:Pick<Combatant,'conditions'>,actorId:string){
 return target.conditions.filter(c=>heldBy(c,actorId));
}
export function tripOutcome(degree:DegreeOfSuccess):{target:ConditionInstance[];self:ConditionInstance[];damageDie:0|6}{
 const row=ATHLETICS_MANEUVER_OUTCOMES.trip;
 return {target:degree==='criticalSuccess'?[{name:row.criticalSuccess}]:degree==='success'?[{name:row.success}]:[],
 self:degree==='criticalFailure'?[{name:row.criticalFailureSelf}]:[],damageDie:degree==='criticalSuccess'?row.criticalDamageDie:0};
}
/** The conditions a Disarm, Shove, Trip or Reposition leaves behind, whatever roll made it.
 * Movement and damage belong to their own owners. */
export function maneuverConditions(kind:'trip'|'shove'|'disarm'|'reposition',degree:DegreeOfSuccess,actorId:string,targetId:string):{target:ConditionInstance[];self:ConditionInstance[]}{
 if(kind==='trip'){const {target,self}=tripOutcome(degree);return {target,self};}
 if(kind==='shove')return {target:[],self:degree==='criticalFailure'?[{name:ATHLETICS_MANEUVER_OUTCOMES.shove.criticalFailureSelf}]:[]};
 if(kind==='disarm')return {
  target:degree==='criticalSuccess'?[{name:'Disarmed',value:2}]:degree==='success'?[{name:'Disarmed',value:1,durationRounds:1,expiresOnId:targetId,expiresAt:'start'}]:[],
  self:degree==='criticalFailure'?[{name:'Off-Guard',durationRounds:1,expiresOnId:actorId,expiresAt:'start'}]:[]};
 return {target:[],self:[]};
}
/** Ordinary Grapple replaces only this holder's prior grip. Failure releases it.
 * The free-hand grip participates in the existing combatGrabHands reconciler.
 * For critical failure the target's permitted counter choice defaults to Prone;
 * a future target choice UI can supply the alternative counter-grab. */
export function settleOrdinaryGrapple(state:readonly Combatant[],actorId:string,targetId:string,degree:DegreeOfSuccess,reachFt:number,freeHand:boolean){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||actorId===targetId||!Number.isFinite(reachFt)||reachFt<=0)return [...state];
 const prior=heldByGrappler(target,actorId);
 const released=state.map(c=>c.id===targetId&&prior.length?{...c,conditions:c.conditions.filter(k=>!prior.includes(k))}:c);
 if(degree==='criticalFailure')return settleCombatConditionGrants(released,actorId,[{name:'Prone',sourceId:targetId}]);
 if(degree==='failure')return released;
 const row=ATHLETICS_MANEUVER_OUTCOMES.grapple;
 const condition:ConditionInstance={name:degree==='criticalSuccess'?row.criticalSuccess:row.success,sourceId:actorId,
   holdingReachFt:reachFt,durationRounds:row.holdRounds,expiresOnId:actorId,expiresAt:'end',
   ...(freeHand?{combatGrabHold:true}:{})};
 return settleCombatConditionGrants(released,targetId,[condition]);
}
