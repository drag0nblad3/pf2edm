import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {primitiveSpellRow} from './primitiveSpellProfile';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {vitalityRecipientMode} from '../../spellEffects';
import {selectRecipientGroup} from '../core/recipientGroups';
import {isDniFeat} from '../../compendium/contentDni';

type BoundPlan=NonNullable<ReturnType<typeof primitiveSpellRow>>;
/** Geometry owns recipients, not request choices. Include the origin by
 * default, consistent with the board's ordinary Heal/Harm emanation mode.
 * Resolve the origin last within each effect group. Simultaneous settlement
 * can finish other groups even if self-damage defeats the origin. */
export function emanationCandidates(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:Pick<StrikeGeometry,'encounter'|'tileMap'>):Combatant[]|undefined{
 if(!profile.emanation||!profile.vitality||new Set(state.map(c=>c.id)).size!==state.length)return;
 const area=resolveSpellArea({targetType:'emanation',rangeFt:profile.rangeFt,areaRadiusFt:profile.rangeFt},caster,undefined,profile.rangeFt,g.encounter,g.tileMap,true);
 if(!area)return;
 return spellAreaTargets(area,state,caster.id,true).filter(t=>!t.mergedFamiliar);
}
export const SELECTIVE_ENERGY='feats:yyt2I2lGbRndXjbc';
/** Player Core, level-six Selective Energy: up to five creatures in area Heal/Harm.
 * Bind to acquired published identity rather than matching a display label. */
export function emanationExclusionLimit(caster:Combatant,profile:BoundPlan):number{
 return profile.emanation&&profile.vitality&&['spells:rfZpqmj0AIIdkVIs','spells:wdA52JJnsuQWeyqz'].includes(profile.row.sourceId)&&caster.side==='pc'&&caster.level>=6&&!isDniFeat('Selective Energy',SELECTIVE_ENERGY)&&caster.feats?.some(f=>f.publishedFeatSourceId===SELECTIVE_ENERGY&&f.level===6&&['Class','Archetype'].includes(f.category))?5:0;
}
export function primitiveEmanationTargets(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:Pick<StrikeGeometry,'encounter'|'tileMap'>,excluded?:readonly string[]):string[]|undefined{
 const candidates=emanationCandidates(state,caster,profile,g);
 if(!candidates||!profile.vitality)return;
 const max=emanationExclusionLimit(caster,profile);
 if(excluded!==undefined&&(!max||!selectRecipientGroup(candidates,excluded,{min:0,max}).ok))return;
 const omit=new Set(excluded??[]),energy=profile.vitality.energy;
 const ids=candidates.filter(target=>!omit.has(target.id)&&vitalityRecipientMode(energy,target,target.side===caster.side,true,profile.vitality!.castigation)!=='none').map(target=>target.id);
 return [...ids.filter(id=>id!==caster.id),...ids.filter(id=>id===caster.id)];
}
/** Exact owned linked recipient; a cast cannot nominate a different creature. */
export function primitiveLinkedRecipient(state:readonly Combatant[],casterId:string,profile:Pick<BoundPlan,'linkedRecipient'>):Combatant|undefined{
 const matches=profile.linkedRecipient?state.filter(a=>a.masterCombatantId===casterId&&a.companionKind===profile.linkedRecipient&&!a.mergedFamiliar&&!a.defeated&&a.side==='pc'):[];
 return matches.length===1?matches[0]:undefined;
}
