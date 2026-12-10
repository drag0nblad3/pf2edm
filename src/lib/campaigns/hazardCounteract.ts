import type {CharacterSheet,ExplorationScene} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {campaignHazardArea} from './hazardSearch';
import {restoreSimpleHazardState} from '../rules/exploration/hazardState';
import {canParticipate} from './challengeChecks';
import {buildCastOptions} from '../spellcasting';
import {planCastExecution} from '../rules/integration/spellCastResources';
import {spellCastingIssue,rollSpellDisruption} from '../rules/integration/spellDisruption';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {conditionModifiers} from '../rules/effects/conditions';
import {resolveCheck,type DieRoller} from '../rules/resolution/checks';
import {counteract} from '../rules/effects/counteract';

const dispelSource='spells:9HpwDN4MYQJnW0LG';
const canonical=(name:string)=>name.toLowerCase().trim();
/** Paid cast against the exact discovered magical hazard. The caller owns
 * access, clear line of effect, and the complete critical-failure response.
 * No free generic cast of a manual-only spell; only this reviewed effect. */
export function prepareHazardCounteract(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet,key:string,rank:number){
 const area=campaignHazardArea(scene);
 if(!area||'strike' in area.hazard||progress.currentNodeId!==scene.id||
    !Number.isSafeInteger(rank)||rank<2||rank>10||
    Object.values(progress.squeezeProgress??{}).some(s=>s.stuck)||
    Object.values(progress.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||
    progress.simpleHazardReceipts?.[area.placementId])return;
 const state=restoreSimpleHazardState(area.hazard,progress.simpleHazardStates?.[area.placementId]);
 const casters=progress.partyCasters?.[pc.id];
 const conditions=progress.partyConditions?.[pc.id]??[];
 const live={...pc,currentHp:progress.partyHp[pc.id],persistentConditions:conditions};
 if(state?.phase!=='discovered'||!casters||!canParticipate(live)||
    conditions.some(c=>['Fascinated','Raging','Dazzled','Blinded','Confused','Fleeing','Controlled','Grabbed'].includes(c.name)||c.name==='Slowed'&&(c.value??1)>=2))return;
 const plan=planCastExecution({...live,spellcasters:casters,focusSpells:[]},{actorId:pc.id,optionKey:key,rank,actionCost:2});
 if(!plan.ok||!plan.resources.spellcasters)return;
 const {option,spell}=plan,sc=casters[option.casterIndex];
 if(!sc||!['prepared','spontaneous'].includes(option.kind)||option.bondedRecall||
    option.preparedPool==='divine-font'||option.preparedPool==='curriculum'||
    spell.publishedSpellSourceId!==dispelSource||canonical(spell.name)!=='dispel magic'||spell.ruleStatus==='custom'||
    spell.rank!==rank||spell.isCantrip||spell.isFocus||spell.isInnate||spell.actions!==2||
    !Number.isSafeInteger(sc.attackBonus)||!['int','wis','cha'].includes(sc.ability)||
    spellCastingIssue({conditions,defeated:false},spell))return;
 // Ordinary spell slots/repertoire only; never infer a prepared spell from
 // a spellbook or an unowned substitute with the same display name.
 if(sc.spells.some(s=>canonical(s.name)==='dispel magic'&&(s.ruleStatus==='custom'||s.publishedSpellSourceId&&s.publishedSpellSourceId!==dispelSource)))return;
 if(option.kind==='prepared'&&!sc.preparedSlots?.[rank]?.some(slot=>!slot.expended&&!slot.font&&!slot.curriculum&&canonical(slot.spellName??'')==='dispel magic'))return;
 const modifiers=conditionModifiers(projectCombatConditions({conditions}),{kind:'check',selector:'counteract',attribute:sc.ability});
 return {area,state,plan,modifier:sc.attackBonus,modifiers,conditions};
}
export function hazardCounteractOptions(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet){
 const casters=progress.partyCasters?.[pc.id];
 if(!casters)return [];
 return buildCastOptions({...pc,spellcasters:casters,focusSpells:[]}).filter(o=>canonical(o.spell.name)==='dispel magic').flatMap(o=>
  o.ranks.filter(r=>r.free>0).flatMap(r=>prepareHazardCounteract(scene,progress,pc,o.key,r.rank)?[{key:o.key,rank:r.rank}]:[]));
}
export function resolveHazardCounteract(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet,key:string,rank:number,roll:DieRoller){
 const prepared=prepareHazardCounteract(scene,progress,pc,key,rank);
 if(!prepared)return;
 const {area,state,plan,modifier,modifiers,conditions}=prepared;
 const hazard=area.hazard;
 if('strike' in hazard)return;
 const spellcasters=plan.resources.spellcasters!;
 const disruption=rollSpellDisruption({conditions},plan.spell,roll);
 if(!disruption.success)return {area,state,spellcasters,check:undefined,counteracted:false,disrupted:true};
 const check=resolveCheck({baseModifier:modifier,modifiers,dc:hazard.counteract.dc},roll);
 const result=counteract(rank,{kind:'spell',rank:hazard.counteract.rank,dc:hazard.counteract.dc},check.degree);
 return {area,state,spellcasters,check,counteracted:result.counteracted,disrupted:false};
}
