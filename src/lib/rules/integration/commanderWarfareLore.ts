import type {Combatant} from '../../../types/pf2e';
import {preparedCommanderLoreSource} from './commanderTacticAuthority';
import {combatTemporaryLores} from './temporaryMutagenSkills';
import {combatConditionCandidates} from './combatConditionModifiers';
import {timedConsumableSkillModifiers} from './timedConsumableEffects';
import {loreIdentity} from '../exploration/skillTrainingFeats';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';

/** An alternate statistic, not a bonus added to Athletics or Stealth.
 * The caller still owns the native check, target, degree and cost.
 * Fixed Assurance checks must bypass this rolled-statistic selection. */
export function bestCommanderWarfareCheck(actor:Combatant,action:string,normal:{skill:string;total:number},extra:readonly NumericModifier[]=[]){
 if(actor.side!=='pc'||actor.masterCombatantId||!preparedCommanderLoreSource(actor,action))return normal;
 const lores=combatTemporaryLores(actor).filter(l=>loreIdentity(l.name)==='warfare');
 if(lores.length!==1||![2,4,6,8].includes(lores[0].profRank??0)||!Number.isSafeInteger(lores[0].modifier))return normal;
 const total=lores[0].modifier+stackModifiers([...combatConditionCandidates(actor,'skill-mental','int'),...timedConsumableSkillModifiers(actor.conditions,'lore',action),...extra]).total;
 return total>normal.total?{skill:'Warfare Lore',total}:normal;
}
