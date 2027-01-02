import type {Combatant,ConditionInstance,SpellEntry} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {ownsSpellshape,spellshapeRange,applyWidenSpell,applyConcealSpell,type SpellshapeFeatName,type SpellshapeMode} from '../spellcasting/wizardSpellshape';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {manipulateThreats} from './manipulateReactionDriver';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import type {StrikeGeometry} from './atomicStrike';
import {curseboundProblem,raiseCursebound} from '../../oracleClass';
import {apparitionDedicated,SPIRITUAL_EXPANSION} from '../../animistPractices';
import {EXPANSION_FT,paidAuraReview} from './compiledSpellAuras';
import { isBardComposition, supportsLingeringComposition } from './bardComposition';
import {spellAreaShape} from './spellTargeting';
import {buildCastOptions} from '../../spellcasting';
import {planCastResources} from './spellCastResources';
import {compiledAllyArea} from '../../compendium/compiledSpells';
import {HEAL_SOURCE,HARM_SOURCE} from './vitalityRiders';
import {timedActionReady,spendTimedAction} from './timedActionCooldown';
import {refreshScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';

/** Spellshapes composed with the Cast a Spell that follows them. The
 * shape action and the cast are one native transaction, so "if your next
 * action is to Cast a Spell" holds by construction: the shape's action is
 * debited first, then the shaped spell is cast. */
export const SPELLSHAPE_KINDS=['reach','widen','conceal','nonlethal','energy-ablation','melodious','elemental-defense','vampiric-spell','divine-infusion','cast-down','heroic-recovery','defensive-recovery','martyr','snowdrift','in-tune','restorative-strike','tender-ministrations','lingering','harmonize','fortissimo','extend-boost','grasping-spirits','split-shot','elaborate-flourish','safeguard','current','knockback','blessed'] as const;
export type SpellshapeKind=typeof SPELLSHAPE_KINDS[number];
export const SPELLSHAPE_DEBIT='spell.spellshape-debit';
export const VAMPIRIC_SPELL_TEMP_HP='spell.vampiric-temp-hp';
const names:Record<SpellshapeKind,SpellshapeFeatName>={reach:'Reach Spell',widen:'Widen Spell',conceal:'Conceal Spell',nonlethal:'Nonlethal Spell','energy-ablation':'Energy Ablation',melodious:'Melodious Spell','elemental-defense':'Elemental Defense','vampiric-spell':'Vampiric Spell','divine-infusion':'Divine Infusion','cast-down':'Cast Down','heroic-recovery':'Heroic Recovery','defensive-recovery':'Defensive Recovery',martyr:'Martyr',snowdrift:'Snowdrift Spell','in-tune':'In Tune','restorative-strike':'Restorative Strike','tender-ministrations':'Tender Ministrations',harmonize:'Harmonize',fortissimo:'Fortissimo Composition',lingering:'Lingering Composition','extend-boost':'Extend Boost','grasping-spirits':'Grasping Spirits Spell','split-shot':'Split Shot','elaborate-flourish':'Elaborate Flourish',safeguard:'Safeguard Spell',current:'Current Spell',knockback:'Knockback Spell',blessed:'Blessed Spell'};
/** Another class's feat with the same rules as a shape above. */
const SAME_SHAPE:Partial<Record<SpellshapeKind,SpellshapeFeatName>>={widen:'Spiritual Expansion Spell'};
const KNOWLEDGE_OF_SHAPES='Knowledge of Shapes';
/** Energy Ablation's energy types (Player Core). */
export const ABLATION_ENERGY=['acid','cold','electricity','fire','force','sonic','vitality','void'] as const;
export type AblationEnergy=typeof ABLATION_ENERGY[number];
/** Elemental Defense's element traits (Pathfinder Impossible Magic). */
export const ELEMENT_TRAITS=['air','earth','fire','metal','water','wood'] as const;
export type ElementTrait=typeof ELEMENT_TRAITS[number];
/** A request's spellshape: the kind, plus Energy Ablation's chosen resistance
 * ("energy-ablation:fire"); bare "energy-ablation" picks the spell's own energy.
 * Blessed Spell names the condition it counteracts.
 * Snowdrift Spell names the creature on the snow, In Tune the ally the
 * emanation spreads from, and Split Shot the second target within range.
 * Grasping Spirits Spell carries how far a failed save pulls the target (30 feet unless the player chose less). "reach:known" and "widen:known" are Knowledge of
 * Shapes: the shape is free and raises the oracle's cursebound value. */
export type SpellshapeChoice=SpellshapeKind|`energy-ablation:${AblationEnergy}`|`${'snowdrift'|'in-tune'|'split-shot'}:${string}`|`${'reach'|'widen'}:known`|`grasping-spirits:${number}`|`blessed:${string}`;
const isKnownShape=(choice:unknown)=>choice==='reach:known'||choice==='widen:known';
/** Focus spells whose skill check decides how long the cantrip cast with them lasts. */
export const isFocusSpellshape=(choice:unknown):choice is 'lingering'|'fortissimo'|'extend-boost'=>choice==='fortissimo'||choice==='lingering'||choice==='extend-boost';
/** Actions the shape itself costs, on top of the spell's. */
export const spellshapeCost=(choice:unknown):0|1=>choice===undefined||choice===null||choice==='restorative-strike'||isFocusSpellshape(choice)||isKnownShape(choice)?0:1;
/** How far Grasping Spirits Spell pulls on a failed save. */
export const GRASPING_SPIRITS_FT=30;
export function graspingFeet(choice:unknown):number|undefined{
 if(choice==='grasping-spirits')return GRASPING_SPIRITS_FT;
 const feet=typeof choice==='string'?Number(/^grasping-spirits:(\d+)$/.exec(choice)?.[1]):NaN;
 return feet%5===0&&feet>=5&&feet<=GRASPING_SPIRITS_FT?feet:undefined;
}
/** The condition Blessed Spell counteracts. */
export const blessedCondition=(choice:unknown):string|undefined=>typeof choice==='string'?/^blessed:([A-Z][\w -]*)$/.exec(choice)?.[1]:undefined;
const GRASPING_COOLDOWN_SECONDS=600;
/** Shapes usable once per 10 minutes. */
const cooled=(kind:SpellshapeKind|undefined):kind is 'grasping-spirits'|'blessed'=>kind==='grasping-spirits'||kind==='blessed';
const shapeClock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds})});
/** Shapes that make the spell reach farther. */
export const extendsRange=(kind:SpellshapeKind|undefined)=>kind==='reach'||kind==='grasping-spirits';
/** The creature a Snowdrift Spell, In Tune, or Split Shot choice names. */
export function spellshapeCreatureId(choice:unknown):string|undefined{
 return typeof choice==='string'?/^(?:snowdrift|in-tune|split-shot):(.+)$/s.exec(choice)?.[1]:undefined;
}
/** Shapes with no effect outside the shared casting routes. */
export const isNativeOnlySpellshape=(choice:unknown)=>choice!==undefined&&choice!==null&&!['reach','widen','conceal','melodious','safeguard'].includes(String(choice));
const spellEnergies=(spell:SpellEntry)=>[...new Set([spell.damageType,...(spell.damageComponents??[]).map(c=>c.type)].filter((t):t is string=>!!t).map(t=>t.toLowerCase()))].filter((t):t is AblationEnergy=>(ABLATION_ENERGY as readonly string[]).includes(t));
export function spellElementTraits(spell:SpellEntry):ElementTrait[]{
 return [...new Set((spell.traits??[]).map(t=>t.trim().toLowerCase()))].filter((t):t is ElementTrait=>(ELEMENT_TRAITS as readonly string[]).includes(t));
}
export function ablationEnergy(choice:unknown,spell:SpellEntry):AblationEnergy|undefined{
 if(choice==='energy-ablation')return spellEnergies(spell)[0];
 if(typeof choice!=='string'||!choice.startsWith('energy-ablation:'))return;
 const type=choice.slice('energy-ablation:'.length);
 return (ABLATION_ENERGY as readonly string[]).includes(type)?type as AblationEnergy:undefined;
}
export const spellshapeName=(kind:SpellshapeMode)=>names[spellshapeKind(kind)!];
/** What casting a lengthening focus spell costs: its own Focus Point, as a free action. */
function lengtheningResources(caster:Combatant,kind:'lingering'|'fortissimo'|'extend-boost'){
 const option=buildCastOptions(caster).find(o=>o.kind==='focus'&&o.spell.name===names[kind]&&o.usable);
 const plan=option&&planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank:option.spell.rank});
 return plan?.ok?plan.resources:undefined;
}
/** Whether the caster can use this shape: their own feat, or Knowledge of Shapes. */
export const ownsSpellshapeChoice=(caster:Combatant,choice:unknown)=>{const kind=spellshapeKind(choice);return !!kind&&(isFocusSpellshape(kind)?!!lengtheningResources(caster,kind):isKnownShape(choice)?ownsSpellshape(caster,KNOWLEDGE_OF_SHAPES):ownsSpellshape(caster,names[kind])||!!SAME_SHAPE[kind]&&ownsSpellshape(caster,SAME_SHAPE[kind]!));};
export function spellshapeKind(value:unknown):SpellshapeKind|undefined{
 if(typeof value==='string'&&value.startsWith('energy-ablation:'))return (ABLATION_ENERGY as readonly string[]).includes(value.slice(16))?'energy-ablation':undefined;
 if(value==='reach:known')return 'reach';
 if(value==='widen:known')return 'widen';
 if(graspingFeet(value)!==undefined)return 'grasping-spirits';
 if(blessedCondition(value)!==undefined)return 'blessed';
 if(spellshapeCreatureId(value)!==undefined)return String(value).startsWith('snowdrift:')?'snowdrift':String(value).startsWith('split-shot:')?'split-shot':'in-tune';
 return SPELLSHAPE_KINDS.find(k=>k===value);
}
export function spellshapeSource(kind:SpellshapeKind,choice?:unknown):RuleSource{
 const name=isKnownShape(choice)?KNOWLEDGE_OF_SHAPES:names[kind],feat=lookupCompendiumFeat(name);
 return {id:feat?.sourceId??'spellshape:'+kind,kind:'feat',name};
}
/** The shape action's own published traits (manipulate or concentrate). */
export function spellshapeAction(kind:SpellshapeKind,caster?:Combatant){
 const same=SAME_SHAPE[kind],feat=lookupCompendiumFeat(same&&caster&&!ownsSpellshape(caster,names[kind])?same:names[kind]);
 return {id:feat?.sourceId??spellshapeSource(kind).id,traits:(feat?.t??['spellshape']).filter(t=>['apparition','manipulate','concentrate','spellshape'].includes(t))};
}
const withoutManipulate=(traits:readonly string[])=>traits.filter(t=>t.trim().toLowerCase()!=='manipulate');
const hasDamage=(spell:SpellEntry)=>!!(spell.damageFormula||spell.damageComponents?.length);
const traitSet=(spell:SpellEntry)=>new Set((spell.traits??[]).map(t=>t.trim().toLowerCase()));
/** Extend Boost lengthens one of the two eidolon boosts. */
export const extendsBoost=(spell:SpellEntry)=>(spell.publishedSpellSourceId==='spells:HStu2Yhw3iQER9tY'||spell.publishedSpellSourceId==='spells:TYbCj4dgXDOZou9k')&&!spell.manualOnly;
/** The spell as the shape changes it; undefined when the shape has no effect
 * on this spell (casting it shaped would only waste the action). */
