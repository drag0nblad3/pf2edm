import {attackResponseChoices,attackResponseChange,BEFORE_ATTACK_RESPONSE,AFTER_ATTACK_RESPONSE} from './attackResponseSpells';
import {cancellationGrant,CANCEL_MISFORTUNE_WINDOW,CANCEL_MISFORTUNE_ACTION,CANCEL_MISFORTUNE_CHANGE} from './nativePrimitiveNextAttackFortune';
import {variantRangedWeapon} from './strikeVariants';
import {SPELL_RETALIATION,SPELL_RETALIATION_WINDOW,spellRetaliationReady,CAPTURE_MAGIC,captureMagicAmplificationReady} from './magusFollowups';
import {CROP_PROTECTION} from './bellflowerCrop';
import {driveBackChoices,settleDriveBack} from './driveBack';
import {DRIVE_BACK} from './ancestryActionIds';
import {cropProtectionChoices,settleCropProtection} from './cropProtection';
import {answerAtOnce} from './manipulateReactionDriver';
import {emblazonedShieldResistance,shieldBlocks} from './emblazonArmament';
import {RING_BELL,bellRingers,ringBellChange,ringBellResult,type BellCondition} from './implementAdept';
import {projectAdjacentSwap} from './delegatedTacticMovement';
import {ownsNonCoreMartialFeat} from './classFeatsL4NonCoreMartial';
import {RESILIENT_CHASSIS,UNEXPECTED_SHIFT,resilientChassisEligible,unexpectedShiftEligible,unexpectedShiftPayment} from './ancestryDamageReactions';
import {SPEAKERS_PRIVILEGE,speakerPrivilegeCandidates,speakerPrivilegeChange} from './speakerPrivilege';
import {MISSILE_DEFLECTION_ACTION,missileDeflectionReady,missileDeflectionPayment} from './wornUses';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {AFFIXED_WEAPON_WINDOW,AFFIXED_HIT_WINDOW,affixedWeaponChoices,affixedWeaponActivationChange} from './affixedWeaponActivation';
import {retaliationAction,retaliationEligible,retaliationStrikeAction} from './retaliatoryStrike';
import {strikePilotIssues} from './atomicStrike';
import {SWEEPING_FAN_BLOCK,sweepingFanBlockEligible,sweepingFanBlockPayment} from './sweepingFanBlock';
import {lifelinkOwner} from './damageReactionEligibility';
import {INEVITABLE_RETURN,deathPlacementCandidates,deathPlacementChange} from './ownedDeathReaction';
import {FLASHY_DODGE,flashyDodgeEligible,flashyDodgePayment} from './swashbucklerReactions';
import {AMPED_GUIDANCE,ampedGuidanceCasters,ampedGuidancePayment} from './ampedGuidance';
import {GUARDIANS_DEFLECTION,guardiansDeflectionEligible,guardiansDeflectionPayment} from './guardiansDeflection';
import {SCARS_OF_STEEL,scarsOfSteelEligible,scarsOfSteelPayment} from './scarsOfSteel';
import {isPublishedReaction,mayHavePublishedReaction,publishedReactionActions,publishedReactionChanges,publishedReactionResult,publishedReactionRolls} from './publishedReactions';
import {computeSquareLightLevel} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {REACTIVE_DISMISSAL} from '../combat/eidolonTether';
import {reactiveDismisser,reactiveDismissalReduction} from './eidolonActions';
import {L4_DEFENSIVE_REACTION_ACTIONS,l4DamageReactionResistance,l4DefensiveReactionPayment,useEmergencyTarge,useFarabellusFlip,useHitTheDirt} from './l4DefensiveReactions';
import {DEFLECT_PROJECTILE,deflectProjectileEligible,deflectProjectilePayment} from './deflectProjectile';
import {WOUNDED_RAGE,WOUNDED_RAGE_WINDOW,woundedRageChoices,woundedRageChange} from './rage';
import {INSTANT_BACKUP,MISFIRE_WINDOW,misfireChoices,backupChange} from './weaponMisfire';
import {ALLY_CHECK_BONUS,ATTACK_AID_WINDOW,FAKE_OUT,attackAidChoices,settleAttackAid} from './attackAid';
import {EXPLOIT_BLUNDER,EXPLOIT_BLUNDER_WINDOW,exploitBlunderCandidates,exploitBlunderChange} from './exploitBlunder';
import {YOURE_NEXT,YOURE_NEXT_WINDOW,youreNextCandidates,youreNextChange} from './youreNext';
import {RAPID_RESPONSE,RAPID_RESPONSE_WINDOW,rapidResponseCandidates,rapidResponseChange} from './rapidResponse';
import {CLEVER_GAMBIT,CLEVER_GAMBIT_WINDOW,cleverGambitCandidates,cleverGambitChange} from './cleverGambit';
import {INTERCEPT_ATTACK as LEGACY_INTERCEPT_ATTACK,interceptCandidates,interceptChange} from './guardianIntercept';
import {allyShieldBlockFeat} from '../combat/spiritShields';
import {stoppedBlow} from './conditionResponses';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {guardianRestrictedReactionEligible} from './guardianReactionTime';
import {guardianRedirectCandidates,guardianRedirectChange,INTERCEPT_ATTACK} from './guardianActions';
import {phaseFamiliarCandidate,phaseFamiliarReactionChange} from './witchHexEffects';
import {ridingFeat} from './mountedCombat';
import {magicShieldBlocks} from './magicShieldBlock';
import {unseenStateFor} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import {hasActionGrant} from '../imports/actionGrants';
import {aggressiveBlockChange} from './aggressiveBlock';
import {CHAMPION_WINDOW,CHAMPION_REACTION,championStrikeCandidates,championReactionChange} from './championStrikeReaction';
import {REACTION_SPELL_WINDOW,isReactionSpell,reactionSpellChange,strikeReactionSpellChoices,strikeSpellGround} from './reactionSpells';
import {DELIBERATE_DEATH,deliberateDeathPayment,deliberateDeathWeapon} from './deliberateDeath';
import {isSacrifice,sacrificeCandidates,sacrificePayment} from './protectorsSacrifice';
import {ownedStrikeFocusReroll} from '../imports/archetypeGrants';
import {combatReactionEligible} from './combatReactionDebit';
import type {Combatant} from '../../../types/pf2e';
import type {RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {compiledDefenseTriggered} from '../effects/compiledDefenses';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {getStrikeVisibilityState} from '../combat/visibility';
import {getTargetVisibilityState,hasCondition,isShieldBroken,cannotAct,getEffectiveAC} from '../../combatEngine';
import {cringeEligible,cringeDamagePenalty} from '../../ancestryReactions';
import {INTERPOSE,interposeChoices,interposePayment} from './interpose';
import {entryDefenseChoices,entryDefensePayment,ownsEntryShieldBlock} from './entryDefenseReactions';
import {enemyWantsShieldBlock} from '../combat/enemyShieldJudgement';
import {armorTalisman} from '../effects/compiledTalismans';
import {survivalActionId,survivalChoices} from '../effects/survivalReaction';
import {CRINGE_IMMUNITY,sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import {canOfferReaction,shieldBlockHardness,devisedForStrike} from '../../playerRules';
import {physicalDamage} from '../../damagePackets';
import {dieRollerFromRandom} from '../resolution/checks';
import {resolveShieldBlock} from '../resolution/damage';
import {razingShieldDamage} from '../../weaponEquipmentFacts';
import {STRIKE,strikeSource,hasReactiveShield,type StrikeGeometry,type PendingStrikeDamage} from './atomicStrike';

const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const change=(id:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id,type,entityId,source:strikeSource,data});
const shieldReady=(t:Combatant)=>hasCondition(t,'Shield Raised')&&!!t.shield&&t.shieldHeld!==false&&!isShieldBroken(t.shield);
const physicalAmount=(trigger:RuleEvent,holder?:Combatant)=>Array.isArray(trigger.data.packets)?(trigger.data.packets as unknown as PendingStrikeDamage['packets']).reduce((n,p)=>n+(shieldBlocks(holder,p.type)?p.amount:0),0):0;
const physicalHit=(trigger:RuleEvent)=>physicalAmount(trigger)>0;
/** Scope defensive responses to one exact targeting or damage event. */
// A literal: classFeatsL4NonCoreMartial.ts reaches this file through its own imports, so its table may not be ready here.
export const DEFENSIVE_SWAP='feats:l3YdGb3S9f4dVdUz';
export const TARGET_SWAP_WINDOW='target-swap';
export const TARGET_SWAP_CHANGE='strike.target-swap';
function targetSwapChoices(state:readonly Combatant[],trigger:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const attacker=target(state,trigger.actorId),original=target(state,trigger.targetIds[0]);
 if(!attacker||!original||attacker.side!=='enemy'||original.side!=='pc'||typeof trigger.data.weaponId!=='string'||!trigger.instance)return [];
 return state.flatMap(commander=>{
  if(!ownsNonCoreMartialFeat(commander,'defensiveSwap')||!combatReactionEligible(commander,{id:DEFENSIVE_SWAP,traits:[]}))return [];
  return state.flatMap(ally=>{
   if(ally.id===commander.id||ally.side!==commander.side||original.id!==commander.id&&original.id!==ally.id)return [];
   const projected=projectAdjacentSwap(state,commander.id,ally.id,g),recipient=original.id===commander.id?ally:commander;
   if(!projected||strikePilotIssues(projected,attacker.id,recipient.id,String(trigger.data.weaponId),g,trigger.instance!.mode,0,true,STRIKE,true).length)return [];
   return [{id:JSON.stringify([trigger.id,commander.id,DEFENSIVE_SWAP,ally.id]),eventId:trigger.id,reactorId:commander.id,actionId:DEFENSIVE_SWAP}];
  });
 });
}
export function defensiveCandidates(state:readonly Combatant[],trigger:RuleEvent,geometry:StrikeGeometry):ReactionChoice[]{
 const own=ownDefensiveCandidates(state,trigger,geometry);
 if(!geometry.defensiveWindows||trigger.actionId!==STRIKE||trigger.data.window!=='targeting'||own.some(c=>c.actionId==='reaction:defend-mount'))return own;
 return [...own,...bellRingers(state,trigger.actorId,trigger.targetIds).flatMap(c=>(['Enfeebled','Clumsy'] as const).map(name=>({id:JSON.stringify([trigger.id,c.id,'ring-bell',name]),eventId:trigger.id,reactorId:c.id,actionId:RING_BELL})))];
}
function ownDefensiveCandidates(state:readonly Combatant[],trigger:RuleEvent,geometry:StrikeGeometry):ReactionChoice[]{
 if(!geometry.defensiveWindows)return [];
 const a=target(state,trigger.actorId),t=target(state,trigger.targetIds[0]);
 if(!a||!t)return [];
 if(trigger.data.window===BEFORE_ATTACK_RESPONSE||trigger.data.window===AFTER_ATTACK_RESPONSE)return attackResponseChoices(state,trigger,geometry);
 if(trigger.data.window===CANCEL_MISFORTUNE_WINDOW){
  const grant=cancellationGrant(a),w=a.weapons.find(w=>w.id===trigger.data.weaponId);
  if(!grant||!w||trigger.type!=='check.before'||trigger.instance?.mode!=='ordinary'||trigger.instance.actionId!==STRIKE||devisedForStrike(a,t.id,w)!==undefined||getStrikeVisibilityState(a,t,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones,w.isRanged,false,geometry.nowSeconds).flatCheckDC>0)return [];
  return [{id:JSON.stringify([trigger.id,a.id,CANCEL_MISFORTUNE_ACTION,grant.sourceId]),eventId:trigger.id,reactorId:a.id,actionId:CANCEL_MISFORTUNE_ACTION}];
 }
 if(trigger.data.window==='spell-defense-capture')return trigger.type==='check.after'&&trigger.data.kind==='spell-attack'&&trigger.data.hit===false&&trigger.data.harmful===true&&captureMagicAmplificationReady(t,a)?
  [{id:JSON.stringify([trigger.id,t.id,CAPTURE_MAGIC]),eventId:trigger.id,reactorId:t.id,actionId:CAPTURE_MAGIC}]:[];
 if(trigger.data.window===SPELL_RETALIATION_WINDOW)return trigger.type==='check.after'&&trigger.data.kind==='spell-attack'&&trigger.data.hit===false&&spellRetaliationReady(t,a)?
  [{id:JSON.stringify([trigger.id,t.id,SPELL_RETALIATION]),eventId:trigger.id,reactorId:t.id,actionId:SPELL_RETALIATION}]:[];
 const retaliation=retaliationAction(trigger);
 if(retaliation)return state.flatMap(p=>p.weapons.filter(w=>retaliationEligible(state,p,a,t,w,trigger)&&!strikePilotIssues(state,p.id,a.id,w.id,geometry,'reaction',0,false,retaliationStrikeAction(retaliation)).length).map(w=>({id:JSON.stringify([trigger.id,p.id,retaliation,w.id]),eventId:trigger.id,reactorId:p.id,actionId:retaliation})));
 if(trigger.actionId!==STRIKE)return [];
 if(trigger.data.window===TARGET_SWAP_WINDOW)return targetSwapChoices(state,trigger,geometry);
 if(trigger.data.window===AFFIXED_WEAPON_WINDOW||trigger.data.window===AFFIXED_HIT_WINDOW)return affixedWeaponChoices(state,trigger,geometry);
 if(trigger.data.window==='inevitable-return')return deathPlacementCandidates(state,trigger,geometry);
 if(trigger.data.window===YOURE_NEXT_WINDOW)return youreNextCandidates(state,trigger,geometry.tileMap);
 if(trigger.data.window===RAPID_RESPONSE_WINDOW)return rapidResponseCandidates(state,trigger,geometry);
 if(trigger.data.window===CLEVER_GAMBIT_WINDOW)return cleverGambitCandidates(state,trigger,geometry);
 if(trigger.data.window===WOUNDED_RAGE_WINDOW)return woundedRageChoices(state,trigger);
 if(trigger.data.window===MISFIRE_WINDOW)return misfireChoices(state,trigger);
 if(trigger.data.window===ATTACK_AID_WINDOW)return [...attackAidChoices(state,trigger),...cropProtectionChoices(state,trigger,geometry),...driveBackChoices(state,trigger,geometry)];
 if(trigger.data.window===EXPLOIT_BLUNDER_WINDOW)return exploitBlunderCandidates(state,trigger,geometry);
 if(trigger.data.window==='intercept')return interceptCandidates(state,trigger,geometry);
 if(trigger.data.window==='redirect')return [...guardianRedirectCandidates(state,trigger,geometry.encounter.id,geometry),...speakerPrivilegeCandidates(state,trigger)];
 if(trigger.data.window==='protectors-sacrifice')return sacrificeCandidates(state,trigger);
 if(trigger.data.window===REACTION_SPELL_WINDOW)return strikeReactionSpellChoices(state,trigger,strikeSpellGround(geometry));
 if(trigger.data.window===CHAMPION_WINDOW)return championStrikeCandidates(state,trigger,geometry);
 if(trigger.data.window==='amped-guidance')return geometry.outcomeWindows?ampedGuidanceCasters(state,a.id,geometry.tileMap).map(c=>({id:JSON.stringify([trigger.id,c.id,'amped-guidance']),eventId:trigger.id,reactorId:c.id,actionId:AMPED_GUIDANCE})):[];
 // A Hero Point is a fortune decision, not a reaction expenditure.
 if(trigger.data.window==='hero'){
   if(!geometry.outcomeWindows||a.side!=='pc'||trigger.data.fortune===true)return [];
   const choices:ReactionChoice[]=a.heroPoints>0?[{id:JSON.stringify([trigger.id,a.id,'hero-point']),eventId:trigger.id,reactorId:a.id,actionId:'fortune:hero-point'}]:[];
   const focus=typeof trigger.data.weaponId==='string'&&(trigger.data.degree==='failure'||trigger.data.degree==='criticalFailure')?ownedStrikeFocusReroll(a,trigger.data.weaponId):undefined;
   if(focus&&combatReactionEligible(a,{id:focus.sourceId,traits:focus.spell.traits??['concentrate']}))
     choices.push({id:JSON.stringify([trigger.id,a.id,focus.sourceId]),eventId:trigger.id,reactorId:a.id,actionId:focus.sourceId});
   return choices;
 }
 if(trigger.data.window==='phase-familiar'){
  const c=phaseFamiliarCandidate(state,t.id);
  return c&&Number(trigger.data.amount)>0?[{id:JSON.stringify([trigger.id,c.caster.id,'phase-familiar']),eventId:trigger.id,reactorId:c.caster.id,actionId:'reaction:phase-familiar'}]:[];
 }
 if(trigger.data.window==='damage'&&t.lifelink&&!geometry.regeneration?.grants.length){
  const owner=lifelinkOwner(state,t.id,Number(trigger.data.amount));
  if(owner)return [{id:JSON.stringify([trigger.id,owner.id,'lifelink']),eventId:trigger.id,reactorId:owner.id,actionId:'reaction:lifelink'}];
 }
 if(trigger.data.window==='targeting'&&a.side==='enemy'&&t.mountedRiderId){
  const rider=target(state,t.mountedRiderId);
  if(rider?.side==='pc'&&rider.mountedOnId===t.id&&ridingFeat(rider,'Defend Mount')&&canOfferReaction(rider)&&!cannotAct(rider)&&!hasCondition(rider,'Confused'))
   return [{id:JSON.stringify([trigger.id,rider.id,'defend-mount']),eventId:trigger.id,reactorId:rider.id,actionId:'reaction:defend-mount'}];
 }
 if(trigger.data.window==='damage'&&t.mountedRiderId&&Array.isArray(trigger.data.packets)){
  const rider=target(state,t.mountedRiderId);
  if(rider?.side==='pc'&&rider.mountedOnId===t.id&&ridingFeat(rider,'Mounted Shield')&&canOfferReaction(rider)&&
   !cannotAct(rider)&&!hasCondition(rider,'Confused')&&hasActionGrant(rider,'reaction:shield-block')&&hasCondition(rider,'Shield Raised')&&
   rider.shield&&rider.shieldHeld!==false&&!isShieldBroken(rider.shield)&&
   (trigger.data.packets as unknown as PendingStrikeDamage['packets']).some(p=>p.amount>0&&physicalDamage(p.type)))
   return [{id:JSON.stringify([trigger.id,rider.id,'mounted-shield']),eventId:trigger.id,reactorId:rider.id,actionId:'reaction:shield-block'}];
 }
 // Guardian's Deflection: an ally of the target deflects a hit the +2 would turn.
 const allyDeflections:ReactionChoice[]=trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&trigger.data.plusTwoCircumstanceChanges===true?state.filter(r=>r.id!==t.id&&hasActionGrant(r,GUARDIANS_DEFLECTION)&&!cannotAct(r)).filter(r=>guardiansDeflectionEligible(r,t,a,getTargetVisibilityState(r,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones).state!=='hidden',true))
  .map(r=>({id:JSON.stringify([trigger.id,r.id,'guardians-deflection']),eventId:trigger.id,reactorId:r.id,actionId:GUARDIANS_DEFLECTION})):[];
 // An adjacent Shield Warden or the owner of a Greater Security companion
 // shield spends their own reaction; their physical shield receives damage.
 if(trigger.data.window==='damage'&&t.side==='pc')allyDeflections.push(...state.filter(r=>allyShieldBlockFeat(r,t)&&shieldReady(r)&&!cannotAct(r)&&!hasCondition(r,'Confused')&&hasActionGrant(r,'reaction:shield-block')&&physicalAmount(trigger,r)>0&&(canOfferReaction(r)||guardianRestrictedReactionEligible(r,{id:'reaction:shield-block',traits:[]},geometry.encounter.id))).map(r=>({id:JSON.stringify([trigger.id,r.id,'ally-shield-block']),eventId:trigger.id,reactorId:r.id,actionId:'reaction:shield-block'})));
 // A Shield spell answers by its caster's reaction, whoever holds the shield.
 const spellBlocks:ReactionChoice[]=trigger.data.window==='damage'&&t.side==='pc'&&Array.isArray(trigger.data.packets)&&
   (trigger.data.packets as unknown as PendingStrikeDamage['packets']).some(p=>p.amount>0&&(physicalDamage(p.type)||trigger.data.magical===true))?
  magicShieldBlocks(state,t).filter(b=>{const caster=state.find(c=>c.id===b.reactorId)!;return canOfferReaction(caster)&&!cannotAct(caster)&&!hasCondition(caster,'Confused');})
   .map(b=>({id:JSON.stringify([trigger.id,b.reactorId,b.actionId.slice(9)]),eventId:trigger.id,reactorId:b.reactorId,actionId:b.actionId})):[];
 if(trigger.data.window==='reactive-shield'&&geometry.outcomeWindows)allyDeflections.push(...interposeChoices(trigger));
 const regular=canOfferReaction(t),restrictedShield=trigger.data.window==='damage'&&guardianRestrictedReactionEligible(t,{id:'reaction:shield-block',traits:[]},geometry.encounter.id);
 const survival=trigger.data.window==='ferocity'?survivalChoices(t,Number(trigger.data.amount),trigger.data.critical===true,trigger.data.nonlethal===true):[];
 const survivalOffer=(c:typeof survival[number]):ReactionChoice=>({id:JSON.stringify([trigger.id,t.id,c===true?'orc-ferocity':c]),eventId:trigger.id,reactorId:t.id,actionId:survivalActionId(c)});
 // A talisman is a free activation, so it needs no reaction.
 const talismans=survival.filter(c=>c!==true).map(survivalOffer);
 if((!regular&&!restrictedShield)||cannotAct(t)||hasCondition(t,'Confused'))return [...allyDeflections,...talismans,...spellBlocks];
 if(t.side!=='pc')return [...allyDeflections,...(trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&Array.isArray(trigger.data.turningDefenses)?entryDefenseChoices(t,trigger,trigger.data.turningDefenses as number[],trigger.data.sawAttacker===true):[]),
  ...(trigger.data.window==='damage'&&t.shield&&ownsEntryShieldBlock(t,trigger,[o.targetsSelf,...(shieldReady(t)?[o.shieldRaised]:[]),...(physicalHit(trigger)?[o.physicalAttack]:[])])&&
   enemyWantsShieldBlock(t,{physical:physicalAmount(trigger),total:Number(trigger.data.amount),hardness:shieldBlockHardness(t,{damageType:trigger.data.damageType,rangedWeapon:trigger.data.rangedWeapon})})?
   [{id:JSON.stringify([trigger.id,t.id,'shield-block']),eventId:trigger.id,reactorId:t.id,actionId:'reaction:shield-block'}]:[])];
 const choices:ReactionChoice[]=[...allyDeflections,...talismans];
 if(regular&&trigger.type==='damage.before'&&trigger.data.window==='damage'&&trigger.instance?.mode==='ordinary'&&
    !geometry.regeneration?.grants.length&&resilientChassisEligible(t,Number(trigger.data.amount)))
   choices.push({id:JSON.stringify([trigger.id,t.id,'resilient-chassis']),eventId:trigger.id,reactorId:t.id,actionId:RESILIENT_CHASSIS});
 if(regular&&trigger.data.window==='damage'&&unexpectedShiftEligible(t,Number(trigger.data.amount)))
   choices.push({id:JSON.stringify([trigger.id,t.id,'unexpected-shift']),eventId:trigger.id,reactorId:t.id,actionId:UNEXPECTED_SHIFT});
 const hit=['success','critical-success'].includes(String(trigger.data.degree)),shieldUsable=!!t.shield&&t.shieldHeld!==false&&!isShieldBroken(t.shield);
 const add=(ruleId:'nimble-dodge'|'reactive-shield'|'shield-block',facts:Partial<Record<keyof typeof o,boolean>>)=>{
   const options=[o.targetsSelf,...Object.entries(facts).flatMap(([k,v])=>v?[o[k as keyof typeof o]]:[])];
   if(compiledDefenseTriggered(('reaction:'+ruleId) as `reaction:${typeof ruleId}`,trigger,t.id,options))
     choices.push({id:JSON.stringify([trigger.id,t.id,ruleId]),eventId:trigger.id,reactorId:t.id,actionId:'reaction:'+ruleId});
 };
 if(regular&&trigger.data.window==='targeting'&&!geometry.regeneration?.grants.length&&typeof trigger.data.weaponId==='string'&&sweepingFanBlockEligible(t,a,trigger.data.weaponId))
   choices.push({id:JSON.stringify([trigger.id,t.id,'sweeping-fan-block']),eventId:trigger.id,reactorId:t.id,actionId:SWEEPING_FAN_BLOCK});
 if(trigger.data.window==='targeting'&&hasActionGrant(t,'reaction:nimble-dodge')){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   add('nimble-dodge',{attack:true,seen:vis.state!=='hidden',unencumbered:!hasCondition(t,'Encumbered')});
 }
 if(regular&&trigger.data.window==='targeting'&&!geometry.regeneration?.grants.length&&hasActionGrant(t,FLASHY_DODGE)){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   if(flashyDodgeEligible(t,a,vis.state!=='hidden'))choices.push({id:JSON.stringify([trigger.id,t.id,'flashy-dodge']),eventId:trigger.id,reactorId:t.id,actionId:FLASHY_DODGE});
 }
 if(regular&&trigger.data.window==='targeting'&&!geometry.regeneration?.grants.length&&hasActionGrant(t,DEFLECT_PROJECTILE)){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   const baseWeapon=a.weapons.find(w=>w.id===trigger.data.weaponId),weapon=baseWeapon&&variantRangedWeapon(trigger.instance?.actionId??trigger.actionId,baseWeapon);
   const offGuard=getEffectiveAC(t,a,[...state],geometry.tileMap,{ranged:true}).isOffGuard;
   if(deflectProjectileEligible(t,a,weapon,vis.state!=='hidden',offGuard))choices.push({id:JSON.stringify([trigger.id,t.id,'deflect-projectile']),eventId:trigger.id,reactorId:t.id,actionId:DEFLECT_PROJECTILE});
 }
 if(regular&&trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&trigger.data.degree==='success'&&trigger.data.rangedWeapon===true&&trigger.data.offGuard===false&&missileDeflectionReady(t,geometry.nowSeconds)){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   if(['observed','concealed'].includes(vis.state))
     choices.push({id:JSON.stringify([trigger.id,t.id,MISSILE_DEFLECTION_ACTION]),eventId:trigger.id,reactorId:t.id,actionId:MISSILE_DEFLECTION_ACTION});
 }
 if(regular&&trigger.data.window==='targeting'&&!geometry.regeneration?.grants.length){
   const baseWeapon=a.weapons.find(w=>w.id===trigger.data.weaponId),weapon=baseWeapon&&variantRangedWeapon(trigger.instance?.actionId??trigger.actionId,baseWeapon);
   if(weapon&&!weapon.isRanged&&useFarabellusFlip(t,true))choices.push({id:JSON.stringify([trigger.id,t.id,'farabellus-flip']),eventId:trigger.id,reactorId:t.id,actionId:L4_DEFENSIVE_REACTION_ACTIONS.farabellusFlip});
   if(weapon&&weapon.isRanged&&useHitTheDirt(t,true))choices.push({id:JSON.stringify([trigger.id,t.id,'hit-the-dirt']),eventId:trigger.id,reactorId:t.id,actionId:L4_DEFENSIVE_REACTION_ACTIONS.hitTheDirt});
 }
 if(trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&hasReactiveShield(t)&&t.shield&&!hasCondition(t,'Shield Raised')){
   add('reactive-shield',{attack:true,enemy:a.side==='enemy',meleeStrike:trigger.data.melee===true,hit,shieldWielded:shieldUsable});
 }
 if(regular&&trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&t.shield&&!hasCondition(t,'Shield Raised')&&t.shieldHeld!==false&&!isShieldBroken(t.shield)&&(trigger.data.degree==='success'||trigger.data.degree==='criticalSuccess')&&useEmergencyTarge(t,true)){
   choices.push({id:JSON.stringify([trigger.id,t.id,'emergency-targe']),eventId:trigger.id,reactorId:t.id,actionId:L4_DEFENSIVE_REACTION_ACTIONS.emergencyTarge});
 }
 if(trigger.data.window==='cringe'){
   const lights=combatLightsForState(geometry.lightSources,state);
   const attackerSees=getTargetVisibilityState(a,t,geometry.encounter,geometry.tileMap,lights,geometry.darknessZones);
   const aware=unseenStateFor(a,t)!=='undetected'&&!hasCondition(a,'Blinded')&&attackerSees.state!=='hidden';
   if(cringeEligible(t,a,trigger.data.critical===true,Number(trigger.data.amount),aware,combatImmunityClock(geometry)))
     choices.push({id:JSON.stringify([trigger.id,t.id,'cringe']),eventId:trigger.id,reactorId:t.id,actionId:'reaction:cringe'});
 }
 if(survival.includes(true))choices.push(survivalOffer(true));
 if(regular&&trigger.data.window==='ferocity'&&trigger.data.splash!==true&&deliberateDeathWeapon(state,t,a,Number(trigger.data.amount),trigger.data.nonlethal===true,geometry))
   choices.push({id:JSON.stringify([trigger.id,t.id,DELIBERATE_DEATH]),eventId:trigger.id,reactorId:t.id,actionId:DELIBERATE_DEATH});
 choices.push(...spellBlocks);
 if(regular&&trigger.data.window==='damage'&&Array.isArray(trigger.data.packets)&&scarsOfSteelEligible(t,a,trigger.data.critical===true,trigger.data.packets as unknown as PendingStrikeDamage['packets']))
   choices.push({id:JSON.stringify([trigger.id,t.id,'scars-of-steel']),eventId:trigger.id,reactorId:t.id,actionId:SCARS_OF_STEEL});
 if(regular&&trigger.data.window==='damage'&&Array.isArray(trigger.data.packets)){
   const packets=trigger.data.packets as unknown as PendingStrikeDamage['packets'];
   if(l4DamageReactionResistance(t,'deflectingWave',packets)>0)choices.push({id:JSON.stringify([trigger.id,t.id,'deflecting-wave']),eventId:trigger.id,reactorId:t.id,actionId:L4_DEFENSIVE_REACTION_ACTIONS.deflectingWave});
   if(l4DamageReactionResistance(t,'voidSiphon',packets)>0)choices.push({id:JSON.stringify([trigger.id,t.id,'void-siphon']),eventId:trigger.id,reactorId:t.id,actionId:L4_DEFENSIVE_REACTION_ACTIONS.voidSiphon});
 }
 if(regular&&trigger.data.window==='damage'&&Array.isArray(trigger.data.packets)&&reactiveDismisser(state,t))
   choices.push({id:JSON.stringify([trigger.id,t.id,'reactive-dismissal']),eventId:trigger.id,reactorId:t.id,actionId:REACTIVE_DISMISSAL});
 if(regular&&mayHavePublishedReaction(t)&&!geometry.regeneration?.grants.length&&(trigger.data.window==='targeting'||trigger.data.window==='reactive-shield'&&geometry.outcomeWindows||trigger.data.window==='damage'&&Array.isArray(trigger.data.packets))){
   const window=trigger.data.window==='reactive-shield'?'hit':trigger.data.window;
   const baseWeapon=a.weapons.find(w=>w.id===trigger.data.weaponId),weapon=baseWeapon&&variantRangedWeapon(trigger.instance?.actionId??trigger.actionId,baseWeapon);
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   const seen=getStrikeVisibilityState(a,t,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones,weapon?.isRanged===true,false,geometry.nowSeconds);
   for(const actionId of publishedReactionActions(t,window,{attacker:a,weapon,shadowed:seen.flatCheckDC>0&&!!seen.light&&!hasCondition(a,'Sure Strike'),vapor:seen.flatCheckDC>0&&!!seen.vapor&&!hasCondition(a,'Sure Strike'),
     lit:computeSquareLightLevel(t.x,t.y,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones)!=='dark',distanceFt:creatureDistanceFt(t,a),flanked:isFlankedBy(t,a,[...state]),aware:vis.state!=='hidden',offGuard:getEffectiveAC(t,a,[...state],geometry.tileMap,{ranged:weapon?.isRanged===true}).isOffGuard,
     critical:trigger.data.critical===true||trigger.data.degree==='critical-success',ranged:trigger.data.rangedWeapon===true,packets:trigger.data.packets as unknown as PendingStrikeDamage['packets']|undefined},reactionClock(geometry)))
     choices.push({id:JSON.stringify([trigger.id,t.id,actionId]),eventId:trigger.id,reactorId:t.id,actionId});
 }
 if(trigger.data.window==='damage'&&hasActionGrant(t,'reaction:shield-block')&&t.shield){
   add('shield-block',{shieldRaised:shieldReady(t),physicalAttack:physicalAmount(trigger,t)>0});
 }
 return choices;
}
const reactionClock=(g:StrikeGeometry)=>({encounterId:g.encounter.id,round:g.round??1,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})});
export function applyDefensiveReaction(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,geometry:StrikeGeometry,random?:RandomSource):{status:'finished';changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly []}{
 if(!defensiveCandidates(state,trigger,geometry).some(c=>c.id===choice.id&&c.actionId===choice.actionId&&c.reactorId===choice.reactorId))throw Error('Defensive reaction no longer eligible');
 if(trigger.data.window===BEFORE_ATTACK_RESPONSE||trigger.data.window===AFTER_ATTACK_RESPONSE){
  if(!random)throw Error('Missing reaction spell RNG');
  return {status:'finished',changes:[attackResponseChange(state,choice,trigger,dieRollerFromRandom(random),geometry)],events:[],trace:[]};
 }
 if(choice.actionId===CANCEL_MISFORTUNE_ACTION){
  const grant=cancellationGrant(target(state,choice.reactorId)!)!;
  return {status:'finished',changes:[{id:choice.id+':cancel',type:CANCEL_MISFORTUNE_CHANGE,entityId:choice.reactorId,source:{id:grant.sourceId!,kind:'spell',name:'Misfortune Cancellation'},data:{sourceId:grant.sourceId!,eventId:trigger.id}}],events:[],trace:[]};
 }
 if(choice.actionId===CAPTURE_MAGIC)return {status:'finished',changes:[{...change(choice.id+':capture','strike.capture-magic',choice.reactorId,{originId:trigger.actorId,turnOwnerId:geometry.turnOwnerId}),source:{id:CAPTURE_MAGIC,kind:'feat',name:'Capture Magic'}}],events:[],trace:[]};
 if(choice.actionId===SPELL_RETALIATION)return {status:'finished',changes:[{...change(choice.id+':recharge','strike.recharge-spellstrike',choice.reactorId,{}),source:{id:SPELL_RETALIATION,kind:'feat',name:'Spell Retaliation'}}],events:[],trace:[]};
 if(trigger.data.window===AFFIXED_WEAPON_WINDOW||trigger.data.window===AFFIXED_HIT_WINDOW)return {status:'finished',changes:[affixedWeaponActivationChange(state,choice,trigger,geometry)],events:[],trace:[]};
 const t=target(state,choice.reactorId)!;
 if(choice.actionId===DEFENSIVE_SWAP){
  const allyId=JSON.parse(choice.id)[3] as string;
  return {status:'finished',changes:[{...change(choice.id+':swap',TARGET_SWAP_CHANGE,t.id,{allyId,eventId:trigger.id,originalId:trigger.targetIds[0]}),source:{id:DEFENSIVE_SWAP,kind:'feat',name:'Defensive Swap'}}],events:[],trace:[]};
 }
 if(choice.actionId===RING_BELL){
  if(!random)throw Error('Missing Ring Bell RNG');
  const condition=JSON.parse(choice.id)[3] as BellCondition,natural=dieRollerFromRandom(random)(20),foe=target(state,trigger.actorId)!,{degree}=ringBellResult(t,foe,condition,natural);
  return {status:'finished',changes:[ringBellChange(choice.id+':ring',t,foe.id,condition,natural,geometry.turnOwnerId)],trace:[],
   events:[{id:choice.id+':save',type:'check.degree',transactionId:trigger.transactionId,actorId:foe.id,actionId:RING_BELL,targetIds:[foe.id],...(trigger.instance?{instance:trigger.instance}:{}),data:{subjectId:foe.id,saveType:'will',natural,dc:t.classDC!,degree}}]};
 }
 if(choice.actionId===MISSILE_DEFLECTION_ACTION||choice.actionId===INSTANT_BACKUP){
  // Both are manipulate reactions, so whoever can answer them does. Stopped, the reaction is spent for nothing.
  if(!random||!trigger.instance)throw Error('Missing reaction RNG');
  const met=answerAtOnce(state,t.id,'manipulate',{id:choice.id,rootId:trigger.instance.rootId},geometry,random);
  if(met.stopped)return {status:'finished',changes:[change(choice.id+':spend','strike.reaction',t.id,{}),...met.changes],events:met.events,trace:[]};
  const done=choice.actionId===INSTANT_BACKUP?backupChange(choice,trigger):missileDeflectionPayment(t,trigger.id,geometry.nowSeconds);
  return {status:'finished',changes:[...met.changes,done],events:met.events,trace:[]};
 }
 if(choice.actionId===retaliationAction(trigger))return {status:'finished',changes:[change(choice.id+':spend','strike.reaction',t.id,{})],events:[],trace:[]};
 if(choice.actionId===INEVITABLE_RETURN)return {status:'finished',changes:[deathPlacementChange(choice,trigger)],events:[],trace:[]};
 if(choice.actionId===RAPID_RESPONSE)return {status:'finished',changes:[rapidResponseChange(choice,trigger)],events:[],trace:[]};
 if(choice.actionId===CLEVER_GAMBIT)return {status:'finished',changes:[cleverGambitChange(choice,trigger)],events:[],trace:[]};
 if(choice.actionId===YOURE_NEXT){
  if(!random)throw Error("Missing You're Next RNG");
  return {status:'finished',changes:[youreNextChange(choice,random)],events:[],trace:[]};
 }
 if(choice.actionId===CHAMPION_REACTION){
  if(!random)throw Error('Missing champion reaction RNG');
  return {status:'finished',changes:[championReactionChange(state,choice,trigger,geometry,random)],events:[],trace:[]};
 }
 if(choice.actionId===WOUNDED_RAGE)return {status:'finished',changes:[woundedRageChange(choice)],events:[],trace:[]};
 if(choice.actionId===CROP_PROTECTION){
  if(!random)throw Error('Missing reaction RNG');
  return settleCropProtection(state,choice,trigger,geometry,random);
 }
 if(choice.actionId===DRIVE_BACK){
  if(!random)throw Error('Missing reaction RNG');
  return settleDriveBack(state,choice,trigger,geometry,random);
 }
 if(choice.actionId===FAKE_OUT||choice.actionId===ALLY_CHECK_BONUS){
  if(!random)throw Error('Missing Aid RNG');
  const aid=settleAttackAid(state,choice,trigger,random);
  return {status:'finished',changes:[aid.change],events:[aid.event],trace:[]};
 }
 if(choice.actionId===EXPLOIT_BLUNDER)return {status:'finished',changes:[exploitBlunderChange(choice,trigger)],events:[],trace:[]};
 if(choice.actionId===LEGACY_INTERCEPT_ATTACK)return {status:'finished',changes:[interceptChange(choice,trigger)],events:[],trace:[]};
 if(choice.actionId===SPEAKERS_PRIVILEGE)return {status:'finished',changes:[speakerPrivilegeChange(state,choice,trigger)],events:[],trace:[]};
 if(choice.actionId===INTERCEPT_ATTACK)return {status:'finished',changes:[guardianRedirectChange(state,choice,trigger,geometry.encounter.id,geometry)],events:[],trace:[]};
 if(choice.actionId==='reaction:lifelink')return {status:'finished',changes:[change(choice.id+':link','strike.lifelink',t.id,{targetId:trigger.targetIds[0],amount:trigger.data.amount})],events:[],trace:[]};
 if(isReactionSpell(choice.actionId)){
  if(!random)throw Error('Missing reaction spell RNG');
  return {status:'finished',changes:[reactionSpellChange(state,choice,trigger,dieRollerFromRandom(random)(20),strikeSpellGround(geometry))],events:[],trace:[]};
 }
 if(isSacrifice(choice.actionId)){
  if(!random)throw Error('Missing sacrifice RNG');
  return {status:'finished',changes:[sacrificePayment(state,choice,trigger,()=>dieRollerFromRandom(random)(20))],events:[],trace:[]};
 }
 if(choice.actionId==='reaction:phase-familiar'){
  if(!random)throw Error('Missing reaction RNG');
  return {status:'finished',changes:[phaseFamiliarReactionChange(state,trigger.targetIds[0],t.id,dieRollerFromRandom(random)(20),choice.id+':protect')],events:[],trace:[]};
 }
 if(choice.actionId===UNEXPECTED_SHIFT){
  if(!random)throw Error('Missing Unexpected Shift RNG');
  return {status:'finished',changes:[unexpectedShiftPayment(choice.id+':spend',t,trigger.id,Number(trigger.data.amount),dieRollerFromRandom(random)(20),trigger.actorId)],events:[],trace:[]};
 }
 if(choice.actionId===DELIBERATE_DEATH)return {status:'finished',changes:[deliberateDeathPayment(choice)],events:[],trace:[]};
 if(choice.actionId===RESILIENT_CHASSIS)return {status:'finished',changes:[change(choice.id+':protect','strike.resilient-chassis',t.id,{amount:trigger.data.amount})],events:[],trace:[]};
 if(armorTalisman(choice.actionId)?.survive)return {status:'finished',changes:[change(choice.id+':choice','strike.ferocity-choice',t.id,{talisman:choice.actionId})],events:[],trace:[]};
 if(choice.actionId==='reaction:orc-ferocity')return {status:'finished',changes:[change(choice.id+':choice','strike.ferocity-choice',t.id,{})],events:[],trace:[]}; // payment is atomic with damage settlement below
 if(trigger.data.window==='hero'&&typeof trigger.data.weaponId==='string'&&choice.actionId.startsWith('spells:')){
   return {status:'finished',changes:[change(choice.id+':spend','strike.focus-reroll',t.id,{spellId:choice.actionId,weaponId:trigger.data.weaponId,eventId:trigger.id})],events:[],trace:[]};
 }
 if(choice.actionId===AMPED_GUIDANCE)return {status:'finished',changes:[ampedGuidancePayment(choice.id+':spend',choice.reactorId,trigger.actorId,trigger.id)],events:[],trace:[]};
 if(choice.actionId==='fortune:hero-point')return {status:'finished',changes:[change(choice.id+':spend','strike.hero',t.id,{})],events:[],trace:[]};
 if(choice.actionId===INTERPOSE)return {status:'finished',changes:[interposePayment(state,choice,trigger)],events:[],trace:[]};
 const defense=entryDefensePayment(t,choice,trigger);
 if(defense)return {status:'finished',changes:[defense],events:[],trace:[]};
 if(choice.actionId===FLASHY_DODGE)return {status:'finished',changes:[flashyDodgePayment(choice.id+':spend',t.id,trigger.actorId,trigger.id)],events:[],trace:[]};
 if(choice.actionId===GUARDIANS_DEFLECTION)return {status:'finished',changes:[guardiansDeflectionPayment(choice.id+':spend',choice.reactorId,trigger.id,geometry.turnOwnerId)],events:[],trace:[]};
 if(choice.actionId===SCARS_OF_STEEL)return {status:'finished',changes:[scarsOfSteelPayment(choice.id+':spend',t,trigger.id)],events:[],trace:[]};
 if(isPublishedReaction(choice.actionId)){
   const attacker=target(state,trigger.actorId)!;
   if(publishedReactionRolls(choice.actionId)&&!random)throw Error('Missing reaction RNG');
   const natural=publishedReactionRolls(choice.actionId)?dieRollerFromRandom(random!)(20):undefined,result=natural===undefined?undefined:publishedReactionResult(choice.actionId,t,attacker,natural);
   return {status:'finished',changes:publishedReactionChanges(choice.id+':spend',t,choice.actionId,trigger.id,attacker,attacker.weapons.find(w=>w.id===trigger.data.weaponId),reactionClock(geometry),natural,{...(Array.isArray(trigger.data.packets)?{packets:trigger.data.packets as unknown as PendingStrikeDamage['packets']}:{}),...(geometry.turnOwnerId?{turnOwnerId:geometry.turnOwnerId}:{}),...(random?{roll:dieRollerFromRandom(random)}:{})}),trace:[],
    events:result?[{id:choice.id+':check',type:'check.after',transactionId:trigger.transactionId,actorId:t.id,actionId:choice.actionId,targetIds:[attacker.id],...(trigger.instance?{instance:trigger.instance}:{}),data:{kind:'class-feat',label:result.name,detail:result.detail}}]:[]};
 }
 if(choice.actionId===REACTIVE_DISMISSAL)return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'reactiveDismissal',trigger.id,reactiveDismissalReduction(state,t))],events:[],trace:[]};
 if(choice.actionId===L4_DEFENSIVE_REACTION_ACTIONS.farabellusFlip)return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'farabellusFlip',trigger.id,2)],events:[],trace:[]};
 if(choice.actionId===L4_DEFENSIVE_REACTION_ACTIONS.hitTheDirt)return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'hitTheDirt',trigger.id,2)],events:[],trace:[]};
 if(choice.actionId===L4_DEFENSIVE_REACTION_ACTIONS.emergencyTarge)return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'emergencyTarge',trigger.id),change(choice.id+':raise','strike.raiseShield',t.id,{})],events:[],trace:[]};
 if(choice.actionId===L4_DEFENSIVE_REACTION_ACTIONS.deflectingWave){
   const resistance=l4DamageReactionResistance(t,'deflectingWave',(trigger.data.packets??[]) as unknown as PendingStrikeDamage['packets']);
   return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'deflectingWave',trigger.id,resistance)],events:[],trace:[]};
 }
 if(choice.actionId===L4_DEFENSIVE_REACTION_ACTIONS.voidSiphon){
   const resistance=l4DamageReactionResistance(t,'voidSiphon',(trigger.data.packets??[]) as unknown as PendingStrikeDamage['packets']);
   return {status:'finished',changes:[l4DefensiveReactionPayment(choice.id+':spend',t.id,'voidSiphon',trigger.id,resistance)],events:[],trace:[]};
 }
 if(choice.actionId===DEFLECT_PROJECTILE)return {status:'finished',changes:[deflectProjectilePayment(choice.id+':spend',t.id,trigger.actorId,trigger.id)],events:[],trace:[]};
 if(choice.actionId===SWEEPING_FAN_BLOCK)return {status:'finished',changes:[sweepingFanBlockPayment(choice.id+':spend',t.id,trigger.actorId,String(trigger.data.weaponId),trigger.id)],events:[],trace:[]};
 const holder=state.find(c=>c.id===trigger.targetIds[0]),spellBlock=holder&&magicShieldBlocks(state,holder).find(b=>b.actionId===choice.actionId&&b.reactorId===choice.reactorId);
 if(spellBlock)return {status:'finished',changes:[change(choice.id+':block','strike.magic-shield',holder.id,{hardness:spellBlock.hardness,...(geometry.nowSeconds===undefined?{}:{nowSeconds:geometry.nowSeconds})})],events:[],trace:[]};
 const restricted=choice.actionId==='reaction:shield-block'&&guardianRestrictedReactionEligible(t,{id:choice.actionId,traits:[]},geometry.encounter.id);
 const changes=[restricted?change(choice.id+':spend','strike.restricted-reaction',t.id,{actionId:choice.actionId,encounterId:geometry.encounter.id}):change(choice.id+':spend','strike.reaction',t.id,{})];
 if(choice.actionId==='reaction:cringe'){
   changes.push(change(choice.id+':cringe','strike.cringe-choice',t.id,{penalty:cringeDamagePenalty(t)}));
   changes.push(sourceImmunityChange(choice.id+':immune',{id:CRINGE_IMMUNITY,kind:'feat',name:'Cringe'},t.id,trigger.actorId,combatImmunityClock(geometry)));
 }
 if(choice.actionId==='reaction:reactive-shield')changes.push(change(choice.id+':raise','strike.raiseShield',t.id,{}));
 if(choice.actionId==='reaction:shield-block'){
   const packets=trigger.data.packets as unknown as PendingStrikeDamage['packets'];
   const physical=physicalAmount(trigger,t),resisted=Math.min(emblazonedShieldResistance(t),packets.reduce((n,p)=>n+(physicalDamage(p.type)?0:shieldBlocks(t,p.type)?p.amount:0),0));
   const shield=t.shield!;
   const hardness=shieldBlockHardness(t,{damageType:trigger.data.damageType,rangedWeapon:trigger.data.rangedWeapon});
   const origin=target(state,trigger.actorId);
   const baseWeapon=origin?.weapons.find(w=>w.id===trigger.data.weaponId),weapon=baseWeapon&&variantRangedWeapon(trigger.instance?.actionId??trigger.actionId,baseWeapon);
   const shieldDamageOverride=origin?razingShieldDamage(origin,weapon,physical,hardness):undefined;
   const shieldTakes=shieldDamageOverride??(resisted?Math.max(0,physical-hardness-resisted):undefined);
   const block=resolveShieldBlock({blockableDamage:physical,hardness,shieldDamageOverride:shieldTakes,shield:{hp:shield.currentHp,temporaryPatch:shield.temporaryPatch,brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)}});
   changes.push(change(choice.id+':shield','strike.shield',t.id,{hp:block.shieldHP!,broken:block.broken,...stoppedBlow(t,'blocks',trigger.actorId,weapon)}));
   const aggressive=aggressiveBlockChange(state,choice.id+':aggressive-block',t.id,trigger.actorId,geometry);
   if(aggressive)changes.push(aggressive);
 }
 return {status:'finished',changes,events:[],trace:[]};
}

export function applyCringePenalty(packets:PendingStrikeDamage['packets'],penalty:number):PendingStrikeDamage['packets']{
 if(penalty<=0||!packets.length)return packets;
 const total=packets.reduce((n,p)=>n+p.amount,0);
 let drop=Math.min(penalty,Math.max(0,total-1));
 return packets.flatMap((p,index)=>{
  const cut=Math.min(drop,index===0?Math.max(0,p.amount-(packets.length===1?1:0)):p.amount);
  drop-=cut;
  const amount=p.amount-cut;
  if(amount<=0)return [];
  return [{...p,amount,...(p.precision!==undefined?{precision:Math.min(p.precision,amount)}:{})}];
 });
}
