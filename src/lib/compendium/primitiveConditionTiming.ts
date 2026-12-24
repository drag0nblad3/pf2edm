import type {SpellSaveOutcomeCondition} from '../../types/pf2e';
import {isRecord} from '../rules/core/predicates';
/** Linked recovery and explicit recipient boundaries are native-owned. */
export function hasPrimitiveOwnedConditionTiming(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='condition.apply'&&isRecord(s.input)&&(s.input.name==='Compelled Wait'||s.input.lifetimeBinding!==undefined||s.input.conditionSpeedPenaltyFt!==undefined||s.input.automaticRetch!==undefined||isRecord(s.input.duration)&&s.input.duration.boundary!==undefined)||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveOwnedConditionTiming(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveOwnedConditionTiming))));
}
export function projectConditionTiming(d:unknown):Pick<SpellSaveOutcomeCondition,'durationRounds'|'expiresOn'|'expiresAt'|'sustainRounds'>|undefined{
 if(d===undefined)return {};
 if(!isRecord(d))return;
 if(d.unit==='round'&&typeof d.value==='number'&&Number.isSafeInteger(d.value)&&d.value>0&&Object.keys(d).length===2)return {durationRounds:d.value,expiresOn:'caster',expiresAt:'start'};
 if(d.kind==='maximum'&&d.unit==='round'&&typeof d.value==='number'&&Number.isSafeInteger(d.value)&&d.value>1&&Object.keys(d).length===3)return {durationRounds:2,expiresOn:'caster',expiresAt:'end',sustainRounds:d.value};
 if(d.turn==='next'&&Object.keys(d).length===3&&(d.owner==='origin'||d.owner==='recipient')&&(d.boundary==='start'||d.boundary==='end'))return {durationRounds:1,expiresOn:d.owner==='origin'?'caster':'target',expiresAt:d.boundary};
}
