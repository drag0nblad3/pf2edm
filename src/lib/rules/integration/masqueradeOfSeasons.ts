import type {Combatant} from '../../../types/pf2e';
import {isValidScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

/** Masquerade of Seasons Stance: resistance to damage from effects with the
 * trait its dancer chose, for as long as the stance lasts. */
export const MASQUERADE_STANCE='feats:KMVXUgFArcftg1jQ';
export const SEASON_TRAITS=['water','fire','void','cold'] as const;
export const danceSeason=(actor:Combatant,trait:string):Combatant=>({...actor,sourceScopedEffects:refreshScopedEffect(
 (actor.sourceScopedEffects??[]).filter(e=>e.sourceId!==MASQUERADE_STANCE),{ownerId:actor.id,targetId:actor.id,sourceId:MASQUERADE_STANCE,option:trait},{kind:'until-removed'})});
export function masqueradeResistances(actor:Combatant):{type:string;value:number}[]{
 if(actor.stanceState?.active?.id!==MASQUERADE_STANCE)return [];
 return (actor.sourceScopedEffects??[]).flatMap(e=>e.sourceId===MASQUERADE_STANCE&&e.ownerId===actor.id&&isValidScopedEffect(e)&&(SEASON_TRAITS as readonly string[]).includes(e.option)
  ?[{type:e.option,value:actor.level>=12?Math.floor(actor.level/2):5}]:[]);
}
