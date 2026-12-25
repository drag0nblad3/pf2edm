import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {creatureDistanceFt} from './gridGeometry';

type Attacker=Pick<Combatant,'id'|'side'>;
/** The off-guard of a marshal's aura helps the marshal and whoever stands in it. */
function inAura(c:ConditionInstance,attacker:Attacker,state:readonly Combatant[]|undefined):boolean{
 const owner=state?.find(a=>a.id===c.sourceId),self=state?.find(a=>a.id===attacker.id);
 return !!owner&&!owner.defeated&&!!self&&(owner.id===self.id||creatureDistanceFt(owner,self)<=c.nextAttack!.withinFt!);
}

/** A condition on a creature that helps the next attack against it: Assisting
 * Shot, Guiding Shot, Set-Up Strike. That one attack spends it, hit or miss. */
export function nextAttackHelp(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[]):ConditionInstance[]{
 return (target.conditions??[]).filter(c=>!!c.nextAttack&&!!c.sourceId&&(c.nextAttack.withinFt!==undefined?inAura(c,attacker,state):c.sourceId!==attacker.id)&&(!c.nextAttack.alliesOf||(c.nextAttack.alliesOf==='enemy')===(attacker.side==='enemy')));
}
export const nextAttackModifiers=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[]):NumericModifier[]=>
 nextAttackHelp(target,attacker,state).flatMap(c=>c.nextAttack?.bonus?[{source:c.name,type:'circumstance',value:c.nextAttack.bonus}]:[]);
export const nextAttackOffGuard=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[])=>nextAttackHelp(target,attacker,state).some(c=>c.nextAttack?.offGuard);
export function spendNextAttackHelp<T extends Pick<Combatant,'conditions'>>(target:T,attacker:Attacker,state?:readonly Combatant[]):T{
 const used=new Set(nextAttackHelp(target,attacker,state).filter(c=>!c.nextAttack?.lasting));
 return used.size?{...target,conditions:target.conditions.filter(c=>!used.has(c))}:target;
}
