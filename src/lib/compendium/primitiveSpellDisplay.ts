import {isForbiddenThought} from '../rules/spellcasting/forbiddenThought';
import {spellManeuverOf} from '../rules/spellcasting/spellManeuver';
import {effectChoices} from '../rules/effects/compiledEffects';
import {battleFormChoices} from '../rules/integration/battleFormState';
import {FORCED_DIRECTION_CHOICES} from './primitiveDirectionChoice';
import {COMMAND_CHOICES} from '../rules/effects/commandedTurn';
import {projectGroupedSaveSpell} from './primitiveGroupedSaveDisplay';
import {projectConditionTiming} from './primitiveConditionTiming';
import type {SpellEntry,SpellSaveOutcomes,ConditionName} from '../../types/pf2e';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import {isRecord} from '../rules/core/predicates';
import {primitiveProgramChoices,primitiveRankTargetMaximum,deliveryRangeFt} from '../rules/core/primitiveSpellProgramChoice.mjs';
import programs from '../../data/compendium/primitive-spell-actions.json';
import {atCost,damageOf} from './actionCasts';
import {psiFormOf,psiCantripName,isPsiProgram} from './psiForms';
import {isDniSpell} from './contentDni';
/** Casting mode is an acquisition/resource concern, not a different save
 * program. Limit this bridge to the ordinary fixed-cost published save
 * programs with a spell-list source; special modes keep their existing gates. */
interface GrantedCondition {readonly id:unknown;readonly name:ConditionName}
/** The earlier condition this one lasts with, none, or undefined when it can't be shown. */
function conditionDependency(leaf:Record<string,unknown>,c:Record<string,unknown>,granted:Map<string,GrantedCondition>):Pick<import('../../types/pf2e').SpellSaveOutcomeCondition,'expiresWhileCondition'|'expiresWithConditionName'>|undefined{
 const link=c.lifetimeBinding,parent=typeof leaf.using==='string'?granted.get(leaf.using):undefined;
 if(typeof leaf.result==='string')granted.set(leaf.result,{id:c.conditionId,name:c.name as ConditionName});
 if(link===undefined)return leaf.using===undefined?{}:undefined;
 if(c.duration!==undefined||!isRecord(link)||!parent||parent.id!==link.conditionId||parent.name!==link.name||parent.name===c.name)return;
 return link.kind==='effective-condition'?{expiresWhileCondition:parent.name}:link.kind==='prior-condition'?{expiresWithConditionName:parent.name}:undefined;
}
/** Areas that stay where they were cast, or around their caster. */
const placed={burst:'aoeBurst',line:'aoeLine',emanation:'emanation'} as const;
export function isPrimitiveInnateSaveSource(spell:SpellEntry):boolean{
 if(!spell.isInnate||spell.isFocus||spell.tradition!=='innate'||spell.ruleStatus==='custom'||!spell.saveType||isDniSpell(spell.name,spell.publishedSpellSourceId))return false;
 return programs.records.some(r=>r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&!r.focus&&r.cantrip===!!spell.isCantrip&&r.traditions.length>0&&(r.target==='enemy'||r.target==='area')&&typeof r.cost==='number'&&r.cost===spell.actions&&!('castChoice' in r)&&!('secondaryRecipient' in r)&&!('allocation' in r)&&!('vitality' in r));
}
/** A grouped attack is native-only until its full degree/packet behavior is
 * available in every fallback. Do not convert it to a single legacy packet. */
export function isPrimitiveGroupedAttack(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(step=>isRecord(step)&&step.primitive==='composition.branch'&&isRecord(step.input)&&isRecord(step.input.branches)&&Object.values(step.input.branches).some(branch=>Array.isArray(branch)&&branch.some(leaf=>isRecord(leaf)&&leaf.primitive==='damage.combat-application'&&isRecord(leaf.input)&&Array.isArray(leaf.input.packets)||isRecord(leaf)&&leaf.primitive==='condition.apply'&&isRecord(steps[0])&&isRecord(steps[0].input)&&steps[0].input.kind==='attack')));
}
/** Native-only when displacement cannot be guaranteed by a fallback route. */
export function hasPrimitiveForcedMovement(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(step=>isRecord(step)&&(step.primitive==='movement.forced'||step.primitive==='composition.branch'&&isRecord(step.input)&&(hasPrimitiveForcedMovement(step.input.then)||isRecord(step.input.branches)&&Object.values(step.input.branches).some(hasPrimitiveForcedMovement))));
}
/** Damage only some of the creatures in an area take: no fallback route knows whom. */
export const hasKindOnlyDamage=(steps:unknown):boolean=>Array.isArray(steps)&&steps.some(s=>isRecord(s)&&isRecord(s.input)&&(Array.isArray(s.input.recipientTraits)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasKindOnlyDamage)));
export function hasPrimitiveTemporaryHp(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='vitality.temporary-hp'||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveTemporaryHp(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveTemporaryHp))));
}
export function hasPrimitiveTimedDefense(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='effect.damage-defense'||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveTimedDefense(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveTimedDefense))));
}
/** A finite penalty or an affliction the native program settles; the display table never shows it. */
/** A save the first one's result calls for, and what that second save brings (Firework Blast): told by the words, played by the engine alone. */
const secondSave=(leaf:unknown):boolean=>isRecord(leaf)&&isRecord(leaf.input)&&(leaf.primitive==='check.roll'&&leaf.input.kind==='save'&&leaf.result==='second-degree'||leaf.primitive==='composition.branch'&&leaf.input.on==='second-degree');
const timedPenalty=(leaf:unknown):boolean=>secondSave(leaf)||isRecord(leaf)&&(leaf.primitive==='affliction.expose'||leaf.primitive==='effect.linked-condition')||isRecord(leaf)&&(leaf.primitive==='effect.check-modifier'||leaf.primitive==='effect.damage-defense')&&isRecord(leaf.input)&&leaf.input.recipient==='recipient'&&isRecord(leaf.input.duration);
export function hasPrimitiveTimedPenalty(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>timedPenalty(s)||isRecord(s)&&s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveTimedPenalty(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveTimedPenalty)));
}
/** A grouped save's branches as the display reads them. */
const withoutTimedPenalties=(steps:unknown[]):unknown[]=>steps.map(s=>isRecord(s)&&s.primitive==='composition.branch'&&isRecord(s.input)&&isRecord(s.input.branches)?{...s,input:{...s.input,branches:Object.fromEntries(Object.entries(s.input.branches).map(([d,leaves])=>[d,Array.isArray(leaves)?leaves.filter(l=>!timedPenalty(l)):leaves]))}}:s);
/** Damage dealt whatever the save, before a spell's affliction: the table shows
 * that packet at every degree, and what one degree adds is the program's. */
