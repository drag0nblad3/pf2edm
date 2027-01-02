import {metalClad} from './kineticistAuraJunctions';
import {bonusesAgainstMagic} from '../combat/statistics';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {castByWitch,witchSpellSaveModifiers} from '../../ancestrySaveRules';
import {spellTraditionModifiers} from '../spellcasting/spellWeakness';
import {runningModifiers} from '../imports/liveEffectRules';
import {relinquishedSaveModifiers} from '../../animistPractices';
import {nextAttackModifiers} from '../combat/nextAttack';
import {originScopedCheckModifiers} from './combatConditionModifiers';
import {terrifyingResistanceModifiers} from './terrifyingResistance';
import {classFeatSpellAttackDefense,classFeatOpposedAttackDegree} from '../combat/classFeatPassives';
import {sereneOffensiveSpellDCModifiers} from './sereneMutagenRules';
import {timedConsumableDexAttackModifiers} from './timedConsumableEffects';
import {innovationArmorSpellDefense} from './inventorArmorInnovation';
import {constructSpellDefense} from './constructCompanion';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {bindCombatRuntimeContext,type CombatContextInput} from './combatRuntimeContext';
import {projectBeforeRollContributions} from '../core/beforeRollContributions';
import type {RuntimeContribution} from '../core/runtimeOwnership';
import type {RuntimeToggle} from '../core/runtimeRollOptions';
import {normalizeTraits} from '../traits/traitRegistry';
import {toCoreTraitRefs} from '../traits/coreProjection';
import {projectEphemeralModifiers,type EphemeralModifierOccurrence} from './ephemeralModifiers';
import type {RuleContext,RuleRollScope} from '../core/contracts';
import {oracleCurseSaveModifiers,oracleCurseAttackModifiers,oracleWhispersAttackModifiers} from '../../oracleClass';
import type {AttributeKey,Combatant,DegreeOfSuccess,SaveKey,SpellEntry} from '../../../types/pf2e';
import {movementSaveContext} from './deadweightMutagenRules';
import {resolveRolledEffectSave,getEffectiveAC} from '../../combatEngine';
import {overextendingFeintPenalty} from './feintAttackEffects';
import {guidanceBonus,barbarianEffectSaveBonus} from '../../playerRules';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {monsterHunterCandidates,nextSaveModifiers} from './monsterHunter';
import {liveCompiledModifiers} from './liveCompiledEffects';
import {combatConditionCandidates,combatStatusCandidates,targetScopedRollModifiers} from './combatConditionModifiers';
import {combatConditionOptions} from './combatConditionProjection';
import {canonicalDamageType} from '../../damagePackets';
import {nominalDamageMean} from '../resolution/damageFormula';
import {applyDegreeAdjustments,applyIncapacitation,incapacitationEligibility,evaluateCheckDegree,multipleAttackPenalty,resolveD20,type D20Selection,type DieRoller,type DegreeAdjustment,type IncapacitationContext,type MAPCandidate} from '../resolution/checks';
import {circumstancePenaltyAdjustments,stackModifiers,type NumericModifierAdjustment,type NumericModifier} from '../resolution/modifiers';

type SpellRankSource=Pick<SpellEntry,'rank'|'isCantrip'|'isFocus'|'traits'|'itemActivation'>&Partial<Pick<SpellEntry,'name'|'publishedSpellSourceId'|'tradition'|'focusRankLower'>>;
type SaveModifierSource=Pick<SpellEntry,'saveModifiers'|'damageFormula'|'damageComponents'|'persistentDamage'|'saveOutcomes'>;
const persistentTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
// Bounded option domains: only projected target conditions and typed active persistence.
function validSaveOption(value:unknown):value is string{
 if(typeof value!=='string')return false;
 if(value==='self:metal')return true;
 if(/^self:(?:condition|trait):[a-z]+(?:-[a-z]+)*$/.test(value))return true;
 return value.startsWith('self:persistent-damage:')&&persistentTypes.has(value.slice('self:persistent-damage:'.length));
}
export function validateSpellSaveModifiers(spell:SaveModifierSource):string|undefined{
 const rows:unknown=spell.saveModifiers;
 if(rows===undefined)return;
 if(!Array.isArray(rows)||!rows.length||rows.length>16||!rows.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&
  Object.keys(r).every(k=>['type','value','whenAny'].includes(k))&&['status','circumstance','item'].includes(r.type)&&
  Number.isSafeInteger(r.value)&&r.value!==0&&Math.abs(r.value)<=20&&Array.isArray(r.whenAny)&&r.whenAny.length>0&&r.whenAny.length<=16&&
  r.whenAny.every(validSaveOption)&&new Set(r.whenAny).size===r.whenAny.length))return 'Invalid conditional spell save modifiers';
}
/** The actual outcome table can itself carry damage, including persistent
 * damage or a branch-specific damage packet with no top-level formula. */
