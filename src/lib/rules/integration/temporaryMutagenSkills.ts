import type {CharacterSheet,Combatant,ConditionInstance,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {DegreeAdjustment} from '../resolution/checks';
import {ALL_SKILLS} from '../../pf2eRules';

type Rank=0|2|4|6|8;
type ChoicePhase='creation'|'activation';
type Rule={phase:ChoicePhase;mode:'at-least-trained'|'untrained';value:number;seconds:number;intOnly?:true};
export const temporaryMutagenSkillRules:Readonly<Record<string,Rule>>={
 'equipment:ZGojRKG1yYiVWemR':{phase:'creation',mode:'at-least-trained',value:3,seconds:3600,intOnly:true},
 'equipment:VBK9i74dry8yf8f0':{phase:'creation',mode:'at-least-trained',value:4,seconds:3600},
 'equipment:YwRAHWW8yUI07sy9':{phase:'activation',mode:'untrained',value:1,seconds:60},
 'equipment:lIExlUFBKvBue8hb':{phase:'activation',mode:'untrained',value:2,seconds:600},
 'equipment:uggpIk6vguWFXVli':{phase:'activation',mode:'untrained',value:3,seconds:3600},
 'equipment:uD5vRYVOXNJ53sEE':{phase:'activation',mode:'untrained',value:4,seconds:3600},
};
export interface TemporaryMutagenSkillChoice{
 sourceId:string;itemId:string;skill:SkillKey;selectedAt:ChoicePhase;
}
export interface TemporaryMutagenSkillGrant extends TemporaryMutagenSkillChoice{
 recipientId:string;originalRank:Rank;
}
const rank=(r:unknown):r is Rank=>typeof r==='number'&&[0,2,4,6,8].includes(r);
const ruleFor=(id:string)=>Object.hasOwn(temporaryMutagenSkillRules,id)?temporaryMutagenSkillRules[id]:undefined;
const skillRow=(s:string)=>ALL_SKILLS.find(k=>k.key===s);
export function temporarySkillProficiency(level:number,r:Rank):number{
 if(!Number.isSafeInteger(level)||level<1||level>20||!rank(r))throw RangeError('Invalid temporary skill proficiency');
 return r===0?0:level+r;
}
/** Validate creation-time choices against the exact physical item; activation
 * choices are distinct and must not be silently synthesized at creation.
 * Named Lore requires a separate stable identity and is not guessed here. */
export function bindTemporaryMutagenSkillChoice(sourceId:string,itemId:string,choice:TemporaryMutagenSkillChoice|undefined,recipientId:string,originalRank:number|undefined):TemporaryMutagenSkillGrant|undefined{
 const rule=ruleFor(sourceId),row=choice&&skillRow(choice.skill);
 if(!rule||!choice||!row||!itemId||!recipientId||choice.sourceId!==sourceId||choice.itemId!==itemId||choice.selectedAt!==rule.phase||rule.intOnly&&row.ability!=='int'||!rank(originalRank)||rule.mode==='untrained'&&originalRank===0)return;
 return {...choice,recipientId,originalRank};
}
export interface TemporarySkillBasis {recipientId:string;level:number;skill:SkillKey;rank:number|undefined;base:number;attribute:number|undefined}
export interface TemporarySkillProjection{rank:Rank;base:number;sourceId:string;proficiencyDelta:number}
/** Replace the actual rank contribution, not the entire statistic or a
 * typed bonus. The caller must remove verified baked item contributions
 * first. Unknown imported totals, duplicate grants, changed rank and
 * foreign recipients fail closed; no permanent rank is mutated. */
export function projectTemporarySkill(conditions:readonly ConditionInstance[],basis:TemporarySkillBasis):TemporarySkillProjection|undefined{
 if(!rank(basis.rank)||!Number.isSafeInteger(basis.attribute)||!Number.isSafeInteger(basis.level)||basis.level<1||basis.level>20)return;
 const matching=conditions.filter(c=>c.temporaryMutagenSkill!==undefined);
 if(matching.length!==1)return;
 const c=matching[0],g=c.temporaryMutagenSkill!,rule=ruleFor(g.sourceId);
 if(!rule||c.name!=='Consumable Effect'||c.sourceId!==g.sourceId||c.applicationId!=='activation:preventive-dose'||c.value!==rule.value||
  !Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds!<0||c.durationRounds!==undefined||c.expiresAt!==undefined||c.expiresOnId!==undefined||
  g.recipientId!==basis.recipientId||g.skill!==basis.skill||g.originalRank!==basis.rank||
  !bindTemporaryMutagenSkillChoice(g.sourceId,g.itemId,g,g.recipientId,basis.rank))return;
 const old=temporarySkillProficiency(basis.level,basis.rank);
 if(basis.base!==basis.attribute!+old)return;
 const effective:Rank=rule.mode==='untrained'?0:Math.max(2,basis.rank) as Rank;
 const delta=temporarySkillProficiency(basis.level,effective)-old;
 return {rank:effective,base:basis.base+delta,sourceId:g.sourceId,proficiencyDelta:delta};
}
export function projectCombatTemporarySkill(actor:Pick<Combatant,'id'|'level'|'conditions'|'skills'|'playerAttributes'|'sourceCharacterId'>&{skillRanks?:Partial<Record<SkillKey,number>>},skill:SkillKey,base=actor.skills?.[skill]??0){
 const row=skillRow(skill);
 return row?projectTemporarySkill(actor.conditions??[],{recipientId:actor.sourceCharacterId??actor.id,level:actor.level,skill,rank:actor.skillRanks?.[skill],base,attribute:actor.playerAttributes?.[row.ability]}):undefined;
}
export function projectExplorationTemporarySkill(actor:CharacterSheet,skill:SkillKey){
 const row=skillRow(skill),stat=actor.skills?.[skill];
 return row&&stat?projectTemporarySkill(actor.persistentConditions??[],{recipientId:actor.id,level:actor.level,skill,rank:stat.profRank,base:stat.modifier,attribute:actor.attributes?.[row.ability]}):undefined;
}

/** Check-scope contributions for the same structurally verified staged grant.
 * These are not item-admission authority; the native item owner must still
 * prove the selected recipient and rank before publishing such a grant. */
function stagedChoiceEffect(conditions:readonly ConditionInstance[]){
 const candidates=conditions.filter(c=>c.temporaryMutagenSkill!==undefined);
 if(candidates.length!==1)return;
 const c=candidates[0],g=c.temporaryMutagenSkill!,rule=ruleFor(g.sourceId);
 if(!rule||c.name!=='Consumable Effect'||c.sourceId!==g.sourceId||c.applicationId!=='activation:preventive-dose'||c.value!==rule.value||
  !Number.isSafeInteger(c.expiresAtSeconds)||c.expiresAtSeconds!<0||c.durationRounds!==undefined||c.expiresOnId!==undefined||c.expiresAt!==undefined||
  !bindTemporaryMutagenSkillChoice(g.sourceId,g.itemId,g,g.recipientId,g.originalRank))return;
 return {g,rule};
}
const social=['deception','diplomacy','intimidation','performance'];
const knowledge=['arcana','crafting','lore','occultism','society'];
export function stagedChoiceSkillModifiers(conditions:readonly ConditionInstance[],skill:string,action?:string):NumericModifier[]{
 const a=stagedChoiceEffect(conditions);if(!a)return [];
 const {g,rule}=a,source=g.sourceId;
 if(rule.mode==='untrained')return social.includes(skill)?[{source,type:'item',value:rule.value}]:knowledge.includes(skill)?[{source,type:'item',value:-2}]:[];
 return [...(knowledge.includes(skill)||action==='recall-knowledge'?[{source,type:'item' as const,value:rule.value}]:[]),...(['athletics','acrobatics'].includes(skill)?[{source,type:'untyped' as const,value:-2}]:[])];
}
export function stagedChoiceSkillDegrees(conditions:readonly ConditionInstance[],skill:string,action:string):DegreeAdjustment[]{
 const a=stagedChoiceEffect(conditions);if(!a)return [];
 const {g,rule}=a,source=g.sourceId;
 if(rule.mode==='untrained')return [...(social.includes(skill)?[{source,from:'criticalFailure' as const,to:'failure' as const}]:[]),...(action==='recall-knowledge'?[{source,from:'failure' as const,to:'criticalFailure' as const}]:[])];
 return action==='recall-knowledge'?[{source,from:'criticalFailure',to:'failure'}]:[];
}
export function stagedChoiceWeaponAttackDrawbacks(conditions:readonly ConditionInstance[]):NumericModifier[]{
 const a=stagedChoiceEffect(conditions);
 return a?.rule.mode==='at-least-trained'?[{source:a.g.sourceId,type:'untyped',value:-2}]:[];
}
