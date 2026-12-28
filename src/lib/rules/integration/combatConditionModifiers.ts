import {validEquipmentInterference} from './conditionDependencies';
import {EMPATHETIC_PLEA_IMMUNITY} from './socialSkillSourceIds';
import {effectCheckModifiers} from '../effects/conditions';
import {wornIgnoresMinorSkillCondition} from './wornResistanceEquipment';
import {isValidScopedEffect} from '../effects/sourceScopedEffects';
import {PROUD,PROUD_EFFECT,ownedTranscendenceEpithet} from '../imports/exemplarEpithet';
import {timedConsumableAttackRollModifiers} from './timedConsumableEffects';
import {painFrenzyActive} from './krooth';
import {meddlingStrikeDamage} from './meddlingFutures';
import {liveCompiledModifiers} from './liveCompiledEffects';
import type { Combatant, WeaponAttack, DamagePacket, SkillKey } from '../../../types/pf2e';
import { conditionModifiers, conditionValue, effectiveConditions, type ConditionCheck } from '../effects/conditions';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { projectCombatConditions } from './combatConditionProjection';

/** Legacy selectors are explicit adapters, not extra condition rule tables.
 * For unknown attack attributes the prior mode-based assumption is retained.
 * Generic Perception historically included deafened; callers with precise
 * sensory context should use the underlying ConditionCheck instead. */
const profiles = {
 ac:{kind:'dc',selector:'ac'},
 fortitude:{kind:'check',selector:'save',attribute:'con'},
 reflex:{kind:'check',selector:'reflex',attribute:'dex'},
 will:{kind:'check',selector:'save',attribute:'wis'},
 perception:{kind:'check',selector:'perception',attribute:'wis',hearingBased:true},
 'attack-melee':{kind:'check',selector:'attack',attribute:'str'},
 'attack-ranged':{kind:'check',selector:'attack',attribute:'dex',only:'ranged'},
 'attack-spell':{kind:'check',selector:'attack',attribute:'wis',only:'spell'},
 'spell-dc':{kind:'dc',selector:'spell-dc',attribute:'wis',only:'spell'},
 'damage-str':{kind:'damage',attribute:'str'},
 'skill-str':{kind:'check',selector:'skill',attribute:'str'},
 'skill-dex':{kind:'check',selector:'skill',attribute:'dex'},
 'skill-cha':{kind:'check',selector:'skill',attribute:'cha'},
 'skill-mental':{kind:'check',selector:'skill',attribute:'wis'},
 skill:{kind:'check',selector:'skill'},
} as const satisfies Record<string,ConditionCheck>;
export type CombatPenaltyTag=keyof typeof profiles;
export function skillPenaltyTag(skill: SkillKey): CombatPenaltyTag {
  if (skill === 'athletics') return 'skill-str';
  if (skill === 'acrobatics' || skill === 'stealth' || skill === 'thievery') return 'skill-dex';
  if (['deception','diplomacy','intimidation','performance'].includes(skill)) return 'skill-cha';
  if (['arcana', 'crafting', 'occultism', 'society', 'medicine', 'nature', 'religion', 'survival'].includes(skill)) return 'skill-mental';
  return 'skill';
}
type Owner=Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'compiledEffects'|'sourceScopedEffects'|'side'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>;
type TargetRoll='attack'|'damage'|'skill';
export const ENJOY_THE_SHOW_SOURCE='feats:Igt8Ml5YIdxueMlF';
/** clock 'reference-start': lasts to the reference creature's next turn start
 * (Proud). 'owner-end' and 'owner-start': to the end or start of the roller's own next turn. */
