import {isPrototypeConstruct} from './constructCompanion';
import {settleConstructZeroHp} from './constructVitality';
import {hasSuccessfulOverdrive} from './inventorOverdriveState';
import {innovationArmorResistances} from './inventorArmorInnovation';
import {scopedSkinResistance} from '../imports/scopedClassRules';
import {regenerationPreventsDeath,suppressRegenerationFromDamage,regenerationActorState,type RegenerationActorState,type RegenerationGrant,type RegenerationSuppression} from './regeneration';
import type {DurationClockContext} from '../effects/durations';
import {fallRequiresProne} from '../effects/movement';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {settlePersistentRecovery} from './persistentDamage';
import {oracleCurseDefenses} from '../../oracleClass';
import {actorDraconicResistance} from '../../versatileHeritageChoices';
import {settleCombatTemporaryHp,reconcileCombatTemporaryHp,reconcileFullHealthTemporaryHp} from './combatTemporaryHp';
import {isMassiveDamage} from '../effects/vitality';
import {resolveConfusionRecovery} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import { strikeExploit } from './thaumaturge';
import {arcaneCascadeSpellResistance,withSpellResistance,stancePoisonResistance} from '../../earlyClassFeatures';
import {releaseDefeatedMonsterHolds} from './monsterGrab';
import {triggerPainFrenzy} from './krooth';
import {applyRageFatigue} from '../../playerRules';
import {brutalBeatingAvailable,recordUnbalancingBlow} from '../../playerRules';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {temporaryPsychicDefenses} from './psychicDefenses';
import {expireRestoreMind} from './psychicActions';
import {reconcilePsychicUnconscious} from './psychicPsyche';
import {hasReviewedOrcFerocity} from '../imports/monsterSaveModifiers';
import {boneArmorPlanCurrent,type BoneArmorPlan} from './ruggedTravel';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {orcFerocityEligible,spendAncestryDailyUse} from '../../ancestryReactions';
import {dyingAfterDamage,sharedHpPartner,sharedEffectiveMaxHp,sharedCurrentHp,shiftKnockedOutInitiative} from './dyingState';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type { Combatant, DamagePacket, PersistentDamageComponent, ConditionInstance } from '../../../types/pf2e';
import { addOrUpdateCondition, removeCondition, getConditionValue, hasCondition } from '../../combatEngine';
import { damageTypeImmunity, physicalDamage, resolveDamagePackets } from '../../damagePackets';
import { mergeBound, updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { extendMartialPerformance } from './bardComposition';
import { recordMountainRetaliation } from '../imports/strikeFeatModifiers';
import { absorbTemporaryHP, resolveShieldBlock } from '../resolution/damage';
import { type DieRoller } from '../resolution/checks';

export interface CombatDamageInput {
 targetId:string;rawDamage:number;damageType:string;isCrit?:boolean;
 extra?:{/** Damage from a spell (Arcane Cascade and similar resistances). */spell?:boolean;precision?:number;attackerId?:string;physicalAttack?:boolean;strike?:boolean;packets?:DamagePacket[];persistent?:PersistentDamageComponent[];persistentOrigin?:{sourceId:string;applicationId:string};persistentRecovery?:readonly ConditionInstance[];falling?:boolean;magical?:boolean;blockHardness?:number;magicShieldHardness?:number;criticalAttack?:boolean;nonlethal?:boolean;orcFerocity?:boolean;damageSource?:DamageSourceContext;boneArmor?:BoneArmorPlan;reactionResistance?:number;reactionDamageIncrease?:number;phaseFamiliarResistance?:number };
}
/** Supplied by the trusted action owner, never by a user damage request. */
export interface RegenerationDamageAuthority {
 grants:readonly RegenerationGrant[];
 encounterId:string;
 recipientTurnIndices:ReadonlyMap<string,number>;
 clock?:DurationClockContext;
}
export interface DamageTransition {
 regenerationSuppressions?:readonly RegenerationSuppression[];
 state:Combatant[]; damage:number; hpDamage:number; target?:Combatant;
 mitigation?:ReturnType<typeof resolveDamagePackets>;
 initiativeShift?:{ownerIndex:number;actorId:string;actorName:string;detail:string};
 persistentRecovery?:ReturnType<typeof settlePersistentRecovery>['checks'];
 boneArmor?:{actorId:string;hits:{targetId:string;degree:string;amount:number;hpLost:number}[]};
}
/** Pure shared IWR projection, also used to authorize a damage response.
 * No HP, reaction, resource, or condition mutation occurs here. */
export function resolveCombatDamageMitigation(prev:readonly Combatant[],target:Combatant,input:CombatDamageInput){
 const {rawDamage,damageType,extra}=input;
 const source=extra?.attackerId?prev.find(c=>c.id===extra.attackerId):undefined;
  const exploit=strikeExploit(source,target,extra?.physicalAttack===true);
  // A reaction grants resistance against this event only. Merge with ordinary
  // defenses before IWR rather than reducing raw damage and stacking twice.
  const reactionResistance=extra?.reactionResistance;
  // A critical save failure raises dying but is not a critical hit.
  const criticalHit=extra?.criticalAttack===true||extra?.criticalAttack===undefined&&input.isCrit===true&&(extra?.strike===true||extra?.physicalAttack===true);
  const skin=scopedSkinResistance(target,criticalHit);
  // Cobra Stance: poison resistance equal to half level.
  const poisonResistance=stancePoisonResistance(target);
  const dragonResistance=source?.traits?.includes('dragon')?actorDraconicResistance(target,source):undefined;
  // Oracular curse: weaknesses while cursebound; matching resistances and immunities are suppressed.
  const curse=oracleCurseDefenses(target);
  const firstType=(extra?.packets?.[0]?.type??damageType).toLowerCase();
  const curseWeak=curse.weaknesses.flatMap(w=>w.type==='spells'?(extra?.spell?[{type:firstType,value:w.value}]:[]):[w]);
  const kept=(list:{type:string;value:number}[]|undefined)=>(list??[]).filter(r=>!curse.suppressed.includes(r.type.toLowerCase()));
  const reacted={...target,
    ...(curse.suppressed.length?{immunities:(target.immunities??[]).filter(i=>!curse.suppressed.includes(i.toLowerCase()))}:{}),
    weaknesses:curseWeak.length?[...(target.weaknesses??[]),...curseWeak]:target.weaknesses,
    resistances:[...kept(target.resistances),...kept(innovationArmorResistances(target,hasSuccessfulOverdrive(target))),
    ...(dragonResistance?[dragonResistance]:[]),
    ...(skin?[skin]:[]),
    ...(Number.isSafeInteger(reactionResistance)&&reactionResistance!>0?[{type:'all',value:reactionResistance!}]:[]),
    ...(poisonResistance>0?[{type:'poison',value:poisonResistance}]:[])]};
  // Phase Familiar: resistance to all damage and immunity to precision for this event.
  const phase=extra?.phaseFamiliarResistance??0;
  const defenseTarget=phase>0&&target.companionKind==='familiar'?{...reacted,hasPrecisionImmunity:true,resistances:[...(reacted.resistances??[]),{type:'all',value:phase}]}:reacted;
  const incoming=extra?.packets ?? [{amount:rawDamage,type:damageType,precision:extra?.precision}];
  // Arcane Cascade: resistance to damage from spells, applied per damage type.
  const result = resolveDamagePackets(defenseTarget, extra?.spell?withSpellResistance(incoming,arcaneCascadeSpellResistance(target)):incoming,exploit,extra?.damageSource);
 return result;
}
/** Pure post-reaction damage transition. The caller supplies the current turn
 * owner and explicit dice. Preserve existing packet mitigation and linked HP
 * semantics; this is not yet the new IWR or reaction executor. */
export function applyCombatDamage(prev:Combatant[],input:CombatDamageInput,turnOwnerId:string|undefined,roll:DieRoller,regeneration?:RegenerationDamageAuthority):DamageTransition{
 const {targetId,rawDamage,damageType,isCrit=false,extra}=input;
 const origin=extra?.persistentOrigin;
 if(origin&&(!origin.sourceId||!origin.applicationId||origin.sourceId!==extra?.attackerId||!prev.some(a=>a.id===origin.sourceId)))throw Error('Invalid persistent damage origin');
 const target=prev.find(c=>c.id===targetId);
 if(!target)return {state:prev,damage:0,hpDamage:0};
  // Identify Summoner <-> Eidolon Shared HP Pool partner
  const peer=sharedHpPartner(prev,target);
  const sharedPartnerId=peer&&!peer.defeated?peer.id:undefined;

  if((target.regenerationState||peer?.regenerationState)&&!regeneration)throw Error('Missing regeneration transaction authority');
  const grants=regeneration?.grants.filter(g=>g.recipientId===targetId)??[];
  const hasRegeneration=grants.some(g=>g.activation!=='inactive');
  if(regeneration&&peer&&!peer.defeated&&(hasRegeneration||regeneration.grants.some(g=>g.recipientId===peer.id&&g.activation!=='inactive')))throw Error('Linked regeneration damage requires reviewed shared-pool authority');
  const source=extra?.attackerId?prev.find(c=>c.id===extra.attackerId):undefined;
 // Explicit single-source nonlethal damage; never infer it from damage type.
 const nonlethal=extra?.nonlethal===true;
 if(nonlethal&&target.immunities?.some(i=>i.toLowerCase()==='nonlethal'||i.toLowerCase()==='nonlethal-attacks'))return {state:prev,damage:0,hpDamage:0,target};
  const result=resolveCombatDamageMitigation(prev,target,input);
  // Only the trusted Strike settlement sets blockHardness after a selected
  // Shield Block. Resolve IWR once, then apply Hardness to eligible damage.
  const physical=result.mitigatedPackets.filter(p=>physicalDamage(p.type)).reduce((n,p)=>n+p.amount,0);
  const magicHardness=extra?.magicShieldHardness;
  if(magicHardness!==undefined&&(!Number.isSafeInteger(magicHardness)||magicHardness<=0||extra?.blockHardness!==undefined||!(extra?.spell||extra?.magical||extra?.damageSource?.magical)))throw Error('Invalid magical Shield Block settlement');
  const blockable=magicHardness!==undefined?result.total:physical;
  const hardness=magicHardness??extra?.blockHardness;
  const blocked=hardness!==undefined&&blockable>0?resolveShieldBlock({blockableDamage:blockable,otherDamage:result.total-blockable,hardness}):undefined;
  const settledDamage=blocked?.creatureDamage??result.total;
  // Destructive Vengeance increases the already-triggered damage; the extra amount is not a second hit.
  const increase=extra?.reactionDamageIncrease;
  const dmg=settledDamage+(settledDamage>0&&Number.isSafeInteger(increase)&&increase!>0?increase!:0);
  let regenerationState:RegenerationActorState|undefined=target.regenerationState;
  let regenerationSuppressions=regenerationState?.suppressions;
  let protectedByRegeneration=false;
  if(regeneration&&(grants.length||regenerationState)&&!target.defeated){
    if(target.isSummoned||target.companionKind)throw Error('Companion regeneration requires reviewed lifecycle authority');
    const turn=regeneration.recipientTurnIndices.get(targetId);
    if(turn===undefined)throw Error('Missing regeneration recipient clock');
    regenerationState=regenerationActorState(target,grants,regeneration.encounterId,turn);
    if(dmg!==settledDamage)throw Error('Unattributed reaction damage with regeneration');
    const packets=result.mitigatedPackets;
    const eligible=(p:DamagePacket)=>magicHardness!==undefined||physicalDamage(p.type);
    const eligiblePackets=packets.filter(p=>eligible(p)&&p.amount>0);
    if(blocked&&blocked.prevented>0&&blocked.prevented<blockable&&eligiblePackets.length>1)throw Error('Ambiguous post-block regeneration damage types');
    const actual=blocked?packets.map(p=>eligible(p)?{...p,amount:blocked.prevented===blockable?0:Math.max(0,p.amount-blocked.prevented)}:p):packets;
    regenerationSuppressions=suppressRegenerationFromDamage(grants,regenerationState.suppressions,targetId,actual,turn,regeneration.clock);
    regenerationState={...regenerationState,suppressions:regenerationSuppressions};
    protectedByRegeneration=regenerationPreventsDeath(grants,regenerationSuppressions,targetId,regeneration.clock);
  }
  const psychicDefenses=temporaryPsychicDefenses(target.conditions,target);
  // Temporary sources are not evidence of an inherent monster statistic.
  const triggeredWeaknesses = result.weaknesses.filter(w=>!psychicDefenses.weaknesses.some(d=>d.type===w.type&&d.value>=w.value));
  const triggeredResistances = result.resistances.filter(r=>!psychicDefenses.resistances.some(d=>d.type===r.type&&d.value>=r.value));
  const triggeredImmunities = result.immunities;

  const absorbed=absorbTemporaryHP(dmg,sharedCurrentHp(target,peer),target.tempHp);
  const remDmg=absorbed.hpDamage;
  const newTemp=absorbed.temporaryHP;
  const wouldDrop=absorbed.hp;
  const massive=isMassiveDamage(dmg,sharedEffectiveMaxHp(target,peer));
  if(massive&&protectedByRegeneration)throw Error('Massive damage with active regeneration requires reviewed death policy');
  const ferocity=!massive&&target.side==='enemy'&&wouldDrop===0&&target.currentHp>0&&(target.hasFerocity||hasReviewedOrcFerocity(target))&&combatReactionEligible(target)&&getConditionValue(target,'Wounded')<3;
  const pcFerocity=!massive&&extra?.orcFerocity===true&&orcFerocityEligible(target,dmg,isCrit,nonlethal);
  if(extra?.orcFerocity===true&&!pcFerocity&&!massive)throw Error('Orc Ferocity no longer eligible');
  const anyFerocity=ferocity||pcFerocity;
  const newHp=massive?0:anyFerocity?1:wouldDrop;

  // Both lethal and nonlethal first knockouts change initiative.
  let newlyKnockedOutPcId: string | null = null;

  let updatedList = prev.map((c) => {
    if (c.id !== targetId && c.id !== sharedPartnerId) return c;
    let nextConditions = [...c.conditions];
    let daily=c.daily;
    if(anyFerocity&&c.id===targetId)nextConditions=addOrUpdateCondition(nextConditions,{name:'Wounded',value:getConditionValue(c,'Wounded')+1});
    if(c.id===targetId&&source&&source.id!==targetId&&isCrit&&extra?.strike===true&&extra.criticalAttack===true&&dmg>0&&brutalBeatingAvailable(source)){
      const fear={name:'Frightened' as const,value:1};
      const emotionImmune=c.immunities?.some(i=>i.trim().toLowerCase()==='emotion');
      if(!emotionImmune&&!explicitEffectTraitImmunities(c,['mental','fear']).length&&!explicitConditionImmunity(c,fear))
        nextConditions=addOrUpdateCondition(nextConditions,fear,c.hasBravery);
    }
    if(c.id===targetId) for(const p of extra?.persistent ?? []) {
      if (!damageTypeImmunity(target,p.type)) nextConditions=addOrUpdateCondition(nextConditions,{name:'Persistent Damage',damageFormula:p.formula,damageType:p.type,...(p.persistentMultiplier!==undefined?{persistentMultiplier:p.persistentMultiplier}:{}),...(p.expiresWithCondition?{expiresWithCondition:p.expiresWithCondition}:{}),...origin});
    }
    if(c.id===targetId&&extra?.falling&&fallRequiresProne(dmg)&&!explicitConditionImmunity(c,{name:'Prone'}))nextConditions=addOrUpdateCondition(nextConditions,{name:'Prone'});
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
        nextConditions=addOrUpdateCondition(removeCondition(nextConditions,'Raging'),{name:'Unconscious'});
        nextConditions=addOrUpdateCondition(nextConditions,{name:'Prone'});
        nextActions=0;
        // Enemy defeat ends encounter participation; unconscious is retained
        // explicitly so a nonlethal takedown is distinguishable from death.
        if(c.side==='enemy'&&!protectedByRegeneration)defeated=true;
      } else if (c.side === 'enemy' && !protectedByRegeneration || c.isSummoned || c.companionKind === 'familiar') {
        defeated = true;
      } else if (c.companionKind === 'eidolon') {
        // Eidolon unmanifests when shared HP hits 0
        defeated = true;
      } else {
        const dying=dyingAfterDamage(c,isCrit,c.id===targetId&&protectedByRegeneration);
        daily=dying.daily??daily;
        nextConditions = addOrUpdateCondition(removeCondition(nextConditions, 'Dying'), { name: 'Dying', value: dying.value });
        nextConditions = addOrUpdateCondition(nextConditions, { name: 'Prone' });
        nextConditions = addOrUpdateCondition(removeCondition(nextConditions,'Raging'), { name: 'Unconscious' });
        nextActions = 0;
        if (dying.dead) {
          defeated = true;
        }
      }
    }

    if(newHp===0){
      nextActions=0;
      if(!defeated&&c.side==='pc'&&!c.masterCombatantId&&c.currentHp>0)newlyKnockedOutPcId=c.id;
    }
    return {
      ...settleCombatTemporaryHp(c,c.id===targetId?newTemp:c.tempHp),
      ...(c.id===targetId&&regenerationState?{regenerationState}:{}),
      rageTempCooldown:newHp===0&&hasCondition(c,'Raging')?10:c.rageTempCooldown,
      rageSecondWind:newHp===0?false:c.rageSecondWind,
      kineticAuraActive:newHp===0?false:c.kineticAuraActive,
      championAuraSuppressed:c.hasChampionsReaction&&nextConditions.some(x=>x.name==='Unconscious')?true:c.championAuraSuppressed,
      currentHp: newHp,
      reactionAvailable: newHp===0||anyFerocity&&c.id===targetId?false:c.reactionAvailable,
      quickenedAction:massive||newHp===0?false:c.quickenedAction,
      ...(c.id===targetId?{orcFerocityChoice:undefined}:{}),
      ...(pcFerocity&&c.id===targetId?{daily:spendAncestryDailyUse(daily,'Orc Ferocity')}:daily!==c.daily?{daily}:{}),
      actionsRemaining: nextActions,
      conditions: newHp===0&&c.rageSecondWind&&hasCondition(c,'Raging')?applyRageFatigue(nextConditions):nextConditions,
      defeated,
    };
  });

  const shifted=newlyKnockedOutPcId?shiftKnockedOutInitiative(updatedList,newlyKnockedOutPcId,turnOwnerId):{state:updatedList};
  updatedList=shifted.state;
  let initiativeShift:DamageTransition['initiativeShift']='shift' in shifted?shifted.shift:undefined;

  // Record observed damage taken, Max HP bounds, and triggered weaknesses/resistances/immunities on enemies!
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


 // A critical save failure is not a critical attack. The execution adapter
 // must explicitly identify a critical attack, and the damage must survive
 // mitigation (temporary HP absorption still counts as taking damage).
 if(source&&isCrit&&extra?.criticalAttack===true&&dmg>0){
   updatedList=updatedList.map(c=>c.id===targetId?recordMountainRetaliation(c,source,dmg,true):c);
 }
 if(isCrit&&extra?.criticalAttack===true&&dmg>0)updatedList=updatedList.map(c=>c.id===targetId?triggerPainFrenzy(c,turnOwnerId):c);
 if(source&&isCrit&&extra?.strike===true&&extra.criticalAttack===true&&dmg>0){
   updatedList=updatedList.map(c=>c.id===source.id?recordUnbalancingBlow(c,targetId):c);
 }
 if(source&&extra?.strike===true&&dmg>0)updatedList=extendMartialPerformance(updatedList,source.id,targetId,dmg);
 const armor=extra?.boneArmor,reactor=updatedList.find(c=>c.id===targetId);
 const bludgeoning=result.mitigatedPackets.filter(p=>p.type.toLowerCase()==='bludgeoning').reduce((n,p)=>n+p.amount,0);
 // Require a definite positive bludgeoning remainder even under the worst
 // allocation of any Hardness applied to a mixed physical damage packet.
 const definiteBludgeoning=bludgeoning-Math.max(0,result.total-dmg)>0;
 let boneArmor:DamageTransition['boneArmor'];
 if(armor&&reactor&&reactor.currentHp>0&&!reactor.defeated&&combatReactionEligible(reactor)&&definiteBludgeoning&&boneArmorPlanCurrent(reactor,updatedList,armor)){
   updatedList=updatedList.map(c=>c.id===targetId?spendCombatReaction(c):c);
   const dc=16+armor.delta,base=Math.max(0,roll(4)+roll(4)+armor.delta);
   boneArmor={actorId:targetId,hits:[]};
   for(const row of armor.targets){
     const victim=updatedList.find(c=>c.id===row.id)!;
     const check=resolveRolledEffectSave(victim,'reflex',roll(20),dc,[],row.cover?[{source:'Area cover',type:'circumstance',value:row.cover}]:[]);
     const amount=scaleDamage(base,basicSaveMultiplier(check.degree));
     const before=victim.currentHp;
     const hit=applyCombatDamage(updatedList,{targetId:victim.id,rawDamage:amount,damageType:'piercing',isCrit:check.degree==='criticalFailure',extra:{attackerId:targetId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},turnOwnerId,roll,regeneration);
     updatedList=hit.state;
     if(hit.initiativeShift)initiativeShift=hit.initiativeShift;
     boneArmor.hits.push({targetId:victim.id,degree:check.degree,amount:hit.damage,hpLost:Math.max(0,before-(updatedList.find(c=>c.id===victim.id)?.currentHp??before))});
   }
 }
 if(dmg>0&&source)updatedList=updatedList.map(c=>c.id===targetId?{...c,damageSourceIdsSinceTurnEnd:[...new Set([...(c.damageSourceIdsSinceTurnEnd??[]),source.id])]}:c);
 let persistentRecovery:DamageTransition['persistentRecovery'];
 if(extra?.persistentRecovery?.length){
   updatedList=updatedList.map(c=>{if(c.id!==targetId||c.defeated)return c;const settled=settlePersistentRecovery(c,extra.persistentRecovery!,roll);persistentRecovery=settled.checks;return settled.actor;});
 }
 return {state:releaseDefeatedMonsterHolds(expireRestoreMind(updatedList.map(c=>reconcileFullHealthTemporaryHp(reconcileCombatTemporaryHp(reconcilePsychicUnconscious(c)))))),damage:dmg,hpDamage:remDmg,target,mitigation:result,initiativeShift,boneArmor,persistentRecovery,...(regenerationSuppressions?{regenerationSuppressions}:{})};
}