export function spellSaveInflictsDamage(spell:SaveModifierSource):boolean{
 return !!(spell.damageFormula||spell.damageComponents?.length||spell.persistentDamage||Object.values(spell.saveOutcomes??{}).some(o=>o.damageMultiplier>0||o.persistent?.length));
}
export function spellSaveModifierCandidates(spell:SaveModifierSource,target:Combatant,casterId?:string):NumericModifier[]{
 const issue=validateSpellSaveModifiers(spell);
 if(issue)throw Error(issue);
 if(!spell.saveModifiers)return [];
 const options=new Set(combatConditionOptions(target,casterId));
 for(const t of target.traits??[])if(typeof t==='string')options.add('self:trait:'+t.toLowerCase());
 if(metalClad(target))options.add('self:metal');
 for(const c of target.conditions)if(c.name==='Persistent Damage'&&c.damageFormula&&(nominalDamageMean(c.damageFormula)??0)>0)
  options.add('self:persistent-damage:'+canonicalDamageType(c.damageType??'bleed'));
 return spell.saveModifiers.flatMap((row,index)=>row.whenAny.some(o=>options.has(o))?[{source:'spell:conditional-save:'+index,type:row.type,value:row.value}]:[]);
}
/** Rank of this actual cast, not the spell's minimum compendium rank. */
export function effectiveSpellRank(spell:SpellRankSource,casterLevel:number):number{
 // Fixed item activations use their listed rank. Innate cantrips granted by
 // equipment follow the same automatic heightening as other cantrips.
 if(spell.itemActivation)return spell.itemActivation.mode==='innate-cantrip'||spell.itemActivation.mode==='spellheart'&&spell.isCantrip?Math.max(1,Math.ceil(casterLevel/2)):spell.itemActivation.rank;
 if(spell.isFocus&&spell.focusRankLower&&!spell.isCantrip&&spell.rank!==0)return Math.max(1,Math.ceil(casterLevel/2)-spell.focusRankLower);
 if(spell.isCantrip||spell.rank===0||spell.isFocus)return Math.max(1,spell.rank,Math.ceil(casterLevel/2));
 return spell.rank;
}
function spellIncapacitationContext(spell:SpellRankSource,casterLevel:number,targetLevel:number,kind:'save'|'attack'):IncapacitationContext{
 return {traits:spell.traits,source:{kind:'spell',effectiveRank:effectiveSpellRank(spell,casterLevel)},
   targetLevel,checkRole:kind==='save'?'target-resisting':'source-incapacitating'};
}
export function spellIncapacitationApplies(spell:SpellRankSource,casterLevel:number,targetLevel:number):boolean{
 return incapacitationEligibility(spellIncapacitationContext(spell,casterLevel,targetLevel,'save'))==='applies';
}
export function applySpellIncapacitation(spell:SpellRankSource,casterLevel:number,targetLevel:number,kind:'save'|'attack',degree:DegreeOfSuccess){
 const {eligibility:_,...result}=applyIncapacitation(spellIncapacitationContext(spell,casterLevel,targetLevel,kind),degree);
 return result;
}

/** Actual spell save: effect traits, typed candidates and inherited degree
 * effects first, then the existing explicit Incapacitation ordering policy.
 * Preserve the raw roll degree for hidden enemy statistic deduction. */