export function shapeSpell(spell:SpellEntry,kind:SpellshapeKind,cost:number):SpellEntry|undefined{
 // Energy Ablation leaves the spell unchanged; it needs energy damage.
 if(kind==='energy-ablation')return spellEnergies(spell).length?spell:undefined;
 // Elemental Defense leaves the spell unchanged; it needs at least one element trait.
 if(kind==='elemental-defense')return spellElementTraits(spell).length?spell:undefined;
 // Current Spell leaves the spell unchanged; it needs air or water to spin off.
 if(kind==='current')return currentTraits(spell).length?spell:undefined;
 // Knockback Spell: an area with no duration and a Reflex or Fortitude save.
 if(kind==='knockback'){
  const shape=spellAreaShape(spell),source=lookupCompendiumSpell(spell.name);
  return shape&&['burst','cone','emanation','line'].includes(shape)&&(spell.saveType==='reflex'||spell.saveType==='fortitude')&&!source?.du?.trim()&&!source?.su?spell:undefined;
 }
 // Vampiric Spell leaves the spell unchanged; it needs a spell that deals damage.
 if(kind==='vampiric-spell')return hasDamage(spell)?spell:undefined;
 // Split Shot (PC2, feats:DS0XlHfi3ztb3ET7): ranged single-target spell attack without duration.
 if(kind==='split-shot'){
  const source=lookupCompendiumSpell(spell.name);
  if(!spell.isSpellAttack||spell.targetType!=='singleEnemy'||spell.rangeFt<=5||!hasDamage(spell))return undefined;
  if(source&&(source.du?.trim()||source.su))return undefined;
  return spell;
 }
 // Elaborate Flourish (APG, feats:pCVegyXxNibF4ulp): embellishes any Cast a Spell (-2 to identify or counter).
 if(kind==='elaborate-flourish')return spell;
 // Safeguard Spell: only a burst can catch its own caster.
 if(kind==='safeguard')return spellAreaShape(spell)==='burst'?{...spell,sparesCaster:true}:undefined;
 // Divine Infusion: a Heal or Harm that restores Hit Points (the recipient is checked with the cast).
 if(kind==='divine-infusion')return [HEAL_SOURCE,HARM_SOURCE].includes(spell.publishedSpellSourceId??'')&&cost<3?spell:undefined;
 // Cast Down: a Heal or Harm that damages one creature (the recipient is checked with the cast).
 if(kind==='cast-down')return [HEAL_SOURCE,HARM_SOURCE].includes(spell.publishedSpellSourceId??'')&&cost<3?spell:undefined;
 // Heroic Recovery: a Heal that restores HP to a single living creature.
 if(kind==='heroic-recovery')return spell.publishedSpellSourceId===HEAL_SOURCE&&cost<3?spell:undefined;
 // Defensive Recovery: a Heal or Harm that restores HP to a single creature.
 if(kind==='defensive-recovery')return [HEAL_SOURCE,HARM_SOURCE].includes(spell.publishedSpellSourceId??'')&&cost<3?spell:undefined;
 // Martyr: a Heal or Harm that restores HP to a single ally (checked with the cast).
 if(kind==='martyr')return [HEAL_SOURCE,HARM_SOURCE].includes(spell.publishedSpellSourceId??'')&&cost<3?spell:undefined;
 // Restorative Strike: a 1-action Heal or Harm on yourself, cast without manipulate.
 if(kind==='restorative-strike')return [HEAL_SOURCE,HARM_SOURCE].includes(spell.publishedSpellSourceId??'')&&cost===1?{...spell,traits:withoutManipulate(spell.traits??[])}:undefined;
 // Tender Ministrations: any spell but a cantrip; that it targets one frightened creature is checked with the cast.
 if(kind==='tender-ministrations')return spell.rank>0&&!traitSet(spell).has('cantrip')&&['singleAlly','singleEnemy','utility'].includes(spell.targetType)?spell:undefined;
 if(kind==='snowdrift'){const t=traitSet(spell);return ['air','water','cold'].some(x=>t.has(x))&&!t.has('fire')?spell:undefined;}
 if(kind==='in-tune')return isBardComposition(spell)&&(spell.targetType==='emanation'||!!compiledAllyArea(spell))?spell:undefined;
 if(kind==='fortissimo')return spell.publishedSpellSourceId==='spells:bH0kPuf7UKxRvi2P'&&supportsLingeringComposition(spell)&&!!compiledAllyArea(spell)?spell:undefined;
 if(kind==='lingering'||kind==='harmonize')return supportsLingeringComposition(spell)&&!!compiledAllyArea(spell)?spell:undefined;
 if(kind==='extend-boost')return extendsBoost(spell)?spell:undefined;
 // Blessed Spell: that it uses a slot and targets one ally is checked with the cast.
 if(kind==='blessed')return spell.rank>0&&!traitSet(spell).has('cantrip')&&['singleAlly','singleEnemy','utility'].includes(spell.targetType)?spell:undefined;
 if(kind==='grasping-spirits'&&!['singleEnemy','singleAlly'].includes(spell.targetType))return undefined;
 if(extendsRange(kind)){
  const range=spellshapeRange(spell,cost,true);
  return range>spellshapeRange(spell,cost,false)?{...spell,rangeFt:range}:undefined;
 }
 if(kind==='widen'){const wide=applyWidenSpell(spell);return wide===spell?undefined:wide;}
 // Melodious Spell (PC1 bard L4): the spell gains subtle, like Conceal Spell.
 // Its optional Create a Diversion with Performance is not modeled.
 if(kind==='conceal'||kind==='melodious'){const hidden=applyConcealSpell(spell);return hidden===spell||traitSet(spell).has('subtle')?undefined:hidden;}
 const traits=traitSet(spell);
 if(!hasDamage(spell)||traits.has('death')||traits.has('void')||traits.has('nonlethal'))return;
 return {...spell,traits:[...(spell.traits??[]),'nonlethal']};
}
/** What Current Spell's barrier is made of. */
export const currentTraits=(spell:SpellEntry)=>spellElementTraits(spell).filter(t=>t==='air'||t==='water');
/** Whether this apparition can expand one of its animist's emanations. */
export const canDedicate=(caster:Combatant,apparitionId:string):boolean=>ownsSpellshape(caster,'Spiritual Expansion Spell')&&!!caster.animistApparitions?.includes(apparitionId);
/** The primary apparition Spiritual Expansion Spell dedicates to a lasting emanation. */
export function expandingApparition(caster:Combatant,spell:SpellEntry,choice:unknown):string|undefined{
 const primary=caster.animistApparitions?.[0];
 return choice==='widen'&&primary&&canDedicate(caster,primary)&&!apparitionDedicated(caster,primary)&&paidAuraReview(spell)?primary:undefined;
}
/** Whether a spellshape used with this cast is itself a manipulation, so that shaping provokes even when the spell would not. */
export const shapeProvokes=(request:{choices?:Readonly<Record<string,unknown>>},caster:Combatant|undefined):boolean=>{const kind=spellshapeKind(request.choices?.spellshape);return !!kind&&spellshapeAction(kind,caster).traits.includes('manipulate');};
/** The spell with its expanded emanation, for showing where it reaches. */
export const expandedEmanation=(caster:Combatant,spell:SpellEntry):SpellEntry=>expandingApparition(caster,spell,'widen')?{...spell,areaRadiusFt:spell.areaRadiusFt!+EXPANSION_FT}:spell;
export const expansionSource:RuleSource={id:SPIRITUAL_EXPANSION,kind:'feat',name:'Spiritual Expansion Spell'};
/** Why the caster cannot use this spellshape before this cast now. */
export function spellshapeIssue(state:readonly Combatant[],caster:Combatant,kind:SpellshapeKind,spell:SpellEntry,cost:number,g:StrikeGeometry,choice:unknown=kind):string|undefined{
 if(!ownsSpellshapeChoice(caster,choice))return names[kind]+' is not owned';
 if(isKnownShape(choice)){const issue=curseboundProblem(caster);if(issue)return issue;}
 if(caster.masterCombatantId||caster.companionKind||caster.defeated||caster.currentHp<=0||g.turnOwnerId!==caster.id)return 'Spellshapes are used on the caster\'s own turn';
 if(cooled(kind)&&!timedActionReady(caster,spellshapeSource(kind).id,shapeClock(g),GRASPING_COOLDOWN_SECONDS))return names[kind]+' is usable once per 10 minutes';
 if(!shapeSpell(spell,kind,cost)&&!expandingApparition(caster,spell,choice))return names[kind]+' does not apply to this spell';
 if(kind==='energy-ablation'&&!ablationEnergy(choice,spell))return 'Choose an energy type for Energy Ablation';
 const action=spellshapeAction(kind,caster);
 if(combatActionRestrictions(caster,action).length)return names[kind]+' is restricted by a condition';
 // Its Manipulate trigger is answered in the window of the cast that follows at once; its flat check needs one of its own.
 if(actionDisruption(projectCombatConditions(caster),action))return names[kind]+' would need a flat check that has no window yet';
 if(spellshapeCost(choice)&&!planCombatActionDebit(state,caster.id,1,0,action.id))return 'No action left for '+names[kind];
}
export const ENERGY_ABLATION_SOURCE='energy-ablation';
export const ELEMENTAL_DEFENSE_SOURCE='elemental-defense';
/** The shape's action; Energy Ablation and Elemental Defense also grant their
 * scoped resistances immediately until the applicable turn boundary. */
