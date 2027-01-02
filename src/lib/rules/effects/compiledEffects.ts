import {validCompiledRecurringHealing,type CompiledRecurringHealingMember,type AppliedRecurringHealing} from './compiledRecurringHealing';
import {groupIsLive,validCompiledDefense,type CompiledDefenseMember,type AppliedDefense} from './compiledDamageDefenses';
import type {Predicate,RuleSource,RuleContext} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import {addCondition,removeConditionSource,type ConditionEffect} from './conditions';
import {advanceDuration,durationActivity,type DurationClockContext,type EffectDuration,type DurationEvent} from './durations';
import {bindDurationTemplate,durationTemplateIssue,type DurationTemplate,type DurationBindingContext} from './durationBinding';
import {appendEffectMembers,registerEffectGroup,advanceEffectGroups,removeEffectGroup,detachEffectMember,validateEffectGroups,type EffectGroup,type GroupCleanup,settleGroupedEffectAction} from './effectGroups';

import type {EffectActionRequest,EffectActionBinding} from './effectActions';
// Keep the existing reviewed compiler subset; new templates require live adapter review.
export type CompiledDuration=Extract<DurationTemplate,{kind:'until-removed'|'encounter'|'origin-start-or-elapsed'|'sustained'|'next-turn-boundary'|'actor-boundary'}>;
export type CompiledMember=
 | CompiledDefenseMember
 | CompiledRecurringHealingMember
 | {id:string;kind:'modifier';selectors:readonly string[];type:'status'|'circumstance'|'item'|'untyped';value:number;predicate:Predicate;requiresEffectTraits:boolean}
 | {id:string;kind:'condition';name:string;conditionSourceId:string;reference:string;match:'exact-source'|'name-review'};
import {validCounteractTarget,type CounteractTarget} from './counteract';
export interface CompiledEffectDefinition {counteractTarget?:CounteractTarget;/** The only kind of creature that may receive it. */recipient?:'living'|'undead'|'eidolon';source:RuleSource;duration:CompiledDuration;members:readonly CompiledMember[];
 /** What the caster picks one of when casting. An effect that still has them cannot be applied. */choices?:readonly EffectChoice[]}
