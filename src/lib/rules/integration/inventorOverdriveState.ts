import type {Combatant} from '../../../types/pf2e';
import {ownsLiteralClassAction} from '../imports/classChoiceAuthority';
import {exclusiveScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';

export const OVERDRIVE='actions:3D9kGfwg4LUZBR9A';
export const effect='feat-effects:1XlJ9xLzL19GHoOL';
export const cooldown=OVERDRIVE+':cooldown';
export const options=['failure','success','critical-success'] as const;
export type Mode=typeof options[number];
export const owned=(a:Combatant)=>!a.masterCombatantId&&ownsLiteralClassAction(a,{className:'Inventor',level:1,parentId:'class-features:oP5zM5Yu41xcx3iu',actionId:OVERDRIVE,cost:1});
export function read(a:Combatant,sourceId:string):SourceScopedEffect|undefined{
 const value=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,sourceId);
 if(!value||value.targetId!==a.id||value.duration.kind!=='turns'||value.duration.actorId!==a.id||value.duration.boundary!=='start')return;
 return value;
}
export function activeOverdrive(a:Combatant){
 if(!owned(a))return;
 const value=read(a,effect);
 return value&&options.includes(value.option as Mode)?value:undefined;
}
export function hasSuccessfulOverdrive(a:Combatant){
 const active=activeOverdrive(a);
 return active?.option==='success'||active?.option==='critical-success';
}
