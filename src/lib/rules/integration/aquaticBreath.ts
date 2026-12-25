import {containedById} from '../effects/internalContainment';
import {waterInLungs} from './waterInLungs';
import {publishedMonsterBreathCapacity} from './publishedMonsterBreath';
import {timedConsumableWaterBreathing} from './timedConsumableEffects';
import {floodStanceRemaining,endFloodStance} from '../../earlyClassFeatures';
import type {Combatant,ConditionInstance,GridTile} from '../../../types/pf2e';
import {startHoldingBreath,endBreathTurn,restoreBreathing,settleBreathLoss,extendBreathCapacity,type BreathEffect} from '../effects/breath';
import {ownedBreathCapacity} from '../imports/ownedVitalityRuntime';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {recordedActorAttribute} from '../combat/actorAttributes';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {resolveEffectSave} from '../combat/statistics';
import type {DieRoller} from '../resolution/checks';

const source=(a:Combatant)=>'aquatic:breath:'+a.id;
export const FLOOD_BREATH_SOURCE='feats:lqStZou2d2WMLJxz';
/** Cannot breathe wherever it stands: swallowed whole, or with water in its lungs. */
const airless=(a:Combatant)=>!!containedById(a)||!!waterInLungs(a);
function con(a:Combatant){return recordedActorAttribute(a,'con');}
/** Authoritative physiology is required; a Swim Speed alone is not breathing.
 * Unreviewed, linked-HP, summoned and regeneration lifecycles stay outside
 * this first native admission cohort until they have explicit source facts. */
function admittedAirBreather(a:Combatant):boolean{
 return (airless(a)||!timedConsumableWaterBreathing(a.conditions))&&a.aquaticBreathing==='air'&&!a.defeated&&!a.masterCombatantId&&!a.companionKind&&!a.isSummoned&&
 !a.regenerationState&&!a.traits?.some(t=>['construct','undead','incorporeal','amphibious','aquatic'].includes(t.toLowerCase()))&&
 Number.isSafeInteger(con(a));
}
export function aquaticBreathRequired(a:Combatant,tiles:Map<string,GridTile>):boolean{
 return admittedAirBreather(a)&&(airless(a)||submergedWaterFootprint(a,tiles));
}
export function ensureAquaticUnconscious(a:Combatant):Combatant{
 const s=a.aquaticBreath;
 if(!s||s.dead||s.remaining!==0||a.defeated||a.conditions.some(c=>c.name==='Unconscious'&&c.sourceId===source(a)))return a;
 return {...a,actionsRemaining:0,reactionAvailable:false,conditions:[...a.conditions,{name:'Unconscious',sourceId:source(a)}]};
}
function effects(a:Combatant,changes:readonly BreathEffect[]):Combatant{
 for(const effect of changes){
  if(effect.kind==='suffocation-unconscious')a=ensureAquaticUnconscious(a);
  if(effect.kind==='remove-suffocation-unconscious'){
   let conditions=a.conditions.filter(c=>!(c.name==='Unconscious'&&c.sourceId===effect.sourceId));
   if(a.currentHp===0&&!conditions.some(c=>c.name==='Unconscious'))conditions=[...conditions,{name:'Unconscious'}];
   a={...a,conditions};
  }
  if(effect.kind==='suffocation-death'){
   a={...a,currentHp:0,tempHp:0,defeated:true,actionsRemaining:0,reactionAvailable:false,conditions:[...a.conditions.filter(c=>c.name!=='Dying'&&c.name!=='Dead'),{name:'Dead',sourceId:source(a)}]};
  }
 }
 return a;
}
/** Fills the lungs of a creature that breathes air: it holds its breath, or
 * suffocates at once. Nothing happens to one that needs no air or can breathe water. */
export const canDrown=(a:Combatant):boolean=>admittedAirBreather(a);
export function fillLungs(a:Combatant,grant:ConditionInstance,suffocating:boolean):Combatant{
 if(!canDrown(a))return a;
 const held=reconcileBreathState({...a,conditions:[...a.conditions.filter(c=>c.name!=='Drowning'),grant]},true),s=held.aquaticBreath;
 return !suffocating||!s||s.remaining===0?held:ensureAquaticUnconscious({...held,aquaticBreath:{...s,remaining:0}});
}
/** Reconcile on actual placement and at turn boundaries. No dice or damage
 * here; water exit only removes the source-owned unconscious grant. */
