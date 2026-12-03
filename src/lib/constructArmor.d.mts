import type { Combatant } from '../types/pf2e';
type ArmorSource = Pick<Combatant,'referenceAbilities'|'rawRules'|'constructArmorBroken'>;
type ArmorTarget = ArmorSource & Pick<Combatant,'ac'|'maxHp'|'currentHp'|'tempHp'>;
export function getConstructArmor(target:ArmorSource):{hardness:number;acLoss:number}|undefined;
export function resolveConstructArmor(target:ArmorTarget,incoming:number,criticalHit?:boolean):{damage:number;absorbed:number;breaks:boolean;ac:number};