const targetRollBindings:readonly {sourceId:string;option:string;selectors:readonly TargetRoll[];type:NumericModifier['type'];matching:number;other:number;clock?:'owner-end'|'owner-start'}[]=[
 {sourceId:PROUD_EFFECT,option:'target-relative-status',selectors:['attack','damage','skill'],type:'status',matching:1,other:-1},
 // Enjoy the Show (PC2 swashbuckler L2): the reference creature is the performer.
 {sourceId:ENJOY_THE_SHOW_SOURCE,option:'criticalSuccess',selectors:['attack'],type:'circumstance',matching:0,other:-2,clock:'owner-end'},
 {sourceId:ENJOY_THE_SHOW_SOURCE,option:'success',selectors:['attack'],type:'circumstance',matching:0,other:-1,clock:'owner-end'},
 {sourceId:ENJOY_THE_SHOW_SOURCE,option:'criticalFailure',selectors:['attack'],type:'circumstance',matching:1,other:0,clock:'owner-end'},
 // Empathetic Plea: the reference creature is the one who pleaded; its Diplomacy rank sets the penalty.
 ...([['trained',-2],['expert',-4],['master',-6],['legendary',-8]] as const).map(([option,matching])=>
  ({sourceId:EMPATHETIC_PLEA_IMMUNITY,option,selectors:['damage'] as const,type:'circumstance' as const,matching,other:0,clock:'owner-start' as const})),
];
/** A timed source on the roller supplies its reference creature; an actual roll target is required for either sign. */
export function targetScopedRollModifiers(actor:Owner,selector:TargetRoll,targetId?:string):NumericModifier[]{
 if(!actor.id||!targetId)return [];
 const relative=selector==='attack'?liveCompiledModifiers({id:actor.id,compiledEffects:actor.compiledEffects},'attack-other-than-origin',undefined,undefined,targetId):[];
 // A spell's penalty to damage rolls against its caster alone.
 const against=selector==='damage'?effectCheckModifiers(projectCombatConditions(actor).filter(e=>e.againstActorId===targetId),{kind:'damage',selector:'attack',againstActorId:targetId}):[];
 return [...relative,...against,...(actor.sourceScopedEffects??[]).flatMap(effect=>{
  if(effect.ownerId!==actor.id||!isValidScopedEffect(effect))return [];
  const rule=targetRollBindings.find(b=>b.sourceId===effect.sourceId&&b.option===effect.option&&b.selectors.includes(selector));
  if(!rule||effect.duration.kind!=='turns')return [];
  if(rule.clock==='owner-start'?effect.duration.actorId!==actor.id||effect.duration.boundary!=='start'||effect.duration.remaining!==1:
   rule.clock==='owner-end'?effect.duration.actorId!==actor.id||effect.duration.boundary!=='end'||effect.duration.remaining<1||effect.duration.remaining>2:
   effect.duration.actorId!==effect.targetId||effect.duration.boundary!=='start'||effect.duration.remaining!==1)return [];
  const value=effect.targetId===targetId?rule.matching:rule.other;
  return value?[{source:effect.sourceId+':'+effect.targetId,type:rule.type,value}]:[];
 })];
}
/** Checkpoint validation uses the actual roster, not a saved effect label as
 * evidence that its originating class choice is owned. */
export function proudCheckpointIssue(state:readonly Combatant[],recipient:Combatant):string|undefined{
 for(const e of recipient.sourceScopedEffects??[]){
  if(e.sourceId!==PROUD_EFFECT)continue;
  const origin=state.find(a=>a.id===e.targetId);
  if(recipient.side!=='enemy'||!origin||origin.id===recipient.id||origin.masterCombatantId||
   ownedTranscendenceEpithet(origin)!==PROUD||!isValidScopedEffect(e)||e.ownerId!==recipient.id||e.option!=='target-relative-status'||
   e.duration.kind!=='turns'||e.duration.actorId!==origin.id||e.duration.boundary!=='start'||e.duration.remaining!==1)return 'Invalid Proud epithet effect';
 }
}
/** The roll already includes the previous status bonus. Add only the change
 * in its typed stack, once per positive damage roll. A bonus to mixed damage
 * needs a type nobody states, so only a penalty reaches it. No damage is
 * created from a zero roll. */
