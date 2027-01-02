import {AFTER_ATTACK_RESPONSE} from './attackResponseSpells';
import {WOUNDED_RAGE_WINDOW} from './rage';
import {championTriggerData} from './championStrikeReaction';
import {strikeDamageInput} from './strikeDamageInput';
import {ordinaryDeathEvent} from './ownedDeathReaction';
import {YOURE_NEXT_WINDOW,reducedEnemyToZero} from './youreNext';
import {RAPID_RESPONSE_WINDOW,reducedAllyToZero} from './rapidResponse';
import {CLEVER_GAMBIT_WINDOW} from './cleverGambit';
import type {Combatant} from '../../../types/pf2e';
import {planEntryDefenseStep} from './entryDefenseReactions';
import type {RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeInput,PhaseResult} from './strikeWindows';
import {planHostileConditionExpiry} from './hostileConditionExpiry';
import {STRIKE,strikeSource,finishStrikeDamage,type StrikeGeometry,type PendingStrikeDamage} from './atomicStrike';
import {rawPhysicalInterceptPackets} from './guardianIntercept';
import {rawGuardianRedirectPackets} from './damageRedirection';
import {defensiveCandidates} from './strikeDefensiveReactions';
import {settleSplashQueue} from './strikeSplashWindows';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {magicShieldHardnessFor} from './magicShieldBlock';
import {shieldBlockHardness} from '../../playerRules';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {REACTION_SPELL_WINDOW} from './reactionSpells';
import {mayRedirectDamage} from './protectorsSacrifice';
import {target,json,event} from './strikeWindowEvents';
import {finisherIds,planFinisherAftermath} from './swashbucklerFinishers';
import {applyStrikeChange} from './strikeChanges';

/** What is left of this Strike's damage after every defence chosen so far. */
export const strikeDamageLeft=(state:readonly Combatant[],plan:PendingStrikeDamage,geometry:StrikeGeometry)=>
 applyCombatDamage([...state],strikeDamageInput(plan,geometry.nowSeconds,geometry.tileMap),plan.turnOwnerId,()=>1).damage;
