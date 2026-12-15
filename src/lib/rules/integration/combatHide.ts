import {guidanceBonus,consumeGuidance} from '../../playerRules';
import {ancestryStealthActionModifiers} from '../../ancestryCombatPassives';
import {wornPerceptionDefense} from '../imports/wornItemModifiers';
import {bestCommanderWarfareCheck} from './commanderWarfareLore';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {getEffectiveAC} from '../combat/statistics';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {resolveCombatSkillCheck,resolveCombatPerceptionDC} from '../combat/statistics';
import {coverStealthBonus,detectionFor,hideOutcome,setDetectionFor,sheltered,type StealthShelter} from '../combat/stealthDetection';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';

export type ShelterFrom=(observer:Combatant)=>StealthShelter;
export function encounterHideShelter(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry):ShelterFrom{
 const seen={...actor,conditions:actor.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected')};
 const lights=combatLightsForState(g.lightSources,state);
 return observer=>checkCreatureLine(observer,seen,g.tileMap).blocked?{cover:0,concealed:false}:{
  cover:getEffectiveAC(seen,observer,[...state],g.tileMap,{ranged:true}).coverBonus,
  concealed:getTargetVisibilityState(observer,seen,g.encounter,g.tileMap,lights,g.darknessZones,false,true,g.nowSeconds).state!=='observed'
 };
}
export function hideObservers(state:readonly Combatant[],actor:Combatant,shelterFrom:ShelterFrom){
 return state.filter(c=>c.side!==actor.side&&!c.defeated&&detectionFor(actor.conditions,c.id)==='observed'&&sheltered(shelterFrom(c)));
}
/** One secret die against each eligible observer's DC, with observer-specific
 * cover. Both the board Hide and subordinate Hide use this same calculation. */
export function resolveCombatHide(state:readonly Combatant[],actor:Combatant,shelterFrom:ShelterFrom,natural:number,fixed?:number,effectClock?:CompiledEffectClockContext){
 if(!Number.isSafeInteger(natural)||natural<1||natural>20||fixed!==undefined&&(!Number.isFinite(fixed)||natural!==10))throw Error('Invalid Hide die');
 const observers=hideObservers(state,actor,shelterFrom),foeIds=state.filter(c=>c.side!==actor.side&&!c.defeated).map(c=>c.id);
 let conditions=actor.conditions;
 const checks=observers.map(observer=>{
  const extra=[{source:'Cover',type:'circumstance' as const,value:coverStealthBonus(shelterFrom(observer))},...ancestryStealthActionModifiers(actor,'hide'),{source:'guidance',type:'status' as const,value:guidanceBonus(actor.conditions)}];
  const modifier=fixed===undefined?bestCommanderWarfareCheck(actor,'hide',{skill:'stealth',total:resolveCombatSkillCheck(actor,'stealth',extra,'rolled-skill','hide',{traits:observer.traits},effectClock).total},extra).total:0;
  const total=fixed??natural+modifier,dc=resolveCombatPerceptionDC(observer,actor.id,wornPerceptionDefense(observer,'hide').candidates).dc;
  const degree=evaluateDegreeOfSuccess(natural,total,dc);
  conditions=setDetectionFor(conditions,observer.id,hideOutcome(detectionFor(conditions,observer.id),degree),foeIds);
  return {observer,natural,modifier,total,dc,degree};
 });
 if(fixed===undefined&&checks.length)conditions=consumeGuidance(conditions);
 return {conditions,checks,hiddenFrom:observers.filter(o=>detectionFor(conditions,o.id)!=='observed').length};
}
