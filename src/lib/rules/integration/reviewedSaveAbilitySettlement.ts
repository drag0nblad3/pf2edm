import {impulseOutcomes,impulseSaveModifiers} from './impulseAftermath';
import {putOffDamage} from '../combat/suppressedEffects';
import {relinquishedSaveModifiers} from '../../animistPractices';
import {originScopedCheckModifiers} from './combatConditionModifiers';
import {traitDamageSource} from '../imports/monsterDamageDefenses';
import {grantTemporaryImmunity} from '../effects/temporaryImmunity';
import { withMentalEffectSave, withCounteractOrigin } from '../effects/effectSaveOrigin';
import {settlePushOutOfArea,settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {anchorAgainstPush,BLADE_BRAKE,bladeBrakeEligible} from './bladeBrake';
import {randomFromRoll} from '../resolution/checks';
import {spendCombatReaction} from './combatReactionDebit';
import {EXTRACT_ELEMENT,extractedImpulseDefense,settleExtractElement} from './kineticistExtractElement';
import {avoidsSaveDamage,scaleDamageRoll} from '../resolution/damage';
import type {Combatant,ConditionInstance,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import type {SaveAbilityGeometry} from './reviewedSaveAbility';
import {isEnemySaveSpell,isOwnedSaveAbility,saveAbilityKey,saveAbilityMayMove,type SaveAbility} from './reviewedSaveAbilityDefinition';
import {resolveExplicitSaveOutcome,settleOutcomeDurations} from './spellSaveOutcomes';
import {settleSaveOutcome,settleSpellSaveOutcome} from './saveOutcomeSettlement';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {settleExposure,exposureCheck} from './strikeAffliction';
import {fillLungs} from './aquaticBreath';
import {drowningGrant} from './waterInLungs';
import {spendNextSave,nextSaveModifiers} from './monsterHunter';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {auraSaveModifiers} from './commanderBannerAura';
import {movementSaveContext} from './deadweightMutagenRules';
import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {checkCreatureLine} from '../combat/visibility';
import {resolveSpellArea} from './spellTargeting';
import {resolveRolledEffectSave} from '../combat/statistics';
import {effectiveSpellRank} from './spellChecks';
import {applyDegreeAdjustments} from '../resolution/checks';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import type {combatEffectClock} from './reviewedAuraBoundary';
import type {createDamageWindows} from './nativeDamageWindows';

/** One damage roll of several types is halved as one number, then divided. */
export const scaleAbilityDamage=(base:readonly DamagePacket[],multiplier:0|0.5|1|1.5|2):DamagePacket[]=>
 scaleDamageRoll(base.map((p,i)=>({...p,source:String(i)})),multiplier,'whole-roll').components.map(({source:_source,...p})=>p).filter(p=>p.amount>0);
/** One creature's save against an ability that is not a spell, with everything
 * that depends on who made the effect and who stands nearby. */
export function resolveAbilitySave(state:readonly Combatant[],d:SaveAbility,origin:Combatant,subject:Combatant,natural:number,coverBonus:number,extra:readonly NumericModifier[],g:StrikeGeometry,effectClock:ReturnType<typeof combatEffectClock>){
 const clear=(a:Combatant,b:Combatant)=>!checkCreatureLine(a,b,g.tileMap).blocked;
 const check=resolveRolledEffectSave(subject,d.save,natural,d.dc,d.traits,[{source:'area:cover',type:'circumstance',value:coverBonus},...nextSaveModifiers(subject,origin.id),...relinquishedSaveModifiers(subject,d),...impulseSaveModifiers(d,subject),...originScopedCheckModifiers(subject,d.save,origin.id,d.traits,d.magical===true),...(isOwnedSaveAbility(d)&&d.traits.includes('impulse')?extractedImpulseDefense(origin,subject):[]),...ancestryRecallSaveModifiers(subject,origin),...auraSaveModifiers(state,subject,d.save,d.traits,g),...classFeatSpatialSaveModifiers(state,subject,d.save,d.traits,d.target.kind==='area',clear),...extra],origin.traits,{originId:origin.id,...(d.target.kind==='area'&&origin.size?{areaOriginSize:origin.size}:{}),effectClock,damaging:d.damage.length>0||Object.values(d.outcomes).some(o=>!!o.persistent?.length),magical:d.magical,movement:movementSaveContext(d.outcomes)});
 // A spell is measured by twice its rank, anything else by the level of its creature.
 return {...check,...applyDegreeAdjustments(check.degree,d.traits.includes('incapacitation')&&subject.level>(isEnemySaveSpell(d)?effectiveSpellRank(d.nativeAbility.spell,origin.level)*2:origin.level)?[{source:'trait:incapacitation',shift:1}]:[])};
}
/** "Encumbered while it remains in the area", or worse for whoever already is. */
function withinAura(c:ConditionInstance,d:SaveAbility,r:ActionRequest,target:Combatant|undefined):ConditionInstance{
 const {whileInAura,ifAlready,...rest}=c as ConditionInstance&{whileInAura?:true;ifAlready?:'Immobilized'};
 return whileInAura&&d.target.kind==='area'?{...rest,...(ifAlready&&target?.conditions.some(k=>k.name===c.name)?{name:ifAlready}:{}),sourceId:r.actorId,applicationId:r.id,endsBeyondFt:d.target.sizeFt}:c;
}
/** The outcomes with what a failure adds for creatures of one kind. */
function outcomesAgainst(d:SaveAbility,target:Combatant|undefined):SaveAbility{
 const own=!isOwnedSaveAbility(d)&&!isEnemySaveSpell(d)?d.onlyAgainst:undefined;
 if(!own||!target?.traits?.some(t=>t.toLowerCase()===own.trait)||explicitEffectTraitImmunities(target,own.traits).length)return d;
 const more=(o:typeof d.outcomes.failure)=>({...o,conditions:[...o.conditions,...own.conditions]});
 return {...d,outcomes:{...d.outcomes,failure:more(d.outcomes.failure),criticalFailure:more(d.outcomes.criticalFailure)}} as SaveAbility;
}
export function settleReviewedSaveAbilityOutcome(state:readonly Combatant[],given:SaveAbility,r:ActionRequest,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:SaveAbilityGeometry,roll:DieRoller,windows?:ReturnType<typeof createDamageWindows>){
 const subject=state.find(a=>a.id===targetId),d=impulseOutcomes(outcomesAgainst(given,subject),subject,state.find(a=>a.id===r.actorId)?.level,g);
 if(isEnemySaveSpell(d))return {...settleSpellSaveOutcome(state,d.nativeAbility.spell,r.actorId,targetId,degree,base,g,roll,d.dc,r.id,windows),affliction:undefined};
 // Only the result this creature got rolls anything.
 const settled=settleOutcomeDurations({...settleOutcomeDurations(d.outcomes,()=>1),[degree]:d.outcomes[degree]},roll);
 const outcome=resolveExplicitSaveOutcome(settled,degree,base,{originId:r.actorId,targetId},saveAbilityMayMove(d));
 if(base.length>1)outcome.packets=scaleAbilityDamage(base,d.outcomes[degree].damageMultiplier);
 const hasFloor=Object.values(d.outcomes).some(o=>o.conditions.some(c=>c.conditionFloor));
 if(hasFloor||outcome.conditions.some(c=>c.compelledApproach||c.name==='Charmed'||c.magicalSleep))outcome.conditions=outcome.conditions.map(c=>({...c,sourceId:r.actorId,applicationId:r.id,...(c.name==='Sickened'?{spellDC:d.dc}:{})}));
 if(outcome.conditions.some(c=>c.compelledApproach?.endsWhenAttacked))outcome.conditions=outcome.conditions.flatMap(c=>c.compelledApproach?.endsWhenAttacked?[c,{name:'Off-Guard' as const,sourceId:r.actorId,applicationId:r.id,expiresWithCondition:{name:'Fascinated' as const,sourceId:r.actorId,applicationId:r.id}}]:[c]);
 outcome.conditions=outcome.conditions.map(c=>withinAura(c,d,r,state.find(a=>a.id===targetId)));
 const escapeDC=!isOwnedSaveAbility(d)?d.escapeDC:undefined;
 if(escapeDC)outcome.conditions=outcome.conditions.map(c=>({...c,sourceId:r.actorId,applicationId:r.id,...(c.name==='Immobilized'?{escapeBound:true as const,spellDC:escapeDC}:{spellDC:d.dc,lockedByHold:true as const})}));
 // The water is a state of the creature's breath, set once the save has settled.
 const drowns=outcome.conditions.some(c=>c.name==='Drowning');
 if(drowns)outcome.conditions=outcome.conditions.filter(c=>c.name!=='Drowning');
 outcome.conditions=withMentalEffectSave(outcome.conditions,d.dc,d.save,d.traits);
 // A creature ability's effect counteracts at its creature's level and its own DC.
 const level=state.find(c=>c.id===r.actorId)?.level;
 if(Number.isSafeInteger(level))outcome.conditions=withCounteractOrigin(outcome.conditions,{kind:'nonspell',level:level!,dc:d.dc});
 if(avoidsSaveDamage(state.find(c=>c.id===targetId),d.save,degree))outcome.packets=[];
 const later=putOffDamage(state,targetId,r.id,r.actorId,outcome.packets);
 if(later)outcome.packets=[];
 const consumed=(later??state).map(c=>c.id===targetId?spendNextSave(c,r.actorId):c);
 const transition=settleSaveOutcome(consumed,outcome,{originId:r.actorId,applicationId:r.id,targetId,area:d.target.kind==='area',dealsDamage:d.damage.length>0,turnOwnerId:g.turnOwnerId,fallbackDamageType:d.damage[0]?.type??'untyped',saveDegree:degree,criticalDamage:degree==='criticalFailure',criticalDamagingSave:degree==='criticalFailure',damagingSaveEventId:r.id,nonlethal:d.traits.includes('nonlethal'),magical:d.magical,spell:false,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die,mitigated,lethality,spells)=>windows.protect(s,targetId,d.magical,packets,d.source.name,die,mitigated,lethality,spells)}:{}),damageSource:{magical:d.magical,ghostTouch:false,...traitDamageSource(d.traits),...(isOwnedSaveAbility(d)&&d.countsAsSilver?{materials:['silver'],explicitMaterialDamage:true as const}:{})},tileMap:g.tileMap},roll);
 const p=d.timedPenalty;
 const recipient=transition.state.find(a=>a.id===targetId);
 let next=p&&p.degrees.includes(degree)&&recipient&&!recipient.defeated?applyLiveCompiledEffect(transition.state,p.definition,{
   id:JSON.stringify([r.id,p.definition.source.id,targetId]),originId:r.actorId,recipientId:targetId,encounterId:g.encounter.id,turnOwnerId:r.actorId
 }):transition.state;
 if(drowns&&!recipient?.defeated)next=next.map(c=>c.id===targetId?fillLungs(c,drowningGrant(r.actorId,r.id,d.dc,d.traits,level!),degree==='criticalFailure'):c);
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
  const forced=outcome.forcedMovement,{aimX,aimY}=r.choices??{},to=forced.center&&typeof aimX==='number'&&typeof aimY==='number'?{center:{x:aimX,y:aimY}}:{},trial=settleRadialForcedMovement(next,r.actorId,targetId,forced,g.encounter,g.tileMap,to);
  const origin=next.find(c=>c.id===r.actorId),target=next.find(c=>c.id===targetId);
  const brake=!!windows&&trial.status==='moved'&&!!origin&&!!target&&bladeBrakeEligible(next,origin,target,g.tileMap)&&
   windows.offerReaction(targetId,BLADE_BRAKE,targetId,'movement.leave',{window:'blade-brake',feet:forced.feet});
  const met=brake?anchorAgainstPush(next,targetId,{id:r.id+':'+targetId,rootId:r.id},g,randomFromRoll(roll)):undefined;
  if(!met)next=trial.state;
  else{
   next=met.anchored?met.state:met.state.map(c=>c.id===targetId&&!met.down?spendCombatReaction(c,{id:BLADE_BRAKE,traits:['fighter','manipulate']}):c);
   next=settleRadialForcedMovement(next,r.actorId,targetId,forced,g.encounter,g.tileMap,{...to,...(met.anchored?{bladeBrake:true}:{})}).state;
  }
 }
 if(isOwnedSaveAbility(d)&&d.clearsArea&&degree==='failure'&&d.target.kind==='area'){
  const origin=next.find(c=>c.id===r.actorId),{aimX:x,aimY:y}=r.choices??{};
  const area=origin&&typeof x==='number'&&typeof y==='number'?resolveSpellArea({targetType:'aoeLine',rangeFt:d.target.rangeFt,areaRadiusFt:d.target.sizeFt,secondRow:d.target.secondRow},origin,{x,y},d.target.rangeFt,g.encounter,g.tileMap):undefined;
  if(area)next=settlePushOutOfArea(next,targetId,area.cells,g.encounter,g.tileMap).state;
 }
 return {...transition,state:next,outcome,affliction};
}