const damageBeforeAffliction=(steps:unknown[]):unknown[]=>{
 const branches=steps.map(s=>isRecord(s)&&isRecord(s.input)&&isRecord(s.input.branches)?Object.values(s.input.branches):undefined).find(Boolean);
 if(!branches?.some(b=>Array.isArray(b)&&b.some(l=>isRecord(l)&&l.primitive==='affliction.expose')))return steps;
 const first=(b:unknown)=>{const l=Array.isArray(b)?b[0]:undefined;return isRecord(l)&&l.primitive==='damage.combat-application'&&isRecord(l.input)&&Array.isArray(l.input.packets)?l.input.packets[0]:undefined;};
 if(!first(branches[0])||new Set(branches.map(b=>JSON.stringify(first(b)))).size!==1)return steps;
 return steps.map(s=>isRecord(s)&&isRecord(s.input)&&isRecord(s.input.branches)?{...s,input:{...s.input,branches:Object.fromEntries(Object.entries(s.input.branches).map(([d,b])=>[d,(b as {input:object}[]).map((l,i)=>i?l:{...l,input:{...l.input,packets:[first(b)]}})]))}}:s);
};
/** Temporary Hit Points beside a save go to the caster: they are no part of what the target sees. */
const casterGain=(s:unknown)=>isRecord(s)&&s.primitive==='vitality.temporary-hp'&&isRecord(s.input)&&(s.input.per!==undefined||s.input.damageType!==undefined)||
 // Nor is what befalls only a hurt creature, or one of metal, part of what everyone sees.
 isRecord(s)&&s.primitive==='condition.apply'&&isRecord(s.input)&&s.input.valueBinding==='prior-damage';
const withoutCasterGain=(steps:unknown[]):unknown[]=>steps.filter(s=>!casterGain(s)).map(s=>isRecord(s)&&isRecord(s.input)&&isRecord(s.input.branches)&&Object.values(s.input.branches).some(b=>Array.isArray(b)&&b.some(casterGain))?{...s,input:{...s.input,branches:Object.fromEntries(Object.entries(s.input.branches).map(([d,b])=>[d,Array.isArray(b)?b.filter(l=>!casterGain(l)):b]))}}:s);
export function hasPrimitiveRecurringHealing(steps:unknown):boolean{
 return Array.isArray(steps)&&steps.some(s=>isRecord(s)&&(s.primitive==='effect.recurring-healing'||s.primitive==='composition.branch'&&isRecord(s.input)&&(hasPrimitiveRecurringHealing(s.input.then)||isRecord(s.input.branches)&&Object.values(s.input.branches).some(hasPrimitiveRecurringHealing))));
}
function projectedMovement(leaf:unknown):{direction:'away'|'toward';feet:number;center?:true}|undefined{
 if(!isRecord(leaf)||leaf.primitive!=='movement.forced'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||(leaf.input.direction!=='away'&&leaf.input.direction!=='toward')||typeof leaf.input.feet!=='number'||!Number.isSafeInteger(leaf.input.feet)||leaf.input.feet<5||leaf.input.feet>60||leaf.input.feet%5)return;
 return {direction:leaf.input.direction,feet:leaf.input.feet,...(leaf.input.center===true?{center:true as const}:{})};
}
export function primitiveGroupedAttackDisplay(spell:SpellEntry,hit:CompendiumSpell,rank:number):SpellEntry{
 const row=atCost(programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===spell.name&&r.publication===hit.src),hit.a);
 const profile=row&&(row.profiles as Record<string,unknown>)[String(rank)];
 const steps=shownProgram(profile);
 if(!row||spell.isInnate||spell.ruleStatus==='custom'||!hit.atk||!isPrimitiveGroupedAttack(steps)&&!spellManeuverOf(steps)||hit.a!==String(row.cost)||(hit.rng??'')!==('rangeText' in row?row.rangeText:row.rangeFt+' feet')||(hit.tg??'')!==row.targetText||hit.rm!==('legacy' in row&&row.legacy===true?0:1))return spell;
 const max=primitiveTargetMaximum(row,rank),several=row.exactTargets;
 return {...spell,manualOnly:false,isSpellAttack:true,targetType:several||max>1?'multiEnemy':'singleEnemy',...(several?{targetCount:{min:several,max:several}}:max>1?{targetCount:{min:1,max}}:{}),rangeFt:row.rangeFt,...(row.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:{})};
}
/** Whom an area leaves out although they stand in it. */
export function primitiveAreaLimits(spell:SpellEntry):{enemiesOnly:boolean;groundedOnly:boolean;livingOnly:boolean;drawsIn:boolean;/** It asks for no save. */automatic:boolean;sparesTrait?:string}{
 const row=spell.ruleStatus==='custom'?undefined:atCost(programs.records.find(r=>r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook),spell.actions);
 return {enemiesOnly:row?.areaRecipients==='enemies',groundedOnly:row?.areaGroundedOnly===true,livingOnly:row?.areaSparesNonliving===true,drawsIn:row?.areaDrawsIn===true,automatic:row?.areaAutomatic===true,...(row?.areaSparesTrait?{sparesTrait:row.areaSparesTrait}:{})};
}
type PlacedRow={readonly rangeFt:number;readonly rangeText?:string;readonly areaSquare?:boolean;readonly area:{readonly type:string;readonly value:number;readonly heightFt?:number}};
/** A row's area and range as its spell is published; a cylinder is a burst that says how tall it is. */
export const publishedPlacement=({area,rangeFt,rangeText,areaSquare}:PlacedRow,hit:Pick<CompendiumSpell,'ar'|'rng'>):boolean=>
 (hit.ar?.t===(area.heightFt?'cylinder':areaSquare?'cube':area.type)||areaSquare===true&&hit.ar?.t==='square')&&hit.ar.v===area.value&&(area.heightFt?(hit.rng??'')===rangeText:area.type==='burst'?(hit.rng===rangeFt+' feet'||hit.rng===String(rangeFt)):(hit.rng??'')==='');