export interface SpellEphemeralInput {
 context:RuleContext;
 occurrences:readonly EphemeralModifierOccurrence[];
}
/** A supplied context must match the actual spell participants and statistic.
 * The action owner supplies authoritative predicate facts, not UI choices. */
export function projectSpellEphemeral(input:SpellEphemeralInput|undefined,casterId:string|undefined,targetId:string|undefined,kind:RuleRollScope['kind'],selector:string){
 if(!input)return {modifiers:[],appliedIds:[]};
 const c=input.context;
 if(!casterId||!targetId||c.actorId!==casterId||!c.targetIds.includes(targetId)||
  c.roll?.kind!==kind||c.roll.selector!==selector||
  c.roll.subjectId!==(kind==='save'?targetId:casterId)||
  c.roll.opposingId!==(kind==='save'?casterId:targetId)||!c.instance)
  throw Error('Ephemeral spell context does not match actual check');
 return projectEphemeralModifiers(c,input.occurrences);
}
/** Trusted cast transaction census. Never populated from UI choices. */
export interface SpellBeforeRollInput {
 state:readonly Combatant[];
 action:CombatContextInput['action'];
 turn?:CombatContextInput['turn'];
 rows:readonly RuntimeContribution[];
 completeOutputs:readonly string[];
 toggles:readonly RuntimeToggle[];
}
export function projectSpellBeforeRoll(input:SpellBeforeRollInput|undefined,casterId:string|undefined,targetId:string|undefined,spell:SpellRankSource,kind:'attack'|'save',selector:string){
 if(!input)return [];
 if(!casterId||!targetId||input.action.actorId!==casterId||!input.action.instance||!input.action.targetIds.includes(targetId)||input.action.source.kind!=='spell')
  throw Error('Invalid compiled spell check binding');
 const normalized=spell.traits===undefined?undefined:normalizeTraits(spell.traits,'effect');
 const effectTraits=normalized&&!normalized.conflicts.length&&normalized.inputs.every(t=>t.status==='recognized')?toCoreTraitRefs(normalized):undefined;
 const caster=input.state.find(actor=>actor.id===casterId);
 if(!caster)throw Error('Missing spell origin');
 const bound=bindCombatRuntimeContext(input.state,{action:input.action,turn:input.turn,effectTraits,
  spellRank:effectiveSpellRank(spell,caster.level),
  roll:{id:JSON.stringify([input.action.instance.id,kind,selector,targetId]),kind,selector,
   subjectId:kind==='save'?targetId:casterId,opposingId:kind==='save'?casterId:targetId}});
 if(!bound.ok)throw Error('Cannot bind spell before-roll context: '+bound.reason);
 const result=projectBeforeRollContributions(bound.scope,input.rows,input.completeOutputs,input.toggles);
 if(result.projection.issues.length)throw Error(result.projection.issues.map(i=>i.code+': '+i.message).join('; '));
 return result.projection.candidates;
}
export interface ScopedSpellCheckAdjustments {
 effectClock?:CompiledEffectClockContext;
 beforeRoll?:SpellBeforeRollInput;
 ephemeral?:SpellEphemeralInput;
 modifierAdjustments?:readonly NumericModifierAdjustment[];
 degreeAdjustments?:readonly DegreeAdjustment[];
 /** The size of whoever cast it, when it fills an area. */
 areaOriginSize?:Combatant['size'];
}
/** Irresistible Magic (wizard 6): status bonuses against magic count for 1 less. */
const IRRESISTIBLE='feats:52cygjzHfSD0YhEA';
const irresistible=(caster:Partial<Pick<Combatant,'feats'|'level'|'side'>>)=>!!caster.feats&&ownsPublishedFeat(caster as Combatant,IRRESISTIBLE,['Class','Archetype']);
export function resolveSpellSave(caster:Pick<Combatant,'level'>&Partial<Pick<Combatant,'id'|'traits'|'recallCreatureId'|'side'|'spellcasters'|'focusSpells'|'monsterSaveRoot'|'className'|'name'|'feats'>>,target:Combatant,spell:SpellRankSource&SaveModifierSource,save:SaveKey,natural:number,dc:number,extra:readonly NumericModifier[]=[],adjustments:ScopedSpellCheckAdjustments={}){
 const projected=projectSpellEphemeral(adjustments.ephemeral,caster.id,target.id,'save',save);
 const compiled=projectSpellBeforeRoll(adjustments.beforeRoll,caster.id,target.id,spell,'save',save);
 const result=resolveRolledEffectSave(target,save,natural,dc,spell.traits,[...compiled,...projected.modifiers,...extra,...spellTraditionModifiers(target,caster,spell,save==='reflex'?'reflex':'save'),...spellSaveModifierCandidates(spell,target,caster.id),...relinquishedSaveModifiers(target,spell),...originScopedCheckModifiers(target,save,caster.id,spell.traits,true),...terrifyingResistanceModifiers(target,caster.id,adjustments.effectClock?.nowSeconds),...constructSpellDefense(target,true),...innovationArmorSpellDefense(target,true),{source:'barbarian:actual-spell-save',type:'status',value:barbarianEffectSaveBonus(target,spell.traits,true)},...nextSaveModifiers(target,caster.id),...witchSpellSaveModifiers(target,spell.traits,castByWitch(caster)),...ancestryRecallSaveModifiers(target,caster),...oracleCurseSaveModifiers(target,save,{spell:true}).filter(m=>m.source==='Curse of the Mortal Warrior')],caster.traits,{...adjustments,...(irresistible(caster)?{modifierAdjustments:[...(adjustments.modifierAdjustments??[]),...bonusesAgainstMagic(target,save,spell.traits).map(source=>({id:IRRESISTIBLE+':'+source,priority:90,target:{source},mode:'subtract' as const,value:1}))]}:{}),originId:caster.id,damaging:spellSaveInflictsDamage(spell),magical:true,witchSpell:castByWitch(caster),spellOrigin:{id:caster.id,side:caster.side},hostileEffect:caster.side==='enemy'&&target.side==='pc',movement:movementSaveContext(spell.saveOutcomes)});
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'save',result.degree);
 return {...result,preIncapacitationDegree:result.degree,...adjusted,scopedDegreeAdjustmentTrace:result.adjustmentTrace,ephemeralModifierIds:projected.appliedIds};
}