export interface EffectChoice {readonly key:string;readonly label:string;readonly members:readonly CompiledMember[]}
/** The effect with the caster's choice settled, or undefined while it is missing or not one of its own. */
export function chosenEffect(d:CompiledEffectDefinition,key:string|undefined):CompiledEffectDefinition|undefined{
 if(!d.choices)return d;
 const {choices,...rest}=d,picked=choices.find(c=>c.key===key);
 return picked&&{...rest,members:[...d.members,...picked.members]};
}
/** What the caster picks from, as the cast asks it. */
export const effectChoices=(d:CompiledEffectDefinition|undefined):{key:string;sourceLabel:string}[]|undefined=>d?.choices?.map(c=>({key:c.key,sourceLabel:c.label}));
export type EffectActivation=DurationBindingContext&{id:string;readonly offTurn?:true};
interface AppliedModifier {id:string;groupId:string;recipientId:string;source:RuleSource;member:Extract<CompiledMember,{kind:'modifier'}>}
interface AppliedCondition {recipientId:string;condition:ConditionEffect}
export interface AuraChildOwnership {groupId:string;sourceId:string;referenceId:string}
export interface CompiledEffectGroup extends EffectGroup {harmonized?:true;auraParent?:AuraChildOwnership}
export interface CompiledEffectClockContext extends DurationClockContext {auraGroups?:readonly EffectGroup[]}
export interface CompiledEffectState {groups:CompiledEffectGroup[];modifiers:AppliedModifier[];conditions:AppliedCondition[];damageDefenses?:AppliedDefense[];recurringHealing?:AppliedRecurringHealing[]}
export const emptyCompiledEffects=():CompiledEffectState=>({groups:[],modifiers:[],conditions:[]});
const validId=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
export const timedPropertySelectors=['vitality-healing-half','reactions-prohibited'] as const;
export type TimedProperty=typeof timedPropertySelectors[number];
const timedProperty=(s:string)=>timedPropertySelectors.some(p=>p===s);
export const BLUR_SOURCE='spells:3JG1t3T4mWn6vTke';
export const TARGETING_CONCEALMENT_DC='targeting-concealment-dc';
export const HEALERS_BLESSING_SOURCE='spells:rhJyqB9g3ziImQgM';
export const VEIL_OF_CONFIDENCE_SOURCE='spells:Q25JQAgnJSGgFDKZ';
export const VITALITY_HEALING_INCREMENT='vitality-healing-increment';
export const FRIGHTENED_ACQUISITION_REDUCTION='frightened-acquisition-reduction';
export const SILENCE_SOURCE='spells:gIdDLrbswTV3OBJy';
export const SOUND_SUPPRESSION='sound-suppression';
export const BIT_OF_LUCK_SOURCE='spells:Fr2CGvWcgSyLcUi7';
export const SAVE_FORTUNE_GRANT='save-fortune-grant';
export const SEE_UNSEEN_SOURCE='spells:jwK43yKsHTkJQvQ9';
export const MAGIC_HIDE_SOURCE='spells:u2uSeH6YSbK1ajTy';
export const INVISIBILITY_SIGHT='invisibility-sight';
export const DARKVISION_GRANT='darkvision-grant';
export const TREMORSENSE_GRANT='tremorsense-grant';
export type GrantedMovement='fly'|'climb'|'swim';
export const baseSpeedSelector=(mode:GrantedMovement)=>'base-'+mode+'-speed';
export const landSpeedShareSelector=(mode:GrantedMovement)=>mode+'-speed-equals-land';
export const baseSpeedSelectors=(['fly','climb','swim'] as const).map(baseSpeedSelector);
/** Facts a spell grants for as long as it lasts: the owner of movement or sight asks for them by name. */
/** One rule of the spell's published effect, held as the rank it was cast at. `imports/liveEffectRules.ts` reads the rule itself. */
export const PUBLISHED_RULE='published-rule';
/** The most Dexterity adds to Armor Class, and Armor Class by unarmored proficiency. `integration/stagedEquipmentModifiers.ts` asks. */
export const DEXTERITY_CAP='dexterity-cap';
export const UNARMORED_DEFENSE='unarmored-defense';
export const CANNOT_DROP_WEAPON='cannot-drop-weapon';
export const SPEED_MODIFIERS_LOCKED='speed-modifiers-locked';
export const HUNTS_BY_SCENT='hunts-by-scent';
export const DOUBLE_LEAP_DISTANCE='double-leap-distance';
export const BRIGHT_LIGHT_RADIUS='bright-light-radius';
export const GENTLE_LANDING_ON_END='gentle-landing-on-end';
export const LEAVES_DIFFICULT_TERRAIN='leaves-difficult-terrain';
export const grantedFactSelectors=[...(['fly','climb','swim'] as const).map(landSpeedShareSelector),DARKVISION_GRANT,TREMORSENSE_GRANT,PUBLISHED_RULE,DEXTERITY_CAP,UNARMORED_DEFENSE,CANNOT_DROP_WEAPON,SPEED_MODIFIERS_LOCKED,HUNTS_BY_SCENT,DOUBLE_LEAP_DISTANCE,BRIGHT_LIGHT_RADIUS,GENTLE_LANDING_ON_END,LEAVES_DIFFICULT_TERRAIN];
const concrete=new Set([...timedPropertySelectors,'attack-other-than-origin',INVISIBILITY_SIGHT,SAVE_FORTUNE_GRANT,SOUND_SUPPRESSION,VITALITY_HEALING_INCREMENT,FRIGHTENED_ACQUISITION_REDUCTION,TARGETING_CONCEALMENT_DC,...baseSpeedSelectors,...grantedFactSelectors,'ac','perception','initiative','fortitude','reflex','will','attack','damage','land-speed','all-speeds','acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
const simpleConditions=new Set(['dazzled','blinded','deafened','fatigued','immobilized','fleeing']);
const effectTraits=new Set(['emotion','fear','mental','poison','plant','wood','air','electricity','inhaled','light','visual','auditory','detection','revelation','scrying','illusion']);
function boundPredicate(p:Predicate):boolean{
 if('all' in p)return p.all.every(boundPredicate);
 if('any' in p)return p.any.length>0&&p.any.every(boundPredicate);
 return 'option' in p&&p.option.startsWith('effect:trait:')&&effectTraits.has(p.option.slice(13));
}
/** Untyped finite movement penalties are not bonuses to imported base statistics. */
export function isCompiledSpeedPenaltyMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&m.type==='untyped'&&Number.isSafeInteger(m.value)&&m.value<0&&Array.isArray(m.selectors)&&m.selectors.length===1&&m.selectors[0]==='all-speeds'&&m.requiresEffectTraits===false;
}
/** A base Speed is a floor, not an additive bonus. Only the movement owner reads this selector. */
export function isCompiledBaseSpeedMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&m.type==='untyped'&&Number.isSafeInteger(m.value)&&m.value>=5&&m.value<=120&&m.value%5===0&&Array.isArray(m.selectors)&&m.selectors.length===1&&baseSpeedSelectors.includes(m.selectors[0])&&m.requiresEffectTraits===false&&'all' in m.predicate&&m.predicate.all.length===0;
}
/** A granted fact is there or not; it is no bonus to anything. A shared Speed may state the most it gives. */
export function isCompiledGrantedFactMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&m.type==='untyped'&&(m.value===1||[PUBLISHED_RULE,DEXTERITY_CAP].includes(m.selectors?.[0])&&Number.isSafeInteger(m.value)&&m.value>=1&&m.value<=10||(String(m.selectors?.[0]).endsWith('-speed-equals-land')||m.selectors?.[0]===BRIGHT_LIGHT_RADIUS)&&Number.isSafeInteger(m.value)&&m.value>=5&&m.value<=120&&m.value%5===0)&&Array.isArray(m.selectors)&&m.selectors.length===1&&grantedFactSelectors.includes(m.selectors[0])&&m.requiresEffectTraits===false&&'all' in m.predicate&&m.predicate.all.length===0;
}
/** An item bonus only to what is taken apart into gear and the rest: Armor
 * Class and saves, where it competes with worn armor and its runes. */