export function payForSpellshape(state:readonly Combatant[],actorId:string,choice?:unknown,spell?:SpellEntry,rank?:number,g?:StrikeGeometry):Combatant[]{
 if(isKnownShape(choice))return state.map(a=>a.id===actorId?raiseCursebound(a):a);
 if(isFocusSpellshape(choice)){
  const actor=state.find(a=>a.id===actorId),resources=actor&&lengtheningResources(actor,choice);
  if(!resources)throw Error(names[choice]+' is unavailable');
  return state.map(a=>a.id===actorId?{...a,...resources}:a);
 }
 if(!spellshapeCost(choice))return [...state];
 const shaper=state.find(a=>a.id===actorId),shape=spellshapeKind(choice);
 const debit=planCombatActionDebit(state,actorId,1,0,shaper&&shape?spellshapeAction(shape,shaper).id:'ordinary');
 if(!debit)throw Error('Invalid spellshape debit');
 const paid=applyCombatActionDebit(state,debit);
 const kind=spellshapeKind(choice);
 if(cooled(kind)){
  if(!g)throw Error(names[kind]+' needs the combat clock');
  return paid.map(a=>a.id===actorId?spendTimedAction(a,spellshapeSource(kind).id,shapeClock(g),GRASPING_COOLDOWN_SECONDS):a);
 }
 if(kind==='elemental-defense'){
  const elements=spell?spellElementTraits(spell):[];
  if(!elements.length||!Number.isSafeInteger(rank)||rank!<1)throw Error('Invalid Elemental Defense receipt');
  const value=rank!*2;
  return paid.map(a=>a.id!==actorId?a:{...a,sourceScopedEffects:refreshScopedEffect(
   (a.sourceScopedEffects??[]).filter(e=>e.sourceId!==ELEMENTAL_DEFENSE_SOURCE),
   {ownerId:a.id,targetId:a.id,sourceId:ELEMENTAL_DEFENSE_SOURCE,option:elements.join(',')+':'+value},
   {kind:'turns',actorId:a.id,boundary:'start',remaining:1},
  )});
 }
 if(kind==='current'){
  const made=spell?currentTraits(spell):[];
  if(!made.length)throw Error('Invalid Current Spell receipt');
  const against={type:'circumstance' as const,value:1,anyEffectTraits:made},source=spellshapeSource(kind).id;
  // Against ranged attacks the barrier gives +2 (armorClass.ts).
  const barrier:ConditionInstance={name:'Item Effect',note:'Current Spell',sourceId:actorId,applicationId:source,durationRounds:1,expiresOnId:actorId,expiresAt:'start',
   checkModifiers:[{kind:'dc',selector:'ac',type:'circumstance',value:1},{kind:'check',selector:'save',...against},{kind:'check',selector:'reflex',...against}]};
  return paid.map(a=>a.id!==actorId?a:{...a,conditions:[...a.conditions.filter(c=>c.applicationId!==source),barrier]});
 }
 if(kind!=='energy-ablation')return paid;
 const energy=spell&&ablationEnergy(choice,spell);
 if(!energy||!Number.isSafeInteger(rank)||rank!<1)throw Error('Invalid Energy Ablation receipt');
 return paid.map(a=>a.id!==actorId?a:{...a,sourceScopedEffects:refreshScopedEffect((a.sourceScopedEffects??[]).filter(e=>e.sourceId!==ENERGY_ABLATION_SOURCE),
  {ownerId:a.id,targetId:a.id,sourceId:ENERGY_ABLATION_SOURCE,option:energy+':'+rank},{kind:'turns',actorId:a.id,boundary:'end',remaining:2})});
}
/** Energy Ablation's current resistance on its owner. */
export function energyAblationResistances(actor:Combatant):{type:string;value:number}[]{
 return (actor.sourceScopedEffects??[]).flatMap(e=>{
  if(e.sourceId!==ENERGY_ABLATION_SOURCE||e.ownerId!==actor.id||e.targetId!==actor.id||!isValidScopedEffect(e))return [];
  const [type,value]=e.option.split(':');
  return (ABLATION_ENERGY as readonly string[]).includes(type)&&Number(value)>0?[{type,value:Number(value)}]:[];
 });
}
/** Elemental Defense's current trait resistances (air/earth/fire/metal/water/wood) on its owner. */
export function elementalDefenseResistances(actor:Combatant):{type:string;value:number}[]{
 return (actor.sourceScopedEffects??[]).flatMap(e=>{
  if(e.sourceId!==ELEMENTAL_DEFENSE_SOURCE||e.ownerId!==actor.id||e.targetId!==actor.id||!isValidScopedEffect(e))return [];
  const sep=e.option.lastIndexOf(':');
  if(sep<=0)return [];
  const types=e.option.slice(0,sep).split(',').filter((t):t is ElementTrait=>(ELEMENT_TRAITS as readonly string[]).includes(t));
  const value=Number(e.option.slice(sep+1));
  return value>0?types.map(type=>({type,value})):[];
 });
}
/** A bound primitive spell program as the shape changes it: range (Reach),
 * area (Widen) or the cast's traits (Conceal's subtle, Nonlethal). */
