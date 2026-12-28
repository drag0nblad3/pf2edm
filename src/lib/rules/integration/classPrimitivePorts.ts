import {EXPLODE,innovationCoreType} from './inventorInnovation';
import {explodeRecipient,explodeCover,explodeOwner,innovationLineSource,innovationLineOwner,innovationLineRecipient,innovationLineFormula} from './inventorExplode';
import {nativePrimitiveSharedRoll} from './nativePrimitiveSharedRoll';
import {nativePrimitiveDamage} from './nativePrimitiveDamage';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,RuleSource} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {nativePrimitiveSave} from './nativePrimitiveSave';
import {combatEffectClock} from './reviewedAuraBoundary';
import {nativePrimitiveCondition} from './nativePrimitiveCondition';
import {BLOOD_NOURISHMENT,bloodNourishmentEligible} from './bloodNourishment';
import {CAPTIVATING_CHARM,eyeId} from './exemplarSpark';
import {empoweredBodyIkon,ownsBodyTranscendence} from '../imports/scopedClassRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {isPairedSaveRiderSource,pairedSaveRiderAuthority,pairedSaveRiderEligible} from './pairedSaveRiders';
import {REGURGITATE_MUTAGEN,regurgitateMutagenIssue,regurgitateMutagenFormula} from './revivifyingMutagen';

/** Source owners provide the legal target facts; native leaves settle the
 * actual save and condition. Other class actions can use the same ports. */
export function classPrimitivePorts(lookup:(id:string)=>ActionDefinition|undefined,g?:StrikeGeometry){
 function eligible(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!g||!origin||!target||source.id!==CAPTIVATING_CHARM||g.turnOwnerId!==origin.id||origin.side!=='pc'||target.side!=='enemy'||
   origin.defeated||target.defeated||!Number.isSafeInteger(origin.classDC)||empoweredBodyIkon(origin)!==eyeId||
   !ownsBodyTranscendence(origin,CAPTIVATING_CHARM,eyeId,2)||creatureDistanceFt(origin,target)>30||checkCreatureLine(origin,target,g.tileMap,30).blocked||
   target.traits?.some(t=>t.toLowerCase()==='mindless')||target.immunities?.some(t=>['visual','emotion'].includes(t.toLowerCase()))||
   explicitEffectTraitImmunities(target,['mental','emotion'],'limited').length)return false;
  return getTargetVisibilityState(target,origin,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='hidden';
 }
 // Regurgitate Mutagen: the mutagen ends in the last effect, so every leaf
 // before it re-checks the full requirements.
 const regurgitateOk=(state:readonly Combatant[],originId:string,targetId:string)=>{
  const a=state.find(c=>c.id===originId),t=state.find(c=>c.id===targetId);
  return !!g&&!!a&&!!t&&regurgitateMutagenIssue(state,originId,[targetId],g)===undefined;
 };
 const save=nativePrimitiveSave(lookup,(state,origin,target,source,statistic)=>{
  if(source.id===EXPLODE&&statistic==='reflex'&&g&&explodeRecipient(state,origin,target,g)){
   const owner=explodeOwner(state,origin,g);if(!owner)return;
   return {ordinaryRollAuthorized:true,dc:owner.classDC!,...(owner.id!==origin.id?{classDcOwnerId:owner.id}:{}),extra:explodeCover(origin,target,g),adjustments:{effectClock:combatEffectClock(state,g)}};
  }
  const line=innovationLineSource(source.id);
  if(line&&statistic===line.save&&g&&innovationLineRecipient(state,origin,target,source.id,g)){
   const owner=innovationLineOwner(state,origin,source.id,g)!;
   return {ordinaryRollAuthorized:true,dc:owner.classDC!,...(owner.id!==origin.id?{classDcOwnerId:owner.id}:{}),extra:statistic==='reflex'?explodeCover(origin,target,g):[],adjustments:{effectClock:combatEffectClock(state,g)}};
  }
  if(isPairedSaveRiderSource(source))return pairedSaveRiderAuthority(state,origin,target,source,statistic,g);
  if(source.id===REGURGITATE_MUTAGEN)return statistic==='reflex'&&g&&regurgitateOk(state,origin.id,target.id)?{ordinaryRollAuthorized:true,dc:origin.classDC!,adjustments:{effectClock:combatEffectClock(state,g)}}:undefined;
  return statistic==='will'&&g&&eligible(state,origin.id,target.id,source)?{ordinaryRollAuthorized:true,dc:origin.classDC!,adjustments:{effectClock:combatEffectClock(state,g)}}:undefined;
 },g);
 const condition=nativePrimitiveCondition(lookup,(state,origin,target,source)=>innovationLineSource(source.id)?(()=>{const a=state.find(c=>c.id===origin),t=state.find(c=>c.id===target);return !!a&&!!t&&innovationLineRecipient(state,a,t,source.id,g)})():isPairedSaveRiderSource(source)?pairedSaveRiderEligible(state,origin,target,source,g):source.id===REGURGITATE_MUTAGEN?regurgitateOk(state,origin,target):source.id===BLOOD_NOURISHMENT?bloodNourishmentEligible(state,origin,target,g):eligible(state,origin,target,source),(_state,originId)=>g&&(g.turnOwnerId===originId||_state.some(c=>c.id===originId&&c.masterCombatantId===g.turnOwnerId))&&g.encounter.id?
  {kind:'combat',encounterId:g.encounter.id,turnOwnerId:originId,phase:'during-turn',turnCapOnly:true}:undefined);
 const sharedRoll=nativePrimitiveSharedRoll(lookup,(state,originId,source,formula)=>{const a=state.find(c=>c.id===originId);const owner=a&&explodeOwner(state,a,g);if(source.id===REGURGITATE_MUTAGEN&&formula==='1d6'&&a)return regurgitateMutagenFormula(a);if(a&&innovationLineSource(source.id))return innovationLineFormula(state,a,source.id,formula,g);return source.id===EXPLODE&&formula==='2d6'&&owner?Math.max(2,owner.level)+'d6':undefined;});
 const damage=nativePrimitiveDamage(lookup,(state,origin,target,source)=>innovationLineSource(source.id)&&g&&innovationLineRecipient(state,origin,target,source.id,g)?{ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,independentConstructLinks:true}:source.id===REGURGITATE_MUTAGEN&&g&&regurgitateOk(state,origin.id,target.id)?{ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds}:source.id===EXPLODE&&g&&explodeRecipient(state,origin,target,g)?{ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,damageType:innovationCoreType(explodeOwner(state,origin,g)!),independentConstructLinks:true}:undefined);
 return {save,condition,sharedRoll,damage};
}
