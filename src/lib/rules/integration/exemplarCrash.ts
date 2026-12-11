import type {Combatant} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {crashResistance,CRASH_AGAINST_ME,CRASH_REVERBERATION} from '../imports/scopedClassRules';
import {refreshScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import {addOrUpdateCondition} from '../combat/conditionState';
import {explicitConditionImmunity} from './creatureImmunity';
import {resolveCombatDamageMitigation,type CombatDamageInput} from './combatDamage';

function match(state:readonly Combatant[],attackerId:string,targetId:string,weaponId:string){
 const attacker=state.find(c=>c.id===attackerId),defender=state.find(c=>c.id===targetId);
 const weapon=attacker?.weapons.find(w=>w.id===weaponId),resistance=defender&&crashResistance(defender);
 if(!attacker||!defender||attacker.id===defender.id||attacker.defeated||!weapon||weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>t.toLowerCase()==='unarmed')||!resistance||weapon.damageType.toLowerCase()!==resistance.type)return;
 return {attacker,defender,resistance};
}
export function applyCrashReverberation(state:readonly Combatant[],attackerId:string,targetId:string,weaponId:string){
 const facts=match(state,attackerId,targetId,weaponId);
 if(!facts)return [...state];
 const condition={name:'Off-Guard' as const,sourceId:targetId,applicationId:CRASH_REVERBERATION+':'+weaponId,durationRounds:1,expiresOnId:attackerId,expiresAt:'start' as const};
 return state.map(c=>c.id!==attackerId?c:{...c,conditions:explicitConditionImmunity(c,condition)?c.conditions:addOrUpdateCondition(c.conditions,condition),
  sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,sourceId:CRASH_REVERBERATION,targetId,option:weaponId},{kind:'turns',actorId:c.id,boundary:'start',remaining:1})});
}
/** Native damage settlement supplies the exact original weapon/recipient.
 * Compare the same packet mitigation without Crash to avoid triggering
 * from immunity, unrelated resistance, Shield Block, or damage transfer. */
export function crashHitChange(state:readonly Combatant[],input:CombatDamageInput,weaponId:string|undefined,mitigatedTotal:number|undefined,occurrence:string):StateChange|undefined{
 if(!weaponId||mitigatedTotal!==0||!input.extra?.attackerId||input.extra.packets?.length!==1)return;
 const {attackerId}=input.extra,facts=match(state,attackerId,input.targetId,weaponId);
 if(!facts||input.extra.packets[0].type.toLowerCase()!==facts.resistance.type||input.extra.packets[0].amount<=0)return;
 const without={...facts.defender,sourceScopedEffects:removeScopedSource(facts.defender.sourceScopedEffects??[],facts.defender.id,CRASH_AGAINST_ME)};
 if(resolveCombatDamageMitigation(state,without,input).total<=0)return;
 return {id:occurrence+':crash-reverberation',type:'strike.crash-reverberation',entityId:attackerId,source:{id:CRASH_AGAINST_ME,kind:'class',name:'Crash Against Me'},data:{targetId:input.targetId,weaponId}};
}
