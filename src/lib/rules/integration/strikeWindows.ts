import {BEFORE_ATTACK_RESPONSE,AFTER_ATTACK_RESPONSE} from './attackResponseSpells';
import {CANCEL_MISFORTUNE_WINDOW} from './nativePrimitiveNextAttackFortune';
import {IMPLEMENT_SWAP_CHANGE,RING_BELL_CHANGE,implementSwapFor} from './implementAdept';
import {WOUNDED_RAGE_WINDOW} from './rage';
import {STRIKE_MISFIRE,MISFIRE_WINDOW} from './weaponMisfire';
import {CROP_WARD} from './cropProtection';
import {driveBackFrom,type DriveBack} from './driveBack';
import {ATTACK_AID,ATTACK_AID_WINDOW} from './attackAid';
import {readyAmmunition} from '../effects/compiledAmmunition';
import {footprintCorners} from '../combat/gridGeometry';
import {bullseyeAimed} from '../combat/levelSixClassFeats';
import {variantIgnoresLesserCover,withActivatedDamage,strikeVariant,variantRangedWeapon} from './strikeVariants';
import {mayChooseSurvival} from '../effects/survivalReaction';
import {CHAMPION_WINDOW,CHAMPION_REACTION_CHANGE,championDamageAdjustment,retributiveStrikeWeapons} from './championStrikeReaction';
import {strikeDamageInput} from './strikeDamageInput';
import {EXPLOIT_BLUNDER_WINDOW} from './exploitBlunder';
import {FLASHY_DODGE_PAYMENT} from './swashbucklerReactions';
import {SCARS_OF_STEEL_PAYMENT} from './scarsOfSteel';
import {UNEXPECTED_SHIFT_PAYMENT} from './ancestryDamageReactions';
import {INTERPOSE_PAYMENT,interposeOffers,type InterposeOffer} from './interpose';
import {ENTRY_DEFENSE_PAYMENT,entryDefenseValues} from './entryDefenseReactions';
import {L4_DEFENSIVE_REACTION_PAYMENT} from './l4DefensiveReactions';
import {PUBLISHED_REACTION_PAYMENT} from './publishedReactions';
import {AMPED_GUIDANCE_PAYMENT} from './ampedGuidance';
import {GUARDIANS_DEFLECTION_PAYMENT} from './guardiansDeflection';
import {DEFLECT_PROJECTILE_PAYMENT,DEFLECT_PROJECTILE_AC} from './deflectProjectile';
import {RETREATING_FINISHER} from './swashbucklerFinishers';
import {reactionStepPlans} from './publishedScuttle';
import {planPressMove,type PressMoveChoice} from './strikePressMovement';
import {repositionOptions} from '../combat/reposition';
import {meleeReachFt} from '../combat/sizeEffects';
import {FAN_BLOCK_PAYMENT,sweepingFanBlockEligible} from './sweepingFanBlock';
import {SPELL_RETALIATION_WINDOW} from './magusFollowups';
import {retaliationAction,retaliationEligible,retaliationStrikeAction} from './retaliatoryStrike';
import {WORN_REACTION_SPEND} from './wornUses';
import {strikeReactionDebit} from './extraReactions';
import {AFFIXED_WEAPON_WINDOW,AFFIXED_HIT_WINDOW,AFFIXED_WEAPON_ACTIVATION} from './affixedWeaponActivation';
import {classFeatMovementReactionDefense} from '../combat/classFeatPassives';
import {blessedSwiftnessReactionDefense} from '../progression/champion';
import {INTERCEPT_CHANGE,INTERCEPT_CLEAR,applyInterceptChange,interceptRecipient,interceptClearChange,rawPhysicalInterceptPackets} from './guardianIntercept';
import {planHostileConditionExpiry} from './hostileConditionExpiry';
import {openActionDecision,resolveActionDecision,type ActionOption} from '../core/actionDecision';
import {criticalSpecializationActive,criticalDisplacementOptions} from './criticalSpecialization';
import {SHOCK_ARCS,shockArcCandidates} from './propertyRuneRiders';
import {lookupWeaponPropertyRune,weaponRuneGrants} from './propertyRuneCatalog';
import {criticalAxeOptions,criticalChoice as criticalChoiceValue} from './criticalSpecializationFollowups';
import {applyAttackWardSave,attackWardTurnId,planAttackWardSave} from './attackWard';
import {redirectDamageRecipient,rawPhysicalRedirectPackets} from './damageRedirection';
import {REACTION_SPELL_WINDOW,reactionSpellResistances} from './reactionSpells';
import {SACRIFICE_PAYMENT,sacrificeFrom} from './protectorsSacrifice';
import {DELIBERATE_DEATH_PAYMENT,deliberateDeathStrike} from './deliberateDeath';
import {defensiveCandidates,applyDefensiveReaction,applyCringePenalty,TARGET_SWAP_WINDOW,TARGET_SWAP_CHANGE} from './strikeDefensiveReactions';
import {STRIKE_SPLASH,applyStrikeSplashChange,type StrikeSplashFollowup} from './strikeSplashSettlement';
import {AUTHORED_NPC_STOCK,applyAuthoredNpcStockChange} from './npcAttackStock';
export {defensiveCandidates,applyDefensiveReaction} from './strikeDefensiveReactions';
import {settleSplashQueue} from './strikeSplashWindows';
import {nativeRegenerationIssue,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {isMagicShieldHardness} from './magicShieldBlock';
import {affixedActivation} from '../effects/compiledTalismans';
import {nimbleDodgeBonus} from '../effects/compiledDefenses';
import type { Combatant } from '../../../types/pf2e';
import type { ActionInstance,EventResolution,Json,RandomSource,ReactionChoice,ReactionDecision,RuleEvent,StateChange } from '../core/contracts';
import type { PreparedAction } from '../core/actionResolver';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { applyChanges } from '../core/transactions';
import { getTargetVisibilityState,hasCondition,getEffectiveAC } from '../../combatEngine';
import {combatLightsForState} from './wispAbilities';
import {allyShieldBlockFeat} from '../combat/spiritShields';
import { shieldBlockHardness } from '../../playerRules';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import { dieRollerFromRandom } from '../resolution/checks';
import { STRIKE,strikeSource,resolvePilotStrike,settlePendingStrikeRoll,finishStrikeCheck,finishStrikeDamage,applyStrikeChange,strikePilotIssues,type StrikeGeometry,type PendingStrikeDamage,type PendingStrikeCheck } from './atomicStrike';

export type StrikeInput={decisionWindows?:true;instance:ActionInstance;targetId:string;weaponId:string;/** What a reaction Aid gave this attack. */attackAid?:number;/** Crop Protection hit the attacker: +1 circumstance to AC. */cropWard?:true;/** Drive Back shoved the attacker before its roll. */driveBack?:DriveBack;/** Defender's AC reaction Steps after the attack resolves (Wriggle). */defenseStepAfter?:true;sharedAllyId?:string;expendSlot?:string;thrallIds?:readonly string[];retreatStep?:{x:number;y:number};pressMove?:import('../core/contracts').Json;nonlethal?:boolean;damageTypeChoice?:string;criticalChoice?:import('../core/contracts').Json;parentEventId?:string;movementReaction?:boolean;activity?:{/** A failure jams the weapon. */misfires?:boolean;combination?:boolean;magicalStrike?:boolean;map:number;deferMap:boolean;penalty:number;circumstanceAttackBonus?:number;attackModifiers?:import('../resolution/modifiers').NumericModifier[];/** No penalty for attacking while prone. */ignoresProne?:true;collectDamage:boolean;combinedDamageWindow?:boolean;offGuard?:boolean;presetNatural?:number;sharedDamageRolls?:readonly number[];ignoreLesserCoverActorId?:string;damageContributions?:import('./strikeContributions').StrikeDamageContributions}};
/** What a targeting reaction changed besides an AC bonus. */
interface TargetingAnswer {targetDc?:number;flatDc?:number}
type SplashPhase={input:StrikeInput;followup:StrikeSplashFollowup;reactorId:string};
type ChoiceKind=keyof typeof choicePurpose;
type Phase={kind:'after-attack-spell';input:StrikeInput}|{kind:'spell-defense-recharge';input:StrikeInput}|{kind:ChoiceKind;input:StrikeInput;plan:PendingStrikeCheck}|{kind:'reaction-spell';input:StrikeInput;plan:PendingStrikeDamage;skipFamiliar:boolean}|{kind:'amped-guidance';input:StrikeInput;plan:PendingStrikeCheck}|{kind:'affixed-weapon-hit';input:StrikeInput;plan:PendingStrikeCheck}|{kind:'affixed-weapon-activation'|'cancel-misfortune'|'before-attack-spell';input:StrikeInput;dodge:boolean;reactionPaid:boolean;fanBlock?:boolean;flashyDodge?:boolean;deflectProjectile?:boolean;l4AcBonus?:number;answer?:TargetingAnswer}|{kind:'death-placement';input:StrikeInput}|{kind:'youre-next';input:StrikeInput}|{kind:'rapid-response';input:StrikeInput}|{kind:'clever-gambit';input:StrikeInput}|{kind:'exploit-blunder'|'misfire';input:StrikeInput}|{kind:'wounded-rage';input:StrikeInput;dutiful:boolean}|{kind:'attack-aid';input:StrikeInput}|{kind:'dutiful-retaliation';input:StrikeInput}|(SplashPhase&{kind:'splash-familiar'})|(SplashPhase&{kind:'splash-ferocity'})|{kind:'target-swap';input:StrikeInput;reactionPaid:boolean}|{kind:'targeting';input:StrikeInput;reactionPaid:boolean;targetReady?:boolean;defender?:string}|{kind:'intercept'|'redirect'|'cringe'|'protectors-sacrifice';input:StrikeInput;plan:PendingStrikeDamage}|{kind:'phase-familiar';input:StrikeInput;plan:PendingStrikeDamage;reactorId:string}|{kind:'champion';input:StrikeInput;plan:PendingStrikeDamage}|{kind:'damage';input:StrikeInput;plan:PendingStrikeDamage;blockHardness?:number;magicShieldHardness?:number}|{kind:'hero'|'reactive-shield';input:StrikeInput;plan:PendingStrikeCheck};
export type StrikePhaseKind=Phase['kind'];
export type PhaseResult={status:'finished';changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly [];collected?:PendingStrikeDamage}|{status:'window';event:RuleEvent;continuation:Json;changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly [];collected?:PendingStrikeDamage};
import {target,json,event} from './strikeWindowEvents';
export const settleStrikeChange=(s:readonly Combatant[],c:StateChange,g:StrikeGeometry):Combatant[]=>[...mutateStrike(s,c,g)];
const mutateStrike=(s:readonly Combatant[],c:StateChange,geometry?:StrikeGeometry)=>{
 if(c.type===INTERCEPT_CHANGE||c.type===INTERCEPT_CLEAR){if(!geometry)throw Error('Missing intercept geometry');return applyInterceptChange(s,c,geometry);}
 if(c.type===STRIKE_SPLASH){if(!geometry)throw Error('Missing splash geometry');return applyStrikeSplashChange(s,c,geometry);}
 if(c.type===AUTHORED_NPC_STOCK){if(!geometry)throw Error('Missing authored stock geometry');return applyAuthoredNpcStockChange(s,c,geometry);}
 return applyStrikeChange(s,c,geometry?.regeneration,geometry?.encounter.id,geometry);
};
const apply=(state:readonly Combatant[],changes:readonly StateChange[],geometry?:StrikeGeometry)=>applyChanges([...state],changes,(s,c)=>mutateStrike(s,c,geometry),new Set());
const change=(id:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id,type,entityId,source:strikeSource,data});
import {finishDamageAndSplash,sacrificeWindow,strikeDamageLeft,settleDamageWindows,finishAllyAttackResponse,youreNextWindow,dutifulRetaliationWindow} from './strikeDamageWindows';
function rollPhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,dodge:boolean,reactionPaid:boolean,skipAffixed=false,fanBlock=false,flashyDodge=false,deflectProjectile=false,l4AcBonus=0,answer:TargetingAnswer={},skipCancellation=false,skipAttackResponse=false):PhaseResult{
 if(!skipAffixed&&!input.activity){const trigger=event(input,'check.before',{window:AFFIXED_WEAPON_WINDOW,weaponId:input.weaponId});if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'affixed-weapon-activation',input,dodge,reactionPaid,fanBlock,...(flashyDodge?{flashyDodge}:{}),...(deflectProjectile?{deflectProjectile}:{}),...(l4AcBonus?{l4AcBonus}:{}),...(Object.keys(answer).length?{answer}:{})}),changes:[],events:[],trace:[]};}
 if(!skipAttackResponse&&!input.activity&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE){
  const trigger=event(input,'check.before',{window:BEFORE_ATTACK_RESPONSE,weaponId:input.weaponId,responsePolicy:'first-accepted'});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'before-attack-spell',input,dodge,reactionPaid,fanBlock,flashyDodge,deflectProjectile,l4AcBonus,answer}),changes:[],events:[],trace:[]};
 }
 if(!skipCancellation&&!input.activity&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE){
  const trigger=event(input,'check.before',{window:CANCEL_MISFORTUNE_WINDOW,weaponId:input.weaponId});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'cancel-misfortune',input,dodge,reactionPaid,fanBlock,flashyDodge,deflectProjectile,l4AcBonus,answer}),changes:[],events:[],trace:[]};
 }
 const result=resolvePilotStrike(state,input.instance,input.targetId,input.weaponId,geometry,random,{...answer,dodge,fanBlock,...(flashyDodge?{flashyDodge}:{}),...(deflectProjectile?{deflectProjectile}:{}),...(l4AcBonus||input.cropWard?{l4AcBonus:Math.max(l4AcBonus,input.cropWard?1:0)}:{}),...(input.thrallIds?{thrallIds:input.thrallIds}:{}),...(input.retreatStep?{retreatStep:input.retreatStep}:{}),...(input.sharedAllyId?{sharedAllyId:input.sharedAllyId}:{}),...(input.expendSlot?{expendSlot:input.expendSlot}:{}),...(input.pressMove!==undefined?{pressMove:input.pressMove}:{}),...(input.attackAid?{attackAid:input.attackAid}:{}),...(input.driveBack?{driveBack:input.driveBack}:{}),...(input.activity?.misfires?{misfires:true}:{}),deferCheck:true,reactionPaid,movementReaction:input.movementReaction,nonlethal:input.nonlethal,damageTypeChoice:input.damageTypeChoice,...(input.criticalChoice!==undefined?{criticalChoice:input.criticalChoice}:{}),individualDamageWindow:!!input.activity&&(!input.activity.collectDamage||input.activity.combinedDamageWindow===true),...(input.activity?{combination:input.activity.combination,magicalStrike:input.activity.magicalStrike,mapOverride:input.activity.map,deferMap:input.activity.deferMap,attackBonusMod:input.activity.penalty,...(input.activity.circumstanceAttackBonus||input.activity.attackModifiers?.length||input.activity.ignoresProne?{checkContributions:{...(input.activity.ignoresProne?{modifierAdjustments:[{id:'activity:ignores-prone',priority:60,target:{source:'prone'},mode:'suppress' as const,reason:'Attacks from the ground'}]}:{}),modifiers:[...(input.activity.circumstanceAttackBonus?[{source:'Beast’s Charge',type:'circumstance' as const,value:input.activity.circumstanceAttackBonus}]:[]),...(input.activity.attackModifiers??[])]}}:{}),activityOffGuard:input.activity.offGuard===true,...(input.activity.presetNatural!==undefined?{presetNatural:input.activity.presetNatural}:{}),sharedDamageRolls:input.activity.sharedDamageRolls,ignoreLesserCoverActorId:input.activity.ignoreLesserCoverActorId,damageContributions:input.activity.damageContributions}:{})});
 const events=result.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e);
 if(!result.checkPlan)return {status:'finished',changes:[...result.changes,...planHostileConditionExpiry(result.state,input.instance.id,input.instance.actorId,[input.targetId],strikeSource,true)],events,trace:[]};
 const next=outcomePhase(result.state,input,result.checkPlan,geometry,random,true);
 return {...next,changes:[...result.changes,...next.changes],events:[...events,...next.events]};
}
/** A circumstance bonus replaces a smaller one; it never adds to it. An attack against another DC has no use for AC. */
const withCircumstanceAC=(plan:PendingStrikeCheck,bonus:number)=>plan.targetDc!==undefined?plan.ac:plan.ac+Math.max(0,bonus-(plan.circumstanceAC??0));
function outcomePhase(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource,allowHero:boolean):PhaseResult{
 const degree=settlePendingStrikeRoll(plan).degree;
 if(allowHero&&!plan.fortune&&(degree==='failure'||degree==='criticalFailure')){
   const trigger=event(input,'check.degree',{window:'hero',natural:plan.natural,total:plan.natural+plan.bonus,fortune:plan.fortune,degree,weaponId:plan.weaponId});
   if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'hero',input,plan}),changes:[],events:[],trace:[]};
 }
 if(plan.statusLift&&(degree==='failure'||degree==='criticalFailure')&&settlePendingStrikeRoll({...plan,bonus:plan.bonus+plan.statusLift}).degree!==degree){
   const trigger=event(input,'check.degree',{window:'amped-guidance',natural:plan.natural,total:plan.natural+plan.bonus,degree});
   if(defensiveCandidates(state,{...trigger,id:trigger.id+':guidance'},geometry).length)return {status:'window',event:{...trigger,id:trigger.id+':guidance'},continuation:json({kind:'amped-guidance',input,plan}),changes:[],events:[],trace:[]};
 }
 if(degree==='success'||degree==='criticalSuccess'){
   const weapon=variantRangedWeapon(input.instance.actionId,plan.attacker.weapons.find(w=>w.id===plan.weaponId)!);
   // Whether +2 circumstance AC (not stacking with the current circumstance bonus) changes the degree.
   const turns=(bonus:number)=>settlePendingStrikeRoll({...plan,ac:withCircumstanceAC(plan,bonus)}).degree!==degree;
   const plusTwo=turns(2),defender=target(state,input.targetId),turning=defender?entryDefenseValues(defender).filter(turns):[],interpose=defender?interposeOffers(state,defender,plan.attacker).filter(o=>turns(o.value)):[];
   const trigger=event(input,'check.degree',{window:'reactive-shield',weaponId:plan.weaponId,degree:degree==='criticalSuccess'?'critical-success':degree,melee:!weapon.isRanged,rangedWeapon:weapon.isRanged&&!weapon.traits.some(t=>t.toLowerCase()==='unarmed'),offGuard:plan.offGuard,...(plusTwo?{plusTwoCircumstanceChanges:true}:{}),...(interpose.length?{interpose:json(interpose)}:{}),...(turning.length?{turningDefenses:turning,sawAttacker:getTargetVisibilityState(plan.target,plan.attacker,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones).state!=='hidden'}:{})});
   if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'reactive-shield',input,plan}),changes:[],events:[],trace:[]};
 }
 return settleCheck(state,input,plan,geometry,random);
}
/** Only ordinary, interactive root Strikes opt in. Child and headless
 * callers retain their explicit/preexisting automatic choice policies. */