export function applyTargetScopedDamageModifiers(packets:readonly DamagePacket[],actor:Owner,targetId:string,existingStatusBonus=0):DamagePacket[]{
 const scoped=targetScopedRollModifiers(actor,'damage',targetId);
 const result=packets.map(p=>({...p}));
 if(!scoped.length||actor.id===targetId)return result;
 const mixed=new Set(result.map(p=>p.type)).size!==1||result.some(p=>(p.precision??0)>0);
 const total=result.reduce((sum,p)=>sum+p.amount,0);
 if(total<=0)return result;
 const delta=stackModifiers([{source:'existing-status-damage',type:'status',value:existingStatusBonus},...scoped]).total-existingStatusBonus;
 let change=Math.max(1,total+delta)-total;
 if(change>0&&mixed)return result;
 if(change>0){const first=result.find(p=>p.amount>0);if(first)first.amount+=change;}
 else for(const p of result){if(change===0)break;const take=Math.min(p.amount,-change);p.amount-=take;if(p.precision)p.precision=Math.min(p.precision,p.amount);change+=take;}
 return result;
}
/** Effect check modifiers that apply only against one origin (condition
 * vsId, e.g. Sympathetic Strike's "saves against your hexes"). Ordinary save
 * resolution has no origin, so the spell and primitive save paths add these. */
export function originScopedCheckModifiers(actor:Owner,tag:CombatPenaltyTag,originId:string|undefined,effectTraits?:readonly string[],magical=false):NumericModifier[]{
 if(!originId)return [];
 const effects=projectCombatConditions(actor).filter(e=>e.againstActorId===originId);
 const profile:ConditionCheck={...profiles[tag],...(magical?{only:'magical' as const}:{}),againstActorId:originId,effectTraits};
 return effectCheckModifiers(effects,profile).map(m=>({source:m.source,type:m.type,value:m.value}));
}
export function combatConditionCandidates(actor:Owner,tag:CombatPenaltyTag,attribute?:ConditionCheck['attribute'],againstActorId?:string,effectTraits?:readonly string[]):NumericModifier[]{
 const effects=projectCombatConditions(actor);
 const profile:ConditionCheck={...profiles[tag],...(attribute?{attribute}:{}),againstActorId,effectTraits};
 const ignoreMinor=profile.kind==='check'&&profile.selector==='skill'&&wornIgnoresMinorSkillCondition(actor);
 const candidates:NumericModifier[]=conditionModifiers(effects,profile).filter(m=>!(ignoreMinor&&m.type==='status'&&m.value===-1&&
  ['clumsy','enfeebled','frightened','sickened','stupefied'].includes(m.source)));
 // Existing spell/aura projection is separate from core conditions.
 if(tag.startsWith('attack-')){
   candidates.push(...timedConsumableAttackRollModifiers(actor.conditions),...targetScopedRollModifiers(actor,'attack',againstActorId));
   const bane=conditionValue(effects,'baned',againstActorId);
   if(bane)candidates.push({source:'baned',type:'status',value:-bane});
 }
 return candidates;
}
export function combatStatusPenalty(actor:Owner,tag:CombatPenaltyTag,attribute?:ConditionCheck['attribute']):number{
 return Math.max(0,-stackModifiers(combatConditionCandidates(actor,tag,attribute).filter(m=>m.type==='status'&&m.value<0)).total);
}
export function combatStatusCandidates(actor:Owner,tag:'attack'|'damage'|'save-fear'):NumericModifier[]{
 const names=effectiveConditions(projectCombatConditions(actor));
 const result:NumericModifier[]=tag==='damage'&&actor.id?liveCompiledModifiers({id:actor.id,compiledEffects:actor.compiledEffects},'damage'):[];
 if((tag==='attack'||tag==='damage')&&painFrenzyActive(actor))result.push({source:'krooth-pain-frenzy',type:'status',value:2});
 if(tag==='attack'&&names.has('bosun-command-attack'))result.push({source:'bosun-command',type:'status',value:2});
 if(tag==='attack'&&(names.has('blessed')||names.has('bless-aura')))result.push({source:'bless',type:'status',value:1});
 if(tag==='attack'&&names.has('inspiring-marshal-aura'))result.push({source:'inspiring-marshal-stance',type:'status',value:1});
 if(tag==='damage'&&names.has('stoke-the-heart'))result.push({source:'stoke-the-heart',type:'status',value:conditionValue(projectCombatConditions(actor),'stoke-the-heart')});
 if(tag==='damage'&&names.has('dread-marshal-aura'))result.push({source:'dread-marshal-stance',type:'status',value:Math.max(1,conditionValue(projectCombatConditions(actor),'dread-marshal-aura'))});
 if(tag==='damage'&&names.has('regalia-aura'))result.push({source:'regalia',type:'status',value:conditionValue(projectCombatConditions(actor),'regalia-aura')});
 if(names.has('courageous'))result.push({source:'courageous',type:'status',value:Math.max(1,conditionValue(projectCombatConditions(actor),'courageous'))});
 if(tag==='damage')result.push(...meddlingStrikeDamage(actor as Pick<Combatant,'conditions'|'level'>));
 if(tag==='save-fear'&&names.has('marshal-aura'))result.push({source:'marshal-aura',type:'status',value:1});
 return result;
}
export function combatStatusBonus(actor:Owner,tag:'attack'|'damage'|'save-fear'):number{
 return stackModifiers(combatStatusCandidates(actor,tag)).total;
}
/** Selected weapon attribute, when the imported data explicitly provides it. */
export function weaponConditionAttribute(weapon:Pick<WeaponAttack,'attackAttribute'|'isRanged'>&Partial<Pick<WeaponAttack,'traits'>>):ConditionCheck['attribute']{
 return weapon.attackAttribute??(weapon.isRanged&&!weapon.traits?.some(t=>t.trim().toLowerCase()==='brutal')?'dex':'str');
}