/** Protector's Sacrifice comes after the target's own defences and before it would drop. It is offered once for each hit. */
export function sacrificeWindow(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,changes:readonly StateChange[]=[],events:readonly RuleEvent[]=[]):PhaseResult|undefined{
 if(!geometry.defensiveWindows||plan.sacrificeOffered||plan.lifelinkOwnerId||plan.orcFerocity||plan.splashFollowup||input.targetId!==plan.targetId||!mayRedirectDamage(state,plan.targetId))return;
 const trigger=event(input,'damage.before',{window:'protectors-sacrifice',responsePolicy:'first-accepted',amount:strikeDamageLeft(state,plan,geometry),critical:plan.critical,nonlethal:plan.nonlethal===true});
 return defensiveCandidates(state,trigger,geometry).length?{status:'window',event:trigger,continuation:json({kind:'protectors-sacrifice',input,plan:{...plan,sacrificeOffered:true}}),changes,events:events.filter(e=>e.type!=='damage.before'),trace:[]}:undefined;
}
export function finishDamageAndSplash(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[]=[],priorEvents:readonly RuleEvent[]=[]):PhaseResult{
 const redirect=sacrificeWindow(state,input,plan,geometry,priorChanges,priorEvents);
 if(redirect)return redirect;
 const settled=finishStrikeDamage(state,input.instance,plan,random,geometry.regeneration,geometry);
 // Finisher riders that depend on the settled damage (off-guard, Finishing Follow-Through).
 const aftermath=plan.targetId===input.targetId?planFinisherAftermath(input.instance.id+':finisher-aftermath',input.instance.actionId,target(state,plan.targetId),target(settled.state,plan.targetId),target(settled.state,input.instance.actorId),geometry.turnOwnerId):undefined;
 const done=aftermath?{...settled,changes:[...settled.changes,aftermath],state:applyStrikeChange(settled.state,aftermath,geometry.regeneration,geometry.encounter.id,geometry)}:settled;
 const changes=[...priorChanges,...done.changes],events=[...priorEvents,...done.events.map(e=>({...e,...(input.parentEventId?{parentEventId:input.parentEventId}:{}),...(e.type==='damage.after'&&e.actorId===input.instance.actorId&&e.targetIds[0]===input.targetId&&!plan.splashFollowup&&plan.packets.length>0&&plan.packets.every(p=>['piercing','slashing'].includes(p.type))?{data:{...e.data,bloodDamage:true}}:{})}))];
 // A direct ordinary lethal Strike settles first. Then the shared reaction
 // driver offers corpse-space creation; the damage is not replayed.
 const death=geometry.defensiveWindows&&!geometry.regeneration?.grants.length&&!geometry.reviewedAuras&&!geometry.reviewedStrikeRiders&&!geometry.ownedEntityStrikeActorId&&!input.activity&&!plan.splashFollowup&&!plan.boneArmor&&!plan.affliction&&!plan.saveRider&&plan.targetId===input.targetId?ordinaryDeathEvent(state,done.state,input.instance,plan.targetId,plan.nonlethal===true):undefined;
 if(death){
  if(defensiveCandidates(done.state,death,geometry).length)return {status:'window',event:death,continuation:json({kind:'death-placement',input}),changes,events,trace:[]};
  events.push(death);
 }
 const next=reducedEnemyToZero(target(state,plan.targetId),target(done.state,plan.targetId))?youreNextWindow(done.state,input,geometry):undefined;
 if(next)return {status:'window',event:next,continuation:json({kind:'youre-next',input}),changes,events,trace:[]};
 const hurt=!plan.splashFollowup&&input.targetId===plan.targetId?done.events.find(e=>e.type==='damage.after'&&e.actionId===STRIKE&&e.actorId===input.instance.actorId&&e.targetIds[0]===plan.targetId&&Number(e.data.amount)>0):undefined;
 if(hurt){
  const dutiful=!plan.lifelinkOwnerId;
  // Wounded Rage: the barbarian this Strike damaged can Rage as a reaction.
  if(responseWindowsOpen(input,geometry)){
   const trigger=event(input,'damage.after',{window:WOUNDED_RAGE_WINDOW,amount:hurt.data.amount});
   if(defensiveCandidates(done.state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'wounded-rage',input,dutiful}),changes,events,trace:[]};
  }
  const trigger=dutiful?dutifulRetaliationWindow(done.state,input,hurt.data.amount,geometry):undefined;
  if(trigger)return {status:'window',event:trigger,continuation:json({kind:'dutiful-retaliation',input}),changes,events,trace:[]};
 }
 // Rapid Response: an ally of the target Strides toward them after they drop.
 if(!plan.splashFollowup&&input.targetId===plan.targetId&&reducedAllyToZero(target(state,plan.targetId),target(done.state,plan.targetId))){
  const trigger=rapidResponseWindow(done.state,input,geometry);
  if(trigger)return {status:'window',event:trigger,continuation:json({kind:'rapid-response',input}),changes,events,trace:[]};
 }
 // Clever Gambit: the striker's reaction after a damaging critical hit on an identified creature.
 if(!plan.splashFollowup&&plan.critical&&input.targetId===plan.targetId){
  const gambit=cleverGambitWindow(done.state,input,geometry,done.events);
  if(gambit)return {status:'window',event:gambit,continuation:json({kind:'clever-gambit',input}),changes,events,trace:[]};
 }
 return plan.splashFollowup?settleSplashQueue(done.state,input,plan.splashFollowup,geometry,random,changes,events):finishAllyAttackResponse(done.state,input,geometry,changes,events);
}
export function dutifulRetaliationWindow(state:readonly Combatant[],input:StrikeInput,amount:RuleEvent['data'][string],geometry:StrikeGeometry):RuleEvent|undefined{
 if(!geometry.defensiveWindows||geometry.reviewedAuras||geometry.reviewedStrikeRiders||geometry.regeneration?.grants.length||input.instance.mode!=='ordinary'||input.instance.actionId!==STRIKE||input.activity)return;
 const trigger=event(input,'damage.after',{window:target(state,input.targetId)?.companionKind==='eidolon'?'surprising-anatomy':'dutiful-retaliation',responsePolicy:'first-accepted',amount});
 return defensiveCandidates(state,trigger,geometry).length?trigger:undefined;
}
/** Windows that answer a finished Strike with a weapon, inside or outside a larger activity. */
const responseWindowsOpen=(input:StrikeInput,geometry:StrikeGeometry)=>!!geometry.defensiveWindows&&!geometry.reviewedAuras&&!geometry.reviewedStrikeRiders&&!geometry.regeneration?.grants.length&&!geometry.ownedEntityStrikeActorId&&!!input.weaponId&&
 (input.instance.mode==='ordinary'||input.instance.mode==='subordinate'&&!!input.instance.parentId);