export function shapePrimitiveProfile<P extends {rangeFt:number;row:{rangeFt:number;traits:readonly string[]};area?:{type:string;value:number}|undefined}>(profile:P,shaped:SpellEntry,kind:SpellshapeKind):P{
 if(kind==='safeguard'||kind==='current'||kind==='knockback'||kind==='energy-ablation'||kind==='elemental-defense'||kind==='vampiric-spell'||kind==='divine-infusion'||kind==='cast-down'||kind==='heroic-recovery'||kind==='defensive-recovery'||kind==='snowdrift'||kind==='in-tune'||kind==='tender-ministrations')return profile;
 if(extendsRange(kind))return {...profile,rangeFt:shaped.rangeFt,row:{...profile.row,rangeFt:shaped.rangeFt}};
 if(kind==='widen'){
  if(!profile.area)return profile;
  const value=shaped.targetType==='aoeLine'?shaped.rangeFt:shaped.areaRadiusFt;
  return typeof value==='number'?{...profile,area:{...profile.area,value}}:profile;
 }
 if(kind==='restorative-strike')return {...profile,row:{...profile.row,traits:withoutManipulate(profile.row.traits)}};
 const added=kind==='conceal'||kind==='melodious'?'subtle':'nonlethal';
 return {...profile,row:{...profile.row,traits:[...profile.row.traits,added]}};
}