interface CriticalStep {step:string;options:ActionOption[]}
/** The next thing a critical hit still leaves to the player, one question at a time. */
function criticalStep(state:readonly Combatant[],input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry):CriticalStep|undefined{
 if(!input.decisionWindows||input.activity||input.instance.mode!=='ordinary'||settlePendingStrikeRoll(check).degree!=='criticalSuccess')return;
 const actor=target(state,input.instance.actorId),recipient=target(state,input.targetId),weapon=actor?.weapons.find(w=>w.id===input.weaponId);
 if(!actor||actor.side!=='pc'||!recipient||!weapon)return;
 const made=check.criticalChoice??{},special=criticalSpecializationActive(check.attacker,weapon,check.target,check.offGuard)||check.grantedCriticalSpecialization===true;
 if(special&&!made.effect&&weaponRuneGrants(weapon,'merciful'))return {step:'effect',options:[
  {key:'specialization',label:'Use the critical specialization effect',value:{effect:'specialization'}},{key:'merciful',label:'Use the merciful rune: Fascinated for 1 minute',value:{effect:'merciful'}}]};
 if(special&&made.effect!=='merciful'&&made.pushFt===undefined&&!made.direction&&!made.splashTargetId){
  const options=weapon.group==='axe'?criticalAxeOptions(state,actor,recipient,weapon,check.natural+check.bonus,geometry):criticalDisplacementOptions(weapon.group);
  if(options.length)return {step:'specialization',options};
 }
 const arcs=made.arcTargetIds??[];
 if(made.arcsChosen||arcs.length>=SHOCK_ARCS||!weapon.propertyRunes.some(r=>lookupWeaponPropertyRune(r.name)?.shockArc))return;
 // With only friends near the target there is nothing worth asking about.
 const near=shockArcCandidates(state,actor,recipient),left=near.filter(c=>!arcs.includes(c.creature.id));
 if(!near.some(c=>c.hostile)||!left.length)return;
 return {step:'arc-'+(arcs.length+1),options:[...left.map(({creature:c,hostile})=>({key:c.id,label:'Electricity arcs to '+c.name+(hostile?'':' (ally)'),value:{arcTargetIds:[...arcs,c.id]},targetId:c.id})),
  {key:'none',label:arcs.length?'No second arc':'No arc',value:{arcTargetIds:[...arcs],arcsChosen:true}}]};
}
/** Retreating Finisher's failure Step: the player picks the square after the
 * failure is known (any legal safe Step). Pre-declared requests keep theirs. */