export function isCompiledItemDefenseMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&m.type==='item'&&Number.isSafeInteger(m.value)&&m.value>=1&&m.value<=4&&Array.isArray(m.selectors)&&m.selectors.length>0&&m.selectors.every(s=>['ac','fortitude','reflex','will'].includes(s))&&m.requiresEffectTraits===false&&'all' in m.predicate&&m.predicate.all.length===0;
}
/** Typed penalty applies only when the actual opposing actor is not the grant's origin. */
export function isCompiledRelativeAttackMember(m:CompiledMember):boolean{
 return m.kind==='modifier'&&m.type==='status'&&Number.isSafeInteger(m.value)&&m.value<0&&m.value>=-20&&m.selectors.length===1&&m.selectors[0]==='attack-other-than-origin'&&!m.requiresEffectTraits&&'all' in m.predicate&&m.predicate.all.length===0;
}
export function isCompiledTimedPropertyMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&m.type==='untyped'&&m.value===1&&Array.isArray(m.selectors)&&m.selectors.length===1&&timedProperty(m.selectors[0])&&m.requiresEffectTraits===false&&'all' in m.predicate&&m.predicate.all.length===0;
}
/** A concealment DC floor is a targeting fact, never an additive check bonus. */
export function isCompiledTargetingConcealmentMember(m:CompiledMember):boolean{
 return m?.kind==='modifier'&&(m.id===BLUR_SOURCE+'/rule:targeting-concealment'||m.id.endsWith('/'+TARGETING_CONCEALMENT_DC))&&m.type==='untyped'&&m.value===5&&Array.isArray(m.selectors)&&m.selectors.length===1&&m.selectors[0]===TARGETING_CONCEALMENT_DC&&!m.requiresEffectTraits&&'all' in m.predicate&&m.predicate.all.length===0;
}
/** Event-owned numeric payloads are not bonuses to any check statistic. */
export function isCompiledSpellEventValueMember(m:CompiledMember):boolean{
 if(m?.kind!=='modifier'||m.type!=='untyped'||m.requiresEffectTraits!==false||!('all' in m.predicate)||m.predicate.all.length||m.selectors.length!==1)return false;
 return m.id===SEE_UNSEEN_SOURCE+'/rule:invisibility-sight'&&m.selectors[0]===INVISIBILITY_SIGHT&&m.value===1||
  m.id===BIT_OF_LUCK_SOURCE+'/rule:save-fortune'&&m.selectors[0]===SAVE_FORTUNE_GRANT&&m.value===1||
  m.id===SILENCE_SOURCE+'/rule:sound-suppression'&&m.selectors[0]===SOUND_SUPPRESSION&&m.value===1||
  m.id===HEALERS_BLESSING_SOURCE+'/rule:vitality-healing'&&m.selectors[0]===VITALITY_HEALING_INCREMENT&&Number.isSafeInteger(m.value)&&m.value>=2&&m.value<=20&&m.value%2===0||
  m.id===VEIL_OF_CONFIDENCE_SOURCE+'/rule:frightened-reduction'&&m.selectors[0]===FRIGHTENED_ACQUISITION_REDUCTION&&m.value===1;
}
export function validateCompiledEffect(d:CompiledEffectDefinition):string|undefined{
 if(d?.choices)return !Array.isArray(d.choices)||d.choices.length<2||new Set(d.choices.map(c=>c?.key)).size!==d.choices.length||d.choices.some(c=>!validId(c?.key)||!validId(c.label)||!Array.isArray(c.members))?'Invalid effect choices':d.choices.map(c=>validateCompiledEffect(chosenEffect(d,c.key)!)).find(issue=>issue);
 if(!d||d.recipient!==undefined&&!['living','undead','eidolon'].includes(d.recipient)||d.counteractTarget!==undefined&&(!validCounteractTarget(d.counteractTarget)||d.counteractTarget.kind!=='spell'||d.source?.kind!=='spell')||!validId(d.source?.id)||!validId(d.source?.name)||!['spell','creature','item','feat'].includes(d.source.kind)||!validId(d.source.origin)||
   !d.duration||!['until-removed','encounter','origin-start-or-elapsed','sustained','next-turn-boundary','actor-boundary'].includes(d.duration.kind)||
   !Array.isArray(d.members)||!d.members.length||new Set(d.members.map(m=>m?.id)).size!==d.members.length)return 'Invalid effect definition';
 // Creature modifier groups use the same duration binder, with ordinary
 // origin-next-end or origin-start lifetime of up to a minute and no condition or item-rule inference.
 if(d.source.kind==='creature'){
  const ordinary=(d.duration.kind==='next-turn-boundary'&&d.duration.subject==='origin'&&d.duration.boundary==='end'||d.duration.kind==='origin-start-or-elapsed'&&d.duration.rounds>=1&&d.duration.rounds<=10)&&d.members.every(m=>m.kind==='modifier'&&['status','circumstance'].includes(m.type));
  const penalty=d.duration.kind==='origin-start-or-elapsed'&&d.members.length===1&&isCompiledSpeedPenaltyMember(d.members[0]);
  if(!ordinary&&!penalty)return 'Unsupported creature effect definition';
 }
 if(d.source.kind==='item'){
  // What an item grants when activated: finite bonuses, defenses, Speeds and
  // sight, and a Speed penalty that comes with them.
  if(!/^worn-item:equipment:\w+$/.test(d.source.origin)||!d.source.id.startsWith(d.source.origin.slice(10))||!(d.duration.kind==='origin-start-or-elapsed'&&d.duration.rounds<=4800&&d.duration.seconds===d.duration.rounds*6||d.duration.kind==='next-turn-boundary'&&d.duration.subject==='origin'&&d.duration.boundary==='end')||
   !d.members.every(m=>m.kind==='damage-defense'||m.kind==='modifier'&&(['status','circumstance'].includes(m.type)&&m.value>0||isCompiledSpeedPenaltyMember(m)||isCompiledBaseSpeedMember(m)||isCompiledGrantedFactMember(m))))return 'Unsupported item effect definition';
 }
 if(d.members.filter(m=>m.kind==='recurring-healing'&&m.temporaryHpOnSustain!==undefined).length>1)return 'Ambiguous Sustain temporary HP benefit';
 if(d.duration.kind==='actor-boundary'&&!(d.duration.subject==='origin'&&d.duration.boundary==='end'&&d.members.every(m=>m.kind==='recurring-healing'&&m.family==='regeneration')))return 'Unsupported fixed actor-boundary effect';
 const timingIssue=durationTemplateIssue(d.duration);
 if(timingIssue)return timingIssue;
 for(const m of d.members){
  if(!m||!validId(m.id)||!m.id.startsWith(d.source.id+'/rule:'))return 'Invalid occurrence identity';
  if(m.kind==='modifier'){
   if(!Array.isArray(m.selectors)||!m.selectors.length||new Set(m.selectors).size!==m.selectors.length||!m.selectors.every((s:unknown)=>typeof s==='string'&&concrete.has(s))||
    !['status','circumstance','item','untyped'].includes(m.type)||!Number.isSafeInteger(m.value)||!m.value||
    !isPredicate(m.predicate)||!boundPredicate(m.predicate)||typeof m.requiresEffectTraits!=='boolean')return 'Invalid modifier member';
   if(m.selectors.includes('attack-other-than-origin')&&(!isCompiledRelativeAttackMember(m)||d.source.kind!=='spell'&&d.source.kind!=='feat'||d.members.length!==1||!(d.duration.kind==='origin-start-or-elapsed'||d.duration.kind==='next-turn-boundary'&&d.duration.subject==='recipient'&&d.duration.boundary==='end')))return 'Invalid source-relative attack penalty';
   if(m.selectors.some(timedProperty)&&(!isCompiledTimedPropertyMember(m)||d.source.kind!=='spell'||d.members.length!==1||d.duration.kind!=='origin-start-or-elapsed'||d.duration.rounds>10))return 'Invalid finite property grant';
   if(m.selectors.some((s:unknown)=>s===INVISIBILITY_SIGHT||s===SAVE_FORTUNE_GRANT||s===SOUND_SUPPRESSION||s===VITALITY_HEALING_INCREMENT||s===FRIGHTENED_ACQUISITION_REDUCTION)&&(!isCompiledSpellEventValueMember(m)||d.source.kind!=='spell'||d.duration.kind!=='origin-start-or-elapsed'||d.duration.rounds>(m.selectors.includes(INVISIBILITY_SIGHT)?4800:10)||d.duration.seconds!==d.duration.rounds*6))return 'Invalid spell event value';
   if(m.selectors.includes(TARGETING_CONCEALMENT_DC)&&(!isCompiledTargetingConcealmentMember(m)||!m.id.startsWith(d.source.id+'/')||d.source.kind!=='spell'&&d.source.kind!=='feat'||d.duration.kind!=='origin-start-or-elapsed'||d.duration.rounds>4800||d.duration.seconds!==d.duration.rounds*6))return 'Invalid targeting concealment grant';
   const thisTurn=d.duration.kind==='next-turn-boundary'&&d.duration.subject==='origin'&&d.duration.boundary==='end',timed=d.duration.kind==='origin-start-or-elapsed'&&d.duration.seconds===d.duration.rounds*6;
   if(m.selectors.some((s:unknown)=>baseSpeedSelectors.includes(String(s)))&&(!isCompiledBaseSpeedMember(m)||!['spell','item','feat'].includes(d.source.kind)||!thisTurn&&!timed))return 'Invalid base Speed grant';
   if(m.selectors.some((s:unknown)=>grantedFactSelectors.includes(String(s)))&&(!isCompiledGrantedFactMember(m)||!['spell','item','feat'].includes(d.source.kind)||!timed&&!(d.duration.kind==='sustained'&&d.source.kind==='spell')))return 'Invalid granted fact';
   if(m.requiresEffectTraits?!m.selectors.every((s:unknown)=>typeof s==='string'&&['fortitude','reflex','will'].includes(s)):!('all' in m.predicate&&m.predicate.all.length===0))return 'Unbound effect predicate';
  }else if(m.kind==='damage-defense'){
   if(!validCompiledDefense(m))return 'Invalid damage defense member';
  }else if(m.kind==='recurring-healing'){
   if(!validCompiledRecurringHealing(m)||m.temporaryHpOnSustain!==undefined&&d.duration.kind!=='sustained')return 'Invalid recurring healing member';
  }else if(m.kind==='condition'){
   if(!simpleConditions.has(m.name)||!validId(m.conditionSourceId)||!m.conditionSourceId.startsWith('conditions:')||!validId(m.reference)||!['exact-source','name-review'].includes(m.match))return 'Invalid condition member';
  }else return 'Unknown member kind';
 }
}
export function bindCompiledDuration(template:CompiledDuration,activation:EffectActivation):EffectDuration{
 if(!validId(activation.id))throw Error('Invalid effect application identity');
 // Outside its origin's turn only what counts turn starts yet to come has an end that is certain.
 const starts=template.kind==='origin-start-or-elapsed'||template.kind==='next-turn-boundary'&&template.subject==='recipient'&&template.boundary==='start';
 if(activation.clock.kind==='combat'&&activation.clock.turnOwnerId!==activation.originId&&!(activation.offTurn&&starts))throw Error('Origin-turn activation not supported');
 if(!['until-removed','encounter','origin-start-or-elapsed','sustained','next-turn-boundary','actor-boundary'].includes(template.kind))throw Error('Unsupported compiled duration');
 return bindDurationTemplate(template,activation);
}
/** Caller must authorize application and supply the exact reviewed definition.
 * Return a complete private state transition; do not persist partial members.
 * Reapplication of the same definition to one recipient is deliberately
 * refused until its replacement/stacking policy is reviewed. */
