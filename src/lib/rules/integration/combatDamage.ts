import {tenaciousEndurance} from './beastmasterFeats';
import {shieldBlocks} from './emblazonArmament';
import {markBloodshed} from './implementAdept';
import {shatterCreatedArmor} from '../effects/createdArmor';
import {closeVessels} from './emptyVessel';
import {markCritted,markFallenAllies,markFells,markHurt,markMindHurt} from './conditionResponses';
import {noteDealtDamage,noteWitnessedHarm} from '../combat/dealtDamage';
import {invokeVengeanceOaths} from '../combat/championOaths';
import {isDismissing} from '../combat/eidolonTether';
import {markSplit} from './creatureSplit';
import {answerWeakness} from './weaknessAnswer';
import {doused} from './waterAversion';
import {rollFormula} from '../../pf2eRules';
import {wakeFromAffliction} from './afflictionSleep';
import {coatingWard,endCoatingWard,remembersFire,recentFireMarker,startCoatingFastHealing} from '../effects/compiledCoatings';
import {timberInterception,settleTimberInterception} from './timberSentinelStock';
import {igniteGround} from './ignitingGround';
import {triggerPyrophobia} from './monsterPyrophobia';
import {lifelinkOwner} from './damageReactionEligibility';
import {reconcileTrance} from './spiritTrance';
import {isPrototypeConstruct} from './constructCompanion';
import {settleConstructZeroHp} from './constructVitality';
import {recordEncounterDamageSource,recordAttackRetaliation,consumeAttackRetaliation} from './monsterDamageHistory';
import {resolveCombatDamageMitigation,resolveTransferredDamageAmount} from './combatDamageMitigation';
import {constructArmorBreaks} from './publishedDamagePassives';
import {projectCombatConditionGrants} from './combatConditionGrants';
export {resolveCombatDamageMitigation} from './combatDamageMitigation';
import {compiledRegenerationGrants,compiledRegenerationPreventsDeath,suppressCompiledRegeneration} from './compiledRegeneration';
import {regenerationPreventsDeath,suppressRegenerationFromDamage,regenerationActorState,type RegenerationActorState,type RegenerationGrant,type RegenerationSuppression} from './regeneration';
import type {DurationClockContext} from '../effects/durations';
import {fallRequiresProne} from '../effects/movement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {persistentDamageType,settlePersistentRecovery} from './persistentDamage';
import {wornPersistentResistance} from './wornResistanceEquipment';
import {oracleCurseDefenses} from '../../oracleClass';
import {actorDraconicResistance} from '../../versatileHeritageChoices';
import {grantCombatTemporaryHp,settleCombatTemporaryHp,reconcileCombatTemporaryHp,reconcileFullHealthTemporaryHp} from './combatTemporaryHp';
import {isMassiveDamage} from '../effects/vitality';
import {resolveConfusionRecovery} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import { strikeExploit } from './thaumaturge';
import {releaseDefeatedMonsterHolds} from './monsterGrab';
import {triggerPainFrenzy} from './krooth';
import {applyRageFatigue} from '../../playerRules';
import {recordCompanionSupport,companionFear} from '../combat/mountSupport';
import {brutalBeatingAvailable,recordUnbalancingBlow} from '../../playerRules';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {temporaryPsychicDefenses} from './psychicDefenses';
import {expireRestoreMind} from './psychicActions';
import {reconcilePsychicUnconscious} from './psychicPsyche';
import {hasReviewedOrcFerocity} from '../imports/monsterSaveModifiers';
import {nemesisBlocks} from './oldNemesis';
import {settleBoundCreatures} from './calledCreatures';
import {boneArmorPlanCurrent} from './ruggedTravel';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {paySurvivalReaction,spendSurvivalTalisman,survivalChoices} from '../effects/survivalReaction';
import {pyrophilicRecoveryAmount} from '../../ancestryCombatPassives';
import {damageKnockoutConditions,nonlethalKnockoutConditions,vitalityWoundedConditions,dyingAfterDamage,sharedHpPartner,sharedEffectiveMaxHp,sharedCurrentHp,shiftKnockedOutInitiative} from './dyingState';
import type { Combatant, DamagePacket, ConditionInstance } from '../../../types/pf2e';
import { removeCondition, getConditionValue, hasCondition } from '../../combatEngine';
import { canonicalDamageType, physicalDamage } from '../../damagePackets';
import { mergeBound, updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { extendMartialPerformance } from './bardComposition';
import { endJuryRig } from './mutagenWeapons';
import { recordMountainRetaliation } from '../imports/strikeFeatModifiers';
import { absorbTemporaryHP, resolveShieldBlock } from '../resolution/damage';
import { type DieRoller } from '../resolution/checks';

const FORCE_BARRAGE='spells:gKKqvLohtrSJj3BM';
import {settleDamageTriggeredHealing} from './damageTriggeredHealing';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import type {CombatDamageInput,ReactionResistance} from './combatDamageInput';
import {wearsAway} from '../../compendium/compiledSpells';
import {shortenCompiledEffect} from '../effects/compiledEffects';
export type {CombatDamageInput} from './combatDamageInput';
/** Supplied by the trusted action owner, never by a user damage request. */
export interface RegenerationDamageAuthority {
 grants:readonly RegenerationGrant[];
 encounterId:string;
 recipientTurnIndices:ReadonlyMap<string,number>;
 clock?:DurationClockContext;
}
export interface DamageTransition {
 /** A warding salve answered this damage and is used up. */
 wardSpent?:true;
 regenerationSuppressions?:readonly RegenerationSuppression[];
 state:Combatant[]; damage:number; hpDamage:number; target?:Combatant;
 /** Types proven to have reached the original recipient after IWR, blocking and transfers. */
 settledDamageTypes?:readonly string[];
 mitigation?:ReturnType<typeof resolveCombatDamageMitigation>;
 initiativeShift?:{ownerIndex:number;actorId:string;actorName:string;detail:string};
 persistentRecovery?:ReturnType<typeof settlePersistentRecovery>['checks'];
 boneArmor?:{actorId:string;hits:{targetId:string;degree:string;amount:number;hpLost:number}[]};
}
/** A lower bound, not an arbitrary allocation of mixed-packet prevention.
 * A damage-type trigger is safe only if that type remains positive under
 * every legal allocation of eligible prevention. Temporary HP is not
 * prevention of taking damage. No attribution of an untyped reaction bonus. */
export function definiteSettledDamageTypes(packets:readonly DamagePacket[],physicalPrevention:number,anyPrevention:number):string[]{
 if(![physicalPrevention,anyPrevention].every(n=>Number.isSafeInteger(n)&&n>=0)||packets.some(p=>!Number.isSafeInteger(p.amount)||p.amount<0||typeof p.type!=='string'||!p.type.trim()))return [];
 const amounts=new Map<string,number>();
 for(const p of packets){
  const type=canonicalDamageType(p.type);
  amounts.set(type,(amounts.get(type)??0)+p.amount);
 }
 return [...amounts].filter(([type,amount])=>Number.isSafeInteger(amount)&&amount>anyPrevention+(physicalDamage(type)?physicalPrevention:0)).map(([type])=>type);
}
/** A reaction's resistance to a whole effect also meets the persistent damage it leaves. */
function lingeringResistance(given:readonly ReactionResistance[]|undefined,type:string):{persistentResistance?:number}{
 const value=Math.max(0,...(given??[]).filter(r=>!r.initialOnly&&(r.type==='all'||canonicalDamageType(r.type)===canonicalDamageType(type))).map(r=>r.value));
 return value?{persistentResistance:value}:{};
}
/** Post-reaction damage: caller supplies turn owner and dice; retain packet IWR and linked HP. */
export function applyCombatDamage(prev:Combatant[],input:CombatDamageInput,turnOwnerId:string|undefined,roll:DieRoller,regeneration?:RegenerationDamageAuthority,unmitigatedTransfer=false):DamageTransition{
 const opened=!input.extra?.persistentRecovery?.length&&(input.extra?.packets?.some(p=>p.type==='mental')??input.damageType==='mental');
 const hurt=settleDamage(prev,input,turnOwnerId,roll,regeneration,undefined,unmitigatedTransfer),first=opened?{...hurt,state:closeVessels(hurt.state,input.targetId) as Combatant[]}:hurt,water=doused(first.state.find(c=>c.id===input.targetId),input.extra?.damageSource?.directEffectTraits,input.rawDamage,roll);
 const more=water&&settleDamage(first.state,{targetId:input.targetId,rawDamage:water.amount,damageType:water.type,extra:{...(input.extra?.nowSeconds!==undefined?{nowSeconds:input.extra.nowSeconds}:{})}},turnOwnerId,roll,regeneration);
 const settled=more?{...first,state:more.state,target:more.target,damage:first.damage+more.damage,hpDamage:first.hpDamage+more.hpDamage}:first,blocked=nemesisBlocks(prev,settled.state,input.targetId,roll);
 if(!blocked){const struck=input.isCrit&&input.extra?.strike&&settled.damage>0?<S extends readonly Combatant[]>(s:S)=>markCritted(s,input.targetId,input.extra?.attackerId):<S extends readonly Combatant[]>(s:S)=>s;
  const wounded=markHurt([...struck(markMindHurt(markFells(prev,markFallenAllies(prev,settleBoundCreatures(prev,settled.state,input.targetId)),input.extra?.attackerId),input.targetId,input.extra?.attackerId,mentalDealt(input,settled)))],input.targetId,input.extra?.attackerId,settled.damage),bleeding=!!input.extra?.persistentRecovery?.some(c=>(c.damageType??'bleed')==='bleed');
  const state=settled.damage>0&&(bleeding||input.isCrit)?markBloodshed(wounded,input.targetId,{critical:input.isCrit===true,attackerId:input.extra?.attackerId,types:input.extra?.packets?.filter(p=>p.amount>0).map(p=>p.type)??[input.damageType],bleeding},turnOwnerId):wounded;return state.every((c,i)=>c===settled.state[i])&&state.length===settled.state.length?settled:{...settled,state};}
 return blocked.saved?{state:blocked.state,damage:0,hpDamage:0,target:blocked.state.find(c=>c.id===input.targetId)}:{...settled,state:blocked.state};
}
/** Orc Ferocity also gives temporary Hit Points equal to its owner's level. */
const UNDYING_FEROCITY='feats:zZOycr00XDVTKuXa';
/** How much of this damage was mental, after resistances. */
const mentalDealt=(input:CombatDamageInput,{damage,mitigation}:DamageTransition):number=>damage<=0?0:Math.min(damage,
 mitigation?.mitigatedPackets?.length?mitigation.mitigatedPackets.filter(p=>canonicalDamageType(p.type)==='mental').reduce((n,p)=>n+Math.max(0,p.amount),0):canonicalDamageType(input.damageType)==='mental'?damage:0);
/** Spells that lose time as their target is struck. A hit counts even when none of its damage gets through. */
function wearAway(c:Combatant,{rawDamage,damageType,extra}:CombatDamageInput,{damage,mitigation}:DamageTransition):Combatant{
 const attacked=!extra?.alchemicalSplash&&(extra?.strike===true||!!extra?.damageSource?.directEffectTraits?.includes('attack')),struck=(extra?.packets??[{amount:rawDamage,type:damageType}]).filter(p=>p.amount>0).map(p=>canonicalDamageType(p.type)),taken=damage>0?(mitigation?.mitigatedPackets??[]).filter(p=>p.amount>0).map(p=>canonicalDamageType(p.type)):[];
 let state=c.compiledEffects;
 for(const g of state?.groups??[]){
  const wears=wearsAway(g.sourceId);if(!wears)continue;
  const by=wears.on==='hit'?attacked?struck.filter(t=>wears.damageTypes.includes(t)):[]:taken.filter(t=>state!.damageDefenses?.some(d=>d.groupId===g.id&&d.member.defense!=='immunity'&&d.member.damageType===t));
  if(by.length)state=shortenCompiledEffect(state!,g.id,wears.seconds);
 }
 return state===c.compiledEffects?c:{...c,compiledEffects:state!.groups.length?state:undefined};
}
/** Every damaged creature, transfers included, starts an oil that was waiting. */
function settleDamage(...args:Parameters<typeof settleDamagePacket>):DamageTransition{
 const settled=answerWeakness(args[0],args[1],markSplit(args[0],args[1],settleDamagePacket(...args))),id=args[1].targetId;
 const spent=settled.wardSpent,struck=settled.state.find(c=>c.id===id),worn=struck&&wearAway(struck,args[1],settled);
 const result=spent||worn!==struck?{...settled,state:settled.state.map(c=>c!==struck?c:spent?{...worn!,conditions:endCoatingWard(worn!.conditions)}:worn!)}:settled;
 if(!(result.damage>0))return result;
 const shattered=args[1].isCrit&&args[1].extra?.criticalAttack===true;
 return {...result,state:result.state.map(c=>c.id===id&&!c.defeated?startCoatingFastHealing(shattered?shatterCreatedArmor(c):c,args[2]):c)};
}
// A transferred amount already includes the original recipient's defenses.
function settleDamagePacket(prev:Combatant[],input:CombatDamageInput,turnOwnerId:string|undefined,roll:DieRoller,regeneration?:RegenerationDamageAuthority,transferred?:ReturnType<typeof resolveCombatDamageMitigation>,unmitigatedTransfer=false):DamageTransition{
 const {targetId,rawDamage,damageType,isCrit=false,extra}=input;
 const origin=extra?.persistentOrigin;
 if(origin&&(!origin.sourceId||!origin.applicationId||origin.sourceId!==extra?.attackerId||!prev.some(a=>a.id===origin.sourceId)))throw Error('Invalid persistent damage origin');
 const target=prev.find(c=>c.id===targetId);
 if(!target||target.mergedFamiliar)return {state:prev,damage:0,hpDamage:0};
  // Shared HP partner
  const peer=sharedHpPartner(prev,target);
  const sharedPartnerId=peer&&!peer.defeated?peer.id:undefined;

  if((target.regenerationState||peer?.regenerationState)&&!regeneration)throw Error('Missing regeneration transaction authority');
  const grants=regeneration?.grants.filter(g=>g.recipientId===targetId)??[];
  const hasRegeneration=grants.some(g=>g.activation!=='inactive');
  if(regeneration&&peer&&!peer.defeated&&(hasRegeneration||regeneration.grants.some(g=>g.recipientId===peer.id&&g.activation!=='inactive')))throw Error('Linked regeneration damage requires reviewed shared-pool authority');
  const source=extra?.attackerId?prev.find(c=>c.id===extra.attackerId):undefined;
 // Nonlethal is explicit, not inferred.
 const nonlethal=extra?.nonlethal===true;
 if(!transferred&&nonlethal&&target.immunities?.some(i=>i.toLowerCase()==='nonlethal'||i.toLowerCase()==='nonlethal-attacks'))return {state:prev,damage:0,hpDamage:0,target};
  if(unmitigatedTransfer&&(extra||regeneration||!Number.isSafeInteger(rawDamage)||rawDamage<1||damageType!=='untyped'||isCrit))throw Error('Invalid unmitigated transfer');
  const result=transferred??(unmitigatedTransfer?resolveTransferredDamageAmount(rawDamage):resolveCombatDamageMitigation(prev,target,input));
  const tree=!transferred&&!unmitigatedTransfer?timberInterception(prev,target,input):undefined;
  if(tree)prev=settleTimberInterception(prev,tree);
  // Trusted Strike Shield Block: IWR once, then eligible Hardness.
  const physical=result.mitigatedPackets.filter(p=>shieldBlocks(target,p.type)).reduce((n,p)=>n+p.amount,0);
  const magicHardness=extra?.magicShieldHardness;
  if(magicHardness!==undefined&&(!Number.isSafeInteger(magicHardness)||magicHardness<=0||extra?.blockHardness!==undefined||!(extra?.spell||extra?.magical||extra?.damageSource?.magical)))throw Error('Invalid magical Shield Block settlement');
  const blockable=magicHardness!==undefined?result.total:physical;
  const hardness=magicHardness??extra?.blockHardness;
  const blocked=hardness!==undefined&&blockable>0?resolveShieldBlock({blockableDamage:blockable,otherDamage:result.total-blockable,hardness}):undefined;
  // A warding salve prevents part of the first physical attack or Force Barrage.
  const ward=!transferred&&!unmitigatedTransfer&&((extra?.strike||extra?.physicalAttack)&&result.mitigatedPackets.some(p=>physicalDamage(p.type)&&p.amount>0)||extra?.spellSourceId===FORCE_BARRAGE)?coatingWard(target.conditions):undefined;
  const beforeTransfer=Math.max(0,(blocked?.creatureDamage??result.total)-(ward?.prevents??0));
  // Never more than what is left once this creature's own defences are settled.
  const sacrifice=extra?.sacrifice&&beforeTransfer>0?{...extra.sacrifice,amount:Math.min(extra.sacrifice.amount,beforeTransfer)}:undefined;
  if(sacrifice&&(!Number.isSafeInteger(sacrifice.amount)||sacrifice.amount<1||sacrifice.casterId===targetId||!prev.some(c=>c.id===sacrifice.casterId&&c.side===target.side&&!c.defeated&&c.currentHp>0)||hasRegeneration||unmitigatedTransfer))throw Error('Invalid damage transfer');
  const settledDamage=beforeTransfer-(sacrifice?.amount??0);
  // Destructive Vengeance increases this hit, not a separate hit; Reactive Dismissal lessens it.
  const increase=extra?.reactionDamageIncrease;
  const dmg=settledDamage>0&&Number.isSafeInteger(increase)?Math.max(0,settledDamage+increase!):settledDamage;
  let regenerationState:RegenerationActorState|undefined=target.regenerationState;
  let regenerationSuppressions=regenerationState?.suppressions;
  let protectedByRegeneration=false;
  let dynamicRecipient=target;
  const dynamicGrants=compiledRegenerationGrants(target);
  if((dynamicGrants.length||regeneration&&(grants.length||regenerationState))&&!target.defeated){
    if(target.isSummoned||target.companionKind||dynamicGrants.length&&sharedPartnerId)throw Error('Companion regeneration requires reviewed lifecycle authority');
    if(dmg!==settledDamage)throw Error('Unattributed reaction damage with regeneration');
    const packets=result.mitigatedPackets;
    const eligible=(p:DamagePacket)=>magicHardness!==undefined||shieldBlocks(target,p.type);
    const eligiblePackets=packets.filter(p=>eligible(p)&&p.amount>0);
    if(blocked&&blocked.prevented>0&&blocked.prevented<blockable&&eligiblePackets.length>1)throw Error('Ambiguous post-block regeneration damage types');
    const actual=blocked?packets.map(p=>eligible(p)?{...p,amount:blocked.prevented===blockable?0:Math.max(0,p.amount-blocked.prevented)}:p):packets;
    if(dynamicGrants.length){
      dynamicRecipient=suppressCompiledRegeneration(target,actual,turnOwnerId);
      protectedByRegeneration=compiledRegenerationPreventsDeath(dynamicRecipient);
    }
    if(regeneration&&(grants.length||regenerationState)){
      const turn=regeneration.recipientTurnIndices.get(targetId);
      if(turn===undefined)throw Error('Missing regeneration recipient clock');
      regenerationState=regenerationActorState(target,grants,regeneration.encounterId,turn);
      regenerationSuppressions=suppressRegenerationFromDamage(grants,regenerationState.suppressions,targetId,actual,turn,regeneration.clock);
      regenerationState={...regenerationState,suppressions:regenerationSuppressions};
      protectedByRegeneration=protectedByRegeneration||regenerationPreventsDeath(grants,regenerationSuppressions,targetId,regeneration.clock);
    }
  }
  const psychicDefenses=temporaryPsychicDefenses(target.conditions,target);
  // Temporary sources are not evidence of an inherent monster statistic.
  const triggeredWeaknesses = result.weaknesses.filter(w=>!psychicDefenses.weaknesses.some(d=>d.type===w.type&&d.value>=w.value));
  const triggeredResistances = result.resistances.filter(r=>!psychicDefenses.resistances.some(d=>d.type===r.type&&d.value>=r.value));
  const triggeredImmunities = result.immunities;

  // Keep the hit and its riders on the familiar. Only HP loss moves to the master.
  const link=extra?.lifelinkOwnerId?lifelinkOwner(prev,targetId,dmg,true):undefined;
  if(extra?.lifelinkOwnerId&&(!link||link.id!==extra.lifelinkOwnerId||link.reactionAvailable||blocked||transferred))
    throw Error('Invalid Lifelink transfer');
  // Summoner rule: an effect that damages both partners applies only once, using the greater amount.
  const poolKey=sharedPartnerId&&extra?.sharedPoolEffect;
  const poolPrior=poolKey&&target.sharedPoolDamage?.effect===poolKey?target.sharedPoolDamage.amount:0;
  const poolMark=poolKey?{effect:poolKey,amount:Math.max(poolPrior,dmg)}:undefined;
  const pooled=Math.max(0,dmg-poolPrior);
  const absorbed=absorbTemporaryHP(link?0:pooled,sharedCurrentHp(target,peer),target.tempHp);
  let remDmg=absorbed.hpDamage;
  const newTemp=absorbed.temporaryHP;
  const wouldDrop=absorbed.hp;
  const enormous=!link&&isMassiveDamage(pooled,sharedEffectiveMaxHp(target,peer));
  // An effect with the death trait slays outright whom it takes to 0 Hit Points, as massive damage does.
  const massive=enormous||!link&&!sharedPartnerId&&!protectedByRegeneration&&!isPrototypeConstruct(target)&&remDmg>0&&wouldDrop===0&&extra?.damageSource?.directEffectTraits?.includes('death')===true;
  if(enormous&&protectedByRegeneration)throw Error('Massive damage with active regeneration requires reviewed death policy');
  const ferocity=!massive&&target.side==='enemy'&&wouldDrop===0&&target.currentHp>0&&(target.hasFerocity||hasReviewedOrcFerocity(target))&&combatReactionEligible(target)&&getConditionValue(target,'Wounded')<3;
  const survivalChoice=massive?undefined:extra?.orcFerocity,pcFerocity=survivalChoice===true;
  if(survivalChoice!==undefined&&!survivalChoices(target,dmg,isCrit,nonlethal).includes(survivalChoice))throw Error('Orc Ferocity no longer eligible');
  // A talisman keeps its wearer up with fresh healing, and no Wounded.
  const talisman=typeof survivalChoice==='string'?spendSurvivalTalisman(target,dmg,isCrit,nonlethal):undefined;
  const anyFerocity=ferocity||pcFerocity||!massive&&wouldDrop===0&&tenaciousEndurance(prev,target);
  const newHp=massive?0:talisman?Math.min(sharedEffectiveMaxHp(target,peer),rollFormula(talisman.healing,roll).total):anyFerocity?1:wouldDrop;

  // Both lethal and nonlethal first knockouts change initiative.
  let newlyKnockedOutPcId: string | null = null;

  let updatedList = prev.map((c) => {
    if (c.id !== targetId && c.id !== sharedPartnerId) return c;
    if(c.id===targetId&&dynamicRecipient!==target)c={...c,compiledEffects:dynamicRecipient.compiledEffects};
    let nextConditions = c.id===targetId&&dmg>0?wakeFromAffliction(c.conditions.filter(grant=>!grant.magicalSleep)):[...c.conditions];
    const grant=(condition:ConditionInstance)=>{
      const projected=projectCombatConditionGrants(c,[condition],undefined,nextConditions,extra?.nowSeconds);
      c=projected.actor;nextConditions=projected.conditions;
    };
    if(anyFerocity&&c.id===targetId)nextConditions=vitalityWoundedConditions(nextConditions,getConditionValue(c,'Wounded')+1);
    if(talisman&&c.id===targetId)grant({name:'Enfeebled',value:talisman.enfeebled,sourceId:talisman.sourceId,applicationId:talisman.applicationId,durationRounds:turnOwnerId===c.id?2:1,expiresOnId:c.id,expiresAt:'end'});
    if(c.id===targetId&&source&&source.id!==targetId&&extra?.strike===true&&dmg>0&&
      (companionFear(prev,source.id,c)||isCrit&&extra.criticalAttack===true&&brutalBeatingAvailable(source))){
      const fear={name:'Frightened' as const,value:1};
      const emotionImmune=c.immunities?.some(i=>i.trim().toLowerCase()==='emotion');
      if(!emotionImmune&&!explicitEffectTraitImmunities(c,['mental','fear'],'limited').length)grant(fear);
    }
    if(c.id===targetId) for(const p of extra?.persistent ?? []) {
      // A condition that lasts as long as this damage needs to know which damage that is.
      const owned=origin??(p.whilePersistent&&source?{sourceId:source.id,applicationId:source.id+':persistent-'+p.type}:undefined);
      grant({name:'Persistent Damage',damageFormula:p.formula,damageType:p.type,...(p.persistentMultiplier!==undefined?{persistentMultiplier:p.persistentMultiplier}:{}),...(p.speedPenaltyFt!==undefined&&origin?{conditionSpeedPenaltyFt:p.speedPenaltyFt}:{}),...(p.recoveryInteract===true&&origin?{persistentRecoveryInteract:'pending' as const,interactRecovery:'self' as const}:{}),...(p.ignoresResistance?{ignoresResistance:true as const}:{}),...lingeringResistance(extra?.reactionResistances,p.type),...(p.expiresWithCondition?{expiresWithCondition:p.expiresWithCondition}:{}),...(p.counteractTarget?{counteractTarget:structuredClone(p.counteractTarget)}:{}),...owned});
      if(p.whilePersistent&&owned)grant({name:p.whilePersistent.name,value:p.whilePersistent.value,...owned,expiresWithCondition:{name:'Persistent Damage',damageType:p.type,...owned}});
    }
    if(c.id===targetId&&extra?.falling&&fallRequiresProne(dmg))grant({name:'Prone'});
    if(c.id===targetId&&dmg>0&&constructArmorBreaks(target,newHp,extra?.criticalAttack===true||extra?.criticalAttack===undefined&&isCrit&&(extra?.strike===true||extra?.physicalAttack===true)))nextConditions=[...nextConditions,{name:'Broken Construct Armor'}];
    if(c.id===targetId&&newHp>0&&remDmg>0){
      const fireAmount=result.mitigatedPackets.filter(p=>canonicalDamageType(p.type)==='fire').reduce((n,p)=>n+p.amount,0);
      if(fireAmount>0&&remembersFire(prev))nextConditions=[...nextConditions,recentFireMarker(c.id,Math.min(dmg,fireAmount))];
      const pyroHeal=pyrophilicRecoveryAmount(c,Math.min(remDmg,fireAmount));
      if(pyroHeal>0){
        const prevPyro=nextConditions.find(k=>k.name==='Pyrophilic Recovery')?.value??0;
        grant({name:'Pyrophilic Recovery',value:prevPyro+pyroHeal,durationRounds:1,expiresOnId:c.id,expiresAt:'start'});
      }
    }
    let defeated = c.defeated;
    let nextActions = c.actionsRemaining;
    let dyingDaily:Combatant['daily'];

    // Damage can snap a creature out of confusion (DC 11 flat check).
    if (dmg > 0 && c.id === targetId && newHp > 0) {
      const effects=projectCombatConditions({...c,conditions:nextConditions});
      const attackOrSpell=extra?.strike===true||extra?.spell===true||extra?.criticalAttack===true||extra?.physicalAttack===true;
      const recovery=resolveConfusionRecovery(effects,attackOrSpell);
      if(recovery.requiredDC!==null&&!resolveConfusionRecovery(effects,attackOrSpell,roll(20)).effects.some(e=>e.name==='confused'))nextConditions=removeCondition(nextConditions,'Confused');
    }

    if(isPrototypeConstruct(c)&&newHp===0&&(remDmg>0||c.currentHp>0||massive)){
      const broken=settleConstructZeroHp({...c,conditions:nextConditions},isCrit,massive);
      return {...settleCombatTemporaryHp(broken,c.id===targetId?newTemp:c.tempHp),...(c.id===targetId?{orcFerocityChoice:undefined}:{})};
    }
    if(massive){
      defeated=true;nextActions=0;
      nextConditions=removeCondition(removeCondition(removeCondition(nextConditions,'Dying'),'Unconscious'),'Raging');
    } else if (newHp === 0 && (remDmg > 0 || c.currentHp > 0)) {
      if(nonlethal&&!hasCondition(c,'Dying')&&!c.isSummoned&&c.companionKind!=='eidolon'&&c.companionKind!=='familiar'){
        nextConditions=nonlethalKnockoutConditions(nextConditions);
        nextActions=0;
        // Retain unconscious to distinguish nonlethal defeat.
        if(c.side==='enemy'&&!protectedByRegeneration)defeated=true;
      } else if (c.side === 'enemy' && !protectedByRegeneration || c.isSummoned || c.companionKind === 'familiar') {
        defeated = true;
      } else if (c.companionKind === 'eidolon') {
        // Eidolon unmanifests when shared HP hits 0
        defeated = true;
      } else {
        const dying=dyingAfterDamage(c,isCrit,c.id===targetId&&protectedByRegeneration);
        dyingDaily=dying.daily;
        nextConditions = damageKnockoutConditions(nextConditions,dying.value);
        nextActions = 0;
        if (dying.dead) {
          defeated = true;
        }
      }
    }

    if(c.id===targetId&&isDismissing(c))defeated=true;
    if(newHp===0){
      nextActions=0;
      if(!defeated&&c.side==='pc'&&!c.masterCombatantId&&c.currentHp>0)newlyKnockedOutPcId=c.id;
    }
    return {
      ...(pcFerocity&&c.id===targetId&&ownsPublishedFeat(c,UNDYING_FEROCITY,['Ancestry'])?grantCombatTemporaryHp(settleCombatTemporaryHp(c,newTemp),c.level,UNDYING_FEROCITY):settleCombatTemporaryHp(c,c.id===targetId?newTemp:c.tempHp)),
      ...(poolMark?{sharedPoolDamage:poolMark}:{}),
      ...(c.id===targetId&&regenerationState?{regenerationState}:{}),
      rageTempCooldown:newHp===0&&hasCondition(c,'Raging')?10:c.rageTempCooldown,
      rageSecondWind:newHp===0?false:c.rageSecondWind,
      kineticAuraActive:newHp===0?false:c.kineticAuraActive,
      championAuraSuppressed:c.hasChampionsReaction&&nextConditions.some(x=>x.name==='Unconscious')?true:c.championAuraSuppressed,
      currentHp: newHp,
      reactionAvailable: newHp===0||anyFerocity&&c.id===targetId?false:c.reactionAvailable,
      quickenedAction:massive||newHp===0?false:c.quickenedAction,
      ...(c.id===targetId?{orcFerocityChoice:undefined}:{}),
      ...(dyingDaily?{daily:dyingDaily}:{}),
      ...(talisman&&c.id===targetId?{consumables:talisman.consumables}:{}),
      ...(pcFerocity&&c.id===targetId?{daily:paySurvivalReaction(target,dmg,isCrit,nonlethal).daily}:{}),
      actionsRemaining: nextActions,
      conditions: newHp===0&&c.rageSecondWind&&hasCondition(c,'Raging')?applyRageFatigue(nextConditions):nextConditions,
      defeated,
    };
  });

  const shifted=newlyKnockedOutPcId?shiftKnockedOutInitiative(updatedList,newlyKnockedOutPcId,turnOwnerId):{state:updatedList};
  updatedList=shifted.state;
  let initiativeShift:DamageTransition['initiativeShift']='shift' in shifted?shifted.shift:undefined;
  // Surging Focus (L8 Cleric, feats:MRxQDZFNPpUKC0CL, 1/day): when an ally falls to 0 HP, regain 1 Focus Point.
  const fellToZero=updatedList.filter(after=>{
    const before=prev.find(b=>b.id===after.id);
    return !!before&&before.currentHp>0&&after.currentHp===0;
  });
  if(remDmg>0)updatedList=invokeVengeanceOaths(updatedList,target,source);
  if(dmg>0&&source&&source.id!==targetId){
    updatedList=updatedList.map(c=>c.id===source.id&&c.conditions.some(k=>k.name==='Frightened'&&k.preserveIfDamagedOrigin&&k.sourceId===targetId&&!k.preservedThisTurn)
      ?{...c,conditions:c.conditions.map(k=>k.name==='Frightened'&&k.preserveIfDamagedOrigin&&k.sourceId===targetId?{...k,preservedThisTurn:true as const}:k)}:c);
  }
  if(fellToZero.length){
    const SURGING_FOCUS_ID='feats:MRxQDZFNPpUKC0CL';
    updatedList=updatedList.map(c=>{
      if(c.defeated||c.currentHp<=0||hasCondition(c,'Unconscious')||hasCondition(c,'Blinded'))return c;
      if(!fellToZero.some(f=>f.id!==c.id&&f.side===c.side))return c;
      const max=c.focusPointsMax??0,cur=c.focusPointsCurrent??0;
      if(max<=0||cur>=max||c.daily?.actionReadyAt?.[SURGING_FOCUS_ID]!==undefined)return c;
      if(!ownsPublishedFeat(c,SURGING_FOCUS_ID,['Class']))return c;
      return {...c,focusPointsCurrent:Math.min(max,cur+1),daily:{...c.daily,actionReadyAt:{...c.daily?.actionReadyAt,[SURGING_FOCUS_ID]:Number.MAX_SAFE_INTEGER}}};
    });
  }

  // Record observed damage, HP bounds and triggered IWR.
  if (target.side === 'enemy') {
    const becameDefeated = updatedList.find(c=>c.id===targetId)?.defeated===true;
    updatedList = updateCombatantsWithEnemyIntel(
      updatedList,
      target.id,
      (intel) => {
        const knownWeaknesses = [...intel.knownWeaknesses];
        for (const w of triggeredWeaknesses) {
          const idx = knownWeaknesses.findIndex((kw) => kw.type.toLowerCase() === w.type.toLowerCase());
          if (idx >= 0) knownWeaknesses[idx] = { type: w.type, value: w.value, exact: true };
          else knownWeaknesses.push({ type: w.type, value: w.value, exact: true });
        }
        const knownResistances = [...intel.knownResistances];
        for (const r of triggeredResistances) {
          const idx = knownResistances.findIndex((kr) => kr.type.toLowerCase() === r.type.toLowerCase());
          // A contextual reduction is observed mitigation, not proof of the nominal resistance.
          const exact=!('conditionalSource' in result);
          if (idx >= 0) {
            if(exact||!knownResistances[idx].exact)knownResistances[idx]={type:r.type,value:exact?r.value:Math.max(r.value,knownResistances[idx].value??0),exact};
          } else knownResistances.push({type:r.type,value:r.value,exact});
        }
        const knownImmunities = Array.from(new Set([...intel.knownImmunities, ...triggeredImmunities]));
        return {
          ...intel,
          knownWeaknesses,
          knownResistances,
          knownImmunities,
        };
      },
      (intel) => {
        const nextDamageTaken = intel.damageTaken + remDmg;
        const nextMaxHp = becameDefeated
          ? mergeBound(intel.maxHp, { max: Math.max(1, nextDamageTaken) })
          : nextDamageTaken > 0
          ? mergeBound(intel.maxHp, { min: nextDamageTaken + 1 })
          : intel.maxHp;
        return {
          ...intel,
          damageTaken: nextDamageTaken,
          maxHp: nextMaxHp,
        };
      }
    );
  }


 // Require explicit critical attack and damage surviving mitigation (including temp HP).
 if(source&&isCrit&&extra?.criticalAttack===true&&dmg>0){
   updatedList=updatedList.map(c=>c.id===targetId?recordMountainRetaliation(c,source,dmg,true):c);
 }
 if(isCrit&&extra?.criticalAttack===true&&dmg>0)updatedList=updatedList.map(c=>c.id===targetId?triggerPainFrenzy(c,turnOwnerId):c);
 // Source-relative triggers consume settled types, not rolled packets.
 // Transferred damage does not establish a typed hit on the original recipient.
 const settledDamageTypes=settledDamage>0&&!link&&!transferred&&!unmitigatedTransfer
  ?definiteSettledDamageTypes(result.mitigatedPackets,magicHardness===undefined?(blocked?.prevented??0):0,(magicHardness!==undefined?(blocked?.prevented??0):0)+(sacrifice?.amount??0)):[];
 if(settledDamageTypes.includes('fire'))updatedList=igniteGround(updatedList.map(c=>c.id===targetId?triggerPyrophobia(c,extra?.nowSeconds):c),targetId,extra?.nowSeconds);
 if(source&&isCrit&&extra?.strike===true&&extra.criticalAttack===true&&dmg>0){
   updatedList=updatedList.map(c=>c.id===source.id?recordUnbalancingBlow(c,targetId):c);
 }
 if(source&&extra?.strike===true&&dmg>0){
   updatedList=extendMartialPerformance(updatedList,source.id,targetId,dmg);
   updatedList=recordCompanionSupport(updatedList,source.id,target);
   const used=source.weaponAttemptsThisTurn?.at(-1)?.weaponId??source.lastActionStrike?.weaponId;
   if(used)updatedList=updatedList.map(c=>c.id===source.id?endJuryRig(c,used):c);
 }
 const armor=extra?.boneArmor,reactor=updatedList.find(c=>c.id===targetId);
 const bludgeoning=result.mitigatedPackets.filter(p=>p.type.toLowerCase()==='bludgeoning').reduce((n,p)=>n+p.amount,0);
 // Require a definite positive bludgeoning remainder even under the worst
 // allocation of any Hardness applied to a mixed physical damage packet.
 const definiteBludgeoning=bludgeoning-Math.max(0,result.total-dmg)>0;
 let boneArmor:DamageTransition['boneArmor'];
 if(armor&&reactor&&reactor.currentHp>0&&!reactor.defeated&&combatReactionEligible(reactor)&&definiteBludgeoning&&boneArmorPlanCurrent(reactor,updatedList,armor)){
   updatedList=updatedList.map(c=>c.id===targetId?spendCombatReaction(c):c);
   const dc=16+armor.delta,base=Math.max(1,roll(4)+roll(4)+armor.delta);
   boneArmor={actorId:targetId,hits:[]};
   for(const row of armor.targets){
     const victim=updatedList.find(c=>c.id===row.id)!;
     const check=resolveRolledEffectSave(victim,'reflex',roll(20),dc,[],row.cover?[{source:'Area cover',type:'circumstance',value:row.cover}]:[],undefined,{damaging:true,effectClock:{nowSeconds:extra?.nowSeconds}});
     const amount=scaleDamage(base,basicSaveMultiplier(check.degree,victim,'reflex'));
     const before=victim.currentHp;
     const hit=applyCombatDamage(updatedList,{targetId:victim.id,rawDamage:amount,damageType:'piercing',isCrit:check.degree==='criticalFailure',extra:{attackerId:targetId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},turnOwnerId,roll,regeneration);
     updatedList=hit.state;
     if(hit.initiativeShift)initiativeShift=hit.initiativeShift;
     boneArmor.hits.push({targetId:victim.id,degree:check.degree,amount:hit.damage,hpLost:Math.max(0,before-(updatedList.find(c=>c.id===victim.id)?.currentHp??before))});
   }
 }
 if(source&&extra?.strikeWeaponId&&extra.strike===true)updatedList=updatedList.map(c=>c.id===source.id?consumeAttackRetaliation(c,extra.strikeWeaponId!,targetId):c);
 if(dmg>0&&source&&(extra?.strike===true||extra?.physicalAttack===true))updatedList=updatedList.map(c=>c.id===targetId?recordAttackRetaliation(c,source.id,turnOwnerId):c);
 if(dmg>0&&source)updatedList=updatedList.map(c=>c.id===targetId?recordEncounterDamageSource({...c,damageSourceIdsSinceTurnEnd:[...new Set([...(c.damageSourceIdsSinceTurnEnd??[]),source.id])]},source.id,dmg):c);
 if(dmg>0&&source&&(extra?.strike===true||extra?.spell===true))updatedList=noteWitnessedHarm(noteDealtDamage(updatedList,source.id,target,turnOwnerId),source,target,extra.auraTileMap);
 let persistentRecovery:DamageTransition['persistentRecovery'];
 if(extra?.persistentRecovery?.length){
   // Only the settled, source-matched tick can end a condition. A higher
   // unrelated resistance or later HP prevention does not trigger this grant.
   const threshold=wornPersistentResistance(target);
   const automaticRecovery=new Set<string>();
   if(threshold>0&&!result.weaknesses.length){
     const packets=extra.packets??[{type:damageType,amount:rawDamage}];
     const suppressed=oracleCurseDefenses(target).suppressed;
     for(const condition of extra.persistentRecovery){
       const type=persistentDamageType(condition),incoming=packets.filter(p=>canonicalDamageType(p.type)===type);
       if(incoming.length&&incoming.every(p=>Number.isFinite(p.amount)&&p.amount>=0)&&incoming.reduce((n,p)=>n+p.amount,0)<=threshold&&!suppressed.includes(type)&&!result.mitigatedPackets.some(p=>canonicalDamageType(p.type)===type&&p.amount>0))automaticRecovery.add(type);
     }
   }
   updatedList=updatedList.map(c=>{if(c.id!==targetId||c.defeated)return c;const settled=settlePersistentRecovery(c,extra.persistentRecovery!,roll,automaticRecovery);persistentRecovery=settled.checks;return settled.actor;});
 }
 if(link){
   const paid=settleDamage(updatedList,{targetId:link.id,rawDamage:dmg,damageType,isCrit,
     extra:{nonlethal,attackerId:extra?.attackerId,criticalAttack:false}},turnOwnerId,roll,undefined,result);
   updatedList=paid.state;
   remDmg=paid.hpDamage;
   initiativeShift=paid.initiativeShift;
 }
 if(sacrifice&&!sacrifice.prevented){
   const transfer=applyCombatDamage(updatedList,{targetId:sacrifice.casterId,rawDamage:sacrifice.amount,damageType:'untyped'},turnOwnerId,roll,undefined,true);
   updatedList=transfer.state;
   if(transfer.initiativeShift)initiativeShift=transfer.initiativeShift;
 }
 updatedList=settleDamageTriggeredHealing(updatedList,targetId,settledDamageTypes,extra?.nowSeconds);
 return {state:releaseDefeatedMonsterHolds(expireRestoreMind(updatedList.map(c=>reconcileFullHealthTemporaryHp(reconcileCombatTemporaryHp(reconcileTrance(c,reconcilePsychicUnconscious(c))))))),...(ward?{wardSpent:true as const}:{}),damage:dmg,hpDamage:remDmg,target,mitigation:result,settledDamageTypes,initiativeShift,boneArmor,persistentRecovery,...(regenerationSuppressions?{regenerationSuppressions}:{})};
}