const choicePurpose={'critical-choice':'choice:critical-specialization','retreat-step':'choice:retreating-finisher-step','press-move':'choice:press-movement','blast-corner':'choice:blast-corner','hit-damage-choice':'choice:hit-damage-type'} as const;
function retreatOptions(state:readonly Combatant[],input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry):ActionOption[]{
 if(!geometry.outcomeWindows||input.instance.actionId!==RETREATING_FINISHER||check.retreatStep||settlePendingStrikeRoll(check).degree!=='failure')return [];
 const actor=target(state,input.instance.actorId);
 if(!actor||actor.side!=='pc')return [];
 return reactionStepPlans(state,actor,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry}).map(p=>({key:p.x+','+p.y,label:'Step to square '+(p.x+1)+', '+(p.y+1),value:{x:p.x,y:p.y}}));
}
/** Fighter press movement after a hit (Brutish Shove, Dragging Strike, Sleek
 * Reposition): the player chooses distance, following and square once the
 * hit is known. A request that declared pressMove keeps its choice. */
function pressOptions(state:readonly Combatant[],input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry):ActionOption[]{
 if(!geometry.outcomeWindows||input.pressMove!==undefined||check.pressMove)return [];
 const degree=settlePendingStrikeRoll(check).degree;
 const plan=planPressMove(input.instance.actionId,check.attacker,check.target,input.weaponId,degree,undefined);
 if(!plan||check.attacker.side!=='pc')return [];
 const o=(key:string,label:string,value:PressMoveChoice):ActionOption=>({key,label,value:value as unknown as Json});
 if(plan.kind==='reposition'){
  const a=target(state,check.attacker.id),t=target(state,check.target.id),w=a?.weapons.find(x=>x.id===input.weaponId);
  if(!a||!t||!w)return [];
  const squares=repositionOptions(a,t,meleeReachFt(a,w),plan.critical?10:5,state,geometry.encounter,geometry.tileMap);
  return [o('none','Leave the target in place',{}),...squares.map(q=>o(q.x+','+q.y,'Reposition the target to square '+(q.x+1)+', '+(q.y+1),{square:{x:q.x,y:q.y}}))];
 }
 if(plan.kind==='pull')return [o('none','Do not pull',{feet:0}),o('pull','Pull 5 ft',{feet:5,follow:false}),o('pull-follow','Pull 5 ft and move with it',{feet:5,follow:true})];
 const feet=plan.critical?[5,10]:[5];
 return [o('none','Do not Shove',{feet:0}),...feet.flatMap(f=>[o('shove-'+f,'Shove '+f+' ft',{feet:f,follow:false}),o('shove-follow-'+f,'Shove '+f+' ft and follow',{feet:f,follow:true})])];
}
/** A burst from activated ammunition starts at a corner of the target's space. */
function blastOptions(check:PendingStrikeCheck,geometry:StrikeGeometry):ActionOption[]{
 const degree=settlePendingStrikeRoll(check).degree;
 if(!geometry.outcomeWindows||check.blastCorner||degree!=='success'&&degree!=='criticalSuccess'||readyAmmunition(check.attacker,check.weaponId)?.piece.area?.shape!=='burst')return [];
 const [nw,ne,sw,se]=footprintCorners(check.target),o=(name:string,p:{x:number;y:number}):ActionOption=>({key:p.x+','+p.y,label:'Blast from the '+name+' corner of the target',value:{x:p.x,y:p.y}});
 return [o('upper left',nw),o('upper right',ne),o('lower left',sw),o('lower right',se)];
}
export function hitDamageOptions(input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry):ActionOption[]{
 const choice=strikeVariant(input.instance.actionId)?.hitDamageChoice,degree=settlePendingStrikeRoll(check).degree;
 if(!choice||check.hitDamageChoice||!geometry.outcomeWindows||input.activity||input.instance.mode!=='ordinary'||check.attacker.side!=='pc'||degree!=='success'&&degree!=='criticalSuccess')return [];
 return [{key:'convert',label:'Deal all damage as '+choice.type,value:'convert'},{key:'protect',label:'Deal normal damage and gain '+choice.temporaryHp(check.attacker)+' temporary HP',value:'protect'}];
}
function settleCheck(state:readonly Combatant[],input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource):PhaseResult{
 const hit=settlePendingStrikeRoll(check).degree;
 if(!check.hitActivationSettled&&!input.activity&&(hit==='success'||hit==='criticalSuccess')){
  const trigger=event(input,'check.degree',{window:AFFIXED_HIT_WINDOW,degree:hit,offGuard:check.offGuard,weaponId:input.weaponId});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'affixed-weapon-hit',input,plan:check}),changes:[],events:[],trace:[]};
 }
 if(hitDamageOptions(input,check,geometry).length)return {status:'window',event:event(input,'check.degree',{window:'hit-damage-choice',degree:hit}),continuation:json({kind:'hit-damage-choice',input,plan:check}),changes:[],events:[],trace:[]};
 const asked=criticalStep(state,input,check,geometry),opened=event(input,'check.degree',{window:'critical-choice',degree:'criticalSuccess'});
 if(asked)return {status:'window',event:{...opened,id:opened.id+':'+asked.step},continuation:json({kind:'critical-choice',input,plan:check}),changes:[],events:[],trace:[]};
 if(pressOptions(state,input,check,geometry).length)return {status:'window',event:event(input,'check.degree',{window:'press-move',degree:settlePendingStrikeRoll(check).degree}),continuation:json({kind:'press-move',input,plan:check}),changes:[],events:[],trace:[]};
 if(blastOptions(check,geometry).length)return {status:'window',event:event(input,'check.degree',{window:'blast-corner',degree:hit}),continuation:json({kind:'blast-corner',input,plan:check}),changes:[],events:[],trace:[]};
 if(retreatOptions(state,input,check,geometry).length)return {status:'window',event:event(input,'check.degree',{window:'retreat-step',degree:'failure'}),continuation:json({kind:'retreat-step',input,plan:check}),changes:[],events:[],trace:[]};
 const result=finishStrikeCheck(state,input.instance,check,geometry,random,true);
 const plan=result.damagePlan;
 const events=result.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e);
 if(!plan&&!result.splashFollowup){
  if(geometry.defensiveWindows&&result.changes.some(c=>c.type===STRIKE_MISFIRE)){
   const trigger=event(input,'check.after',{window:MISFIRE_WINDOW,weaponId:input.weaponId});
   if(defensiveCandidates(result.state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'misfire',input}),changes:result.changes,events,trace:[]};
  }
  // Exploit Blunder: a stratagem target's missed Strike against the investigator.
  const degree=settlePendingStrikeRoll(check).degree;
  if((degree==='failure'||degree==='criticalFailure')&&geometry.defensiveWindows&&!input.activity){
   const trigger=event(input,'check.after',{window:EXPLOIT_BLUNDER_WINDOW,degree});
   if(defensiveCandidates(result.state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'exploit-blunder',input}),changes:result.changes,events,trace:[]};
  }
 }
 if(!plan)return result.splashFollowup?settleSplashQueue(result.state,input,result.splashFollowup,geometry,random,result.changes,events):finishAllyAttackResponse(result.state,input,geometry,result.changes,events);
 // Paired activities settle damage once under the parent. Child checks,
 // fortune, MAP, and hit riders still execute normally.
 const rawTotal=plan.packets.reduce((n,p)=>n+p.amount,0);
 if(plan.critical&&rawTotal>0){
   const cringeTrigger=event(input,'damage.before',{window:'cringe',amount:rawTotal,critical:true});
   if(defensiveCandidates(result.state,cringeTrigger,geometry).length)
     return {status:'window',event:cringeTrigger,continuation:json({kind:'cringe',input,plan}),changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 if(input.activity?.collectDamage)return finishAllyAttackResponse(result.state,input,geometry,result.changes,events.filter(e=>e.type!=='damage.before'),plan);
 return settleDamageWindows(result.state,input,plan,geometry,random,result.changes,events);
}
export function beginStrikePhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,alreadyPaidReaction=false):PhaseResult{
 const reaction=input.instance.mode==='reaction';
 if(alreadyPaidReaction&&!reaction)throw Error('Prepaid reaction requires a reaction child');
 const issues=strikePilotIssues(state,input.instance.actorId,input.targetId,input.weaponId,geometry,input.instance.mode,0,alreadyPaidReaction,input.instance.actionId,!!input.activity&&(!input.activity.collectDamage||input.activity.combinedDamageWindow===true));
 if(issues.length)throw Error(issues.join('; '));
 // Every admitted Strike is a hostile action, even when its check misses.
 const swap=reaction&&implementSwapFor(state,input.instance.actorId,input.weaponId)?[change(input.instance.id+':implement-swap',IMPLEMENT_SWAP_CHANGE,input.instance.actorId,{weaponId:input.weaponId})]:[];
 const expiry=[...swap,...planHostileConditionExpiry(state,input.instance.id,input.instance.actorId,[input.targetId],strikeSource)];
 let working=expiry.length?apply(state,expiry,geometry):state;
 // A spell ward makes the attacker save before attacking; failure wastes the Strike.
 const ward=planAttackWardSave(working,input.instance.id,input.instance.actorId,input.targetId,attackWardTurnId(geometry.round,geometry.turnOwnerId),dieRollerFromRandom(random),strikeSource);
 if(ward){
   working=applyAttackWardSave(working,ward.change);
   const wardEvent=event(input,'check.after',{kind:'save',save:'will',natural:ward.natural,total:ward.total,dc:ward.dc,degree:ward.degree,window:'attack-ward'});
   if(!ward.proceeds){
     const reactionDebit=reaction&&!alreadyPaidReaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,strikeReactionDebit(working.find(a=>a.id===input.instance.actorId)!,working.find(a=>a.id===input.instance.actorId)!.weapons.find(w=>w.id===input.weaponId)!,geometry.encounter.id))]:[];
     return {status:'finished',changes:[...expiry,ward.change,...reactionDebit,...planHostileConditionExpiry(working,input.instance.id,input.instance.actorId,[input.targetId],strikeSource,true)],events:[wardEvent],trace:[]};
   }
   expiry.push(ward.change);
 }
 const aid={...event(input,'check.before',{window:ATTACK_AID_WINDOW,weaponId:input.weaponId,responsePolicy:'first-accepted'}),id:input.instance.id+':attack-aid'};
 if(!reaction&&defensiveCandidates(working,aid,geometry).length)return {status:'window',event:aid,continuation:json({kind:'attack-aid',input}),changes:expiry,events:[],trace:[]};
 const result=targetingPhase(working,input,geometry,random,alreadyPaidReaction);
 return {...result,changes:[...expiry,...result.changes]};
}
function targetingPhase(working:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,alreadyPaidReaction:boolean,swapOffered=false):PhaseResult{
 const reaction=input.instance.mode==='reaction';
 if(!swapOffered){
  const swap=event(input,'check.before',{window:TARGET_SWAP_WINDOW,weaponId:input.weaponId});
  if(defensiveCandidates(working,swap,geometry).length){
   const changes=reaction&&!alreadyPaidReaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,strikeReactionDebit(working.find(a=>a.id===input.instance.actorId)!,working.find(a=>a.id===input.instance.actorId)!.weapons.find(w=>w.id===input.weaponId)!,geometry.encounter.id))]:[];
   return {status:'window',event:swap,continuation:json({kind:'target-swap',input,reactionPaid:reaction}),changes,events:[],trace:[]};
  }
 }
 const trigger=event(input,'check.before',{window:'targeting',weaponId:input.weaponId});
 const options=defensiveCandidates(working,trigger,geometry);
 if(options.length){
   const changes=[...(reaction&&!alreadyPaidReaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,strikeReactionDebit(working.find(a=>a.id===input.instance.actorId)!,working.find(a=>a.id===input.instance.actorId)!.weapons.find(w=>w.id===input.weaponId)!,geometry.encounter.id))]:[])];
   return {status:'window',event:trigger,continuation:json({kind:'targeting',input,targetReady:working.find(a=>a.id===input.targetId)?.reactionAvailable===true,reactionPaid:reaction||alreadyPaidReaction,...(options[0].actionId==='reaction:defend-mount'?{defender:options[0].reactorId}:{})}),changes,events:[],trace:[]};
 }
 return rollPhase(working,input,geometry,random,false,alreadyPaidReaction);
}
/** Resume against the transaction's frozen working state. */
export function resumeStrikePhase(state:readonly Combatant[],saved:Json,trigger:RuleEvent,geometry:StrikeGeometry,random:RandomSource,reactionChanges:readonly StateChange[]=[]):PhaseResult{
 const phase=saved as unknown as Phase;
 if(!phase||!phase.input||trigger.instance?.id!==phase.input.instance.id||trigger.targetIds[0]!==((phase.kind==='splash-familiar'||phase.kind==='splash-ferocity')?phase.followup.recipientIds[0]:phase.input.targetId))throw Error('Invalid Strike continuation');
 const issue=nativeRegenerationIssue(state,geometry.encounter.id,geometry.regeneration);
 if(issue)throw Error(issue);
 if(phase.kind==='after-attack-spell'){
  if(trigger.data.window!==AFTER_ATTACK_RESPONSE||trigger.type!=='damage.after')throw Error('Invalid post-attack spell continuation');
  return finishAllyAttackResponse(state,phase.input,geometry,[],[],undefined,true);
 }
 if(phase.kind==='before-attack-spell'){
  if(trigger.data.window!==BEFORE_ATTACK_RESPONSE||trigger.type!=='check.before'||trigger.data.weaponId!==phase.input.weaponId)throw Error('Invalid pre-attack spell continuation');
  return rollPhase(state,phase.input,geometry,random,phase.dodge,phase.reactionPaid,true,phase.fanBlock===true,phase.flashyDodge===true,phase.deflectProjectile===true,phase.l4AcBonus??0,phase.answer,false,true);
 }
 if(phase.kind==='cancel-misfortune'){
  if(trigger.data.window!==CANCEL_MISFORTUNE_WINDOW||trigger.data.weaponId!==phase.input.weaponId||trigger.type!=='check.before')throw Error('Invalid misfortune cancellation continuation');
  return rollPhase(state,phase.input,geometry,random,phase.dodge,phase.reactionPaid,true,phase.fanBlock===true,phase.flashyDodge===true,phase.deflectProjectile===true,phase.l4AcBonus??0,phase.answer,true,true);
 }
 if(phase.kind==='affixed-weapon-activation'){
  if(trigger.data.window!==AFFIXED_WEAPON_WINDOW||trigger.data.weaponId!==phase.input.weaponId||trigger.type!=='check.before')throw Error('Invalid affixed activation continuation');
  return rollPhase(state,phase.input,geometry,random,phase.dodge,phase.reactionPaid,true,phase.fanBlock===true,phase.flashyDodge===true,phase.deflectProjectile===true,phase.l4AcBonus??0,phase.answer);
 }
 if(phase.kind==='affixed-weapon-hit'){
  if(trigger.data.window!==AFFIXED_HIT_WINDOW||trigger.data.weaponId!==phase.input.weaponId||trigger.type!=='check.degree')throw Error('Invalid affixed hit continuation');
  const paid=reactionChanges.filter(c=>c.type===AFFIXED_WEAPON_ACTIVATION),activation=affixedActivation(paid[0]?.source.id),damage=activation?.damage;
  const attacks=paid[0]?.entityId===phase.input.instance.actorId,lent=attacks&&!!activation?.ghostTouch,grudge=paid[0]?.entityId===phase.input.targetId&&!!activation?.damageBonus;
  if(paid.length>1||paid.length&&(!grudge&&!(attacks&&(damage||activation?.criticalSpecialization||lent))||paid[0].data.eventId!==trigger.id))throw Error('Invalid affixed hit receipt');
  // The triggering hit already has the rune the talisman just lent its weapon.
  const armed=lent?target(state,phase.input.instance.actorId):undefined;
  return settleCheck(state,phase.input,{...phase.plan,hitActivationSettled:true,...(activation?.criticalSpecialization?{grantedCriticalSpecialization:true as const}:{}),...(armed?{attacker:{...phase.plan.attacker,conditions:armed.conditions,consumables:armed.consumables}}:{}),...(damage?{damageContributions:withActivatedDamage(phase.plan.damageContributions,damage)}:{})},geometry,random);
 }
 if(phase.kind==='spell-defense-recharge'){
  const capture=trigger.data.window==='spell-defense-capture',suffix=capture?':spell-defense-capture':':spell-defense-recharge';
  if(!capture&&trigger.data.window!==SPELL_RETALIATION_WINDOW||trigger.data.kind!=='spell-attack'||trigger.data.hit!==false||!trigger.id.endsWith(suffix))throw Error('Invalid spell defense response window');
  if(!capture&&trigger.data.harmful===true){
   const next:RuleEvent={...trigger,id:trigger.id.replace(/:spell-defense-recharge$/,':spell-defense-capture'),data:{...trigger.data,window:'spell-defense-capture'}};
   if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'spell-defense-recharge',input:phase.input}),changes:[],events:[],trace:[]};
  }
  const next:RuleEvent={...trigger,id:trigger.id.slice(0,-suffix.length)+':ally-attacked',data:{window:'ally-attacked',kind:'spell-attack',responsePolicy:'first-accepted'}};
  return defensiveCandidates(state,next,geometry).length?{status:'window',event:next,continuation:json({kind:'dutiful-retaliation',input:phase.input}),changes:[],events:[],trace:[]}:{status:'finished',changes:[],events:[],trace:[]};
 }
 if(phase.kind==='dutiful-retaliation'){
  const retaliation=retaliationAction(trigger);
  if(!retaliation)throw Error('Invalid retaliatory Strike window');
  const paid=reactionChanges.filter(c=>c.type==='strike.reaction');
  if(!paid.length)return {status:'finished',changes:[],events:[],trace:[]};
  if(paid.length!==1)throw Error('Duplicate retaliation payment');
  const reactor=target(state,paid[0].entityId),enemy=target(state,trigger.actorId);
  const choiceId=paid[0].id.replace(/:spend$/,'');
  const parts=JSON.parse(choiceId) as string[];
  const weapon=reactor?.weapons.find(w=>w.id===parts[3]);
  const ally=target(state,trigger.targetIds[0]);
  if(!reactor||!enemy||!ally||!weapon||parts[0]!==trigger.id||parts[1]!==reactor.id||parts[2]!==retaliation||!retaliationEligible(state,reactor,enemy,ally,weapon,trigger,true))throw Error('Invalid retaliation receipt');
  const parent=phase.input.instance;
  return beginStrikePhase(state,{instance:{id:trigger.id+':retaliation',rootId:parent.rootId,parentId:parent.id,actorId:reactor.id,actionId:retaliationStrikeAction(retaliation),mode:'reaction'},targetId:enemy.id,weaponId:weapon.id,parentEventId:trigger.id},geometry,random,true);
 }
 if(phase.kind==='death-placement'){
  if(trigger.type!=='creature.defeated'||trigger.data.window!=='inevitable-return'||trigger.data.death!==true)throw Error('Invalid death placement continuation');
  // The death window proved the lethal transition; You're Next may follow.
  const next=youreNextWindow(state,phase.input,geometry);
  return next?{status:'window',event:next,continuation:json({kind:'youre-next',input:phase.input}),changes:[],events:[],trace:[]}:{status:'finished',changes:[],events:[],trace:[]};
 }
 if(phase.kind==='wounded-rage'){
  if(trigger.type!=='damage.after'||trigger.data.window!==WOUNDED_RAGE_WINDOW)throw Error('Invalid Wounded Rage continuation');
  const next=phase.dutiful?dutifulRetaliationWindow(state,phase.input,trigger.data.amount,geometry):undefined;
  return next?{status:'window',event:next,continuation:json({kind:'dutiful-retaliation',input:phase.input}),changes:[],events:[],trace:[]}:finishAllyAttackResponse(state,phase.input,geometry,[],[]);
 }
 if(phase.kind==='misfire'){
  if(trigger.data.window!==MISFIRE_WINDOW)throw Error('Invalid misfire continuation');
  return finishAllyAttackResponse(state,phase.input,geometry,[],[]);
 }
 if(phase.kind==='attack-aid'){
  if(trigger.data.window!==ATTACK_AID_WINDOW)throw Error('Invalid Aid continuation');
  const paid=reactionChanges.find(c=>c.type===ATTACK_AID&&c.data.eventId===trigger.id);
  const striker=target(state,phase.input.instance.actorId);
  // Crop Protection's Strike can drop the attacker before its own attack is rolled.
  if(!striker||striker.defeated||striker.currentHp<=0)return {status:'finished',changes:[],events:[],trace:[]};
  const driven=driveBackFrom(reactionChanges,trigger.id);
  const warded=reactionChanges.some(c=>c.type===CROP_WARD&&c.data.eventId===trigger.id);
  return targetingPhase(state,{...phase.input,...(paid?{attackAid:Number(paid.data.value)}:{}),...(warded?{cropWard:true as const}:{}),...(driven?{driveBack:driven}:{})},geometry,random,false);
 }
 if(phase.kind==='exploit-blunder'){
  if(trigger.type!=='check.after'||trigger.data.window!==EXPLOIT_BLUNDER_WINDOW)throw Error('Invalid Exploit Blunder continuation');
  return finishAllyAttackResponse(state,phase.input,geometry,[],[]);
 }
 if(phase.kind==='clever-gambit'){
  if(trigger.type!=='damage.after'||trigger.data.window!=='clever-gambit')throw Error('Invalid Clever Gambit continuation');
  return finishAllyAttackResponse(state,phase.input,geometry,[],[]);
 }
 if(phase.kind==='rapid-response'){
  if(trigger.type!=='creature.defeated'||trigger.data.window!=='rapid-response')throw Error('Invalid Rapid Response continuation');
  return finishAllyAttackResponse(state,phase.input,geometry,[],[]);
 }
 if(phase.kind==='youre-next'){
  if(trigger.type!=='creature.defeated'||trigger.data.window!=='youre-next')throw Error("Invalid You're Next continuation");
  return {status:'finished',changes:[],events:[],trace:[]};
 }
 if(phase.kind==='splash-ferocity'){
  const id=phase.followup.recipientIds[0];
  if(trigger.data.window!=='ferocity'||trigger.data.splash!==true||trigger.id!==phase.input.instance.id+':splash-ferocity:'+id||phase.reactorId!==id)throw Error('Invalid splash Ferocity response');
  return settleSplashQueue(state,phase.input,phase.followup,geometry,random,[],[],-1,true);
 }
 if(phase.kind==='splash-familiar'){
  if(trigger.data.window!=='phase-familiar'||trigger.data.splash!==true||trigger.id!==phase.input.instance.id+':splash-window:'+phase.followup.recipientIds[0])throw Error('Invalid splash response');
  const paid=reactionChanges.find(c=>c.type==='strike.phase-familiar'&&c.entityId===phase.reactorId&&c.data.targetId===trigger.targetIds[0]);
  // A declined response skips this recipient's window but supplies no resistance.
  return settleSplashQueue(state,phase.input,phase.followup,geometry,random,[],[],paid?Number(paid.data.resistance):-1);
 }
 if(phase.kind==='reaction-spell'){
  if(trigger.data.window!==REACTION_SPELL_WINDOW)throw Error('Invalid reaction spell continuation');
  const given=reactionSpellResistances(reactionChanges,trigger.id,phase.plan.targetId);
  return settleDamageWindows(state,phase.input,given.length?{...phase.plan,reactionResistances:[...phase.plan.reactionResistances??[],...given]}:phase.plan,geometry,random,[],[],phase.skipFamiliar,true,true);
 }
 if(phase.kind==='protectors-sacrifice'&&trigger.data.window==='protectors-sacrifice'){
  const paid=reactionChanges.filter(c=>c.type===SACRIFICE_PAYMENT);
  if(paid.length>1||paid.some(c=>c.data.eventId!==trigger.id||c.data.targetId!==phase.plan.targetId))throw Error('Invalid Protector sacrifice response');
  const sacrifice=sacrificeFrom(paid[0]),plan=sacrifice?{...phase.plan,sacrifice}:phase.plan;
  // The blow may still drop the target: its own last defence follows, on what is left.
  const next=event(phase.input,'damage.before',{window:'ferocity',amount:strikeDamageLeft(state,plan,geometry),critical:plan.critical,nonlethal:plan.nonlethal===true});
  if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'damage',input:phase.input,plan}),changes:[],events:[],trace:[]};
  return finishDamageAndSplash(state,phase.input,plan,geometry,random);
 }
 if(phase.kind==='redirect'&&trigger.data.window==='redirect'){
  const paid=reactionChanges.filter(c=>c.type==='strike.redirect-recipient');
  if(paid.length>1)throw Error('Multiple redirection recipients');
  const receipt=paid[0];
  const plan=receipt?redirectDamageRecipient(state,phase.plan,receipt.entityId,true):phase.plan;
  if(!plan||receipt&&(receipt.data.eventId!==trigger.id||receipt.data.originalTargetId!==phase.plan.targetId||receipt.data.mode!==undefined&&receipt.data.attackerId!==trigger.actorId))throw Error('Invalid redirection response');
  return settleDamageWindows(state,{...phase.input,targetId:plan.targetId},plan,geometry,random,[],[],false,true);
 }
 const t=target(state,phase.input.targetId);
 if(!t)throw Error('Missing Strike target');
 const accepted=!t.reactionAvailable;
 if(phase.kind==='hero'&&trigger.data.window==='hero'){
   const actor=target(state,phase.input.instance.actorId);
   if(!actor)throw Error('Missing Hero Point actor');
   const spent=actor.heroPoints===phase.plan.heroPoints-1;
   if(!spent&&actor.heroPoints!==phase.plan.heroPoints)throw Error('Hero Point count changed unexpectedly');
   const focus=reactionChanges.filter(c=>c.type==='strike.focus-reroll');
   if(focus.length>1||focus.length&&(spent||focus[0].entityId!==actor.id||focus[0].data.eventId!==trigger.id||focus[0].data.weaponId!==phase.plan.weaponId))throw Error('Invalid Strike focus reroll receipt');
   const plan=spent||focus.length===1?{...phase.plan,natural:dieRollerFromRandom(random)(20),fortune:true}:phase.plan;
   return outcomePhase(state,phase.input,plan,geometry,random,false);
 }
 if(phase.kind==='amped-guidance'&&trigger.data.window==='amped-guidance'){
   const paid=reactionChanges.filter(c=>c.type===AMPED_GUIDANCE_PAYMENT);
   if(paid.length>1||paid.some(c=>c.data.eventId!==trigger.id||c.data.allyId!==phase.input.instance.actorId))throw Error('Invalid amped Guidance response');
   const {statusLift,...plan}=phase.plan;
   return outcomePhase(state,phase.input,paid.length?{...plan,bonus:plan.bonus+(statusLift??0)}:plan,geometry,random,false);
 }
 if(phase.kind==='reactive-shield'&&trigger.data.window==='reactive-shield'){
   const plan=phase.plan;
   const guardian=reactionChanges.filter(c=>c.type===GUARDIANS_DEFLECTION_PAYMENT);
   if(guardian.length){
     if(guardian.length!==1||guardian[0].data.eventId!==trigger.id||trigger.data.plusTwoCircumstanceChanges!==true)throw Error("Invalid Guardian's Deflection response");
     return settleCheck(state,phase.input,{...plan,ac:withCircumstanceAC(plan,2)},geometry,random);
   }
   const between=reactionChanges.filter(c=>c.type===INTERPOSE_PAYMENT);
   if(between.length){
     const [{entityId,data}]=between;
     if(between.length!==1||data.eventId!==trigger.id||!(trigger.data.interpose as unknown as InterposeOffer[]|undefined)?.some(o=>o.reactorId===entityId&&o.value===data.value))throw Error('Invalid interposing response');
     return settleCheck(state,phase.input,{...plan,ac:withCircumstanceAC(plan,Number(data.value))},geometry,random);
   }
   const defense=reactionChanges.filter(c=>c.type===ENTRY_DEFENSE_PAYMENT);
   if(defense.length){
     const [{entityId,data}]=defense,value=Number(data.value);
     if(defense.length!==1||entityId!==t.id||data.eventId!==trigger.id||!Array.isArray(trigger.data.turningDefenses)||!trigger.data.turningDefenses.includes(value))throw Error('Invalid AC reaction response');
     return settleCheck(state,{...phase.input,...(data.stepAfter===true?{defenseStepAfter:true as const}:{})},{...plan,ac:withCircumstanceAC(plan,value)},geometry,random);
   }
   const answer=reactionChanges.filter(c=>c.type===PUBLISHED_REACTION_PAYMENT);
   if(answer.length){
     if(answer.length!==1||answer[0].entityId!==t.id||answer[0].data.eventId!==trigger.id)throw Error('Invalid published reaction to a hit');
     const {strike}=answer[0].data;
     return settleCheck(state,phase.input,{...plan,...(strike==='lowered'?{lowered:true as const}:strike==='undoubled'?{undoubled:true as const}:strike==='missed'?{missed:true as const}:{})},geometry,random);
   }
   const deflection=reactionChanges.filter(c=>c.type===WORN_REACTION_SPEND);
   if(deflection.length){
     if(deflection.length!==1||deflection[0].entityId!==t.id||deflection[0].data.eventId!==trigger.id||trigger.data.degree!=='success'||trigger.data.rangedWeapon!==true||plan.offGuard||!Number.isFinite(plan.circumstanceAC))throw Error('Invalid missile deflection response');
     // Use the original, fully projected AC stack, including cover and
     // action-local candidates. No persistent AC modification or reroll.
     return settleCheck(state,phase.input,{...plan,ac:plan.ac+Math.max(0,2-plan.circumstanceAC!)},geometry,random);
   }
   const weapon=variantRangedWeapon(phase.input.instance.actionId,plan.attacker.weapons.find(w=>w.id===plan.weaponId)!);
   const options={ranged:weapon.isRanged,activityOffGuard:phase.input.activity?.offGuard===true,ignoreLesserCover:variantIgnoresLesserCover(phase.input.instance.actionId),reducesCover:bullseyeAimed(plan.attacker,weapon),ignoreLesserCoverActorId:phase.input.activity?.ignoreLesserCoverActorId,extraCircumstanceAC:Math.max(plan.l4AcBonus??0,plan.deflectProjectile?DEFLECT_PROJECTILE_AC:plan.fanBlock||plan.flashyDodge?2:plan.dodge?nimbleDodgeBonus(plan.target):0),movementReaction:phase.input.instance.mode==='reaction'&&phase.input.movementReaction===true,extraModifiers:[...classFeatMovementReactionDefense(plan.target,phase.input.instance.mode==='reaction'&&phase.input.movementReaction===true),...blessedSwiftnessReactionDefense(plan.target,plan.attacker,state,phase.input.instance.mode==='reaction'&&phase.input.movementReaction===true,geometry.encounter,geometry.tileMap)]};
   const before=getEffectiveAC(plan.target,plan.attacker,[...state],geometry.tileMap,options).ac;
   const after=getEffectiveAC(t,plan.attacker,[...state],geometry.tileMap,options).ac;
   return settleCheck(state,phase.input,{...plan,ac:plan.ac+(accepted?after-before:0)},geometry,random);
 }
 if(phase.kind==='target-swap'){
  if(trigger.data.window!==TARGET_SWAP_WINDOW)throw Error('Invalid target swap continuation');
  const paid=reactionChanges.filter(c=>c.type===TARGET_SWAP_CHANGE);
  if(paid.length>1||paid.length&&(target(state,paid[0].entityId)?.reactionAvailable!==false||paid[0].data.eventId!==trigger.id||paid[0].data.originalId!==phase.input.targetId))throw Error('Invalid target swap receipt');
  const next=paid.length?(paid[0].entityId===phase.input.targetId?String(paid[0].data.allyId):paid[0].entityId):phase.input.targetId;
  return targetingPhase(state,{...phase.input,targetId:next},geometry,random,phase.reactionPaid,true);
 }
 if(phase.kind==='targeting'&&trigger.data.window==='targeting'){
   const rider=phase.defender?target(state,phase.defender):undefined;
   if(rider&&rider.mountedOnId===t.id&&t.mountedRiderId===rider.id&&!rider.reactionAvailable)
     return rollPhase(state,{...phase.input,targetId:rider.id},geometry,random,false,phase.reactionPaid);
   // The target's own bell spends the reaction that a dodge would have.
   const rang=reactionChanges.some(c=>c.type===RING_BELL_CHANGE&&c.entityId===t.id);
   const fan=reactionChanges.filter(c=>c.type===FAN_BLOCK_PAYMENT);
   const attacker=target(state,phase.input.instance.actorId);
   if(fan.length>1||fan.length&&(!accepted||!attacker||fan[0].entityId!==t.id||fan[0].data.attackerId!==attacker.id||fan[0].data.weaponId!==phase.input.weaponId||fan[0].data.eventId!==trigger.id||!sweepingFanBlockEligible(t,attacker,phase.input.weaponId,true)))throw Error('Invalid Sweeping Fan Block receipt');
   const flashy=reactionChanges.filter(c=>c.type===FLASHY_DODGE_PAYMENT);
   if(flashy.length>1||flashy.length&&(fan.length||!accepted||!attacker||flashy[0].entityId!==t.id||flashy[0].data.attackerId!==attacker.id||flashy[0].data.eventId!==trigger.id))throw Error('Invalid Flashy Dodge receipt');
   const deflect=reactionChanges.filter(c=>c.type===DEFLECT_PROJECTILE_PAYMENT);
   if(deflect.length>1||deflect.length&&(fan.length||flashy.length||!accepted||!attacker||deflect[0].entityId!==t.id||deflect[0].data.attackerId!==attacker.id||deflect[0].data.eventId!==trigger.id))throw Error('Invalid Deflect Projectile receipt');
   const l4=reactionChanges.filter(c=>c.type===L4_DEFENSIVE_REACTION_PAYMENT||c.type===PUBLISHED_REACTION_PAYMENT);
   if(l4.length>1||l4.length&&(fan.length||flashy.length||deflect.length||!accepted&&l4[0].data.free!==true||l4[0].entityId!==t.id||l4[0].data.eventId!==trigger.id))throw Error('Invalid L4 defensive reaction receipt');
   // The attacker pulls the blow: the action is spent and nothing is rolled.
   if(l4[0]?.data.strike==='wasted')return {status:'finished',changes:planHostileConditionExpiry(state,phase.input.instance.id,phase.input.instance.actorId,[phase.input.targetId],strikeSource,true),events:[],trace:[]};
   const l4AcBonus=l4.length?Number(l4[0].data.value??0):0;
   return rollPhase(state,phase.input,geometry,random,!phase.defender&&accepted&&phase.targetReady!==false&&!rang&&!fan.length&&!flashy.length&&!deflect.length&&!l4.length,phase.reactionPaid,false,fan.length===1,flashy.length===1,deflect.length===1,l4AcBonus,Object.fromEntries((['targetDc','flatDc'] as const).flatMap(k=>typeof l4[0]?.data[k]==='number'?[[k,l4[0].data[k]]]:[])));
 }
 if(phase.kind==='champion'){
  if(trigger.data.window!==CHAMPION_WINDOW)throw Error('Invalid champion reaction continuation');
  const paid=reactionChanges.filter(c=>c.type===CHAMPION_REACTION_CHANGE);
  if(paid.length>1)throw Error('Duplicate champion reaction');
  if(!paid.length)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],false,true,true);
  const adjustment=championDamageAdjustment(paid[0]);
  let working:readonly Combatant[]=state,changes:readonly StateChange[]=[],events:readonly RuleEvent[]=[];
  // Retributive Strike: the champion's melee Strike, settled before the triggering damage.
  const foeId=String(paid[0].data.foeId),headless={...geometry,defensiveWindows:false,outcomeWindows:false};
  const weapon=retributiveStrikeWeapons(state,paid[0]).find(w=>!strikePilotIssues(state,paid[0].entityId,foeId,w.id,headless,'reaction',0,true,STRIKE).length);
  if(weapon){
   const parent=phase.input.instance;
   const struck=resolvePilotStrike(state,{id:trigger.id+':retributive-strike',rootId:parent.rootId,parentId:parent.id,actorId:paid[0].entityId,actionId:STRIKE,mode:'reaction'},foeId,weapon.id,headless,random,{reactionPaid:true});
   working=struck.state;changes=struck.changes;events=struck.events;
  }
  const plan=adjustment.prevent?{...phase.plan,packets:phase.plan.packets.map(p=>({...p,amount:0,precision:0})),persistent:[]}:
   {...phase.plan,...(adjustment.reactionResistance!==undefined?{reactionResistance:adjustment.reactionResistance}:{}),...(adjustment.reactionDamageIncrease!==undefined?{reactionDamageIncrease:adjustment.reactionDamageIncrease}:{})};
  return settleDamageWindows(working,phase.input,plan,geometry,random,changes,events,false,true,true);
 }
 if(phase.kind==='cringe'&&trigger.data.window==='cringe'){
   const penalty=t.cringePenaltyAmount??0;
   const clear=penalty>0?[change(phase.input.instance.id+':cringe-clear','strike.cringe-clear',t.id,{})]:[];
   const working=clear.length?apply(state,clear,geometry):state;
   const nextPlan=penalty>0?{...phase.plan,packets:applyCringePenalty(phase.plan.packets,penalty)}:phase.plan;
   if(phase.input.activity?.collectDamage)return finishAllyAttackResponse(working,phase.input,geometry,clear,[],nextPlan);
   return settleDamageWindows(working,phase.input,nextPlan,geometry,random,clear,[]);
 }
 if(phase.kind==='intercept'&&trigger.data.window==='intercept'){
  const recipient=interceptRecipient(state,t.id,trigger.id);
  if(!recipient)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],false,true);
  const clear=interceptClearChange(recipient,t.id,trigger.id),working=apply(state,[clear],geometry);
  return finishDamageAndSplash(working,phase.input,{...phase.plan,targetId:recipient,criticalAttack:false},geometry,random,[clear]);
 }
 if(phase.kind==='phase-familiar'&&trigger.data.window==='phase-familiar'){
  const paid=reactionChanges.find(c=>c.type==='strike.phase-familiar'&&c.entityId===phase.reactorId&&c.data.targetId===t.id);
  if(!paid)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],true,true);
  return finishDamageAndSplash(state,phase.input,{...phase.plan,phaseFamiliarResistance:Number(paid.data.resistance)},geometry,random);
 }
 if(phase.kind==='damage'&&trigger.data.window==='ferocity'){
   const lastBlow=reactionChanges.find(c=>c.type===DELIBERATE_DEATH_PAYMENT&&c.entityId===t.id);
   if(lastBlow){
    if(lastBlow.data.eventId!==trigger.id)throw Error('Invalid Deliberate Death receipt');
    const foe=target(state,phase.input.instance.actorId),headless={...geometry,defensiveWindows:false,outcomeWindows:false},weapon=foe&&deliberateDeathStrike(state,t,foe,geometry);
    if(!foe||!weapon)throw Error('Deliberate Death has no Strike');
    const parent=phase.input.instance,struck=resolvePilotStrike(state,{id:trigger.id+':deliberate-death',rootId:parent.rootId,parentId:parent.id,actorId:t.id,actionId:STRIKE,mode:'reaction'},foe.id,weapon.id,headless,random,{reactionPaid:true});
    return finishDamageAndSplash(struck.state,phase.input,phase.plan,geometry,random,struck.changes,struck.events);
   }
   return finishDamageAndSplash(state,phase.input,{...phase.plan,orcFerocity:t.orcFerocityChoice},geometry,random);
 }
 if(phase.kind!=='damage'||trigger.data.window!=='damage')throw Error('Invalid damage continuation');
 const scars=reactionChanges.filter(c=>c.type===SCARS_OF_STEEL_PAYMENT);
 if(scars.length>1||scars.length&&(scars[0].entityId!==t.id||scars[0].data.eventId!==trigger.id||trigger.data.critical!==true))throw Error('Invalid Scars of Steel receipt');
 const l4Dmg=reactionChanges.filter(c=>c.type===L4_DEFENSIVE_REACTION_PAYMENT||c.type===PUBLISHED_REACTION_PAYMENT);
 if(l4Dmg.length>1||l4Dmg.length&&(l4Dmg[0].entityId!==t.id||l4Dmg[0].data.eventId!==trigger.id))throw Error('Invalid L4 damage reaction receipt');
 const shift=reactionChanges.find(c=>c.type===UNEXPECTED_SHIFT_PAYMENT&&c.entityId===t.id&&c.data.eventId===trigger.id);
 const dismissed=l4Dmg[0]?.data.key==='reactiveDismissal'?Number(l4Dmg[0].data.value):0;
 const extraResistance=Math.max(shift?Number(shift.data.resistance):0,phase.plan.reactionResistance??0,scars.length?Number(scars[0].data.resistance):0,l4Dmg.length&&!dismissed?Number(l4Dmg[0].data.value??0):0);
 // Scars of Steel / Deflecting Wave / Void Siphon: resistance to the triggering attack.
 const plan={...phase.plan,...(extraResistance>0?{reactionResistance:extraResistance}:{}),...(dismissed?{reactionDamageIncrease:(phase.plan.reactionDamageIncrease??0)-dismissed}:{})};
 const link=reactionChanges.find(c=>c.type==='strike.lifelink'&&c.data.targetId===plan.targetId);
 if(link)return finishDamageAndSplash(state,phase.input,{...plan,lifelinkOwnerId:link.entityId},geometry,random);
 // An already-spent ordinary reaction is not proof of accepting a new shield window.
 const protector=state.find(r=>r.id!==t.id&&reactionChanges.some(c=>c.entityId===r.id&&c.type==='strike.shield')&&(r.id===t.mountedRiderId&&r.mountedOnId===t.id||allyShieldBlockFeat(r,t)));
 const damageAccepted=!!protector||reactionChanges.some(c=>c.entityId===t.id&&(c.type==='strike.shield'||c.type==='strike.magic-shield'));
 // Keep original packets: settle IWR once, then apply hardness.
 if(!damageAccepted){const redirect=sacrificeWindow(state,phase.input,plan,geometry);if(redirect)return redirect;
   const mitigated=resolveCombatDamageMitigation(state,t,strikeDamageInput(plan,geometry.nowSeconds,geometry.tileMap));
   const next=event(phase.input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
   if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'damage',input:phase.input,plan}),changes:[],events:[],trace:[]};
 }
 const magicPaid=reactionChanges.find(c=>c.type==='strike.magic-shield'&&c.entityId===t.id);
 const magicBlocked=damageAccepted&&phase.magicShieldHardness!==undefined&&isMagicShieldHardness(phase.magicShieldHardness,magicPaid?.data.hardness)&&!hasCondition(t,'Magic Shield');
 if(magicPaid&&!magicBlocked)throw Error('Invalid magical Shield Block response');
 const attack={damageType:trigger.data.damageType,rangedWeapon:trigger.data.rangedWeapon};
 const hardness=protector?shieldBlockHardness(protector,attack):damageAccepted?(magicBlocked?Number(magicPaid!.data.hardness):phase.blockHardness??shieldBlockHardness(t,attack)):undefined;
 const block=magicBlocked&&plan.damageSource?.magical===true?{magicShieldHardness:hardness}:{blockHardness:hardness};
 const blocked={...plan,...block};
 const redirect=sacrificeWindow(state,phase.input,blocked,geometry);if(redirect)return redirect;
 // A blow that still lands after the block can be answered without a reaction.
 if(damageAccepted&&mayChooseSurvival(t)){
  const amount=applyCombatDamage([...state],strikeDamageInput(blocked,geometry.nowSeconds,geometry.tileMap),blocked.turnOwnerId,()=>1).damage;
  const next=event(phase.input,'damage.before',{window:'ferocity',amount,critical:plan.critical,nonlethal:plan.nonlethal===true});
  if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'damage',input:phase.input,plan:blocked}),changes:[],events:[],trace:[]};
 }
 return finishDamageAndSplash(state,phase.input,blocked,geometry,random);
}
/** Ordinary Strike uses the same phase protocol as a nested Reactive Strike.
 * E owns offers and decisions; the phase runner owns only combat effects. */
