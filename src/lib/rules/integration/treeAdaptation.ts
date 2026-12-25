import type {Combatant,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';

/** Born to the Trees: its climb Speed is an ordinary timed grant; these are its jumps and balance. */
export const BORN_TO_THE_TREES='feats:6dpBiQ9lhgrAQzCd';
type Adapted=Partial<Pick<Combatant,'compiledEffects'>>;
const adapted=(c:Adapted)=>!!c.compiledEffects?.groups.some(g=>g.sourceId===BORN_TO_THE_TREES);
export const treeLeapBonus=(c:Adapted):number=>adapted(c)?5:0;
export function treeSkillModifiers(c:Adapted,skill:SkillKey,action:string|undefined):NumericModifier[]{
 const applies=skill==='acrobatics'?action==='balance':skill==='athletics'&&(action==='long-jump'||action==='high-jump');
 return applies&&adapted(c)?[{source:BORN_TO_THE_TREES,type:'circumstance',value:1}]:[];
}
