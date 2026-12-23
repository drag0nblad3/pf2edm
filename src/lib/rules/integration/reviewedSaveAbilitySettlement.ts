import {traitDamageSource} from '../imports/monsterDamageDefenses';
import {grantTemporaryImmunity} from '../effects/temporaryImmunity';
import { withMentalEffectSave, withCounteractOrigin } from '../effects/effectSaveOrigin';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {BLADE_BRAKE,bladeBrakeEligible} from './bladeBrake';
import {EXTRACT_ELEMENT,settleExtractElement} from './kineticistExtractElement';
import {avoidsSaveDamage,scaleDamageRoll} from '../resolution/damage';
import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import type {SaveAbilityGeometry} from './reviewedSaveAbility';
import {isEnemySaveSpell,saveAbilityKey,saveAbilityMayMove,type SaveAbility} from './reviewedSaveAbilityDefinition';
import {resolveExplicitSaveOutcome,settleOutcomeDurations} from './spellSaveOutcomes';
import {settleSaveOutcome,settleSpellSaveOutcome} from './saveOutcomeSettlement';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {settleExposure,exposureCheck} from './strikeAffliction';
import {consumeMonsterHunterReward} from './monsterHunter';
import type {createDamageWindows} from './nativeDamageWindows';

/** One damage roll of several types is halved as one number, then divided. */
export const scaleAbilityDamage=(base:readonly DamagePacket[],multiplier:0|0.5|1|2):DamagePacket[]=>
 scaleDamageRoll(base.map((p,i)=>({...p,source:String(i)})),multiplier,'whole-roll').components.map(({source:_source,...p})=>p).filter(p=>p.amount>0);
export function settleReviewedSaveAbilityOutcome(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:SaveAbilityGeometry,roll:DieRoller,windows?:ReturnType<typeof createDamageWindows>){
 if(isEnemySaveSpell(d))return {...settleSpellSaveOutcome(state,d.nativeAbility.spell,r.actorId,targetId,degree,base,g,roll,d.dc,r.id,windows),affliction:undefined};
 // Only the result this creature got rolls anything.
 const settled=settleOutcomeDurations({...settleOutcomeDurations(d.outcomes,()=>1),[degree]:d.outcomes[degree]},roll);
 const outcome=resolveExplicitSaveOutcome(settled,degree,base,{originId:r.actorId,targetId},saveAbilityMayMove(d));
 if(base.length>1)outcome.packets=scaleAbilityDamage(base,d.outcomes[degree].damageMultiplier);
 const hasFloor=Object.values(d.outcomes).some(o=>o.conditions.some(c=>c.conditionFloor));
 if(hasFloor||outcome.conditions.some(c=>c.compelledApproach||c.name==='Charmed'||c.magicalSleep))outcome.conditions=outcome.conditions.map(c=>({...c,sourceId:r.actorId,applicationId:r.id,...(c.name==='Sickened'?{spellDC:d.dc}:{})}));
 outcome.conditions=withMentalEffectSave(outcome.conditions,d.dc,d.save,d.traits);
 // A creature ability's effect counteracts at its creature's level and its own DC.
 const level=state.find(c=>c.id===r.actorId)?.level;
 if(Number.isSafeInteger(level))outcome.conditions=withCounteractOrigin(outcome.conditions,{kind:'nonspell',level:level!,dc:d.dc});
 if(avoidsSaveDamage(state.find(c=>c.id===targetId),d.save,degree))outcome.packets=[];
 const consumed=state.map(c=>c.id===targetId?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',r.actorId)}:c);
 const transition=settleSaveOutcome(consumed,outcome,{originId:r.actorId,applicationId:r.id,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:d.damage[0]?.type??'untyped',saveDegree:degree,criticalDamage:degree==='criticalFailure',criticalDamagingSave:degree==='criticalFailure',damagingSaveEventId:r.id,nonlethal:d.traits.includes('nonlethal'),magical:d.magical,spell:false,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die,mitigated,lethality)=>windows.protect(s,targetId,d.magical,packets,d.source.name,die,mitigated,lethality)}:{}),damageSource:{magical:d.magical,ghostTouch:false,...traitDamageSource(d.traits)},tileMap:g.tileMap},roll);
 const p=d.timedPenalty;
 const recipient=transition.state.find(a=>a.id===targetId);
 let next=p&&p.degrees.includes(degree)&&recipient&&!recipient.defeated?applyLiveCompiledEffect(transition.state,p.definition,{
   id:JSON.stringify([r.id,p.definition.source.id,targetId]),originId:r.actorId,recipientId:targetId,encounterId:g.encounter.id,turnOwnerId:r.actorId
 }):transition.state;
 if(d.immunity?.degrees.includes(degree)&&!recipient?.defeated){
  const policy=d.immunity,now=g.nowSeconds!;
  next=next.map(c=>c.id===targetId?{...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],{sourceId:saveAbilityKey(d),scope:policy.scope},targetId,r.actorId,{kind:'elapsed',expiresAtSeconds:now+policy.seconds},{encounterId:g.encounter.id,nowSeconds:now})}:c);
 }
 if(d.id===EXTRACT_ELEMENT)next=settleExtractElement(next,r.actorId,targetId,degree);
 const exposure=d.exposure&&publishedAfflictionByItem(d.exposure.sourceItemId);
 let affliction:undefined|{natural:number;degree:DegreeOfSuccess;dc:number;save:'fortitude'|'will';sourceItemId:string;hits:{amount:number;hpLost:number}[]};
 if(exposure&&(d.exposure!.anyResult||degree==='failure'||degree==='criticalFailure')){
  const a=next.find(c=>c.id===r.actorId),t=next.find(c=>c.id===targetId);
  if(a&&t&&!t.defeated&&!explicitEffectTraitImmunities(t,exposure.traits).length&&(exposure.review.definition.kind==='poison'||!t.conditions.some(c=>c.affliction?.occurrence.lifecycle.definitionId===exposure.review.definition.id))){
   const natural=roll(20),check=exposureCheck(t,a,exposure,natural,g.nowSeconds!);
   const sourceItemId=d.exposure!.sourceItemId;
   const result=settleExposure(next,a,t,sourceItemId,r.id+':affliction:'+targetId,g.nowSeconds!,check.degree,roll);
   next=result.state;affliction={natural,degree:check.degree,dc:check.dc,save:exposure.save,sourceItemId,hits:result.hits};
  }
 }
 if(outcome.forcedMovement){
  // Blade Brake is the target's choice, asked before the movement is measured.
  const forced=outcome.forcedMovement,trial=settleRadialForcedMovement(next,r.actorId,targetId,forced,g.encounter,g.tileMap);
  const origin=next.find(c=>c.id===r.actorId),target=next.find(c=>c.id===targetId);
  const brake=!!windows&&trial.status==='moved'&&!!origin&&!!target&&bladeBrakeEligible(next,origin,target,g.tileMap)&&
   windows.offerReaction(targetId,BLADE_BRAKE,targetId,'movement.leave',{window:'blade-brake',feet:forced.feet});
  next=(brake?settleRadialForcedMovement(next,r.actorId,targetId,forced,g.encounter,g.tileMap,{bladeBrake:true}):trial).state;
 }
 return {...transition,state:next,outcome,affliction};
}