export type StrikeWindowResult=EventResolution&{collected?:PendingStrikeDamage};
export function createStrikeWindows(geometry:StrikeGeometry){
 const regenerationKey=staticRegenerationAuthorityKey(geometry.regeneration);
 const driver=createReactionDriver({
  candidates:(state:Combatant[],_action:PreparedAction,e:RuleEvent)=>defensiveCandidates(state,e,geometry),
  beginReaction:(state:Combatant[],_action:PreparedAction,c:ReactionChoice,e:RuleEvent,random:RandomSource)=>applyDefensiveReaction(state,c,e,geometry,random),
  resumeReaction:()=>{throw Error('Defensive response has no nested effects');},
  mutate:(s:Combatant[],c:StateChange)=>mutateStrike(s,c,geometry),
 });
 function run(state:readonly Combatant[],action:PreparedAction,random:RandomSource,phase:PhaseResult,prior?:ReturnType<typeof driver.open>['schedule'],collected?:PendingStrikeDamage):StrikeWindowResult{
   let working=[...state],schedule=prior,current=phase;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:import('../core/contracts').RuleTrace[]=[];
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly import('../core/contracts').RuleTrace[]})=>{working=apply(working,r.changes??[],geometry);changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);};
   for(let n=0;n<8;n++){
     append(current);
     if(current.collected){if(collected)throw Error('Duplicate collected Strike damage');collected=current.collected;}
     if(current.status==='finished')return {status:'continue',changes,events,trace,...(collected?{collected}:{})};
     events.push(current.event);
     if(typeof current.event.data.window==='string'&&Object.hasOwn(choicePurpose,current.event.data.window)){
       const phase=current.continuation as unknown as Extract<Phase,{kind:ChoiceKind}>;
       const options=phase.kind==='hit-damage-choice'?hitDamageOptions(phase.input,phase.plan,geometry):phase.kind==='blast-corner'?blastOptions(phase.plan,geometry):phase.kind==='retreat-step'?retreatOptions(working,phase.input,phase.plan,geometry):phase.kind==='press-move'?pressOptions(working,phase.input,phase.plan,geometry):criticalStep(working,phase.input,phase.plan,geometry)?.options??[];
       const decision=openActionDecision({event:current.event,actorId:phase.input.instance.actorId,purpose:choicePurpose[phase.kind],options});
       return {...decision,changes,events,trace,continuation:json({kind:'strike-action-choice-v1',phase,event:current.event,offer:decision.continuation,...(regenerationKey?{regenerationKey}:{})})};
     }
     const opened=driver.open(working,action,current.event,random,schedule);
     schedule=opened.schedule;
     const r=opened.resolution as EventResolution;append(r);
     if(r.status==='pending')return {...r,changes,events,trace,continuation:json({kind:'strike-window-v1',phase:current.continuation,event:current.event,driver:r.continuation,...(collected?{collected}:{}),...(regenerationKey?{regenerationKey}:{})})};
     if(r.status==='disrupted')return {status:'disrupted',changes,events,trace};
     current=resumeStrikePhase(working,json(current.continuation),current.event,geometry,random,r.changes);
   }
   throw Error('Strike phase limit');
 }
 return {
   begin(state:readonly Combatant[],action:PreparedAction,input:StrikeInput,random:RandomSource,alreadyPaidReaction=false){
     const interactive=geometry.outcomeWindows&&input.instance.mode==='ordinary'&&!input.activity&&input.instance.actionId===STRIKE;
     return run(state,action,random,beginStrikePhase(state,interactive?{...input,decisionWindows:true}:input,geometry,random,alreadyPaidReaction));
   },
   /** A completed native spell attack is an attack, even on a miss. The
    * compiler's outcome-gated tail calls this after all dependent damage
    * and conditions have settled; no fake weapon or spell reroll. */
   afterSpellAttack(state:readonly Combatant[],action:PreparedAction,targetId:string,occurrenceId:string,random:RandomSource,hit=false){
     const instance=action.context.instance;
     if(!instance||instance.mode!=='ordinary'||action.definition.source.kind!=='spell'||!action.context.targetIds.includes(targetId))throw Error('Invalid spell attack response owner');
     const input:StrikeInput={instance,targetId,weaponId:''};
     const trigger:RuleEvent={id:occurrenceId+':ally-attacked',transactionId:instance.rootId,type:'check.after',actorId:instance.actorId,actionId:instance.actionId,targetIds:[targetId],instance,data:{window:'ally-attacked',kind:'spell-attack',...(hit?{hit:true}:{}),responsePolicy:'first-accepted'}};
     const enabled=geometry.defensiveWindows&&!geometry.reviewedAuras&&!geometry.reviewedStrikeRiders&&!geometry.regeneration?.grants.length;
     const harmful=action.definition.effects.some(e=>e.type.includes('damage'));
     const recharge:RuleEvent={...trigger,id:occurrenceId+':spell-defense-recharge',data:{window:SPELL_RETALIATION_WINDOW,kind:'spell-attack',hit:false,harmful,responsePolicy:'first-accepted'}};
     if(!hit&&enabled&&defensiveCandidates(state,recharge,geometry).length)
      return run(state,action,random,{status:'window',event:recharge,continuation:json({kind:'spell-defense-recharge',input}),changes:[],events:[],trace:[]});
     const capture:RuleEvent={...recharge,id:occurrenceId+':spell-defense-capture',data:{...recharge.data,window:'spell-defense-capture'}};
     if(!hit&&enabled&&harmful&&defensiveCandidates(state,capture,geometry).length)return run(state,action,random,{status:'window',event:capture,continuation:json({kind:'spell-defense-recharge',input}),changes:[],events:[],trace:[]});
     const available=enabled&&defensiveCandidates(state,trigger,geometry).length;
     return available?run(state,action,random,{status:'window',event:trigger,continuation:json({kind:'dutiful-retaliation',input}),changes:[],events:[],trace:[]}):{status:'continue' as const,changes:[],events:[],trace:[]};
   },
   /** Parent-owned combined damage: never re-enter attack checks or payment. */
   combinedDamage(state:readonly Combatant[],action:PreparedAction,instance:ActionInstance,plan:PendingStrikeDamage,random:RandomSource){
     const parent=action.context.instance;
     if(instance.actorId!==plan.attackerId||!parent||!(instance.mode==='ordinary'&&instance.id===parent.id||instance.mode==='subordinate'&&instance.parentId===parent.id&&instance.rootId===parent.rootId&&instance.id===plan.strikeId))throw Error('Invalid combined Strike damage owner');
     return run(state,action,random,settleDamageWindows(state,{instance,targetId:plan.targetId,weaponId:''},plan,geometry,random,[],[]));
   },
   resume(state:readonly Combatant[],action:PreparedAction,value:Json,decision:ReactionDecision,random:RandomSource):StrikeWindowResult{
     const saved=value as unknown as {kind:string;phase:Phase;event:RuleEvent;driver:Json;offer?:Json;regenerationKey?:string;collected?:PendingStrikeDamage};
     if(saved?.kind==='strike-action-choice-v1'&&saved.phase?.kind==='press-move'){
       if(saved.regenerationKey!==regenerationKey||saved.event?.data.window!=='press-move'||saved.offer===undefined||saved.phase.input.instance.id!==action.context.instance?.id)throw Error('Invalid press movement continuation');
       const {input,plan}=saved.phase;
       const choice=resolveActionDecision({event:saved.event,actorId:input.instance.actorId,purpose:choicePurpose['press-move'],options:pressOptions(state,input,plan,geometry)},saved.offer,decision) as unknown as PressMoveChoice;
       return run(state,action,random,settleCheck(state,{...input,pressMove:choice as unknown as Json},{...plan,pressMove:choice},geometry,random));
     }
     if(saved?.kind==='strike-action-choice-v1'&&saved.phase?.kind==='retreat-step'){
       if(saved.regenerationKey!==regenerationKey||saved.event?.data.window!=='retreat-step'||saved.offer===undefined||saved.phase.input.instance.id!==action.context.instance?.id)throw Error('Invalid Retreating Finisher continuation');
       const {input,plan}=saved.phase;
       const step=resolveActionDecision({event:saved.event,actorId:input.instance.actorId,purpose:choicePurpose['retreat-step'],options:retreatOptions(state,input,plan,geometry)},saved.offer,decision) as {x:number;y:number};
       return run(state,action,random,settleCheck(state,input,{...plan,retreatStep:{x:step.x,y:step.y}},geometry,random));
     }
     if(saved?.kind==='strike-action-choice-v1'&&saved.phase?.kind==='blast-corner'){
       if(saved.regenerationKey!==regenerationKey||saved.event?.data.window!=='blast-corner'||saved.offer===undefined||saved.phase.input.instance.id!==action.context.instance?.id)throw Error('Invalid blast corner continuation');
       const {input,plan}=saved.phase;
       const corner=resolveActionDecision({event:saved.event,actorId:input.instance.actorId,purpose:choicePurpose['blast-corner'],options:blastOptions(plan,geometry)},saved.offer,decision) as {x:number;y:number};
       return run(state,action,random,settleCheck(state,input,{...plan,blastCorner:{x:corner.x,y:corner.y}},geometry,random));
     }
     if(saved?.kind==='strike-action-choice-v1'&&saved.phase?.kind==='hit-damage-choice'){
       if(saved.regenerationKey!==regenerationKey||saved.event?.data.window!=='hit-damage-choice'||saved.offer===undefined||saved.phase.input.instance.id!==action.context.instance?.id)throw Error('Invalid hit damage continuation');
       const {input,plan}=saved.phase;
       const selected=resolveActionDecision({event:saved.event,actorId:input.instance.actorId,purpose:choicePurpose['hit-damage-choice'],options:hitDamageOptions(input,plan,geometry)},saved.offer,decision);
       if(selected!=='convert'&&selected!=='protect')throw Error('Invalid hit damage choice');
       return run(state,action,random,settleCheck(state,input,{...plan,hitDamageChoice:selected},geometry,random));
     }
     if(saved?.kind==='strike-action-choice-v1'){
       if(saved.regenerationKey!==regenerationKey||saved.phase?.kind!=='critical-choice'||saved.event?.data.window!=='critical-choice'||saved.offer===undefined||saved.phase.input.instance.id!==action.context.instance?.id)throw Error('Invalid critical choice continuation');
       const {input,plan}=saved.phase;
       const options=criticalStep(state,input,plan,geometry)?.options??[];
       const selected=resolveActionDecision({event:saved.event,actorId:input.instance.actorId,purpose:'choice:critical-specialization',options},saved.offer,decision);
       // Check, fortune and defensive AC are already settled; resume at
       // damage planning without rolling the attack or charging again.
       const choice=criticalChoiceValue({...plan.criticalChoice,...selected as object});
       if(!choice)throw Error('Invalid specialization choice');
       return run(state,action,random,settleCheck(state,{...input,criticalChoice:json(choice)},{...plan,criticalChoice:choice},geometry,random));
     }
     if(saved?.kind!=='strike-window-v1'||saved.regenerationKey!==regenerationKey)throw Error('Invalid Strike window or regeneration authority changed');
     const resumed=driver.resume([...state],action,saved.driver,decision,random);
     const r=resumed.resolution as EventResolution;
     if(r.status==='pending')return {...r,continuation:json({...saved,driver:r.continuation})};
     if(r.status==='disrupted')return r;
     const working=apply(state,r.changes??[],geometry);
     const next=run(working,action,random,resumeStrikePhase(working,json(saved.phase),saved.event,geometry,random,r.changes),resumed.schedule,saved.collected);
     return {...next,changes:[...(r.changes??[]),...(next.changes??[])],events:[...(r.events??[]),...(next.events??[])],trace:[...(r.trace??[]),...(next.trace??[])]};
   },
 };
}
