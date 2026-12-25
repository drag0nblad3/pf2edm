import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {ownedEnemyPlacement} from '../../bestiary';
import {compiledGuildDuties} from '../imports/compiledCreatureStrikes';

/** "While within the guild or presiding over guild business": the encounter says
 * whether a fight is that (`guildBusiness` on the placement). Weapons only, so
 * not its fists. */
export function guildDuty(a:Combatant,w:WeaponAttack,encounter:Pick<CombatEncounterData,'enemies'>){
 const rule=a.side==='enemy'?compiledGuildDuties.get(a.monsterSaveRoot?.parentId??''):undefined;
 return rule&&!w.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&a.abilities?.some(x=>x.name===rule.name)&&ownedEnemyPlacement(a,encounter)?.guildBusiness?rule:undefined;
}