/** Only finite, unconditional typed penalties may overlap as independent
 * applications. The shared numerical stack chooses the greatest penalty;
 * each application retains its own clock and caster identity. */
export function independentPenalty(m:CompiledMember):boolean{
 return m.kind==='modifier'&&(m.type==='status'||m.type==='circumstance')&&m.value<0&&!m.requiresEffectTraits&&'all' in m.predicate&&m.predicate.all.length===0;
}
const independentPenaltyMembers=(members:readonly CompiledMember[])=>members.length===1&&independentPenalty(members[0])||members.length===2&&independentPenalty(members[0])&&members[1].kind==='modifier'&&members[1].selectors.length===1&&members[1].selectors[0]===SPEED_MODIFIERS_LOCKED;
export function independentPenaltyGroup(state:CompiledEffectState,g:CompiledEffectGroup):boolean{
 const rows=state.modifiers.filter(m=>m.groupId===g.id);
 return !g.auraParent&&(g.duration.kind==='elapsed'||g.duration.kind==='turns'&&(g.duration.boundary==='start'||g.duration.boundary==='end'&&g.duration.remaining<=2)&&g.duration.actorId===g.ownerId)&&g.members.length===rows.length&&g.members.every((link,i)=>link.kind==='modifier'&&rows[i].source.kind==='spell'&&rows[i].source.id===g.sourceId&&rows[i].id===link.occurrenceId&&rows[i].recipientId===link.entityId)&&independentPenaltyMembers(rows.map(r=>r.member));
}
/** Independently expiring spell weaknesses stack by maximum in compiledDamageDefenses. */
export function independentWeaknessGroup(state:CompiledEffectState,g:CompiledEffectGroup):boolean{
 const rows=(state.damageDefenses??[]).filter(m=>m.groupId===g.id),link=g.members[0];
 return !g.auraParent&&g.members.length===1&&link.kind==='damage-defense'&&(g.duration.kind==='elapsed'||g.duration.kind==='turns'&&g.duration.boundary==='start'&&(g.duration.actorId===g.ownerId||g.duration.actorId===link.entityId&&g.duration.remaining===1))&&rows.length===1&&rows[0].source.kind==='spell'&&rows[0].source.id===g.sourceId&&rows[0].id===link.occurrenceId&&rows[0].recipientId===link.entityId&&rows[0].member.defense==='weakness';
}
/** Multiple origins retain independent clocks; normal status stacking selects the strongest applicable penalty. */
export function independentRelativeAttackGroup(state:CompiledEffectState,g:CompiledEffectGroup):boolean{
 const rows=state.modifiers.filter(m=>m.groupId===g.id),link=g.members[0];
 return !g.auraParent&&g.members.length===1&&link.kind==='modifier'&&g.ownerId!==link.entityId&&g.duration.kind==='turns'&&(g.duration.actorId===g.ownerId&&g.duration.boundary==='start'||g.duration.actorId===link.entityId&&g.duration.boundary==='end'&&g.duration.remaining===1)&&rows.length===1&&(rows[0].source.kind==='spell'||rows[0].source.kind==='feat')&&rows[0].source.id===g.sourceId&&rows[0].id===link.occurrenceId&&rows[0].recipientId===link.entityId&&isCompiledRelativeAttackMember(rows[0].member);
}
export function independentTimedPropertyGroup(state:CompiledEffectState,g:CompiledEffectGroup):boolean{
 const rows=state.modifiers.filter(m=>m.groupId===g.id),link=g.members[0];
 return !g.auraParent&&(g.duration.kind==='elapsed'||g.duration.kind==='turns'&&g.duration.actorId===g.ownerId&&g.duration.boundary==='start'&&g.duration.remaining<=10)&&g.members.length===1&&link.kind==='modifier'&&rows.length===1&&rows[0].source.kind==='spell'&&rows[0].source.id===g.sourceId&&rows[0].id===link.occurrenceId&&rows[0].recipientId===link.entityId&&isCompiledTimedPropertyMember(rows[0].member);
}
export function activateCompiledEffect(state:CompiledEffectState,definition:CompiledEffectDefinition,a:EffectActivation,appendApplication=false,mayOverlap=false):CompiledEffectState{
 const issue=validateCompiledEffect(definition)??validateEffectGroups(state.groups);
 if(issue)throw Error(issue);
 const duration=bindCompiledDuration(definition.duration,a);
 const existing=state.groups.find(g=>g.id===a.id);
 if(existing&&appendApplication){
  if(existing.ownerId!==a.originId||existing.sourceId!==definition.source.id||existing.auraParent||JSON.stringify(existing.duration)!==JSON.stringify(duration)||
    existing.members.some(m=>m.entityId!==a.recipientId)||definition.members.some(m=>m.kind==='condition'))throw Error('Incompatible compiled application extension');
  return installCompiledMembers(state,definition,a,duration,undefined,true);
 }
 const allowOverlap=mayOverlap&&definition.source.kind==='spell'&&(definition.duration.kind==='origin-start-or-elapsed'&&duration.kind==='turns'&&duration.boundary==='start'||definition.duration.kind==='next-turn-boundary'&&definition.duration.subject==='origin'&&definition.duration.boundary==='end'&&duration.kind==='turns'&&duration.boundary==='end'&&duration.remaining<=2)&&independentPenaltyMembers(definition.members);
 const allowWeaknessOverlap=mayOverlap&&definition.source.kind==='spell'&&duration.kind==='turns'&&duration.boundary==='start'&&definition.members.length===1&&definition.members[0].kind==='damage-defense'&&definition.members[0].defense==='weakness';
 const allowPropertyOverlap=definition.source.kind==='spell'&&definition.members.length===1&&isCompiledTimedPropertyMember(definition.members[0]);
 const allowRelativeOverlap=definition.source.kind==='spell'&&a.originId!==a.recipientId&&definition.members.length===1&&isCompiledRelativeAttackMember(definition.members[0]);
 if(state.groups.some(g=>g.id===a.id||g.sourceId===definition.source.id&&g.members.some(m=>m.entityId===a.recipientId)&&!(allowOverlap&&independentPenaltyGroup(state,g))&&!(allowWeaknessOverlap&&independentWeaknessGroup(state,g))&&!(allowRelativeOverlap&&independentRelativeAttackGroup(state,g))&&!(allowPropertyOverlap&&independentTimedPropertyGroup(state,g))))throw Error('Duplicate or overlapping effect application');
 return installCompiledMembers(state,definition,a,duration);
}
/** Parent-managed aura children have no independent expiry clock. The
 * reviewed geometry adapter owns exact membership and supplies authority
 * for projection. This path does not relax ordinary spell overlap policy. */