export function resolveSpellDC(caster:Combatant,base:number,attribute?:AttributeKey,extra:readonly NumericModifier[]=[],offensive=false){
 const resolved=stackModifiers([...combatConditionCandidates(caster,'spell-dc',attribute),...runningModifiers(caster,'spell-dc'),...sereneOffensiveSpellDCModifiers(caster.conditions,offensive),...extra]);
 return {base,total:base+resolved.total,trace:resolved.trace};
}

/** Shared spell attack numbers; the action owner still owns MAP increment,
 * targeting flat checks, fortune selection, resource debit and reactions. */
export interface SpellAttackContext extends ScopedSpellCheckAdjustments {
 onOwnTurn:boolean;
 /** Established by the attack owner; distance alone cannot identify a melee spell attack. */
 rangeMode?:'ranged'|'melee';
 previousAttacks?:number;
 mapCandidates?:readonly MAPCandidate[];
 attribute?:AttributeKey;
 ignoreCircumstancePenalties?:boolean;
 guidance?:boolean;
 extra?:readonly NumericModifier[];
}
export function resolveSpellAttackModifier(caster:Combatant,base:number,context:SpellAttackContext){
 const mapPenalty=multipleAttackPenalty({previousAttacks:context.previousAttacks??caster.attacksThisTurn,onOwnTurn:context.onOwnTurn,agile:false,candidates:context.mapCandidates});
 const candidates:NumericModifier[]=[
   ...combatConditionCandidates(caster,'attack-spell',context.attribute),
   ...oracleCurseAttackModifiers(caster,context.rangeMode==='ranged'),
   ...timedConsumableDexAttackModifiers(caster.conditions,context.attribute),
   ...combatStatusCandidates(caster,'attack'),
   ...liveCompiledModifiers(caster,'attack',undefined,context.effectClock),
   ...runningModifiers(caster,'spell-attack'),
   {source:'guidance',type:'status',value:context.guidance?guidanceBonus(caster.conditions):0},
   {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
   ...(context.extra??[]),
 ];
 const result=stackModifiers(candidates,[...circumstancePenaltyAdjustments(context.ignoreCircumstancePenalties,
   'Sure Strike ignores circumstance penalties'),...(context.modifierAdjustments??[])]);
 return {base,total:base+result.total,mapPenalty,trace:result.trace,adjustmentTrace:result.adjustmentTrace};
}
/** Feed the target's contextual typed defensive modifier into the existing AC stack. */
export function spellAttackAC(target:Combatant,origin:Combatant,state:Combatant[],tiles:Parameters<typeof getEffectiveAC>[3],spell:SpellRankSource,effectClock?:CompiledEffectClockContext,ranged=true,extra:readonly NumericModifier[]=[],offGuard=false){
 return getEffectiveAC(target,origin,state,tiles,{ranged,spell:true,...(offGuard?{activityOffGuard:true}:{}),effectClock,extraModifiers:[...classFeatSpellAttackDefense(target,spell.traits),...spellTraditionModifiers(target,origin,spell,'ac'),...extra]});
}
export function resolveSpellAttackRoll(caster:Combatant,target:Pick<Combatant,'level'>&Partial<Combatant>,spell:SpellRankSource,base:number,natural:number,ac:number,context:SpellAttackContext){
 const projected=projectSpellEphemeral(context.ephemeral,caster.id,target.id,'attack','attack');
 const compiled=projectSpellBeforeRoll(context.beforeRoll,caster.id,target.id,spell,'attack','attack');
 const penalty=target.id&&target.conditions&&target.feats?overextendingFeintPenalty(caster,target as Combatant):0;
 const result=resolveSpellAttackModifier(caster,base,{...context,extra:[...compiled,...projected.modifiers,...(context.extra??[]),{source:'Overextending Feint',type:'circumstance',value:penalty},...monsterHunterCandidates(caster,'Monster Hunter',target.id),...nextAttackModifiers(target,caster,undefined,context.rangeMode==='melee'),...oracleWhispersAttackModifiers(caster,target.id),...targetScopedRollModifiers(caster,'attack',target.id)]});
 const rollTotal=natural+result.total;
 const rawDegree=evaluateCheckDegree(natural,rollTotal,ac);
 const scoped=applyDegreeAdjustments(rawDegree,context.degreeAdjustments);
 const defended=classFeatOpposedAttackDegree(target,scoped.degree,spell.traits);
 const adjusted=applySpellIncapacitation(spell,caster.level,target.level,'attack',defended);
 return {...result,natural,rollTotal,dc:ac,rawDegree,preIncapacitationDegree:defended,...adjusted,scopedDegreeAdjustmentTrace:scoped.adjustmentTrace,ephemeralModifierIds:projected.appliedIds};
}

/** Roll ownership stays with the action transaction. These entry points select
 * the natural die before passing it to the same existing spell settlement.
 * Each target's save has its own selection and RNG; no actor state is changed. */
export function rollSpellSave(caster:Parameters<typeof resolveSpellSave>[0],target:Combatant,
 spell:SpellRankSource&SaveModifierSource,save:SaveKey,dc:number,roll:DieRoller,
 selection:D20Selection={},extra:readonly NumericModifier[]=[],adjustments:ScopedSpellCheckAdjustments={}){
 const d20=resolveD20(selection,roll);
 return {...resolveSpellSave(caster,target,spell,save,d20.natural,dc,extra,adjustments),d20};
}
export function rollSpellAttack(caster:Combatant,target:Parameters<typeof resolveSpellAttackRoll>[1],
 spell:SpellRankSource,base:number,ac:number,context:SpellAttackContext,roll:DieRoller,
 selection:D20Selection={}){
 const d20=resolveD20(selection,roll);
 return {...resolveSpellAttackRoll(caster,target,spell,base,d20.natural,ac,context),d20};
}
