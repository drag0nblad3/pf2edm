import type {Combatant} from '../../../types/pf2e';
import {planCastExecution} from '../integration/spellCastResources';
import {spellCastingIssue,rollSpellDisruption} from '../integration/spellDisruption';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {conditionModifiers} from '../effects/conditions';
import {resolveCheck,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';

type Caster=Parameters<typeof planCastExecution>[0]&Pick<Combatant,'conditions'|'defeated'|'finisherUsed'>;
const dispelSource='spells:9HpwDN4MYQJnW0LG';
const canonical=(name:string)=>name.toLowerCase().trim();
/** Exact published Dispel Magic, paid ordinary slot/repertoire only.
 * A shared preflight for exploration and encounter counteracting. */
export function preparePaidHazardDispel(actor:Caster,key:string,rank:number){
 if(actor.defeated||!Number.isSafeInteger(rank)||rank<2||rank>10)return;
 const plan=planCastExecution(actor,{actorId:actor.id,optionKey:key,rank,actionCost:2});
 if(!plan.ok||!plan.resources.spellcasters)return;
 const {option,spell}=plan,sc=actor.spellcasters?.[option.casterIndex];
 if(!sc||!['prepared','spontaneous'].includes(option.kind)||option.bondedRecall||option.extraSlotSource||
    option.preparedPool==='divine-font'||option.preparedPool==='curriculum'||
    spell.publishedSpellSourceId!==dispelSource||canonical(spell.name)!=='dispel magic'||spell.ruleStatus==='custom'||
    spell.rank!==rank||spell.isCantrip||spell.isFocus||spell.isInnate||spell.actions!==2||
    !Number.isSafeInteger(sc.attackBonus)||!['int','wis','cha'].includes(sc.ability)||spellCastingIssue(actor,spell))return;
 if(sc.spells.some(s=>canonical(s.name)==='dispel magic'&&(s.ruleStatus==='custom'||s.publishedSpellSourceId&&s.publishedSpellSourceId!==dispelSource)))return;
 if(option.kind==='prepared'&&!sc.preparedSlots?.[rank]?.some(slot=>!slot.expended&&!slot.font&&!slot.curriculum&&canonical(slot.spellName??'')==='dispel magic'))return;
 const modifiers=conditionModifiers(projectCombatConditions(actor),{kind:'check',attribute:sc.ability});
 return {plan,modifier:sc.attackBonus,modifiers,conditions:actor.conditions};
}
export function resolvePaidHazardDispel(prepared:NonNullable<ReturnType<typeof preparePaidHazardDispel>>,target:{rank:number;dc:number},roll:DieRoller){
 const {plan,modifier,modifiers,conditions}=prepared,spellcasters=plan.resources.spellcasters!;
 const disruption=rollSpellDisruption({conditions},plan.spell,roll);
 if(!disruption.success)return {spellcasters,check:undefined,counteracted:false,disrupted:true};
 const check=resolveCheck({baseModifier:modifier,modifiers,dc:target.dc},roll);
 const result=counteract(plan.spell.rank,{kind:'spell',rank:target.rank,dc:target.dc},check.degree);
 return {spellcasters,check,counteracted:result.counteracted,disrupted:false};
}