/** The native typed stack owns both benefits; never add them to baked weapon or save totals. */
export function dockhandSwigModifiers(actor:Owner,selector:'melee-damage'|'fear-save'):NumericModifier[]{
 return effectiveConditions(projectCombatConditions(actor)).has('dockhand-swig')?[{source:'dockhand-swig:'+selector,type:'item',value:2}]:[];
}

/** Save modifiers from Marshal stances and ally follow-ups (Inspiring Marshal,
 * Strategist Stance, Steel Yourself!, Push Back the Dead!). */
export function marshalSaveModifiers(
 actor:Owner,
 save:'fortitude'|'reflex'|'will',
 mental:boolean,
 originTraits?:readonly string[],
):NumericModifier[]{
 const names=effectiveConditions(projectCombatConditions(actor));
 const out:NumericModifier[]=[];
 if(mental&&names.has('inspiring-marshal-aura'))out.push({source:'inspiring-marshal-stance',type:'status',value:1});
 if(save==='reflex'&&names.has('strategist-marshal-aura'))out.push({source:'strategist-stance',type:'status',value:1});
 if(save==='fortitude'&&names.has('steel-yourself!'))out.push({source:'steel-yourself',type:'circumstance',value:2});
 if(originTraits?.some(t=>t.trim().toLowerCase()==='undead')&&names.has('push-back-the-dead!'))out.push({source:'push-back-the-dead',type:'circumstance',value:2});
 return out;
}

/** Source-scoped equipment interference is independent of the creature's other
 * weapons and participates in ordinary typed modifier stacking. */
export function equipmentInterferenceModifiers(actor:Pick<Combatant,'conditions'>,weaponId:string,kind:'attack'|'damage'):NumericModifier[]{
 return actor.conditions.flatMap(c=>validEquipmentInterference(c)&&c.equipmentInterference?.kind==='weapon'&&c.weaponId===weaponId?[{source:c.applicationId!,type:'circumstance' as const,value:c.equipmentInterference[kind]}]:[]);
}