export function activateCompiledAuraChild(state:CompiledEffectState,definition:CompiledEffectDefinition,a:Pick<EffectActivation,'id'|'originId'|'recipientId'>,parent:AuraChildOwnership):CompiledEffectState{
 const issue=validateCompiledEffect(definition)??validateEffectGroups(state.groups);
 if(issue)throw Error(issue);
 if(![a.originId,a.recipientId,parent.groupId,parent.sourceId,parent.referenceId].every(validId)||
  a.id!==JSON.stringify([parent.groupId,a.recipientId,parent.referenceId])||definition.duration.kind!=='until-removed'||
  definition.members.some(m=>m.kind!=='damage-defense'&&(m.kind!=='modifier'||!['status','circumstance'].includes(m.type)))||
  state.groups.some(g=>g.id===a.id))throw Error('Invalid or duplicate aura child application');
 return installCompiledMembers(state,definition,a,{kind:'until-removed'},parent);
}
function installCompiledMembers(state:CompiledEffectState,definition:CompiledEffectDefinition,a:Pick<EffectActivation,'id'|'originId'|'recipientId'>,duration:EffectDuration,auraParent?:AuraChildOwnership,append=false):CompiledEffectState{
 const modifiers=[...state.modifiers],conditions=[...state.conditions],damageDefenses=[...(state.damageDefenses??[])],recurringHealing=[...(state.recurringHealing??[])],members:EffectGroup['members'][number][]=[];
 for(const m of definition.members){
  const id=JSON.stringify([a.id,a.recipientId,m.id]);
  members.push({kind:m.kind,entityId:a.recipientId,occurrenceId:id});
  if(m.kind==='modifier')modifiers.push({id,groupId:a.id,recipientId:a.recipientId,source:definition.source,member:{...m,selectors:[...m.selectors]}});
  else if(m.kind==='damage-defense')damageDefenses.push({id,groupId:a.id,recipientId:a.recipientId,source:definition.source,member:{...m}});
  else if(m.kind==='recurring-healing')recurringHealing.push({id,groupId:a.id,recipientId:a.recipientId,source:definition.source,member:{...m,...(m.deactivationTypes?{deactivationTypes:[...m.deactivationTypes]}:{})}});
  else{
   const condition:ConditionEffect={id,sourceId:m.conditionSourceId,name:m.name,duration};
   addCondition(conditions.filter(c=>c.recipientId===a.recipientId).map(c=>c.condition),condition);
   conditions.push({recipientId:a.recipientId,condition});
  }
 }
 return {groups:append?appendEffectMembers(state.groups,a.id,members):registerEffectGroup(state.groups,{id:a.id,ownerId:a.originId,sourceId:definition.source.id,duration,members,...(definition.counteractTarget&&!auraParent?{counteractTarget:definition.counteractTarget}:{}),...(auraParent?{auraParent:{...auraParent}}:{})}),modifiers,conditions,...(damageDefenses.length?{damageDefenses}:{}),...(recurringHealing.length?{recurringHealing}:{})};
}
function cleanupState(state:CompiledEffectState,groups:readonly EffectGroup[],cleanup:readonly GroupCleanup[]):CompiledEffectState{
 const removed=cleanup.flatMap(c=>c.members);
 const active=(kind:string,entityId:string,id:string)=>!removed.some(m=>m.kind===kind&&m.entityId===entityId&&m.occurrenceId===id);
 const damageDefenses=(state.damageDefenses??[]).filter(m=>active('damage-defense',m.recipientId,m.id));
 const recurringHealing=(state.recurringHealing??[]).filter(m=>active('recurring-healing',m.recipientId,m.id));
 // Conditions share the parent clock; keep their exposed duration in sync.
 return {groups:[...groups],modifiers:state.modifiers.filter(m=>active('modifier',m.recipientId,m.id)),
  conditions:state.conditions.filter(c=>active('condition',c.recipientId,c.condition.id)).map(c=>{
   const group=groups.find(g=>g.members.some(m=>m.kind==='condition'&&m.occurrenceId===c.condition.id&&m.entityId===c.recipientId));
   return group?{...c,condition:{...c.condition,duration:group.duration}}:c;
  }),...(damageDefenses.length?{damageDefenses}:{}),...(recurringHealing.length?{recurringHealing}:{})};
}
export function advanceCompiledEffects(state:CompiledEffectState,event:DurationEvent){
 const {active,cleanup}=advanceEffectGroups(state.groups,event);
 const next=cleanupState(state,active,cleanup);
 if(next.recurringHealing)next.recurringHealing=next.recurringHealing.map(row=>{
  if(!row.suppressedUntil)return row;
  const d=advanceDuration(row.suppressedUntil,event);
  if(d===row.suppressedUntil)return row;
  const {suppressedUntil,...base}=row;
  return d?.kind==='turns'?{...base,suppressedUntil:d}:base;
 });
 return {state:next,cleanup};
}
export function removeCompiledEffect(state:CompiledEffectState,groupId:string,originId:string){
 const {active,cleanup}=removeEffectGroup(state.groups,groupId,originId);
 return {state:cleanupState(state,active,cleanup),cleanup};
}
/** Take time off a running effect; one with none left ends. */
export function shortenCompiledEffect(state:CompiledEffectState,groupId:string,seconds:number):CompiledEffectState{
 const group=state.groups.find(g=>g.id===groupId),d=group?.duration;
 if(!group||!Number.isSafeInteger(seconds)||seconds<6||seconds%6||d?.kind!=='turns'&&d?.kind!=='elapsed')throw Error('No time to take off this effect');
 const ends=d.kind==='elapsed'?d.expiresAtSeconds-seconds:undefined,remaining=d.kind==='turns'?d.remaining-seconds/6:1;
 if(remaining<1||ends!==undefined&&ends<0)return removeCompiledEffect(state,groupId,group.ownerId).state;
 const duration:EffectDuration=d.kind==='elapsed'?{...d,expiresAtSeconds:ends!}:{...d,remaining,...(d.elapsedExpiresAtSeconds===undefined?{}:{elapsedExpiresAtSeconds:d.elapsedExpiresAtSeconds-seconds})};
 return cleanupState(state,state.groups.map(g=>g===group?{...g,duration}:g),[]);
}
/** Settle an already-authorized lifecycle action through the same group
 * cleanup used by expiry and removal. No special benefit is executed here. */
