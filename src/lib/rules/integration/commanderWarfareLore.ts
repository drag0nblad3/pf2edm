import {combatWornLoreModifiers} from '../imports/wornLoreModifiers';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {ownsDeceptiveTactics} from '../combat/classFeatPassives';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import type {Combatant,RecallQuestionKey,CombatEncounterData,GridTile,MapLightSource} from '../../../types/pf2e';
import {preparedCommanderLoreSource} from './commanderTacticAuthority';
import {combatTemporaryLores} from './temporaryMutagenSkills';
import {combatConditionCandidates} from './combatConditionModifiers';
import {timedConsumableSkillModifiers} from './timedConsumableEffects';
import {loreMatchesSubject} from '../exploration/lowLevelSkillFeats';
import {loreIdentity} from '../exploration/skillTrainingFeats';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';

/** An alternate statistic, not a bonus added to Athletics or Stealth.
 * The caller still owns the native check, target, degree and cost.
 * Fixed Assurance checks must bypass this rolled-statistic selection. */
export function bestCommanderWarfareCheck(actor:Combatant,action:string,normal:{skill:string;total:number},extra:readonly NumericModifier[]=[]){
 if(actor.side!=='pc'||actor.masterCombatantId||!preparedCommanderLoreSource(actor,action))return normal;
 const candidate=warfareCheck(actor,action,extra);
 return candidate&&candidate.total>normal.total?{skill:candidate.name,total:candidate.total}:normal;
}

export function warfareStatistics(actor:Combatant){
 const lores=combatTemporaryLores(actor).filter(l=>loreMatchesSubject(actor,l,'warfare'));
 return lores.filter(l=>lores.filter(o=>loreIdentity(o.name)===loreIdentity(l.name)).length===1&&[2,4,6,8].includes(l.profRank??0)&&Number.isSafeInteger(l.modifier));
}
function warfareStatistic(actor:Combatant){
 return warfareStatistics(actor).sort((a,b)=>b.modifier-a.modifier)[0];
}
function warfareCheck(actor:Combatant,action:string,extra:readonly NumericModifier[]){
 return warfareStatistics(actor).map(lore=>{
  const result=stackModifiers([...combatConditionCandidates(actor,'skill-mental','int'),...timedConsumableSkillModifiers(actor.conditions,'lore',action),...combatWornLoreModifiers(actor,loreIdentity(lore.name),lore),...extra]);
  return {name:lore.name,base:lore.modifier,total:lore.modifier+result.total,trace:result.trace,issues:[]};
 }).sort((a,b)=>b.total-a.total)[0];
}
const deceptiveAction=(action:string|undefined)=>action==='feint'||action==='basic:feint'?'feint':action==='create-a-diversion'||action==='basic:create-a-diversion'?'create-a-diversion':undefined;
export function deceptiveTacticsCheck(actor:Combatant,action:string|undefined,extra:readonly NumericModifier[]){
 const scope=deceptiveAction(action);
 if(scope&&ownsDeceptiveTactics(actor))return warfareCheck(actor,scope,extra.filter(m=>m.type!=='item'&&m.type!=='proficiency'));
}
/** Only feat prerequisites for these two actions use the Warfare Lore rank;
 * do not increase Deception's stored rank or its fixed check totals. */
export function deceptiveTacticsFeatRank(actor:Combatant,action:string,normal:number):number{
 return deceptiveAction(action)&&ownsDeceptiveTactics(actor)?Math.max(normal,...warfareStatistics(actor).map(l=>l.profRank??0)):normal;
}

/** Broad Warfare Lore is deliberately limited to the modeled questions in
 * the published feature. Ordinary subject-specific Lore remains unchanged. */
export function warfareExpertiseRecallQuestions(actor:Combatant):readonly RecallQuestionKey[]|undefined{
 const sourceId='class-features:WXATTZWhe3QpyrYR';
 if(actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Commander'||actor.level<3||!warfareStatistic(actor))return;
 const edge=classLevelFeatureRequirements('Commander',3)?.find(e=>e.sourceId===sourceId);
 if(!edge||!actor.feats?.some(f=>f.publishedFeatSourceId===sourceId&&f.level===3&&f.actions==='passive'&&
  (!f.sourceLink||f.sourceLink.documentId===sourceId&&f.sourceLink.revision===characterSourceRevision)))return;
 return ['lowest_save','special_abilities','attacks_tactics'];
}

/** Observed includes concealed foes; hidden, undetected and obstructed foes do not qualify. */
export function warfareExpertiseInitiativeStatistic(actor:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,lights:MapLightSource[]){
 if(actor.defeated||actor.currentHp<=0||!warfareExpertiseRecallQuestions(actor))return;
 if(!state.some(foe=>foe.side==='enemy'&&!foe.defeated&&foe.currentHp>0&&!checkCreatureLine(actor,foe,tiles).blocked&&getTargetVisibilityState(actor,foe,encounter,tiles,lights,encounter.darknessZones??[]).state!=='hidden'))return;
 const lore=warfareStatistic(actor);
 if(!lore)return;
 // Keep the original statistic base intact. Item bonuses compete with
 // other initiative candidates in the encounter owner's typed stack.
 return {lore:lore.name,base:lore.modifier,modifiers:[...combatWornLoreModifiers(actor,loreIdentity(lore.name),lore),...timedConsumableSkillModifiers(actor.conditions,'lore','initiative')]};
}
export function warfareExpertiseInitiativeBase(actor:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,lights:MapLightSource[]):number|undefined{
 return warfareExpertiseInitiativeStatistic(actor,state,encounter,tiles,lights)?.base;
}