export function reconcileAquaticBreath(a:Combatant,tiles:Map<string,GridTile>|undefined):Combatant{
 if(!tiles&&!airless(a)&&!a.aquaticBreath)return a;
 if(!tiles&&!airless(a))return a;
 return reconcileBreathState(a,airless(a)||!!tiles&&submergedWaterFootprint(a,tiles));
}
function reconcileBreathState(a:Combatant,submerged:boolean):Combatant{
 if(a.defeated||a.aquaticBreath?.dead)return a;
 if(!submerged||!admittedAirBreather(a)){
  if(!a.aquaticBreath)return a;
  const restored=restoreBreathing(a.aquaticBreath,a.id,true);
  return restored?effects({...a,aquaticBreath:undefined},restored.effects):a;
 }
 const modifier=con(a)!,base=Math.max(0,5+modifier);
 // The published Like a Fish in Water breath clause has no corresponding
 // Foundry rule element. Bind it to the exact acquired archetype grant and
 // the ordinary air budget, alongside the existing capacity upgrades.
 const marineCapacity=ownedArchetypeGrant(a,'likeFishInWater')?base*2:base;
 const ordinary=Math.max(ownedBreathCapacity(a,base),marineCapacity,publishedMonsterBreathCapacity(a)??0),flood=floodStanceRemaining(a);
 if(a.aquaticBreath){
  const s=a.aquaticBreath;
  if(!s.remaining)return ensureAquaticUnconscious(a);
  const granted=flood?extendBreathCapacity(s,a.id,FLOOD_BREATH_SOURCE,flood):s;
  const limit=flood?Math.max(ordinary,flood):ordinary;
  const remaining=granted.capacitySources?.includes(FLOOD_BREATH_SOURCE)?Math.min(granted.remaining,limit):granted.remaining;
  return remaining===s.remaining&&granted===s?a:ensureAquaticUnconscious({...a,aquaticBreath:{...granted,remaining}});
 }
 const started=startHoldingBreath(a.id,source(a),modifier,0,true,ordinary);
 if(!started)return a;
 const s=flood?extendBreathCapacity(started.state,a.id,FLOOD_BREATH_SOURCE,flood):started.state;
 return effects({...a,aquaticBreath:s},started.effects);
}
/** A real event supplied by its owner, not an inferred action from prose. */
export function applyAquaticAirLoss(a:Combatant,tiles:Map<string,GridTile>|undefined,eventId:string,event:'critical-hit'|'critical-damaging-save'|'speech'):Combatant{
 return applySubmergedAirLoss(a,!!tiles&&submergedWaterFootprint(a,tiles),eventId,event);
}
/** Trusted receipt owners have already captured the recipient's submersion. */
export function applySubmergedAirLoss(a:Combatant,submerged:boolean,eventId:string,event:'critical-hit'|'critical-damaging-save'|'speech'):Combatant{
 const flood=floodStanceRemaining(a)>0;
 if(event==='speech'&&flood)a=endFloodStance(a);
 if(!submerged&&!airless(a))return a;
 const current=reconcileBreathState(a,true);
 if(flood&&event!=='speech')return current;
 if(!admittedAirBreather(current)||!current.aquaticBreath)return current;
 const result=settleBreathLoss(current.aquaticBreath,current.id,eventId,event);
 return result?effects({...current,aquaticBreath:result.state},result.effects):current;
}
export function settleAquaticBreathTurn(a:Combatant,tiles:Map<string,GridTile>|undefined,roll:DieRoller,nowSeconds?:number){
 const current=reconcileAquaticBreath(a,tiles),s=current.aquaticBreath;
 if(!s||s.dead||!(airless(current)||tiles&&aquaticBreathRequired(current,tiles)))return {actor:current,damage:0,check:undefined};
 const fortitude=resolveEffectSave(current,'fortitude',undefined,[],undefined,undefined,{nowSeconds});
 const result=endBreathTurn(s,{actorId:a.id,turn:s.lastTurn+1,attackedOrCast:floodStanceRemaining(current)===0&&(current.attacksThisTurn>0||current.aquaticCastThisTurn===true),mustHoldBreath:true,fortitude:{baseModifier:fortitude.total}},roll);
 if(!result)return {actor:current,damage:0,check:undefined};
 let actor=effects({...current,aquaticBreath:result.state},result.effects);
 // Its save against suffocating also brings the water up.
 if(waterInLungs(actor)&&(result.check?.degree==='success'||result.check?.degree==='criticalSuccess'))
  actor=reconcileBreathState({...actor,conditions:actor.conditions.filter(c=>c.name!=='Drowning')},!!containedById(actor)||!!tiles&&submergedWaterFootprint(actor,tiles));
 return {actor:result.state.remaining===0?endFloodStance(actor):actor,damage:result.effects.reduce((n,e)=>n+(e.kind==='suffocation-damage'?e.amount:0),0),check:result.check};
}
