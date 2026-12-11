import type {Combatant} from '../../../types/pf2e';
import {characterSourceRevision} from '../../characterSourceFacts';
import {exclusiveScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const OVERDRIVE='actions:3D9kGfwg4LUZBR9A';
export const effect='feat-effects:1XlJ9xLzL19GHoOL';
export const cooldown=OVERDRIVE+':cooldown';
export const options=['failure','success','critical-success'] as const;
export type Mode=typeof options[number];
export const owned=(a:Combatant)=>characterSourceRevision===revision&&a.className==='Inventor'&&a.side==='pc'&&a.level>=1&&!!a.feats?.some(f=>f.publishedFeatSourceId===OVERDRIVE&&f.actions===1&&f.level===1&&(!f.sourceLink||f.sourceLink.documentId===OVERDRIVE&&f.sourceLink.revision===revision));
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