type SizedRow={readonly baseRank:number;readonly rangeFt:number;readonly area:{readonly type:string;readonly value:number};readonly areaHeightening?:{readonly rank:number;readonly value:number}|{readonly every:number;readonly by:number}};
/** How wide the area is at a rank, and how far it reaches: a burst is placed at
 * the spell's own range, and every other shape starts at the caster. */
export function primitiveAreaSize(row:SizedRow,rank:number):{rangeFt:number;value:number}{
 const h=row.areaHeightening,value=!h?row.area.value:'every' in h?row.area.value+Math.floor(Math.max(0,rank-row.baseRank)/h.every)*h.by:rank>=h.rank?h.value:row.area.value;
 return {value,rangeFt:!h||row.area.type==='burst'?row.rangeFt:value};
}
type ChoiceSpell=Pick<SpellEntry,'name'>&Partial<Pick<SpellEntry,'publishedSpellSourceId'|'sourceBook'|'rank'|'ruleStatus'|'isInnate'|'isFocus'|'isCantrip'|'actions'|'compiledEffect'|'sustainedRepeat'>>;
function actionTargetsRow(spell:ChoiceSpell){
 return programs.records.find(r=>'actionTargets' in r&&r.actionTargets===true&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!!spell.isFocus===r.focus&&!!spell.isCantrip===r.cantrip);
}
export function requiresPrimitiveActionTargets(spell:ChoiceSpell):boolean{return !!actionTargetsRow(spell);}
export function reviewedPrimitiveActionTargetCount(spell:ChoiceSpell):number|undefined{
 return actionTargetsRow(spell)&&typeof spell.actions==='number'&&[1,2,3].includes(spell.actions)?spell.actions:undefined;
}
function choiceRow(spell:ChoiceSpell){
 return programs.records.find(r=>r.castChoice&&!r.castChoice.decidedBy&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!!spell.isFocus===r.focus&&(!spell.isCantrip||(r.target==='enemy'||r.target==='area'||!!r.multiArea||r.target==='ally'&&r.targetRanks!==undefined)&&r.cantrip));
}
/** The program shown for a spell cast with a choice: the first, as its choices reach and save alike. */
const shownProgram=(profile:unknown):unknown=>isRecord(profile)&&isRecord(profile.alternatives)?Object.values(profile.alternatives)[0]:profile;
export function allowsPrimitiveSpellEffectChoice(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'spellEffectCounteract' in r&&r.spellEffectCounteract===true&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);
}
export function requiresPrimitiveSecondaryRecipient(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'secondaryRecipient' in r&&!!r.secondaryRecipient&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!!spell.isFocus===r.focus&&!!spell.isCantrip===r.cantrip);
}
/** Whether the other creature the cast names is an enemy rather than an ally. */
export const namesPrimitiveFoe=(spell:ChoiceSpell):boolean=>programs.records.some(r=>r.secondaryRecipient==='enemy'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name);
/** Temporary-rune programs need the recipient's wielded weapon as the cast choice. */
export function requiresPrimitiveWeaponChoice(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'weaponChoice' in r&&r.weaponChoice==='recipient-wielded-weapon'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);
}
/** Whether the cast changes one weapon its target wields, which the player picks. */
export const picksRecipientWeapon=(spell:ChoiceSpell):boolean=>['runic weapon','magic weapon'].includes(spell.name.toLowerCase())||requiresPrimitiveWeaponChoice(spell);
/** Hurled-weapon programs need one of the caster's own held weapons as the cast choice. */
export function requiresPrimitiveCasterWeaponChoice(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'weaponChoice' in r&&['origin-held-weapon','property-rune-grant'].includes(r.weaponChoice??'')&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);
}
/** The rank-specific allowed runes for a caster's temporary rune choice. */
export function primitivePropertyRuneChoices(spell:ChoiceSpell,casterLevel:number):readonly string[]|undefined{
 const row=programs.records.find(r=>r.weaponChoice==='property-rune-grant'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&spell.isFocus);
 if(!row)return;
 const step=(row.profiles[String(Math.max(row.baseRank,Math.ceil(casterLevel/2)))]) as unknown;
 if(!Array.isArray(step)||!isRecord(step[0])||!isRecord(step[0].input)||!Array.isArray(step[0].input.allowedRunes))return;
 return step[0].input.allowedRunes.filter((r):r is string=>typeof r==='string');
}
export function requiresPrimitiveTeleportDestination(spell:ChoiceSpell):boolean{
 return programs.records.some(r=>'destinationChoice' in r&&r.destinationChoice==='visible-self-teleport'&&r.baseRank===spell.rank&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);
}
/** Programs that push "in a direction of your choice" take the direction as the cast choice. */
function directionRow(spell:ChoiceSpell){
 return programs.records.find(r=>'directionChoice' in r&&r.directionChoice==='forced-movement'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);
}
/** Command's orders. A caster who names none has the target stand in place. */
const orderRow=(spell:ChoiceSpell)=>programs.records.find(r=>r.orderChoice==='command'&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom');
export const primitiveCastChoiceOptional=(spell:ChoiceSpell):boolean=>!!orderRow(spell);
export function requiresPrimitiveDirectionChoice(spell:ChoiceSpell):boolean{return !!directionRow(spell);}
/** What a spell's compiled entry lets its caster pick: a battle form or one of its benefits. */
export const publishedCastChoices=(spell:ChoiceSpell)=>battleFormChoices(spell)??effectChoices(spell.compiledEffect);
export function requiresPrimitiveCastChoice(spell:ChoiceSpell):boolean{return !!choiceRow(spell)||!!directionRow(spell)||!!orderRow(spell)||!!publishedCastChoices(spell);}
export function primitiveCastChoices(spell:ChoiceSpell,casterLevel=1):{key:string;sourceLabel:string}[]|undefined{
 if(directionRow(spell))return FORCED_DIRECTION_CHOICES.map(({key,sourceLabel})=>({key,sourceLabel}));
 if(orderRow(spell))return COMMAND_CHOICES.map(c=>({...c}));
 const published=publishedCastChoices(spell);
 if(published)return published;
 // A cantrip rises with its caster, and a higher rank can add variants.
 const row=choiceRow(spell),choices=row&&primitiveProgramChoices(row,spell.isCantrip?Math.max(1,spell.rank??0,Math.ceil(casterLevel/2)):spell.rank!);
 return spell.sustainedRepeat?.choice!==undefined?choices?.filter(c=>c.key===spell.sustainedRepeat!.choice):choices;
}
export function reviewedPrimitiveAllyMaximum(spell:ChoiceSpell):number|undefined{
 const row=choiceRow(spell)??programs.records.find(r=>r.directCondition&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom');
 return row&&row.target==='ally'?primitiveRankTargetMaximum(row,spell.rank):undefined;
}
/** One casting that makes a separate spell attack against each of a few creatures. */
export function reviewedPrimitiveAttackMaximum(spell:ChoiceSpell):number|undefined{
 // One ray for each action spent: the count belongs to the cast at that cost.
 const rays=programs.records.find(r=>r.actionCasts&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom');
 const row=rays?atCost(rays,spell.actions):choiceRow(spell);return row?.traits.includes('attack')?primitiveTargetMaximum(row,spell.rank??1):undefined;
}
export function primitiveTargetMaximum(row:unknown,rank:number):number{
 if(!isRecord(row))return 1;
 if(row.targetRanks!==undefined)return primitiveRankTargetMaximum(row,rank)??1;
 if(typeof row.sharedTargets==='number'&&Number.isSafeInteger(row.sharedTargets)&&row.sharedTargets>=2)return row.sharedTargets;
 if(!isRecord(row.targetHeightening))return 1;
 const h=row.targetHeightening;
 return typeof h.rank==='number'&&typeof h.max==='number'&&rank>=h.rank?h.max:1;
}
/** Project a class-owned cantrip, or a psi form of one, only after the caller has
 * matched the actor's class acquisition schedule. This is not a picker. */
export function projectOwnedPsiCantrip(spell:SpellEntry,hit:CompendiumSpell,rank:number):SpellEntry|undefined{
 const row=programs.records.find(r=>r.sourceId===hit.sourceId&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&isPsiProgram(r));
 if(!row||!Object.hasOwn(row.profiles,String(rank)))return;
 // Its save waits for the creature to try the forbidden action.
 if(isForbiddenThought(row.sourceId))return {...spell,manualOnly:false,targetType:'singleEnemy',rangeFt:row.rangeFt,saveType:undefined,damageFormula:undefined,damageType:undefined,damageComponents:undefined};
 // A plain benefit has no table to show; its program states all of it.
 if(!row.area&&!hit.sv&&!hit.atk&&!row.castChoice)return {...spell,manualOnly:false,targetType:row.target==='self'?'self':['ally','creature'].includes(row.target)?'singleAlly':'singleEnemy',rangeFt:row.rangeFt,...(row.target==='creature'?{anyCreature:true as const}:{})};
 const projected=projectPrimitiveSaveSpell(spell,hit,rank,true);
 return projected!==spell&&!projected.manualOnly?projected:undefined;
}
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
/** Project the same compiled immediate save program into the UI's existing
 * save-table shape. Leave already-reviewed legacy tables intact and refuse
 * unknown leaves rather than quietly advertise a partial legacy cast. */
export function projectPrimitiveSaveSpell(spell:SpellEntry,hit:CompendiumSpell,rank:number,ownedGrantedCantrip=false):SpellEntry{
 if(psiFormOf(hit.sourceId)==='beacon'){
  // The Homing Beacon amp is the psi cantrip with one more mark, so its table reads the same.
  const plain=programs.records.find(r=>r.name===psiCantripName(hit.n)+' (Psi)')??programs.records.find(r=>r.name===psiCantripName(hit.n)&&isPsiProgram(r));
  if(!plain)return spell;
  const as={...spell,name:plain.name,publishedSpellSourceId:plain.sourceId},shown=projectPrimitiveSaveSpell(as,{...hit,n:plain.name,sourceId:plain.sourceId},rank,ownedGrantedCantrip);
  return shown===as?spell:{...shown,name:spell.name,publishedSpellSourceId:spell.publishedSpellSourceId};
 }
 spell=primitiveGroupedAttackDisplay(spell,hit,rank);
 const weaponArea=programs.records.find(r=>'weaponArea' in r&&r.weaponArea===true&&r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src);
 if(weaponArea&&!spell.isInnate&&spell.ruleStatus!=='custom'&&hit.sv==='reflex'&&!hit.ar&&hit.a===String(weaponArea.cost)&&(weaponArea.traditions as readonly string[]).includes(spell.tradition)&&Object.hasOwn(weaponArea.profiles,String(rank)))return {...spell,manualOnly:false,targetType:'aoeCone',rangeFt:0,areaRadiusFt:30,saveType:'reflex',description:spell.description+'\nManual adjudication: '+weaponArea.manualFollowups?.join(' ')};

 const diversion=programs.records.find(r=>'skillDiversion' in r&&r.skillDiversion===true&&r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src);
 if(diversion&&!spell.isInnate&&spell.ruleStatus!=='custom'&&hit.a===String(diversion.cost)&&hit.t.includes('cantrip')&&(diversion.traditions as readonly string[]).includes(spell.tradition))return {...spell,manualOnly:false,targetType:'singleEnemy',rangeFt:diversion.rangeFt};
 const counteract=programs.records.find(r=>'spellEffectCounteract' in r&&r.spellEffectCounteract===true&&r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src);
 if(counteract&&spell.ruleStatus!=='custom'&&!spell.isInnate&&!hit.sv&&!hit.atk&&hit.a===String(counteract.cost)&&hit.rng===counteract.rangeFt+' feet'&&hit.tg===counteract.targetText&&(counteract.traditions as readonly string[]).includes(spell.tradition))return {...spell,manualOnly:false,targetType:'singleEnemy',rangeFt:counteract.rangeFt,description:spell.description+'\nOrdinary creature spell effects with recorded original rank and DC only. Player casting controls still select an enemy and default to the highest-rank effect; unattended magic items and multi-component applications remain unavailable.'};
 const direct=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&(r.target==='ally'||r.target==='self'));
 const directSteps=direct&&(direct.profiles as Record<string,unknown>)[String(rank)];
 if(direct&&'directCondition' in direct&&direct.directCondition===true&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&(hit.rng??'')===(direct.rangeText??direct.rangeFt+' feet')&&(hit.tg??'')===direct.targetText&&('linkedRecipient' in direct||direct.focus||(direct.traditions as readonly string[]).includes(spell.tradition))&&Array.isArray(directSteps)){
  const max=primitiveRankTargetMaximum(direct,rank)??1;
  return {...spell,manualOnly:false,targetType:direct.target==='self'?'self':'singleAlly',rangeFt:direct.rangeFt,conditionApplied:undefined,...(direct.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+direct.manualFollowups.join(' ')}:{}),...(max>1?{targetCount:{min:1,max}}:{})};
 }

 // Instantaneous ally healing is projected from the exact reviewed program;
 // manual secondary clauses must remain visible and must not imply completion.
 if(direct&&direct.target==='ally'&&!direct.cantrip&&direct.focus===!!spell.isFocus&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!isDniSpell(spell.name,spell.publishedSpellSourceId)&&hit.rm===1&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&hit.rng===direct.rangeFt+' feet'&&hit.tg===direct.targetText&&!hit.sv&&!hit.atk&&(direct.focus||(direct.traditions as readonly string[]).includes(spell.tradition))&&Array.isArray(directSteps)&&directSteps.length===1){
  const leaf=directSteps[0],input=isRecord(leaf)&&isRecord(leaf.input)?leaf.input:undefined;
  if(isRecord(leaf)&&leaf.primitive==='vitality.healing'&&input?.recipient==='recipient'&&typeof input.formula==='string'&&input.recoveryPolicy===undefined)return {...spell,manualOnly:false,targetType:'singleAlly',rangeFt:direct.rangeFt,healFormula:input.formula,...(direct.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+direct.manualFollowups.join(' ')}:{})};
 }
 if(direct&&'selfHealing' in direct&&direct.selfHealing===true&&direct.target==='self'&&direct.focus===!!spell.isFocus&&!spell.isInnate&&spell.ruleStatus!=='custom'&&hit.rm===1&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&!hit.rng&&!hit.tg&&!hit.sv&&!hit.atk&&Array.isArray(directSteps)&&directSteps.length===1){
  const leaf=directSteps[0],input=isRecord(leaf)&&isRecord(leaf.input)?leaf.input:undefined;
  if(isRecord(leaf)&&leaf.primitive==='vitality.healing'&&input?.recipient==='recipient'&&typeof input.formula==='string')return {...spell,manualOnly:false,targetType:'self',rangeFt:0,healFormula:input.formula,...(direct.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+direct.manualFollowups.join(' ')}:{})};
 }

 if(direct&&actionTargetsRow(spell)===direct&&hit.a==='1 to 3'&&hit.ar?.t==='emanation'&&hit.ar.v===direct.rangeFt&&hit.tg===direct.targetText&&!hit.sv&&!hit.atk&&Array.isArray(directSteps)&&directSteps.length===1){
  const leaf=directSteps[0],input=isRecord(leaf)&&isRecord(leaf.input)?leaf.input:undefined;
  if(isRecord(leaf)&&leaf.primitive==='vitality.healing'&&input?.recipient==='recipient'&&typeof input.formula==='string'&&input.recoveryPolicy==='preserve-wounded'){
   const healFormula=input.formula,rangeFt=direct.rangeFt;
   return {...spell,rank,manualOnly:false,ruleStatus:'automated',actions:'variable',targetType:'singleAlly',rangeFt,areaRadiusFt:undefined,targetCount:undefined,healFormula,castVariants:{rank,variants:([1,2,3] as const).map(actions=>({actions,targetType:'singleAlly' as const,rangeFt,healFormula,...(actions>1?{targetCount:{min:actions,max:actions}}:{})}))}};
  }
 }

 if((direct?.linkedCondition||direct?.delivery)&&direct.focus===!!spell.isFocus&&direct.cantrip===!!spell.isCantrip&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&(hit.rng??'')===('rangeText' in direct?direct.rangeText:direct.rangeFt+' feet')&&(hit.tg??'')===direct.targetText&&(direct.focus||(direct.traditions as readonly string[]).includes(spell.tradition))&&Array.isArray(directSteps))return {...spell,manualOnly:false,targetType:direct.target==='self'?'self':'singleAlly',rangeFt:deliveryRangeFt(direct,rank),healFormula:undefined,conditionApplied:undefined,targetCount:undefined};
 if(direct&&choiceRow(spell)===direct&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&hit.rng===('rangeText' in direct?direct.rangeText:direct.rangeFt+' feet')&&hit.tg===direct.targetText&&(direct.traditions as readonly string[]).includes(spell.tradition)&&primitiveProgramChoices(direct,rank)){
  const max=primitiveRankTargetMaximum(direct,rank);
  if(max)return {...spell,manualOnly:false,targetType:'singleAlly',rangeFt:direct.rangeFt,...(max>1?{targetCount:{min:1,max}}:{targetCount:undefined})};
 }
 if(direct&&(!direct.cantrip||direct.focus||direct.traditions.length>0||ownedGrantedCantrip)&&direct.cantrip===!!spell.isCantrip&&direct.focus===!!spell.isFocus&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!hit.sv&&!hit.atk&&hit.r===direct.baseRank&&hit.a===String(direct.cost)&&(hit.rng??'')===('rangeText' in direct?direct.rangeText:direct.rangeFt+' feet')&&(hit.tg??'')===direct.targetText&&Array.isArray(directSteps)&&(directSteps.length===1&&(hasPrimitiveTemporaryHp(directSteps)||hasPrimitiveTimedDefense(directSteps)||hasPrimitiveRecurringHealing(directSteps)||isRecord(directSteps[0])&&['effect.weapon-infusion','effect.weapon-property-rune','escape.granted-reaction','knowledge.recall-burst'].includes(String(directSteps[0].primitive)))||directSteps.length===2&&directSteps.every(step=>isRecord(step)&&['effect.damage-defense','effect.recurring-healing'].includes(String(step.primitive)))&&hasPrimitiveTimedDefense(directSteps)&&hasPrimitiveRecurringHealing(directSteps)))return {...spell,manualOnly:false,targetType:direct.target==='self'||'linkedRecipient' in direct?'self':'singleAlly',rangeFt:direct.rangeFt,...(direct.manualFollowups?{description:spell.description+'\nManual adjudication: '+direct.manualFollowups.join(' ')}:{}),...(hasPrimitiveRecurringHealing(directSteps)?{conditionApplied:undefined,...(direct.castTraits?{traits:[...new Set([...direct.traits,...direct.castTraits])]}:{})}: {})};
 const ground=atCost(programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&r.areaTerrain===true),hit.a);
 if(ground&&ground.area&&Object.hasOwn(placed,ground.area.type)&&hit.rm===('legacy' in ground&&ground.legacy===true?0:1)&&(!hit.sv||'delayedAreaSaves' in ground&&ground.delayedAreaSaves===true||'manualAreaSaves' in ground&&ground.manualAreaSaves===true||ground.areaSquare===true&&hit.ar?.t==='cube'&&hit.ar.v===5)&&!hit.atk&&!spell.isInnate&&spell.ruleStatus!=='custom'&&ground.focus===!!spell.isFocus&&ground.cantrip===!!spell.isCantrip&&hit.r===ground.baseRank&&hit.a===String(ground.cost)&&(ground.areaSquare===true?(!hit.ar||hit.ar.t==='cube'&&hit.ar.v===5)&&(hit.rng??'')===(ground.area.type==='burst'?ground.rangeFt+' feet':''):publishedPlacement({...ground,area:ground.area},hit))&&(hit.tg??'')===ground.targetText&&(ground.focus||ownedGrantedCantrip||(ground.traditions as readonly string[]).includes(spell.tradition))&&Object.hasOwn(ground.profiles,String(rank)))return {...spell,manualOnly:false,targetType:placed[ground.area.type as keyof typeof placed],rangeFt:primitiveAreaSize({...ground,area:ground.area},rank).rangeFt,areaRadiusFt:primitiveAreaSize({...ground,area:ground.area},rank).value,...(ground.areaSquare?{areaSquare:true as const}:{}),...(hit.sv&&ground.areaSquare?{saveType:hit.sv}:{saveType:undefined,saveOutcomes:undefined,damageFormula:undefined,damageType:undefined,damageComponents:undefined}),conditionApplied:undefined,...(ground.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+ground.manualFollowups.join(' ')}:{})};
 // Four contiguous squares (Grease) have no source area template: terrain, a
 // save, then a degree table of condition leaves on each creature in the squares.
 const squares=programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&'contiguousSquares' in r&&r.contiguousSquares===4);
 if(squares&&!hit.ar&&hit.sv&&!hit.b&&hit.rm===1&&!spell.isInnate&&spell.ruleStatus!=='custom'&&!spell.isFocus&&!spell.isCantrip&&hit.r===squares.baseRank&&hit.a===String(squares.cost)&&hit.rng===squares.rangeFt+' feet'&&(hit.tg??'')===squares.targetText&&(squares.traditions as readonly string[]).includes(spell.tradition)){
  const steps=(squares.profiles as Record<string,unknown>)[String(rank)],branch=Array.isArray(steps)?steps[2]:undefined;
  if(!isRecord(branch)||branch.primitive!=='composition.branch'||!isRecord(branch.input)||branch.input.on!=='save-degree'||!isRecord(branch.input.branches))return spell;
  const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
  for(const degree of degrees){
   const leaves=branch.input.branches[degree];
   if(!Array.isArray(leaves))return spell;
   for(const leaf of leaves){
    if(!isRecord(leaf)||leaf.primitive!=='condition.apply'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||typeof leaf.input.name!=='string'||leaf.input.value!==null)return spell;
    const timing=projectConditionTiming(leaf.input.duration);if(!timing)return spell;
    table[degree].conditions.push({name:leaf.input.name as ConditionName,...timing});
   }
  }
  return {...spell,manualOnly:false,targetType:'aoeBurst',rangeFt:squares.rangeFt,areaRadiusFt:5,saveType:hit.sv,saveOutcomes:table,...(squares.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+squares.manualFollowups.join(' ')}:{})};
 }
 if(spell.isInnate&&!isPrimitiveInnateSaveSource(spell)||spell.ruleStatus==='custom'||!hit.sv)return spell;
 const row=atCost(programs.records.find(r=>r.sourceId===hit.sourceId&&r.name===hit.n&&r.publication===hit.src&&r.focus===!!spell.isFocus&&r.cantrip===!!spell.isCantrip&&(r.target==='enemy'||r.target==='area')),hit.a);
 const area=row&&'area' in row?row.area:undefined;
 const textualCone=!!row&&area?.type==='cone'&&'rangeText' in row&&row.rangeText===area.value+'-foot cone'&&row.targetText==='1 or more creatures';
 if(!row||hit.rm!==('legacy' in row&&row.legacy===true?0:1)||hit.r!==row.baseRank||hit.a!==String(row.cost)||(area?(textualCone?!!hit.ar&&(hit.ar.t!==area.type||hit.ar.v!==area.value)||hit.rng!==row.rangeText:!publishedPlacement({...row,area},hit))||(hit.tg??'')!==row.targetText:hit.rng!==('rangeText' in row?row.rangeText:row.rangeFt+' feet')||hit.tg!==row.targetText))return spell;
 if(row.target==='enemy'&&!area&&Array.isArray((row.profiles as Record<string,unknown>)[String(rank)])){
  const steps=(row.profiles as Record<string,unknown>)[String(rank)] as unknown[],br=steps[1];
  if(steps.length===2&&isRecord(br)&&br.primitive==='composition.branch'&&isRecord(br.input)&&isRecord(br.input.branches)&&Object.values(br.input.branches).flat().some(l=>isRecord(l)&&l.primitive==='condition.by-highest-attribute'))
   return {...spell,manualOnly:false,targetType:'singleEnemy',rangeFt:row.rangeFt,saveType:hit.sv,...(row.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:{})};
 }
 if(row.areaRecipients==='enemies'&&row.cantrip&&!row.traditions.length&&!ownedGrantedCantrip)return {...spell,manualOnly:true};
 const program=shownProgram((row.profiles as Record<string,unknown>)[String(rank)]);
 if(!Array.isArray(program)||program.length<2)return spell;
 const steps=withoutCasterGain(program);
 // A save the data calls basic though the spell deals no damage has results of its own.
 const [save]=steps;
 if(hit.b&&!hit.dm?.length&&isRecord(save)&&isRecord(save.input)&&save.input.basic===false)hit={...hit,b:undefined};
 if(row.castTraits)spell={...spell,traits:[...new Set([...(spell.traits??[]),...row.castTraits])]};
 const max=primitiveTargetMaximum(row,rank);
 if(max>1)spell={...spell,targetType:'multiEnemy',targetCount:{min:1,max}};
 // Damage the archive gives only in the spell's words.
 const told=hit.dm||spell.damageFormula?[]:damageOf(steps);
 if(told.length===1)spell={...spell,damageFormula:told[0].f,damageType:told[0].t};
 const groupedSave=projectGroupedSaveSpell(spell,hit,withoutTimedPenalties(damageBeforeAffliction(steps)),row,isPrimitiveGroupedAttack);if(groupedSave)return groupedSave!==spell&&row.manualFollowups?.length?{...groupedSave,description:groupedSave.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:groupedSave;
 if(area&&hit.sv&&!row.areaConditionOnly){
  const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
  // A reviewed living-only wrapper holds the save and its outcome table.
  const wrapper=steps[1],living=steps.length===2&&isRecord(wrapper)&&wrapper.primitive==='composition.branch'&&isRecord(wrapper.input)&&isRecord(wrapper.input.when)&&
   isRecord(wrapper.input.when.recipient)&&(wrapper.input.when.recipient.trait==='living'||row.areaBreathingOnly===true&&wrapper.input.when.recipient.trait==='breathes'||row.areaUndeadOnly===true&&wrapper.input.when.recipient.trait==='undead-trait')&&Object.keys(wrapper.input.when.recipient).length===1&&Array.isArray(wrapper.input.then)&&wrapper.input.then.length===2&&wrapper.input.otherwise===undefined;
  const branch=living?(wrapper.input as {then:unknown[]}).then[1]:steps[row.areaTerrain?3:2];
  if(!isRecord(branch)||branch.primitive!=='composition.branch'||!isRecord(branch.input)||branch.input.on!==(row.multiArea&&row.cantrip?'save-degree-'+row.multiArea.keys[0]:'save-degree')||!isRecord(branch.input.branches))return spell;
  for(const degree of degrees){
   const leaves=branch.input.branches[degree];
   if(!Array.isArray(leaves))return spell;
   const granted=new Map<string,GrantedCondition>();
   for(const leaf of leaves){
    if(isRecord(leaf)&&leaf.primitive==='damage.combat-application'&&leaf.using==='shared-amount'&&isRecord(leaf.input)&&(leaf.input.multiplier===.5||leaf.input.multiplier===1||leaf.input.multiplier===2)){
     table[degree].damageMultiplier=leaf.input.multiplier;
     // Each recipient's persistent rider rides on its shared damage leaf.
     const rider=leaf.input.persistent;
     if(rider!==undefined){
      if(!Array.isArray(rider)||!rider.length||!rider.every(p=>isRecord(p)&&typeof p.formula==='string'&&typeof p.type==='string'))return spell;
      // Do not project a conditional rider as unconditional legacy damage.
      if(rider.some(p=>isRecord(p)&&p.recipientAnyTraits!==undefined)){
       if(row.areaTraitPersistent!==true)return spell;
      }else table[degree].persistent=rider.map(p=>({formula:String((p as {formula:string}).formula),type:String((p as {type:string}).type)}));
     }
     continue;
    }
    if(row.areaTraitPersistent===true&&isRecord(leaf)&&leaf.primitive==='condition.apply'&&isRecord(leaf.input)&&isRecord(leaf.input.lifetimeBinding)&&leaf.input.lifetimeBinding.kind==='prior-persistent')continue;
    const move=projectedMovement(leaf);if(move){table[degree].forcedMovement=move;continue;}
    if(timedPenalty(leaf))continue;
    if(!isRecord(leaf)||leaf.primitive!=='condition.apply'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||typeof leaf.input.name!=='string'||!(leaf.input.value===null||typeof leaf.input.value==='number'&&Number.isSafeInteger(leaf.input.value)))return spell;
    const c=leaf.input,d=c.duration;
    const timing=d===null?{}:projectConditionTiming(d),dependency=conditionDependency(leaf,c,granted);if(!timing||!dependency)return spell;
    table[degree].conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...timing,...dependency});
   }
  }
  // One amount for each type, when the damage is of several.
  const several=isRecord(steps[row.areaTerrain?1:0])?(steps[row.areaTerrain?1:0] as {input?:{formulas?:string[]}}).input?.formulas:undefined;
  if(several){
   const {types,recipientTraits:kinds}=(branch.input.branches as Record<string,{input?:{types?:string[];recipientTraits?:(string|null)[]}}[]>).failure.find(l=>l.input?.types)?.input??{};
   if(types?.length!==several.length)return spell;
   // What only some creatures take is in the spell's words, not in the damage shown for everyone.
   const all=several.flatMap((formula,i)=>kinds?.[i]?[]:[{formula,type:types[i]}]);
   spell={...spell,damageFormula:all[0].formula,damageType:all[0].type,damageComponents:all.length>1?all:undefined};
  }else if(row.areaRecipients==='enemies'||'castChoice' in row&&!!row.castChoice){
   const roll=steps[row.areaTerrain?1:0],leaf=(branch.input.branches.failure as unknown[])[0];
   if(!isRecord(roll)||!isRecord(roll.input)||typeof roll.input.formula!=='string'||!isRecord(leaf)||!isRecord(leaf.input)||typeof leaf.input.type!=='string')return spell;
   spell={...spell,damageFormula:roll.input.formula,damageType:leaf.input.type,damageComponents:undefined};
  }
  return {...spell,...(textualCone?{targetType:'aoeCone' as const}:{}),...(row.areaSquare?{targetType:'aoeBurst' as const,areaSquare:true as const}:{}),rangeFt:primitiveAreaSize({...row,area},rank).rangeFt,areaRadiusFt:primitiveAreaSize({...row,area},rank).value,manualOnly:false,saveType:hit.sv,saveOutcomes:table,...(row.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:{})};
 }
 if(spell.saveOutcomes&&!hasPrimitiveForcedMovement(steps)&&!row.areaConditionOnly&&!row.allDegreeImmunity&&!hasPrimitiveTimedPenalty(steps))return row.manualFollowups?.length?{...spell,description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:spell;
 if('sharedTargets' in row&&row.sharedTargets&&hit.b&&hit.sv){
  return {...spell,manualOnly:false,saveType:hit.sv,saveOutcomes:{criticalFailure:{damageMultiplier:2,conditions:[]},failure:{damageMultiplier:1,conditions:[]},success:{damageMultiplier:.5,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}}};
 }
 const conditionSteps=row.areaTerrain&&row.areaConditionOnly?steps.slice(1):steps;
 const check=conditionSteps[0];
 if(!isRecord(check)||check.primitive!=='check.roll'||!isRecord(check.input)||check.input.kind!=='save'||check.input.statistic!==hit.sv||check.input.basic!==!!hit.b)return spell;
 const table:SpellSaveOutcomes={criticalFailure:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},criticalSuccess:{damageMultiplier:0,conditions:[]}};
 let saveImmunity:SpellEntry['saveImmunity'];
 for(const step of conditionSteps.slice(1)){
  if(!isRecord(step)||!isRecord(step.input))return spell;
  const input=step.input;
  if(row.allDegreeImmunity&&step.primitive==='composition.immunity-window'&&input.recipient==='recipient'&&input.sourceBinding==='owning-spell'&&input.outcomePolicy==='all-degrees'&&isRecord(input.duration)&&input.duration.value===1&&['minute','hour'].includes(String(input.duration.unit))){
   if(saveImmunity)return spell;
   saveImmunity={sourceId:row.sourceId,scope:'all-casters',degrees:[...degrees],duration:{kind:'turns',actor:'caster',boundary:'start',remaining:input.duration.unit==='hour'?600:10}};continue;
  }
  if(step.primitive==='damage.combat-application'&&step.using==='save-degree'&&input.multiplierBinding==='basic-save-degree'&&input.formula===spell.damageFormula&&input.type===spell.damageType){
   table.criticalFailure.damageMultiplier=2;table.failure.damageMultiplier=1;table.success.damageMultiplier=.5;continue;
  }
  if(step.primitive!=='composition.branch'||input.on!=='save-degree'||!isRecord(input.when)||!degrees.includes(input.when.degree as typeof degrees[number])||!Array.isArray(input.then))return spell;
  const outcome=table[input.when.degree as typeof degrees[number]];
  const conditionResults=new Map<string,GrantedCondition>();
  for(const leaf of input.then){
   const move=projectedMovement(leaf);if(move){outcome.forcedMovement=move;continue;}
   // Which way it goes is chosen with the cast.
   if(row.directionChoice&&isRecord(leaf)&&leaf.primitive==='movement.forced')continue;
   // Native-only properties are not flattened into a legacy condition table.
   if(row.sourceId==='spells:PVXqMko4yGgw90uo'&&isRecord(leaf)&&leaf.primitive==='effect.timed-property'&&isRecord(leaf.input)&&leaf.input.recipient==='recipient'&&leaf.input.property==='reactions-prohibited'&&isRecord(leaf.input.duration)&&leaf.input.duration.unit==='round'&&leaf.input.duration.value===10)continue;
   // A weakness beside basic damage still has its own entry in the older display owner.
   if(timedPenalty(leaf)&&(ownedGrantedCantrip||!check.input.basic||(leaf as {primitive:string}).primitive!=='effect.damage-defense'))continue;
   if(!isRecord(leaf)||leaf.primitive!=='condition.apply'||!isRecord(leaf.input)||leaf.input.recipient!=='recipient'||typeof leaf.input.name!=='string'||!(leaf.input.value===null||typeof leaf.input.value==='number'&&Number.isSafeInteger(leaf.input.value)))return spell;
   const c=leaf.input,d=c.duration;
   const timing=d===null?{}:projectConditionTiming(d);if(!timing)return spell;
   const dependency=conditionDependency(leaf,c,conditionResults);if(!dependency)return spell;
   outcome.conditions.push({name:c.name as ConditionName,...(c.value===null?{}:{value:Number(c.value)}),...timing,...dependency});
  }
 }
 if(row.allDegreeImmunity&&!saveImmunity)return spell;
 return {...spell,manualOnly:false,saveOutcomes:table,...(saveImmunity?{saveImmunity}:{}),...(row.areaConditionOnly&&area?{rangeFt:primitiveAreaSize({...row,area},rank).rangeFt,areaRadiusFt:primitiveAreaSize({...row,area},rank).value}:{}),...(row.manualFollowups?.length?{description:spell.description+'\nManual adjudication: '+row.manualFollowups.join(' ')}:{})};
}

export function requiresHeldWeaponAreaChoice(spell:ChoiceSpell):boolean{return programs.records.some(r=>'weaponArea' in r&&r.weaponArea===true&&r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&spell.ruleStatus!=='custom'&&!spell.isInnate);}

export function heldWeaponAreaSelection(choice:string|undefined):{weaponId:string;shape:'cone'|'emanation'}|undefined{
 if(!choice)return;
 try{const [weaponId,shape]=JSON.parse(choice);if(typeof weaponId==='string'&&weaponId&&(shape==='cone'||shape==='emanation'))return {weaponId,shape};}catch{}
}
export function projectHeldWeaponAreaChoice(spell:SpellEntry,choice:string|undefined):SpellEntry{
 const area=requiresHeldWeaponAreaChoice(spell)&&heldWeaponAreaSelection(choice);
 return area?{...spell,targetType:area.shape==='cone'?'aoeCone':'emanation',areaRadiusFt:area.shape==='cone'?30:10}:spell;
}
