import type { Combatant } from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {exclusiveScopedEffect} from '../effects/sourceScopedEffects';

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
export const SHRINK_DOWN = 'feats:RonS3ZJs4poFTckH';
export const HULKING_SIZE={source:'feats:H6qletvAJUCC1aIa',name:'Hulking Size',className:'summoner',level:8};
type Summoner = Parameters<typeof ownsReviewedClassFeat>[0];
export function shrinkSizes(eidolon: Pick<Combatant, 'size'>,summoner?:Summoner): { key: string; label: string }[] {
  const minimum=summoner&&ownsReviewedClassFeat(summoner,{source:'feats:bcExqs4CsG2Kc5Bs',name:'Miniaturize',className:'summoner',level:8},true)?0:1;
  return SIZES.slice(minimum, Math.max(minimum, SIZES.indexOf(eidolon.size ?? 'Medium'))).map((s) => ({ key: s, label: s }));
}
export const shrunkFrom = (c:Pick<Combatant,'size'|'sourceScopedEffects'>&{id?:string}) =>
 c.id?SIZES.find(s=>'from:'+s===exclusiveScopedEffect(c.sourceScopedEffects??[],c.id!,SHRINK_DOWN)?.option):undefined;
/** While Shrink Down is active, reach is set by the chosen size, not by the original attack profile. */
export function shrunkEidolonReach(c:Parameters<typeof shrunkFrom>[0]):number|undefined{
 return shrunkFrom(c)?c.size==='Tiny'?0:c.size==='Large'?10:5:undefined;
}
