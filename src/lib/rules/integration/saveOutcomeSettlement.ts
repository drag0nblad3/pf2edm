import type {DamageSacrifice} from './protectorsSacrifice';
import {shatterMirrors} from './vesselDefenses';
import {clearedByArea} from './attachedYoung';
import {mayCastReactionSpell,type ReactionSpellOffer} from './reactionSpells';
import type {ReactionResistance} from './combatDamageInput';
import {mayRedirectDamage} from './protectorsSacrifice';
import {mayChooseSurvival} from '../effects/survivalReaction';
import {bindControlSaveRetry} from './reviewedSaveRetry';
import {prepareAutomaticShieldBlock,type AutomaticShieldGeometry} from './automaticShieldBlock';
import type {CombatDamageInput} from './combatDamageInput';
import {settleContainmentDamageRupture,type ContainmentGeometry} from './internalContainment';
import {reduceFixedConditionDurations} from '../effects/fixedConditionDuration';
import {ancestryConditionDurationReductions} from '../../ancestryConditionDurations';
import {avoidsSaveDamage,scaleDamageRoll} from '../resolution/damage';
import {sereneSpellDamageFormula} from './sereneMutagenRules';
import {spendNextSave} from './monsterHunter';
import {applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {applySpellSaveImmunity} from './spellImmunity';
import {consumeOwnedCompiledSpell,VEIL_OF_CONFIDENCE_SOURCE} from '../effects/compiledEffects';
import type {StrikeGeometry} from './atomicStrike';
import type {createDamageWindows} from './nativeDamageWindows';
import {applyAquaticAirLoss} from './aquaticBreath';
import {submergedWaterFootprint} from '../combat/waterMovement';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {Combatant,DamagePacket,PersistentDamageComponent,ConditionInstance,SpellEntry,DegreeOfSuccess} from '../../../types/pf2e';
import {planDamageTriggeredRetaliation} from './ruggedTravel';
import type {GridTile} from '../../../types/pf2e';
import {applyCombatDamage,resolveCombatDamageMitigation,type RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority,assertRegenerationMutation,settleRegenerationConditionOutcome} from './nativeRegenerationAuthority';
import {settleSpellOutcomeConditions,partitionSpellOutcomeConditions,resolveSpellSaveOutcome} from './spellSaveOutcomes';
import {getConditionValue,unseenStateFor} from '../combat/conditionState';
import {settleEmotionalPushResponses} from './feintAttackEffects';
import type {DieRoller} from '../resolution/checks';

export interface SaveOutcomePayload {
 packets:DamagePacket[];
 conditions:ConditionInstance[];
 persistent:PersistentDamageComponent[];
 /** Add to the live effective condition value after damage settles. */
 conditionIncreases?:readonly {name:ConditionInstance['name'];amount:number}[];
}
export interface SaveOutcomeSettlementContext {
 originId:string;
 /** A published environmental source is not a combatant or attacker. */
 originKind?:'actor'|'environment';
 /** Stable transaction/application identity shared by all recipients. */
 applicationId?:string;
 /** Shared across one effect's recipients (summoner/eidolon damage once). */
 sharedPoolEffect?:string;
 targetId:string;
 turnOwnerId:string|undefined;
 /** Existing authoritative action clock, not inferred from the recipient. */
 nowSeconds?:number;
 fallbackDamageType:string;
 criticalDamage:boolean;
 /** Resolved degree of the originating save, never inferred from damage. */
 saveDegree?:DegreeOfSuccess;
 /** Actual critical failure on a damaging save. */
 criticalDamagingSave?:boolean;
 /** Receipt identity for breath loss when the outcome has no scoped condition application. */
 damagingSaveEventId?:string;
 /** Explicit source trait; preserve ordinary nonlethal knockout semantics. */
 nonlethal?:boolean;
 magical:boolean;
 /** The outcome comes from a spell (Arcane Cascade resistance). */
 spell?:boolean;
 /** Authoritative battlefield for inside-to-holder single-spell rupture. */
 containmentGeometry?:ContainmentGeometry;
 /** Only an authoritative single-target attack hit, never a save or splash. */
 automaticShieldAttack?:AutomaticShieldGeometry;
 /** Authoritative published spell ID (e.g. Harm / Heal) for spell-specific resistances. */
 spellSourceId?:string;
 damageSource?:DamageSourceContext;
 /** The effect fills an area: it isn't aimed at the recipient. */
 area?:boolean;
 /** The effect deals damage, though this recipient may take none. */
 dealsDamage?:boolean;
 /** The owning transaction may suspend immediately before actual damage. */
 protectDamage?:(state:readonly Combatant[],packets:DamagePacket[],roll:DieRoller,mitigatedAmount?:number,lethality?:import('../effects/survivalReaction').Lethality,spells?:ReactionSpellOffer)=>{reactionResistances?:readonly ReactionResistance[];state:Combatant[];packets:DamagePacket[];lifelinkOwnerId?:string;phaseFamiliarResistance?:number;magicShieldHardness?:number;orcFerocity?:true|string;sacrifice?:DamageSacrifice};
 /** Authoritative geometry for damage-triggered creature reactions. */
 tileMap?:Map<string,GridTile>;
 auraTileMap?:Map<string,GridTile>;
 regeneration?:RegenerationDamageAuthority;
}
/** Shared post-check, post-reaction settlement. Call within the existing
 * transaction working state, never as a second application after commit.
 * The owning action must validate its definition, legality, immunities,
 * targeting, dice and reaction windows before this transition. */
export function settleSaveOutcome(state:readonly Combatant[],outcome:SaveOutcomePayload,context:SaveOutcomeSettlementContext,roll:DieRoller){
 const environmental=context.originKind==='environment';
 if(new Set(state.map(c=>c.id)).size!==state.length||!context.originId||(!environmental&&!state.some(c=>c.id===context.originId))||!state.some(c=>c.id===context.targetId)||
   environmental&&(state.some(c=>c.id===context.originId)||!context.applicationId||outcome.persistent.length)||
   outcome.conditionIncreases?.some(c=>!Number.isSafeInteger(c.amount)||c.amount<1))throw Error('Invalid outcome actor identity or condition increase');
 const attackerId=environmental?undefined:context.originId;
 // The settlement owner supplies direct effect facts (not the caster's traits).
 const target=state.find(c=>c.id===context.targetId)!;
 const grantsForTarget=reduceFixedConditionDurations(bindControlSaveRetry(target,outcome.conditions,context.saveDegree,context.applicationId),context.damageSource?.directEffectTraits,ancestryConditionDurationReductions(target));
 const split=partitionSpellOutcomeConditions(grantsForTarget);
 const origin=context.applicationId?{sourceId:context.originId,applicationId:context.applicationId}:undefined;
 const beforeDamage=settleRegenerationConditionOutcome(state,context.targetId,context.turnOwnerId,context.regeneration,protectedByRegeneration=>settleSpellOutcomeConditions(state,context.targetId,split.before,origin,protectedByRegeneration,context.nowSeconds));
 state=beforeDamage;
 const initialTarget=state.find(c=>c.id===context.targetId)!;
 const damageSource=context.area?{...context.damageSource,areaDamage:true as const}:context.damageSource;
 const incoming=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
 // Actual IWR, including spell resistance and source context, determines
 // whether there is any magical damage to block. No dice or state changes.
 const castable=!!context.protectDamage&&incoming>0&&mayCastReactionSpell(state);
 const left=(now:readonly Combatant[],given:readonly ReactionResistance[])=>resolveCombatDamageMitigation(now,now.find(c=>c.id===context.targetId)!,{
   targetId:context.targetId,rawDamage:incoming,damageType:context.fallbackDamageType,
   extra:{auraTileMap:context.auraTileMap??context.tileMap,nowSeconds:context.nowSeconds,aquaticResistance:!!context.tileMap&&submergedWaterFootprint(initialTarget,context.tileMap),spell:context.spell,...(context.spellSourceId?{spellSourceId:context.spellSourceId}:{}),packets:outcome.packets,attackerId,magical:context.magical,damageSource,...(given.length?{reactionResistances:given}:{})}
 });
 const mitigated=context.protectDamage&&(castable||context.magical||initialTarget.lifelink||mayChooseSurvival(initialTarget)||mayRedirectDamage(state,context.targetId))?left(state,[]).total:undefined;
 const protection=context.protectDamage?.(state,outcome.packets,roll,mitigated,{critical:context.criticalDamage,nonlethal:context.nonlethal,death:context.damageSource?.directEffectTraits?.includes('death')===true},castable?{left,...(environmental?{}:{attackerId:context.originId}),ground:{tileMap:context.tileMap??context.auraTileMap,turnOwnerId:context.turnOwnerId,nowSeconds:context.nowSeconds}}:undefined);
 if(protection){assertRegenerationMutation(state,protection.state,undefined,context.regeneration);state=protection.state;}
 const packets=protection?.packets??outcome.packets;
 const amount=packets.reduce((sum,p)=>sum+p.amount,0);
 const boneArmor=planDamageTriggeredRetaliation(state,context.targetId,packets,context.tileMap??context.containmentGeometry?.tileMap);
 const input:CombatDamageInput={
   targetId:context.targetId,rawDamage:amount,damageType:context.fallbackDamageType,isCrit:context.criticalDamage,
   extra:{auraTileMap:context.auraTileMap??context.tileMap,nowSeconds:context.nowSeconds,...(context.sharedPoolEffect?{sharedPoolEffect:context.sharedPoolEffect}:{}),aquaticResistance:!!context.tileMap&&submergedWaterFootprint(state.find(c=>c.id===context.targetId)!,context.tileMap),nonlethal:context.nonlethal,lifelinkOwnerId:protection?.lifelinkOwnerId,...(protection?.reactionResistances?{reactionResistances:protection.reactionResistances}:{}),phaseFamiliarResistance:protection?.phaseFamiliarResistance,magicShieldHardness:protection?.magicShieldHardness,...(protection?.orcFerocity?{orcFerocity:protection.orcFerocity}:{}),...(protection?.sacrifice?{sacrifice:protection.sacrifice}:{}),spell:context.spell,...(context.spellSourceId?{spellSourceId:context.spellSourceId}:{}),packets,persistent:outcome.persistent,persistentOrigin:environmental?undefined:origin,attackerId,magical:context.magical,damageSource,boneArmor}
 };
 const interception=context.automaticShieldAttack&&!environmental?prepareAutomaticShieldBlock(state,input,context.automaticShieldAttack,true):{state:[...state],input,applied:false};
 const result=amount||outcome.persistent.length?applyCombatDamage(interception.state,interception.input,context.turnOwnerId,roll,directRegenerationDamageAuthority(context.regeneration,context.targetId,!!boneArmor)):{state:[...state],damage:0,hpDamage:0};
 const recipient=result.state.find(a=>a.id===context.targetId)!;
 const totals=new Map<ConditionInstance['name'],number>();
 for(const increase of outcome.conditionIncreases??[])totals.set(increase.name,(totals.get(increase.name)??getConditionValue(recipient,increase.name))+increase.amount);
 const grants=[...split.after,...[...totals].map(([name,value])=>({name,value}))];
 const final=settleRegenerationConditionOutcome(result.state,context.targetId,context.turnOwnerId,context.regeneration,protectedByRegeneration=>settleSpellOutcomeConditions(result.state,context.targetId,grants,origin,protectedByRegeneration,context.nowSeconds));
 const breathEventId=context.damagingSaveEventId??context.applicationId;
 const afterBreath=context.criticalDamagingSave===true&&incoming>0&&breathEventId&&context.tileMap?final.map(a=>a.id===context.targetId?applyAquaticAirLoss(a,context.tileMap,breathEventId+':save:'+a.id,'critical-damaging-save'):a):final;
 const afterRupture=context.spell&&!environmental&&!protection?.lifelinkOwnerId?settleContainmentDamageRupture(beforeDamage,afterBreath,context.originId,context.targetId,result,context.containmentGeometry):afterBreath;
 const cleared=context.area&&incoming>0?clearedByArea(afterRupture,context.targetId,result.damage):afterRupture;
 return {...result,state:context.area&&context.dealsDamage?shatterMirrors(cleared,context.targetId):cleared,damageRecipientId:protection?.lifelinkOwnerId??context.targetId};
}

/** Single spell outcome owner for player and creature casts. Source binding,
 * payment and check receipts stay with the enclosing ActionResolver. */
export function settleSpellSaveOutcome(state:readonly Combatant[],spell:SpellEntry,casterId:string,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:StrikeGeometry,roll:DieRoller,spellDC:number,applicationId:string,windows?:ReturnType<typeof createDamageWindows>,deferImmediateDamage=false){
 const caster=state.find(c=>c.id===casterId)!;
 const rawOutcome=resolveSpellSaveOutcome(spell,degree,base,{casterId,casterLevel:caster.level,targetId,spellDC});
 const outcome={...rawOutcome,persistent:applyBurnItPersistentFire(caster,rawOutcome.persistent.map(p=>({...p,formula:sereneSpellDamageFormula(caster.conditions,p.formula)})))};
 // One roll of several types is halved as one number.
 const multiplier=spell.saveOutcomes?.[degree]?.damageMultiplier;
 if(base.length>1&&multiplier!==undefined)outcome.packets=scaleDamageRoll(base.map((p,i)=>({...p,source:String(i)})),multiplier,'whole-roll').components.map(({source:_source,...p})=>p).filter(p=>p.amount>0);
 if(avoidsSaveDamage(state.find(c=>c.id===targetId),spell.saveType,degree))outcome.packets=[];
 const consumed=state.map(c=>c.id===targetId?spendNextSave(c,casterId):c);
 const nonlethal=spell.traits?.some(t=>t.trim().toLowerCase()==='nonlethal')===true;
 const result=settleSaveOutcome(consumed,deferImmediateDamage?{...outcome,packets:[]}:outcome,{nonlethal,spell:true,...(spell.publishedSpellSourceId?{spellSourceId:spell.publishedSpellSourceId}:{}),originId:casterId,applicationId,targetId,area:!!spell.areaRadiusFt||String(spell.targetType).startsWith('aoe')||spell.targetType==='emanation',dealsDamage:base.length>0,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,fallbackDamageType:spell.damageType??'force',saveDegree:degree,criticalDamage:degree==='criticalFailure',criticalDamagingSave:degree==='criticalFailure',magical:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:spell.traits??[]},tileMap:g.tileMap,containmentGeometry:g,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die,mitigated)=>windows.protect(s,targetId,true,packets,spell.name,die,mitigated)}:{})},roll);
 const after=result.state.map(c=>{
  if(c.id!==targetId)return c;
  const immune=applySpellSaveImmunity(c,spell,degree,casterId,g.encounter.id,{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',nowSeconds:g.nowSeconds});
  // The native fear outcome grants its reduced Frightened first. Only the
  // actual final critical failure then ends Veil of Confidence.
  return degree==='criticalFailure'&&spell.traits?.some(t=>t.toLowerCase()==='fear')?consumeOwnedCompiledSpell(immune,VEIL_OF_CONFIDENCE_SOURCE):immune;
 });
 const died=windows&&g.defensiveWindows&&result.hpDamage>0&&!nonlethal?windows.afterDeath(state,after,targetId,g):after;
 const final=windows&&g.defensiveWindows?settleEmotionalPushResponses(died,targetId,degree,spell.traits,g.turnOwnerId,
  (reactorId,actionId,id)=>windows.offerReaction(reactorId,actionId,id,'check.degree',{window:'emotional-push',degree}),unseenStateFor):died;
 return {...result,outcome,state:final};
}