export function settleCompiledEffectAction(state:CompiledEffectState,request:EffectActionRequest,binding:EffectActionBinding){
 const result=settleGroupedEffectAction(state.groups,request,binding);
 if(!result.ok)return {ok:false as const,reason:result.reason,state};
 return {ok:true as const,state:cleanupState(state,result.active,result.cleanup),cleanup:result.cleanup,specialSustain:result.specialSustain};
}
/** Early condition recovery detaches just the occurrence, not sibling modifiers. */
export function recoverCompiledCondition(state:CompiledEffectState,recipientId:string,occurrenceId:string):CompiledEffectState{
 const group=state.groups.find(g=>g.members.some(m=>m.kind==='condition'&&m.entityId===recipientId&&m.occurrenceId===occurrenceId));
 if(!group)return state;
 const remaining=removeConditionSource(state.conditions.filter(c=>c.recipientId===recipientId).map(c=>c.condition),occurrenceId);
 return {...state,groups:detachEffectMember(state.groups,group.id,{kind:'condition',entityId:recipientId,occurrenceId}),
  conditions:[...state.conditions.filter(c=>c.recipientId!==recipientId),...remaining.map(condition=>({recipientId,condition}))]};
}
/** Only a trusted check adapter can supply subject and actual effect traits.
 * Unknown traits must not be interpreted as absence for a predicate. */
