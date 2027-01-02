import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {combinationMeleeWeapon,combinationFist} from '../integration/handwrapsRunes';
import { creatureDistanceFt, isNear } from './gridGeometry';

type Attacker=Pick<Combatant,'id'|'side'>;
/** The off-guard of a marshal's aura helps the marshal and whoever stands in it. */
function inAura(c:ConditionInstance,attacker:Attacker,state:readonly Combatant[]|undefined):boolean{
 const owner=state?.find(a=>a.id===c.sourceId),self=state?.find(a=>a.id===attacker.id);
 return !!owner&&!owner.defeated&&!!self&&(owner.id===self.id||isNear(owner,self,c.nextAttack!.withinFt!));
}

/** A condition on a creature that helps the next attack against it: Assisting
 * Shot, Guiding Shot, Set-Up Strike. That one attack spends it, hit or miss. */
export function nextAttackHelp(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[],melee=false,weapon?:WeaponAttack):ConditionInstance[]{
 return (target.conditions??[]).filter(c=>!!c.nextAttack&&!!c.sourceId&&(!c.nextAttack.meleeOnly||melee)&&(!c.nextAttack.weaponGate||!!weapon&&(c.nextAttack.weaponGate==='fist'?combinationFist(weapon):combinationMeleeWeapon(weapon)))&&(c.nextAttack.attackerId!==undefined?c.nextAttack.attackerId===attacker.id:c.nextAttack.withinFt!==undefined?inAura(c,attacker,state):c.sourceId!==attacker.id)&&(!c.nextAttack.alliesOf||(c.nextAttack.alliesOf==='enemy')===(attacker.side==='enemy')));
}
export const nextAttackModifiers=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[],melee=false,weapon?:WeaponAttack):NumericModifier[]=>
 nextAttackHelp(target,attacker,state,melee,weapon).flatMap(c=>c.nextAttack?.bonus?[{source:c.name,type:'circumstance',value:c.nextAttack.bonus}]:[]);
export const nextAttackAcPenalty=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[],melee=false,weapon?:WeaponAttack):NumericModifier[]=>
 nextAttackHelp(target,attacker,state,melee,weapon).flatMap(c=>c.nextAttack?.acPenalty?[{source:c.note??c.name,type:'circumstance',value:-c.nextAttack.acPenalty}]:[]);
export const nextAttackOffGuard=(target:Partial<Pick<Combatant,'conditions'>>,attacker:Attacker,state?:readonly Combatant[],melee=false,weapon?:WeaponAttack)=>nextAttackHelp(target,attacker,state,melee,weapon).some(c=>c.nextAttack?.offGuard);
export function spendNextAttackHelp<T extends Pick<Combatant,'conditions'>>(target:T,attacker:Attacker,state?:readonly Combatant[],melee=false,weapon?:WeaponAttack):T{
 const used=new Set(nextAttackHelp(target,attacker,state,melee,weapon).filter(c=>!c.nextAttack?.lasting));
 return used.size?{...target,conditions:target.conditions.filter(c=>!used.has(c))}:target;
}
