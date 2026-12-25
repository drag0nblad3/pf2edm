import type {Combatant} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {exclusiveScopedEffect,removeScopedSource,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';

/** Safe Elements (Rage of Elements): creatures the kineticist named are not harmed by its aura. */
export const SAFE_ELEMENTS='feats:ZBPRABDXeLVwxFC7';
const feat={source:SAFE_ELEMENTS,name:'Safe Elements',className:'kineticist',level:4};
/** How many creatures it can name: its Constitution modifier, at least 1. 0 without the feat. */
export const safeElementsLimit=(c:Combatant):number=>ownsReviewedClassFeat(c,feat,true)?Math.max(1,c.conMod??c.playerAttributes?.con??1):0;
export function designateSafeElements(state:Combatant[],ownerId:string,ids:readonly string[]):Combatant[]{
 return state.map(c=>c.id!==ownerId?c:{...c,sourceScopedEffects:ids.length?replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,SAFE_ELEMENTS,{targetId:c.id,option:JSON.stringify(ids),duration:{kind:'until-removed'}}):removeScopedSource(c.sourceScopedEffects??[],c.id,SAFE_ELEMENTS)});
}
/** Whether this creature is exempt from the harm of that owner's aura. */
export function safeFromAura(owner:Combatant,targetId:string):boolean{
 if(!owner.sourceScopedEffects?.some(e=>e.sourceId===SAFE_ELEMENTS)||!safeElementsLimit(owner))return false;
 try{return (JSON.parse(exclusiveScopedEffect(owner.sourceScopedEffects,owner.id,SAFE_ELEMENTS)!.option) as string[]).includes(targetId);}catch{return false;}
}