export function compiledEffectModifiers(state:CompiledEffectState,recipientId:string,selector:string,traits?:readonly string[],clock?:CompiledEffectClockContext,opposingId?:string):NumericModifier[]{
 if(!concrete.has(selector)||validateEffectGroups(state.groups)||selector==='attack-other-than-origin'&&!validId(opposingId))return [];
 const options=(traits??[]).filter(t=>effectTraits.has(t)).map(t=>'effect:trait:'+t);
 // A persisted member cannot confer a modifier independently of its exact
 // parent application and a proven active duration.
 const groups=new Map(state.groups.filter(g=>groupIsLive(g,recipientId,clock)).map(g=>[g.id,g]));
 const counts=new Map<string,number>();
 for(const m of state.modifiers)counts.set(m.id,(counts.get(m.id)??0)+1);
 return state.modifiers.filter(m=>{
  const group=groups.get(m.groupId);
  return (!timedProperty(selector)||!!group&&independentTimedPropertyGroup(state,group))&&(selector!=='attack-other-than-origin'||group?.ownerId!==opposingId&&!!group&&independentRelativeAttackGroup(state,group))&&m.recipientId===recipientId&&counts.get(m.id)===1&&m.member.selectors.includes(selector)&&
   group?.sourceId===m.source.id&&m.id===JSON.stringify([group.id,recipientId,m.member.id])&&
   group.members.some(link=>link.kind==='modifier'&&link.entityId===recipientId&&link.occurrenceId===m.id);
 }).map(m=>{
  const context:RuleContext={actorId:recipientId,targetIds:[],actionId:'check:'+selector,source:m.source,traits:{},options,facts:{}};
  return {source:m.id,type:m.member.type,value:m.member.value,applicable:(!m.member.requiresEffectTraits||traits!==undefined)&&matchesPredicate(m.member.predicate,context)};
 });
}
/** Only a live, validated source-owned targeting concealment floor can affect visibility.
 * Blur and the ancestry feats that grant it say outright that it is not enough to Hide. */
