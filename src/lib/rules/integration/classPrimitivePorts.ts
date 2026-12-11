import {EXPLODE,activeInnovationItemId} from './inventorInnovation';
import {explodeRecipient,explodeCover} from './inventorExplode';
import {nativePrimitiveSharedRoll} from './nativePrimitiveSharedRoll';
import {nativePrimitiveDamage} from './nativePrimitiveDamage';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,RuleSource} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {nativePrimitiveSave} from './nativePrimitiveSave';
import {nativePrimitiveCondition} from './nativePrimitiveCondition';
import {CAPTIVATING_CHARM,eyeId} from './exemplarSpark';
import {empoweredBodyIkon,ownsBodyTranscendence} from '../imports/scopedClassRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {explicitEffectTraitImmunities} from './creatureImmunity';

/** Source owners provide the legal target facts; native leaves settle the
 * actual save and condition. Other class actions can use the same ports. */
export function classPrimitivePorts(lookup:(id:string)=>ActionDefinition|undefined,g?:StrikeGeometry){
 function eligible(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!g||!origin||!target||source.id!==CAPTIVATING_CHARM||g.turnOwnerId!==origin.id||origin.side!=='pc'||target.side!=='enemy'||
   origin.defeated||target.defeated||!Number.isSafeInteger(origin.classDC)||empoweredBodyIkon(origin)!==eyeId||
   !ownsBodyTranscendence(origin,CAPTIVATING_CHARM,eyeId,2)||creatureDistanceFt(origin,target)>30||checkCreatureLine(origin,target,g.tileMap,30).blocked||
   target.traits?.some(t=>t.toLowerCase()==='mindless')||target.immunities?.some(t=>['visual','emotion'].includes(t.toLowerCase()))||
   explicitEffectTraitImmunities(target,['mental','emotion']).length)return false;
  return getTargetVisibilityState(target,origin,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='hidden';
 }
 const save=nativePrimitiveSave(lookup,(state,origin,target,source,statistic)=>
  source.id===EXPLODE&&statistic==='reflex'&&g&&explodeRecipient(state,origin,target,g)?{ordinaryRollAuthorized:true,dc:origin.classDC!,extra:explodeCover(origin,target,g)}:
  statistic==='will'&&eligible(state,origin.id,target.id,source)?{ordinaryRollAuthorized:true,dc:origin.classDC!}:undefined,g);
 const condition=nativePrimitiveCondition(lookup,eligible,(_state,originId)=>g&&g.turnOwnerId===originId&&g.encounter.id?
  {kind:'combat',encounterId:g.encounter.id,turnOwnerId:originId,phase:'during-turn',turnCapOnly:true}:undefined);
 const sharedRoll=nativePrimitiveSharedRoll(lookup,(state,originId,source,formula)=>{const a=state.find(c=>c.id===originId);return source.id===EXPLODE&&formula==='2d6'&&a&&activeInnovationItemId(a)?Math.max(2,a.level)+'d6':undefined;});
 const damage=nativePrimitiveDamage(lookup,(state,origin,target,source)=>source.id===EXPLODE&&g&&explodeRecipient(state,origin,target,g)?{ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId}:undefined);
 return {save,condition,sharedRoll,damage};
}
