import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {primitiveSpellRow} from './primitiveSpellProfile';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {vitalityRecipientMode} from '../../spellEffects';

type BoundPlan=NonNullable<ReturnType<typeof primitiveSpellRow>>;
/** Geometry owns recipients, not request choices. Include the origin by
 * default, consistent with the board's ordinary Heal/Harm emanation mode.
 * Resolve the origin last within each effect group. Simultaneous settlement
 * can finish other groups even if self-damage defeats the origin. */
export function primitiveEmanationTargets(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:StrikeGeometry):string[]|undefined{
 if(!profile.emanation||!profile.vitality)return;
 const area=resolveSpellArea({targetType:'emanation',rangeFt:profile.rangeFt,areaRadiusFt:profile.rangeFt},caster,undefined,profile.rangeFt,g.encounter,g.tileMap,true);
 if(!area)return;
 const energy=profile.vitality.energy;
 const ids=spellAreaTargets(area,state,caster.id,true).filter(target=>vitalityRecipientMode(energy,target,target.side===caster.side,true)!=='none').map(target=>target.id);
 return [...ids.filter(id=>id!==caster.id),...ids.filter(id=>id===caster.id)];
}
/** Exact owned linked recipient; a cast cannot nominate a different creature. */
export function primitiveLinkedRecipient(state:readonly Combatant[],casterId:string,profile:Pick<BoundPlan,'linkedRecipient'>):Combatant|undefined{
 const matches=profile.linkedRecipient?state.filter(a=>a.masterCombatantId===casterId&&a.companionKind===profile.linkedRecipient&&!a.mergedFamiliar&&!a.defeated&&a.side==='pc'):[];
 return matches.length===1?matches[0]:undefined;
}