export function hasCompiledTargetingConcealment(state:CompiledEffectState|undefined,recipientId:string,clock?:CompiledEffectClockContext,toHide=false):boolean{
 if(!state)return false;
 const active=compiledEffectModifiers(state,recipientId,TARGETING_CONCEALMENT_DC,undefined,clock).filter(m=>m.applicable!==false&&m.value===5);
 return state.modifiers.some(m=>!(toHide&&(m.source.id===BLUR_SOURCE||m.source.kind==='feat'))&&(m.source.kind==='spell'||m.source.kind==='feat')&&isCompiledTargetingConcealmentMember(m.member)&&active.some(a=>a.source===m.id));
}
/** The event owner supplies the source and selector; only a live exact member
 * of that source can contribute. No new lifetime or additive check bonus. */
export function compiledSpellEventValue(state:CompiledEffectState|undefined,recipientId:string,sourceId:string|undefined,selector:string,clock?:CompiledEffectClockContext):number{
 if(!state)return 0;
 const active=compiledEffectModifiers(state,recipientId,selector,undefined,clock).filter(m=>m.applicable!==false);
 return Math.max(0,...state.modifiers.filter(m=>(sourceId===undefined||m.source.id===sourceId)&&m.source.kind==='spell'&&isCompiledSpellEventValueMember(m.member)&&m.member.selectors[0]===selector&&active.some(a=>a.source===m.id)).map(m=>m.member.value));
}
export function compiledSeeUnseen(actor:{id?:string;compiledEffects?:CompiledEffectState},clock?:CompiledEffectClockContext):boolean{
 return !!actor.id&&compiledSpellEventValue(actor.compiledEffects,actor.id,SEE_UNSEEN_SOURCE,INVISIBILITY_SIGHT,clock)===1;
}
/** Remove the exact ordinary spell group, preserving unrelated sources. */
export function consumeOwnedCompiledSpell<T extends {id:string;compiledEffects?:CompiledEffectState}>(actor:T,sourceId:string):T{
 const state=actor.compiledEffects;
 if(!state)return actor;
 const groups=state.groups.filter(g=>g.sourceId===sourceId&&!g.auraParent);
 if(!groups.length)return actor;
 let next=state;
 for(const group of groups)next=removeCompiledEffect(next,group.id,group.ownerId).state;
 return {...actor,compiledEffects:next.groups.length?next:undefined};
}
export function compiledBitOfLuckAvailable(actor:{id?:string;compiledEffects?:CompiledEffectState}):boolean{
 return !!actor.id&&compiledSpellEventValue(actor.compiledEffects,actor.id,BIT_OF_LUCK_SOURCE,SAVE_FORTUNE_GRANT)===1;
}
export function compiledSoundSuppressed(actor:{id?:string;compiledEffects?:CompiledEffectState},clock?:CompiledEffectClockContext):boolean{
 return !!actor.id&&compiledSpellEventValue(actor.compiledEffects,actor.id,SILENCE_SOURCE,SOUND_SUPPRESSION,clock)===1;
}
export function resolveCompiledEffectModifier(state:CompiledEffectState,recipientId:string,selector:string,existing:readonly NumericModifier[]=[],traits?:readonly string[],clock?:CompiledEffectClockContext){
 return stackModifiers([...existing,...compiledEffectModifiers(state,recipientId,selector,traits,clock)]);
}
