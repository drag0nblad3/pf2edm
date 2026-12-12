import {ownsDeceptiveTactics} from '../combat/classFeatPassives';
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
 const candidate=warfareCheck(actor,action,extra);
 return candidate&&candidate.total>normal.total?{skill:'Warfare Lore',total:candidate.total}:normal;
}

function warfareStatistic(actor:Combatant){
 const lores=combatTemporaryLores(actor).filter(l=>loreIdentity(l.name)==='warfare');
 return lores.length===1&&[2,4,6,8].includes(lores[0].profRank??0)&&Number.isSafeInteger(lores[0].modifier)?lores[0]:undefined;
}
function warfareCheck(actor:Combatant,action:string,extra:readonly NumericModifier[]){
 const lore=warfareStatistic(actor);
 if(!lore)return;
 const result=stackModifiers([...combatConditionCandidates(actor,'skill-mental','int'),...timedConsumableSkillModifiers(actor.conditions,'lore',action),...extra]);
 return {base:lore.modifier,total:lore.modifier+result.total,trace:result.trace,issues:[]};
}
const deceptiveAction=(action:string|undefined)=>action==='feint'||action==='basic:feint'?'feint':action==='create-a-diversion'||action==='basic:create-a-diversion'?'create-a-diversion':undefined;
export function deceptiveTacticsCheck(actor:Combatant,action:string|undefined,extra:readonly NumericModifier[]){
 const scope=deceptiveAction(action);
 if(scope&&ownsDeceptiveTactics(actor))return warfareCheck(actor,scope,extra.filter(m=>m.type!=='item'&&m.type!=='proficiency'));
}
/** Only feat prerequisites for these two actions use the Warfare Lore rank;
 * do not increase Deception's stored rank or its fixed check totals. */
export function deceptiveTacticsFeatRank(actor:Combatant,action:string,normal:number):number{
 return deceptiveAction(action)&&ownsDeceptiveTactics(actor)?Math.max(normal,warfareStatistic(actor)?.profRank??0):normal;
}