export function cleverGambitWindow(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,settled:readonly RuleEvent[]):RuleEvent|undefined{
 if(!geometry.defensiveWindows||geometry.regeneration?.grants.length||geometry.reviewedAuras||geometry.reviewedStrikeRiders||geometry.ownedEntityStrikeActorId||input.instance.mode!=='ordinary')return;
 const receipt=settled.find(e=>e.type==='damage.after'&&e.actorId===input.instance.actorId&&e.targetIds[0]===input.targetId&&Number(e.data.amount)>0);
 if(!receipt)return;
 const trigger=event(input,'damage.after',{window:CLEVER_GAMBIT_WINDOW,responsePolicy:'first-accepted',amount:receipt.data.amount});
 return defensiveCandidates(state,trigger,geometry).length?trigger:undefined;
}
export function rapidResponseWindow(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry):RuleEvent|undefined{
 if(!geometry.defensiveWindows||geometry.regeneration?.grants.length||geometry.reviewedAuras||geometry.reviewedStrikeRiders||input.instance.actionId!==STRIKE)return;
 const trigger=event(input,'creature.defeated',{window:RAPID_RESPONSE_WINDOW,responsePolicy:'first-accepted'});
 return defensiveCandidates(state,trigger,geometry).length?trigger:undefined;
}
/** You're Next: the striker's own reaction after reducing an enemy to 0 HP.
 * Ordinary root Strikes only, like the corpse-space window above. */
export function youreNextWindow(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry):RuleEvent|undefined{
 if(!geometry.defensiveWindows||geometry.regeneration?.grants.length||geometry.reviewedAuras||geometry.reviewedStrikeRiders||geometry.ownedEntityStrikeActorId||input.activity||input.instance.mode!=='ordinary'||input.instance.actionId!==STRIKE&&!finisherIds.includes(input.instance.actionId))return;
 const trigger=event(input,'creature.defeated',{window:YOURE_NEXT_WINDOW,responsePolicy:'first-accepted'});
 return defensiveCandidates(state,trigger,geometry).length?trigger:undefined;
}
/** An attack on an ally can provoke a retaliatory Strike even on a miss.
 * Only an actual native Strike may open this boundary. Paired activities
 * can carry their already-rolled damage to the parent after the response. */
