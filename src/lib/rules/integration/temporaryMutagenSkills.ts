import {runningSpellRank} from '../imports/liveEffectRules';
import {WORKSHOP} from './sustainedGifts';
import {archetypeApparitionLores} from '../spellcasting/archetypeApparitionAuthority';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import type {CharacterSheet,Combatant,ConditionInstance,ConsumableItem,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {applyDegreeAdjustments,type DegreeAdjustment} from '../resolution/checks';
import type {DegreeOfSuccess} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';
import {preparedSkillProjection} from '../../ancestryPreparedChoices';

type Rank=0|2|4|6|8;
type ChoicePhase='creation'|'activation';
export type TemporarySkillKey=SkillKey|`lore:${string}`;
import {mutagenSkillRule as ruleFor,type MutagenSkillRule as Rule} from '../effects/compiledMutagens';
export interface TemporaryMutagenSkillChoice{
 sourceId:string;itemId:string;skill:TemporarySkillKey;selectedAt:ChoicePhase;
}
export interface TemporaryMutagenSkillGrant extends TemporaryMutagenSkillChoice{
 recipientId:string;originalRank:Rank;
}
const rank=(r:unknown):r is Rank=>typeof r==='number'&&[0,2,4,6,8].includes(r);
const skillRow=(s:string)=>ALL_SKILLS.find(k=>k.key===s);
/** Stable ordinary Lore subject, matching saved Lore names without guessing
 * from creature names. Special class statistics retain their own owners. */
export function mutagenLoreSubject(name:string):string|undefined{
 const subject=name.trim().toLowerCase().replace(/^lore[: ]+/,'').replace(/\s+lore$/,'').trim().replace(/\s+/g,' ');
 if(!subject||subject.length>80||!/[a-z]/.test(subject)||!/^[-a-z0-9 '&]+$/.test(subject)||['bardic','esoteric','universal','lore'].includes(subject))return;
 return subject;
}
export function parseTemporarySkillKey(raw:string):TemporarySkillKey|undefined{
 if(typeof raw!=='string')return;
 if(skillRow(raw))return raw as SkillKey;
 if(!raw.startsWith('lore:'))return;
 const subject=mutagenLoreSubject(raw.slice(5));
 return subject?'lore:'+subject as TemporarySkillKey:undefined;
}
export function creationMutagenSkillChoices(sourceId:string|undefined){
 const rule=ruleFor(sourceId);
 return rule?.phase==='creation'?ALL_SKILLS.filter(s=>!rule.intOnly||s.ability==='int'):undefined;
}
function validSkillForRule(rule:Rule,skill:TemporarySkillKey){
 const normalized=parseTemporarySkillKey(skill),row=skillRow(skill);
 return normalized===skill&&(!rule.intOnly||row?.ability==='int'||skill.startsWith('lore:'));
}
/** A creation choice is fixed to a distinct physical dose or homogeneous
 * stack; activation selections must never be written onto a consumable. */
export function createdMutagenChoice(sourceId:string,itemId:string,raw:string|undefined):TemporaryMutagenSkillChoice|undefined{
 const rule=ruleFor(sourceId),skill=raw?parseTemporarySkillKey(raw):undefined;
 if(rule?.phase!=='creation'||!itemId||!skill||!validSkillForRule(rule,skill))return;
 return {sourceId,itemId,skill,selectedAt:'creation'};
}
export function storedMutagenChoice(item:ConsumableItem):TemporaryMutagenSkillChoice|undefined{
 const c=item.mutagenSkillChoice;
 if(!c||typeof c!=='object'||typeof c.skill!=='string'||!item.equipmentSourceId)return;
 const validated=createdMutagenChoice(item.equipmentSourceId,item.id,c.skill);
 return validated&&c.sourceId===validated.sourceId&&c.itemId===validated.itemId&&c.selectedAt==='creation'&&c.skill===validated.skill?validated:undefined;
}
export function temporarySkillProficiency(level:number,r:Rank):number{
 if(!Number.isSafeInteger(level)||level<1||level>20||!rank(r))throw RangeError('Invalid temporary skill proficiency');
 return r===0?0:level+r;
}
/** Validate creation-time choices against the exact physical item; activation
 * choices are distinct and must not be silently synthesized at creation.
 * Named Lore requires a separate stable identity and is not guessed here. */
export function bindTemporaryMutagenSkillChoice(sourceId:string,itemId:string,choice:TemporaryMutagenSkillChoice|undefined,recipientId:string,originalRank:number|undefined):TemporaryMutagenSkillGrant|undefined{
 const rule=ruleFor(sourceId);
 if(!rule||!choice||!validSkillForRule(rule,choice.skill)||!itemId||!recipientId||choice.sourceId!==sourceId||choice.itemId!==itemId||choice.selectedAt!==rule.phase||!rank(originalRank)||rule.mode==='untrained'&&originalRank===0)return;
 return {...choice,recipientId,originalRank};
}
export interface TemporarySkillBasis {recipientId:string;level:number;skill:TemporarySkillKey;rank:number|undefined;base:number;attribute:number|undefined}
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
/** Traveling Workshop makes its caster trained in Crafting and Thievery, or better at higher ranks. */
function workshopSkillRank(actor:object,skill:SkillKey):Rank|undefined{
 const cast=skill==='crafting'||skill==='thievery'?runningSpellRank(actor,WORKSHOP):undefined;
 return cast===undefined?undefined:cast>=9?8:cast>=5?6:cast>=3?4:2;
}
export function projectCombatTemporarySkill(actor:Pick<Combatant,'id'|'level'|'conditions'|'skills'|'playerAttributes'|'sourceCharacterId'>&{skillRanks?:Partial<Record<SkillKey,number>>}&Partial<Pick<Combatant,'masterCombatantId'|'playerAncestry'|'playerHeritage'|'daily'|'className'>> & {side?:string;feats?:readonly import('../../../types/pf2e').ImportedFeat[]},skill:SkillKey,base=actor.skills?.[skill]??0){
 const row=skillRow(skill);
 if(!row)return;
 const attribute=actor.playerAttributes?.[row.ability],original=actor.skillRanks?.[skill];
 const projected=projectTemporarySkill(actor.conditions??[],{recipientId:actor.sourceCharacterId??actor.id,level:actor.level,skill,rank:original,base,attribute})??(actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId?preparedSkillProjection({ancestry:actor.playerAncestry,heritage:actor.playerHeritage,feats:actor.feats,level:actor.level,daily:actor.daily,className:actor.className},skill,original,base,attribute):undefined);
 const lent=workshopSkillRank(actor,skill),rank=projected?.rank??original;
 if(!lent||!Number.isSafeInteger(rank)||rank!>=lent)return projected;
 const more=temporarySkillProficiency(actor.level,lent)-temporarySkillProficiency(actor.level,rank as Rank);
 return {rank:lent,base:(projected?.base??base)+more,sourceId:WORKSHOP,proficiencyDelta:(projected?.proficiencyDelta??0)+more};
}
export function projectExplorationTemporarySkill(actor:CharacterSheet,skill:SkillKey){
 const row=skillRow(skill),stat=actor.skills?.[skill];
 return row&&stat?(projectTemporarySkill(actor.persistentConditions??[],{recipientId:actor.id,level:actor.level,skill,rank:stat.profRank,base:stat.modifier,attribute:actor.attributes?.[row.ability]})??preparedSkillProjection(actor,skill,stat.profRank,stat.modifier,actor.attributes?.[row.ability])):undefined;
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
/** Apply the same source-owned degree adjustment to ordinary rolled skill
 * outcomes in native and transitional board paths. Fixed totals stay separate. */
export function temporaryMutagenRolledDegree(conditions:readonly ConditionInstance[],skill:string,action:string,degree:DegreeOfSuccess):DegreeOfSuccess{
 return applyDegreeAdjustments(degree,stagedChoiceSkillDegrees(conditions,skill,action)).degree;
}
export function stagedChoiceWeaponAttackDrawbacks(conditions:readonly ConditionInstance[]):NumericModifier[]{
 const a=stagedChoiceEffect(conditions);
 return a?.rule.mode==='at-least-trained'?[{source:a.g.sourceId,type:'untyped',value:-2}]:[];
}

/** Existing named Lores have a single stable subject and decomposed
 * Intelligence + proficiency base. An explicitly chosen new Cognitive Lore
 * is a temporary trained statistic only; never append it to saved Lores. */
type Lore={name:string;modifier:number;profRank?:Rank};
type LoreOwner={recipientId:string;level:number;intelligence:number|undefined;lores:readonly Lore[];conditions:readonly ConditionInstance[]};
export function projectTemporaryLores(owner:LoreOwner):Lore[]{
 const a=stagedChoiceEffect(owner.conditions),raw=[...owner.lores];
 if(!a||a.g.recipientId!==owner.recipientId||!a.g.skill.startsWith('lore:'))return raw;
 const subject=a.g.skill.slice(5),matching=raw.filter(l=>mutagenLoreSubject(l.name)===subject);
 if(matching.length>1)return raw;
 const original=matching[0]??(a.rule.mode==='at-least-trained'&&Number.isSafeInteger(owner.intelligence)?{name:subject+' Lore',modifier:owner.intelligence!,profRank:0 as const}:undefined);
 if(!original)return raw;
 const projected=projectTemporarySkill(owner.conditions,{recipientId:owner.recipientId,level:owner.level,skill:a.g.skill,rank:original.profRank,base:original.modifier,attribute:owner.intelligence});
 if(!projected)return raw;
 const next={...original,modifier:projected.base,profRank:projected.rank};
 return matching.length?raw.map(l=>l===original?next:l):[...raw,next];
}
type DailyLoreOwner=Pick<Combatant,'level'|'feats'|'daily'|'side'>;
/** Daily training belongs to check projections only. Preserve higher ranks
 * and reject ambiguous duplicates rather than adding a second statistic. */
function dailyLoreProjection(actor:DailyLoreOwner,lores:Lore[],intelligence:number|undefined):Lore[]{
 const raw=actor.daily?.quickStudyLore;
 if(typeof raw!=='string'||raw.length>70||!Number.isSafeInteger(intelligence)||!ownedArchetypeGrant(actor,'quickStudy'))return lores;
 const subject=mutagenLoreSubject(raw);
 if(!subject||subject==='loremaster')return lores;
 const matches=lores.filter(l=>mutagenLoreSubject(l.name)===subject);
 if(matches.length>1||matches.length===1&&matches[0].profRank!==0)return lores;
 const name=matches[0]?.name??raw.trim().replace(/^lore[: ]+/i,'').replace(/\s+lore$/i,'').trim()+' Lore';
 const trained={name,modifier:actor.level+2+intelligence!,profRank:2 as const};
 return matches.length?lores.map(l=>l===matches[0]?trained:l):[...lores,trained];
}
/** Eclectic Obsession (feats:0ihK3qYItmi8eVZs): trained in the Lore named by its effect. */
function eclecticLore(actor:Pick<Combatant,'level'|'conditions'>,lores:Lore[],intelligence:number|undefined):Lore[]{
 const named=(actor.conditions??[]).find(c=>c.name==='Eclectic Obsession')?.note,subject=named?mutagenLoreSubject(named):undefined;
 if(!named||!subject||!Number.isSafeInteger(intelligence)||lores.some(l=>mutagenLoreSubject(l.name)===subject&&(l.profRank??0)>=2))return lores;
 return [...lores.filter(l=>mutagenLoreSubject(l.name)!==subject),{name:named,modifier:actor.level+2+intelligence!,profRank:2 as const}];
}
export function combatTemporaryLores(actor:Pick<Combatant,'id'|'sourceCharacterId'|'level'|'lores'|'conditions'|'playerAttributes'>&DailyLoreOwner){
 const intelligence=actor.playerAttributes?.int;
 const lores=projectTemporaryLores({recipientId:actor.sourceCharacterId??actor.id,level:actor.level,intelligence,lores:archetypeApparitionLores(actor,actor.lores??[],intelligence),conditions:actor.conditions??[]});
 return dailyLoreProjection(actor,eclecticLore(actor,lores,intelligence),intelligence);
}
export function explorationTemporaryLores(actor:CharacterSheet){
 const intelligence=actor.attributes?.int;
 const lores=projectTemporaryLores({recipientId:actor.id,level:actor.level,intelligence,lores:archetypeApparitionLores(actor,actor.lores??[],intelligence),conditions:actor.persistentConditions??[]});
 return dailyLoreProjection({side:'pc',level:actor.level,feats:actor.feats,daily:actor.daily},lores,intelligence);
}

/** Read effective ranks only at action/statistic consumers, never builder
 * prerequisites or advancement. Partial legacy owners retain their recorded
 * rank until a complete, independently decomposed temporary basis exists. */
type ExplorationRankOwner=Pick<CharacterSheet,'skills'>&Partial<Pick<CharacterSheet,'id'|'level'|'attributes'|'persistentConditions'|'ancestry'|'heritage'|'feats'|'daily'>>;
export function effectiveExplorationSkillRank(actor:ExplorationRankOwner,skill:SkillKey){
 const stat=actor.skills?.[skill],row=skillRow(skill);
 if(!stat||!row||!actor.id||!Number.isSafeInteger(actor.level)||!actor.attributes)return stat?.profRank;
 return projectTemporarySkill(actor.persistentConditions??[],{recipientId:actor.id,level:actor.level!,skill,rank:stat.profRank,base:stat.modifier,attribute:actor.attributes[row.ability]})?.rank??preparedSkillProjection({...actor,daily:actor.daily},skill,stat.profRank,stat.modifier,actor.attributes[row.ability])?.rank??stat.profRank;
}
type CombatRankOwner={skillRanks?:Partial<Record<string,number>>}&Partial<Pick<Combatant,'id'|'level'|'conditions'|'skills'|'playerAttributes'|'sourceCharacterId'|'masterCombatantId'|'playerAncestry'|'playerHeritage'|'daily'|'className'>> & {side?:string;feats?:readonly import('../../../types/pf2e').ImportedFeat[]};
export function effectiveCombatSkillRank(actor:CombatRankOwner,skill:SkillKey){
 const original=actor.skillRanks?.[skill];
 if(!actor.id||!actor.skills||!Number.isSafeInteger(actor.level)||!actor.playerAttributes)return original;
 return projectCombatTemporarySkill({...actor,id:actor.id,level:actor.level!,conditions:actor.conditions??[],skills:actor.skills,playerAttributes:actor.playerAttributes,sourceCharacterId:actor.sourceCharacterId,skillRanks:actor.skillRanks},skill)?.rank??original;
}

/** One of the ordinary skills, in which this creature has no training. */
export const untrainedIn=(actor:CombatRankOwner,skill:string)=>actor.skills?.[skill as SkillKey]!==undefined&&!effectiveCombatSkillRank(actor,skill as SkillKey);

export function validTemporaryMutagenGrant(condition:ConditionInstance):boolean{
 return !!stagedChoiceEffect([condition]);
}
/** Activation is tied to current, known, unmodified proficiency. A saved
 * creation choice is never replaced by the request's activation choice. */
function choiceBasis(actor:Combatant,skill:TemporarySkillKey,allowNewLore:boolean){
 if(!actor.sourceCharacterId||actor.side!=='pc'||actor.companionKind||actor.masterCombatantId||!actor.playerAttributes||!Number.isSafeInteger(actor.level)||actor.level<1||actor.level>20)return;
 if(skill.startsWith('lore:')){
  const subject=skill.slice(5),lores=(actor.lores??[]).filter(l=>mutagenLoreSubject(l.name)===subject);
  if(lores.length>1||!lores.length&&!allowNewLore)return;
  const original=lores[0]??{profRank:0,modifier:actor.playerAttributes.int};
  return {rank:original.profRank,base:original.modifier,attribute:actor.playerAttributes.int};
 }
 const row=skillRow(skill);
 return row?{rank:actor.skillRanks?.[row.key],base:actor.skills?.[row.key],attribute:actor.playerAttributes[row.ability]}:undefined;
}
export function prepareTemporaryMutagenGrant(item:ConsumableItem,actor:Combatant,activationSkill?:string):TemporaryMutagenSkillGrant|undefined{
 const sourceId=item.equipmentSourceId,rule=sourceId&&ruleFor(sourceId);
 if(!sourceId||!rule||!item.id||item.infused||item.quickAlchemyExpiry||item.category!=='elixir')return;
 const selected=rule.phase==='creation'?activationSkill===undefined?storedMutagenChoice(item):undefined:
  item.mutagenSkillChoice===undefined&&activationSkill?parseTemporarySkillKey(activationSkill):undefined;
 const choice=typeof selected==='string'?{sourceId,itemId:item.id,skill:selected,selectedAt:'activation' as const}:selected;
 if(!choice)return;
 const basis=choiceBasis(actor,choice.skill,rule.mode==='at-least-trained');
 if(!basis||!rank(basis.rank)||!Number.isSafeInteger(basis.attribute)||basis.base!==basis.attribute!+temporarySkillProficiency(actor.level,basis.rank))return;
 return bindTemporaryMutagenSkillChoice(sourceId,item.id,choice,actor.sourceCharacterId!,basis.rank);
}
export function activationMutagenSkillOptions(item:ConsumableItem,actor:Combatant):{key:TemporarySkillKey;label:string}[]{
 if(!item.equipmentSourceId||ruleFor(item.equipmentSourceId)?.phase!=='activation')return [];
 const skills=ALL_SKILLS.map(s=>({key:s.key as TemporarySkillKey,label:s.label}));
 const lores=(actor.lores??[]).flatMap(l=>{const s=mutagenLoreSubject(l.name);return s?[{key:('lore:'+s) as TemporarySkillKey,label:l.name}]:[];});
 return [...skills,...lores].filter(s=>!!prepareTemporaryMutagenGrant(item,actor,s.key));
}

