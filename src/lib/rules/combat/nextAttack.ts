import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';

/** A condition on a creature that helps the next attack against it: Assisting
 * Shot, Guiding Shot, Set-Up Strike. That one attack spends it, hit or miss. */
export function nextAttackHelp(target:Partial<Pick<Combatant,'conditions'>>,attacker:Pick<Combatant,'id'|'side'>):ConditionInstance[]{
 return (target.conditions??[]).filter(c=>!!c.nextAttack&&!!c.sourceId&&c.sourceId!==attacker.id&&(!c.nextAttack.alliesOf||(c.nextAttack.alliesOf==='enemy')===(attacker.side==='enemy')));
}
export const nextAttackModifiers=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Pick<Combatant,'id'|'side'>):NumericModifier[]=>
 nextAttackHelp(target,attacker).flatMap(c=>c.nextAttack?.bonus?[{source:c.name,type:'circumstance',value:c.nextAttack.bonus}]:[]);
export const nextAttackOffGuard=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Pick<Combatant,'id'|'side'>)=>nextAttackHelp(target,attacker).some(c=>c.nextAttack?.offGuard);
export function spendNextAttackHelp<T extends Pick<Combatant,'conditions'>>(target:T,attacker:Pick<Combatant,'id'|'side'>):T{
 const used=new Set(nextAttackHelp(target,attacker).filter(c=>!c.nextAttack?.lasting));
 return used.size?{...target,conditions:target.conditions.filter(c=>!used.has(c))}:target;
}