export function finishAllyAttackResponse(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,changes:readonly StateChange[],events:readonly RuleEvent[],collected?:PendingStrikeDamage,skipAttackResponse=false):PhaseResult{
 if(!skipAttackResponse&&!input.activity&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE){
  const damage=events.find(e=>e.type==='damage.after'&&e.actorId===input.instance.actorId&&e.targetIds[0]===input.targetId&&e.data.bloodDamage===true&&Number(e.data.amount)>0);
  if(damage){const trigger=event(input,'damage.after',{window:AFTER_ATTACK_RESPONSE,weaponId:input.weaponId,amount:damage.data.amount,bloodDamage:true,responsePolicy:'first-accepted'});if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'after-attack-spell',input}),changes,events,trace:[]};}
 }
 const expiry=planHostileConditionExpiry(state,input.instance.id,input.instance.actorId,[input.targetId],strikeSource,true);
 if(expiry.length){state=expiry.reduce((s,c)=>applyStrikeChange(s,c,geometry.regeneration,geometry.encounter.id,geometry),[...state]);changes=[...changes,...expiry];}
 if(input.defenseStepAfter){
  const step=planEntryDefenseStep(state,input.instance,input.targetId,input.instance.actorId,geometry);
  if(step){state=applyStrikeChange(state,step.change,geometry.regeneration,geometry.encounter.id,geometry);changes=[...changes,step.change];events=[...events,step.event];}
 }
 const carry=collected?{collected}:{};
 if(responseWindowsOpen(input,geometry)){
  const trigger=event(input,'check.after',{window:'ally-attacked',responsePolicy:'first-accepted'});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'dutiful-retaliation',input}),changes,events,trace:[],...carry};
 }
 return {status:'finished',changes,events,trace:[],...carry};
}
export function settleDamageWindows(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[],priorEvents:readonly RuleEvent[],skipFamiliar=false,skipIntercept=false,skipChampion=false):PhaseResult{
 if(!skipIntercept&&geometry.defensiveWindows&&!geometry.regeneration?.grants.length&&!geometry.reviewedAuras&&!geometry.reviewedStrikeRiders&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE&&!input.activity&&!plan.persistent.length&&!plan.boneArmor&&!plan.splashFollowup&&!plan.damageSource?.physicalDefenseAlternative&&rawGuardianRedirectPackets(plan.packets,true)){
  const original=target(state,plan.targetId)!;
  const damage=resolveCombatDamageMitigation(state,original,strikeDamageInput(plan,geometry.nowSeconds));
  const trigger=event(input,'damage.before',{window:'redirect',weaponId:input.weaponId,responsePolicy:'first-accepted',packets:json(plan.packets),amount:plan.packets.reduce((n,p)=>n+p.amount,0),...(!plan.affliction&&!plan.saveRider&&damage.total>0?{speakerPrivilegeEligible:true}:{})});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'redirect',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const defender=target(state,plan.targetId)!;
 const mitigated=resolveCombatDamageMitigation(state,defender,strikeDamageInput(plan,geometry.nowSeconds));
 // Ordinary direct damage is redirected before the original target's IWR/hardness is spent.
 if(!skipIntercept&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE&&!input.activity&&!plan.splashFollowup&&!plan.persistent.length&&!plan.boneArmor&&!plan.affliction&&!plan.saveRider&&!plan.damageSource?.physicalDefenseAlternative&&rawPhysicalInterceptPackets(plan.packets)){
  const trigger=event(input,'damage.before',{window:'intercept',packets:json(plan.packets),amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'intercept',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 // Champion's reaction: an enemy's Strike would damage the champion's ally (or the champion).
 if(!skipChampion&&geometry.defensiveWindows&&input.instance.actionId===STRIKE&&!input.activity&&!plan.splashFollowup&&mitigated.total>0){
  const trigger=event(input,'damage.before',championTriggerData(plan,mitigated.total));
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'champion',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 // Spells cast as a reaction to this damage. Each caster is asked once.
 if(geometry.defensiveWindows&&!plan.reactionSpellsOffered&&!plan.lifelinkOwnerId){
  const trigger=event(input,'damage.before',{window:REACTION_SPELL_WINDOW,packets:json(mitigated.mitigatedPackets),amount:mitigated.total});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'reaction-spell',input,plan:{...plan,reactionSpellsOffered:true},skipFamiliar}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const fam=skipFamiliar||!geometry.defensiveWindows||input.instance.mode!=='ordinary'&&!(input.instance.mode==='subordinate'&&input.activity&&!input.activity.collectDamage)?undefined:phaseFamiliarCandidate(state,plan.targetId);
 if(fam&&plan.packets.some(p=>p.amount>0)){
  const e=event(input,'damage.before',{window:'phase-familiar',amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  return {status:'window',event:e,continuation:json({kind:'phase-familiar',input,plan,reactorId:fam.caster.id}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const attackingWeapon=target(state,input.instance.actorId)?.weapons.find(w=>w.id===input.weaponId);
 const attack={damageType:plan.damageType,rangedWeapon:attackingWeapon?.isRanged===true};
 const trigger=event(input,'damage.before',{window:'damage',...(attackingWeapon?{weaponId:attackingWeapon.id}:{}),...attack,packets:json(mitigated.mitigatedPackets),critical:plan.critical,amount:mitigated.total,...(plan.damageSource?.magical===true?{magical:true}:{})});
 const choices=defensiveCandidates(state,trigger,geometry);
 // An ally's shield and the recipient's shield are alternative damage
 // defenses: do not spend a second shield for the same resolved packet.
 const allyBlock=choices.some(c=>c.actionId==='reaction:shield-block'&&c.reactorId!==defender.id);
 if(choices.length)return {status:'window',event:allyBlock?{...trigger,data:{...trigger.data,responsePolicy:'first-accepted'}}:trigger,continuation:json({kind:'damage',input,plan,blockHardness:shieldBlockHardness(defender,attack),magicShieldHardness:magicShieldHardnessFor(defender)}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 const redirected=sacrificeWindow(state,input,plan,geometry,priorChanges,priorEvents);
 if(redirected)return redirected;
 const ferocityTrigger=event(input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
 if(defensiveCandidates(state,ferocityTrigger,geometry).length)return {status:'window',event:ferocityTrigger,continuation:json({kind:'damage',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 return finishDamageAndSplash(state,input,plan,geometry,random,priorChanges,priorEvents);
}
