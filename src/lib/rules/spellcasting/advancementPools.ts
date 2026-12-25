import type {CharacterSheet,SkillKey,SpellcasterProfile} from '../../../types/pf2e';
import {poolsWithoutArcaneSense} from './arcaneSense';
import {reviewedArchetypeSlots} from './archetypeSlots';

/** The spell pools whose owner must choose something to reach the next level.
 * A pool leaves the list only when nothing is chosen for it:
 * - an innate spell or a feat's focus pool has no slots; its numbers rise with the character;
 * - a dedication's pool gains slots by feat, not by level, unless its feats already
 *   raise it with level. Then only a full spell list, filled at daily preparations, is free of choices. */
export function classAdvancementPools(pc:CharacterSheet):SpellcasterProfile[]{
 return poolsWithoutArcaneSense(pc).filter(sc=>!choiceFree(pc,sc));
}
const empty=(o:object)=>!Object.keys(o).length;
function choiceFree(pc:CharacterSheet,sc:SpellcasterProfile):boolean{
 if(!sc.archetypeDedicationSourceId||sc.castingSource==='focus')return (sc.castingType==='innate'||sc.castingSource==='focus')&&empty(sc.slotsMax)&&empty(sc.slotsUsed);
 if(pc.spellcasters.filter(p=>p.archetypeDedicationSourceId===sc.archetypeDedicationSourceId).length!==1)return false;
 const skills=Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank])) as Partial<Record<SkillKey,number>>;
 const now=reviewedArchetypeSlots(sc,pc.feats,pc.level,skills),next=reviewedArchetypeSlots(sc,pc.feats,pc.level+1,skills);
 if(!now||!next)return false;
 const same=(a:Record<number,number>,b:Record<number,number>)=>[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>(a[Number(k)]??0)===(b[Number(k)]??0));
 return same(sc.slotsMax,now.slotsMax)&&(next.fullList||same(now.slotsMax,next.slotsMax));
}
