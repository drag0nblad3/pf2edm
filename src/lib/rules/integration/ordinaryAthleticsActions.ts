import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {checkDegreeFor} from '../combat/unhurriedCheck';
import {untrainedIn} from './temporaryMutagenSkills';
import {burningTorchGoblin,tongueManeuverReach} from '../../ancestryCombatPassives';
import {flyingTackleTripDegree,ownsNonCoreMartialFeat} from './classFeatsL4NonCoreMartial';
import {markShove,markToppled} from './conditionResponses';
import {brutalBullyDamage} from '../combat/levelSixClassFeats';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {charmedBy} from '../combat/charmed';
import {ampedGuidanceCasters} from './ampedGuidance';
import {criticalShoveFt} from '../../earlyClassFeatures';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {publishedRangedTrip} from '../../weaponEquipmentFacts';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from './ancestryRecallRewards';
import {LUNGE,strikeProgramReady} from '../imports/strikePrograms';
import {checkProgram,checkPrograms,ownsCheckProgram,type CheckProgram} from '../imports/checkPrograms';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {projectTwistingTreeStaff} from './magusTwistingTree';
import {monkManeuverWeapon} from '../combat/monkManeuverWeapon';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {staffAcrobatWaivesHand} from './staffAcrobat';
import {DISARMING_BLOCK,DISARMING_INTERCEPT,DRIVE_BACK,ESCAPE_ANSWER} from './ancestryActionIds';
import {tailedGoblinTrip} from '../../ancestryHeritageRules';
import type {ActionInstance,RandomSource} from '../core/contracts';
import {activityChildInvocation} from './activityChild';
import {isPrototypeConstruct,isOwnedConstructInnovation,reviewedConstructWeapon,actsOnOwnerTurn} from './constructCompanion';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson,isRecord} from '../core/predicates';
import type {StrikeGeometry} from './atomicStrike';
import {strengthReaches,athleticsTargetSizeAllowed,maneuverConditions,targetHasDisarmableWeapon,heldByGrappler,settleOrdinaryGrapple,tripOutcome} from '../combat/athleticsManeuvers';
import {athleticsMapCandidates,classFeatHarderFall,classFeatCrushingGrabDamage,classFeatPunishingShoveDamage,type GrappleDamageChoice} from '../combat/classFeatPassives';
import {isOffGuardAgainst} from '../combat/defensiveGeometry';
import {sneakAttackProfile} from './sneakAttack';
import {twoHandedMelee} from './haftStriker';
import {meleeReachFt} from '../combat/sizeEffects';
import {creatureDistanceFt,creatureSizeRank,withinCreatureReach,isNear} from '../combat/gridGeometry';
import {ownedBluntShot} from './inventorInnovation';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {cannotAct,hasCondition,removeCondition} from '../combat/conditionState';
import {combatActionRestrictions,tacticalSkillAction} from './combatConditionProjection';
import {devisedForTarget,investigatorWeapon} from '../../playerRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {availableHands,weaponReady,canOfferReaction,swashbucklerBravado,panacheAfterBravado,stylishBonus,skillGuidanceBonus,consumeGuidance,consumeSkillGuidance,outwitSkillBonus} from '../../playerRules';
import {ancestryLuckOptions,elvenPersistenceReady} from '../../ancestryReactions';
import {findPreparedAider} from './preparedAid';
import {hasActionGrant} from '../imports/actionGrants';
import {maneuverWeaponItemModifier} from '../imports/wornItemModifiers';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {computeMAP} from '../../pf2eRules';
import {combatEffectClock} from './reviewedAuraBoundary';
import {getEffectiveSkill,maneuverDefenseDC,resolveAthleticsDefenseDC,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {stylishCombatantBonus} from './dedicationCombatEffects';
import {resolveSpellAttackModifier} from './spellChecks';
import {ANEMOS,DARK_FORM,giftShapes,spendGift,vesselPool} from './sustainedGifts';
import {monsterHunterCandidates,consumeMonsterHunterReward} from './monsterHunter';
import {consumeFeintAttackEffects} from './feintAttackEffects';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatDamage} from './combatDamage';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {enemyUnlistedSkillBase} from '../combat/actorAttributes';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {mayTouchForced,settleForcedTerrainContacts} from './forcedTerrainContacts';

export type Maneuver='trip'|'grapple'|'shove'|'disarm';
const kinds=['trip','grapple','shove','disarm'] as const;
const maneuverLabel:Record<Maneuver,string>={trip:'Trip',grapple:'Grapple',shove:'Shove',disarm:'Disarm'};
export const ORDINARY_ATHLETICS='check.ordinary-athletics';
export const lungeManeuvers=['disarm','shove','trip'] as const;
export type LungeManeuver=typeof lungeManeuvers[number];
const lungeId=(kind:Maneuver)=>'feat:lunge-'+kind;
export const ordinaryAthleticsDefinitions:ActionDefinition[]=[...[...kinds.map(kind=>({kind,lunge:false})),...lungeManeuvers.map(kind=>({kind,lunge:true}))].map(({kind,lunge}):ActionDefinition=>{
 const id=lunge?lungeId(kind):'basic:'+kind;
 return {id,source:lunge?{id:'feats:rTkr1EqpAN6YtnAh',kind:'feat',name:'Lunge ('+maneuverLabel[kind]+')'}:{id,kind:'basic',name:maneuverLabel[kind]},automation:'automated',traits:{action:[{id:'attack'}]},
 costs:[{id:id+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:id+':effect',type:ORDINARY_ATHLETICS,data:{kind,...(lunge?{lunge:true}:{})}}]};
}),...checkPrograms.filter(p=>kinds.includes(p.action as Maneuver)).map((p):ActionDefinition=>({id:p.id,source:p.source,automation:'automated',traits:{action:[...new Set(['attack',...p.traits])].map(id=>({id}))},
 costs:[{id:p.id+':cost',resource:'actions',amount:p.cost}],target:{kind:'creature',min:1,max:1},effects:[{id:p.id+':effect',type:ORDINARY_ATHLETICS,data:{kind:p.action,program:p.id}}]}))];
export function checkProgramRequest(id:string,actorId:string,targetId:string,programId:string):ActionRequest{
 return {id,actorId,actionId:programId,targetIds:[targetId]};
}
export const ordinaryAthleticsIds=ordinaryAthleticsDefinitions.map(d=>d.id);
export function ordinaryAthleticsRequest(id:string,actorId:string,targetId:string,kind:Maneuver,assured=false,weaponId?:string,crush?:GrappleDamageChoice):ActionRequest{
 return {id,actorId,actionId:'basic:'+kind,targetIds:[targetId],...((assured||weaponId!==undefined||crush!==undefined)?{choices:{...(assured?{assured:true}:{}),...(weaponId!==undefined?{weaponId}:{}),...(crush!==undefined?{crush}:{})}}:{})};
}
export function lungeManeuverRequest(id:string,actorId:string,targetId:string,kind:LungeManeuver,weaponId:string):ActionRequest{
 return {id,actorId,actionId:lungeId(kind),targetIds:[targetId],choices:{weaponId}};
}
export function lungeManeuverAvailable(state:readonly Combatant[],actorId:string,targetId:string,kind:LungeManeuver,g:StrikeGeometry|undefined,weaponId:string){
 return !!readManeuver(state,actorId,targetId,kind,false,g,weaponId,undefined,false,true);
}
/** Athletic Strategist (investigator L2, feats:Tu1hOEr6Ko9Df54L): the Devise a
 * Stratagem roll replaces the Athletics d20 against the stratagem target, using
 * Intelligence instead of Strength. A substituted roll is a fortune effect, so
 * Hero Point and ancestry luck rerolls don't apply to it. */
export function athleticStrategistRoll(actor:Combatant,targetId:string,assured:boolean){
 if(assured||actor.stratagemMode==='pending'||actor.stratagemMode==='skill'||!acquiredClassFeat(actor,'investigator','athletic strategist',2))return;
 return devisedForTarget(actor,targetId);
}
/** The push itself, and what the target is pushed into when dice are supplied. */
function shoveMovement(state:readonly Combatant[],actorId:string,targetId:string,feet:number,g:StrikeGeometry,roll?:DieRoller){
 const moved=settleRadialForcedMovement(state,actorId,targetId,{direction:'away',feet},g.encounter,g.tileMap,{stopAtGroundConsequence:true});
 if(moved.status!=='moved'||!mayTouchForced(state))return {...moved,hits:[]};
 const touched=settleForcedTerrainContacts(moved.startState??state,targetId,moved.path??[],g,roll);
 return touched.hits.length?{...moved,...touched}:{...moved,hits:[]};
}
type ShoveContacts=ReturnType<typeof shoveMovement>['hits'];
/** Slam Down's Trip shares its Strike's multiple attack penalty, and a two-handed
 * melee weapon in both hands waives the free hand. */
export const SLAM_DOWN='feats:39CqlOzlHjEhh0E4';
/** Activities that contain a maneuver, with the maneuvers each may contain. */
const CONTAINING:Readonly<Record<string,{actions:readonly string[];part:PartOf}>>={
 'activity:wing-bounce':{actions:['basic:trip'],part:false},
 'activity:published-strike-series':{actions:['basic:disarm'],part:false},
 'feats:5My8JBXkQru8m2n1':{actions:['basic:trip'],part:true},
 // Prompt Pratfall.
 'feats:pDdrbJjH1RNTl1oN':{actions:['basic:trip'],part:'prank'},
 'feats:qpoE2KhsPbF1ZDsx':{actions:['basic:grapple'],part:true},
 'feats:wz2edbLFnDKDNWWZ':{actions:['basic:grapple','basic:shove','basic:trip'],part:true},
 'feats:A981119DMdqE9Pg1':{actions:['basic:grapple','basic:shove'],part:true},
 // Wheeling Grab.
 'feats:XlagOGG88w6D3G3Z':{actions:['basic:grapple'],part:true},
 // Jotun's Grasp.
 'feats:GsICYVRwfcry2s6K':{actions:['basic:grapple'],part:true},
 // Flying Tackle, as a literal: the import cycle may reach this table first.
 'feats:zEvU1ZlqSsXNPghw':{actions:['basic:trip'],part:'tackle'},
 [SLAM_DOWN]:{actions:['basic:trip'],part:'slam'},
 // Disarming Assault.
 'feats:nL82Dzh0QwkNkJDA':{actions:['basic:disarm'],part:true},
 // Tip the Scales, inside the reaction that follows an Escape.
 [ESCAPE_ANSWER]:{actions:['basic:shove','basic:trip'],part:true},
 // Dueling Riposte and Knight's Retaliation, off your own turn.
 'feats:mf2cdCRV8uowOMOm':{actions:['basic:disarm'],part:true},
 'feats:jZy91ekcS9ZqmdEH':{actions:['basic:disarm','basic:shove','basic:trip'],part:true},
 // Toppling Transformation: the growing body does it, so no hand need be free.
 'feats:2hwNGs7WQnO6yv0Q':{actions:['basic:shove','basic:trip'],part:'handless'},
 // Shove Down reaches a creature that was pushed away.
 'feats:z5fUX9jeqfAViOd8':{actions:['basic:trip'],part:'pushed'},
 // Sly Disarm.
 'feats:C9QVzHuUznMfFQ7C':{actions:['basic:disarm'],part:'sly'},
 // Drive Back: the shield itself shoves.
 [DRIVE_BACK]:{actions:['basic:shove'],part:'handless'},
 [DISARMING_BLOCK]:{actions:['basic:disarm'],part:'handless'},
 [DISARMING_INTERCEPT]:{actions:['basic:disarm'],part:'armored'},
};
/** handless: no hand need be free; armored: nor for this one, which adds the armor's potency; pushed: at any distance; sly: with Thievery; prank: a larger creature may be Tripped, with either skill. */
type PartOf=boolean|'pushed'|'sly'|'slam'|'tackle'|'handless'|'armored'|'prank';
const partOf=(v:unknown):PartOf=>v==='pushed'||v==='sly'||v==='slam'||v==='tackle'||v==='handless'||v==='armored'||v==='prank'?v:v===true;
function readManeuver(state:readonly Combatant[],actorId:string,targetId:string,kind:Maneuver,assured:boolean,g?:StrikeGeometry,weaponId?:string,crush?:unknown,wingBounce=false,lunge=false,partOfDash:PartOf=false,program?:CheckProgram){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 const construct=!!actor&&isPrototypeConstruct(actor);
 // A spell's own Shove with its winds, or Grapple with its tentacle.
 const gust=!!actor&&kind==='shove'&&giftShapes(actor,ANEMOS,'shove'),tentacle=!!actor&&kind==='grapple'&&giftShapes(actor,DARK_FORM,'grapple')?actor.weapons.find(w=>w.id.includes(DARK_FORM)):undefined;
 const pool=gust?vesselPool(actor):undefined;
 if(gust&&(assured||lunge||weaponId!==undefined||!pool))return;
 const owner=construct&&state.find(c=>c.id===actor!.masterCombatantId&&!c.defeated);
 if(construct&&(!owner||!actor!.commandedThisTurn||!isOwnedConstructInnovation(state,owner,actor!)))return;
 if(!g||g.regeneration?.grants.length||!actor||!target||(actor.side==='enemy')===(target.side==='enemy')||!actsOnOwnerTurn(actor,g.turnOwnerId)||
 actor.defeated||target.defeated||actor.currentHp<=0||target.currentHp<=0||cannotAct(actor)||actor.finisherUsed||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||actor.companionKind&&!construct||target.companionKind||
 state.some(c=>c.masterCombatantId===actor.id&&c.companionKind==='eidolon')||
 combatActionRestrictions(actor,tacticalSkillAction(kind)).length)return;
 if(partOfDash==='tackle'&&(kind!=='trip'||!ownsNonCoreMartialFeat(actor,'flyingTackle')||(actor.skillRanks?.athletics??0)<1||!isNear(actor,target,5)))return;
 if(program&&(program.action!==kind||!ownsCheckProgram(actor,program)||weaponId!==undefined||crush!==undefined))return;
 if(charmedBy(actor,target.id))return;
 if(!athleticsTargetSizeAllowed(actor,target,kind)&&!(partOfDash==='prank'&&strengthReaches(actor,target)&&creatureSizeRank(target.size)-creatureSizeRank(actor.size)<=((actor.skillRanks?.performance??0)>=8?4:3)))return;
 if(kind==='disarm'&&!targetHasDisarmableWeapon(target))return;
 if(kind==='shove')try{if(shoveMovement(state,actor.id,target.id,criticalShoveFt(actor),g).status==='manual')return;}catch{return;}
 // Preserve the existing interactive reroll, Aid and damage-reaction routes for PCs
 // until these windows are moved to the common native check handler.
 const devisedEarly=athleticStrategistRoll(actor,target.id,assured);
 // Inside Dastardly Dash, Ravenous Charge or Flurry of Maneuvers the check settles at once: no Hero Point reroll is offered yet.
 const rerollWindows=!program&&!partOfDash&&!gust&&!tentacle&&actor.side==='pc'&&!assured&&((actor.heroPoints??0)>0||g.outcomeWindows&&ampedGuidanceCasters(state,actor.id,g.tileMap).length>0||ancestryLuckOptions(actor,{kind:'skill',skill:'athletics'},'failure').length||
 ancestryLuckOptions(actor,{kind:'skill',skill:'athletics'},'criticalFailure').length||elvenPersistenceReady(actor,effectiveCombatSkillRank(actor,'athletics')??0,'failure'));
 if(actor.side==='pc'&&!assured&&!gust&&findPreparedAider(state,actor,'athletics')||rerollWindows&&devisedEarly===undefined)return;
 if(crush!==undefined&&(kind!=='grapple'||(crush!=='lethal'&&crush!=='nonlethal')||!classFeatCrushingGrabDamage(actor,'success',crush)))return;
 // A foe never blocks the small fall damage of Slam Down's critical Trip with its shield.
 if(partOfDash!=='slam'&&(kind==='trip'||crush!==undefined)&&((canOfferReaction(target)&&(hasActionGrant(target,'reaction:shield-block')||hasCondition(target,'Magic Shield')))||
 state.some(c=>c.hasChampionsReaction&&canOfferReaction(c))))return;
 if(wingBounce&&(kind!=='trip'||assured||weaponId!==undefined||!ownedArchetypeGrant(actor,'wingBounce')))return;
 const renewing=kind==='grapple'&&heldByGrappler(target,actor.id).some(c=>c.combatGrabHold);
 const ranged=weaponId!==undefined&&!lunge;
 if(lunge&&(assured||crush!==undefined||kind==='grapple'||!weaponId))return;
 // Reload-0 ranged Trip uses a reviewed published weapon or source-owned innovation.
 const weapon=gust||program?.withoutHand?undefined:tentacle?tentacle:lunge?actor.weapons.map(w=>projectTwistingTreeStaff(actor,w)).find(w=>w.id===weaponId&&strikeProgramReady(LUNGE,actor,target,w)&&weaponReady(actor,w)&&w.traits.some(t=>t.trim().toLowerCase()===kind)):ranged?actor.weapons.find(w=>w.id===weaponId&&kind==='trip'&&(ownedBluntShot(actor,w)||publishedRangedTrip(w)!==undefined)&&weaponReady(actor,w)&&w.reload===0&&w.traits.some(t=>/^ranged[- ]trip$/i.test(t.trim()))):renewing?undefined:actor.weapons.map(w=>monkManeuverWeapon(actor,projectTwistingTreeStaff(actor,w),target,state,kind)).find(w=>!w.isRanged&&(construct?reviewedConstructWeapon(actor,w):weaponReady(actor,w))&&w.traits.some(t=>t.trim().toLowerCase()===kind));
 if((ranged||lunge)&&!weapon)return;
 const devised=devisedEarly!==undefined&&(!weapon||investigatorWeapon(weapon,actor))?devisedEarly:undefined;
 if(rerollWindows&&devised===undefined)return;
 const reach=partOfDash==='pushed'?1000:program?.rangeFt??(gust?10:ranged?(publishedRangedTrip(weapon!)??weapon!.rangeIncrementFt!):meleeReachFt(actor,weapon)+(lunge?5:weapon?0:tongueManeuverReach(actor,kind)??0));
 if(construct&&!weapon&&!renewing)return;
 if(!weapon&&!program?.withoutHand&&!renewing&&partOfDash!=='handless'&&partOfDash!=='armored'&&availableHands(actor)<1&&!(partOfDash==='slam'&&actor.weapons.some(w=>twoHandedMelee(w)&&actor.heldWeaponHands?.[w.id]===2))&&!wingBounce&&!staffAcrobatWaivesHand(actor,kind)&&!tailedGoblinTrip(actor,kind)&&tongueManeuverReach(actor,kind)===undefined||(ranged||gust?creatureDistanceFt(actor,target)>reach:!withinCreatureReach(actor,target,reach))||checkCreatureLine(actor,target,g.tileMap,reach,!ranged&&!gust).blocked)return;
 if(!target.saves)return;
 const dc=kind==='trip'?maneuverDefenseDC(target,'reflex','trip'):kind==='grapple'?resolveAthleticsDefenseDC(target,'fortitude','grapple'):kind==='shove'?maneuverDefenseDC(target,'fortitude','shove'):maneuverDefenseDC(target,'reflex','disarm');
 const fixed=assured?resolveSkillAssurance(actor,'athletics',dc):undefined;
 const hasAthletics=Number.isFinite(actor.skills?.athletics)||(actor.skills!==undefined&&enemyUnlistedSkillBase(actor,'athletics')!==undefined);
 if(assured&&!fixed||!hasAthletics&&!gust||!Number.isSafeInteger(dc))return;
 const bravado=!gust&&swashbucklerBravado(actor,kind);
 const map=computeMAP(actor.attacksThisTurn-(partOfDash==='slam'?1:0),weapon?.traits??[],actor.rangerEdge==='flurry'&&actor.huntedPreyId===target.id,athleticsMapCandidates(actor,weapon));
 const item=maneuverWeaponItemModifier(weapon,kind);
 const modifier=gust?resolveSpellAttackModifier(actor,pool!.attackBonus,{onOwnTurn:g.turnOwnerId===actor.id,attribute:pool!.ability,guidance:true,effectClock:combatEffectClock(state,g),extra:monsterHunterCandidates(actor,'Monster Hunter',target.id)}).total:Math.max(...(partOfDash==='sly'?['thievery'] as const:partOfDash==='prank'&&Number.isFinite(actor.skills?.performance)?['athletics','performance'] as const:['athletics'] as const).map(skill=>resolveTargetedCombatSkillCheck(actor,skill,target,kind,[
  ...recallSubjectCheckModifiers(actor,target.id),...(item?[item]:[]),...(partOfDash==='armored'?[{source:'Disarming Intercept (armor)',type:'item' as const,value:actor.armorClassBasis?.potency??0}]:[]),...(ranged?[{source:'ranged-trip',type:'circumstance' as const,value:-2}]:[]),{source:'multiple-attack-penalty',type:'untyped',value:map},
  {source:'stylish',type:'circumstance',value:bravado?stylishCombatantBonus(actor,stylishBonus):0},
  {source:'Outwit',type:'circumstance',value:outwitSkillBonus(actor,target.id,'athletics')},
  ...monsterHunterCandidates(actor,'Monster Hunter',target.id,'maneuver'),
  {source:'guidance',type:'status',value:skillGuidanceBonus(actor.conditions)},
  {source:'Athletic Strategist (Intelligence)',type:'untyped',value:devised!==undefined&&actor.playerAttributes?actor.playerAttributes.int-actor.playerAttributes.str:0}
 ],combatEffectClock(state,g)).total));
 if(!Number.isSafeInteger(modifier))return;
 const harderFall=kind==='trip'&&!ranged&&classFeatHarderFall(actor,isOffGuardAgainst(target,actor,[...state],true).offGuard);
 return {actor,target,reach,freeHand:!weapon,dc,fixed,modifier,bravado,map,ranged,harderFall,devised,spell:gust?ANEMOS:tentacle?DARK_FORM:undefined};
}
export function wingBounceTripAvailable(state:readonly Combatant[],actorId:string,targetId:string,g?:StrikeGeometry){
 return !!readManeuver(state,actorId,targetId,'trip',false,g,undefined,undefined,true);
}
export function ordinaryAthleticsAvailable(state:readonly Combatant[],actorId:string,targetId:string,kind:Maneuver,assured:boolean,g?:StrikeGeometry,weaponId?:string,crush?:GrappleDamageChoice){
 return !!readManeuver(state,actorId,targetId,kind,assured,g,weaponId,crush);
}
/** Ordinary Trip uses one base die; the feat adds the same die on success
 * and a precision component on a critical success, not a second base die. */
export function ordinaryTripDamageProfile(actor:Combatant,degree:DegreeOfSuccess|'flatFailure',ranged:boolean,harderFall:boolean){
 const baseDie=!ranged&&(degree==='criticalSuccess'||harderFall&&degree==='success')?6:0;
 const sneak=sneakAttackProfile(actor);
 const precisionDice=baseDie&&harderFall&&degree==='criticalSuccess'&&Number.isSafeInteger(sneak.count)&&sneak.count>0&&sneak.count<=4&&[4,6].includes(sneak.sides)?sneak.count:0;
 return {baseDie,precisionDice,precisionSides:sneak.sides};
}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,roll:DieRoller,turnOwnerId:string,precision=0,nonlethal=false){
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:'bludgeoning',isCrit:false,
 extra:{attackerId:actorId,criticalAttack:false,precision,nonlethal,damageSource:{magical:false,ghostTouch:false,materials:[]}}},turnOwnerId,roll);
}
/** Whoever lays hands on a burning torch goblin is burned; a weapon or a spell takes the fire in its user's place. */
const scorches=(actor:Combatant,target:Combatant,kind:Maneuver,degree:unknown,handsOff:boolean)=>!handsOff&&kind!=='disarm'&&(degree==='success'||degree==='criticalSuccess')&&burningTorchGoblin(target);
const scorch=(state:readonly Combatant[],burningId:string,victimId:string,roll:DieRoller,turnOwnerId:string)=>applyCombatDamage([...state],{targetId:victimId,rawDamage:roll(6),damageType:'fire',isCrit:false,
 extra:{attackerId:burningId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},turnOwnerId,roll).state;
const validDegree=(d:unknown):d is DegreeOfSuccess=>['criticalSuccess','success','failure','criticalFailure'].includes(String(d));
export function applyOrdinaryAthleticsChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry,record?:{roll:DieRoller;hits:ShoveContacts;recoveryRoll?:DieRoller}):Combatant[]{
 const data=change.data,kind=data.kind as Maneuver;
 if(!kinds.includes(kind)||typeof data.targetId!=='string'||typeof data.assured!=='boolean'||!Array.isArray(data.recoveryDice))throw Error('Invalid Athletics change');
 const lunge=data.lunge===true;
 const definition=ordinaryAthleticsDefinitions.find(d=>d.id===(typeof data.program==='string'?data.program:lunge?lungeId(kind):'basic:'+kind));
 if(!definition)throw Error('Invalid Athletics action');
 if(!isJson(change.source)||!isJson(definition.source)||!equalJson(change.source,definition.source))throw Error('Invalid Athletics source');
 if(data.weaponId!==undefined&&typeof data.weaponId!=='string')throw Error('Invalid ranged Trip weapon');
 const plan=readManeuver(state,change.entityId,data.targetId,kind,data.assured,g,data.weaponId as string|undefined,data.crush,data.wingBounce===true,lunge,partOf(data.partOfDash),checkProgram(data.program));
 if(!plan)throw Error('Athletics eligibility changed');
 const {actor,target,reach,freeHand,dc,fixed,modifier,bravado,ranged,harderFall,devised,spell}=plan;
 const natural=data.natural;
 if(devised!==undefined&&data.degree!=='flatFailure'&&natural!==devised)throw Error('Athletic Strategist roll mismatch');
 const flatFailure=data.degree==='flatFailure';
 if(flatFailure?natural!==null:fixed?natural!==null:typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Invalid Athletics die');
 const rolledDegree=flatFailure?'flatFailure':fixed?.degree??(spell===ANEMOS?evaluateCheckDegree(natural as number,(natural as number)+modifier,dc):ownedSkillDegree(actor,'athletics',kind,checkDegreeFor(actor,natural as number,(natural as number)+modifier,dc),undefined,target));
 const degree=partOf(data.partOfDash)==='tackle'&&validDegree(rolledDegree)?flyingTackleTripDegree(actor,rolledDegree):rolledDegree;
 if(data.degree!==degree||data.dc!==dc||data.total!==(flatFailure?null:fixed?.total??(natural as number)+modifier))throw Error('Invalid Athletics check');
 const outcome=kind==='trip'&&validDegree(degree)?tripOutcome(degree):undefined;
 const amount=data.amount,precision=data.precision??0;
 const profile=ordinaryTripDamageProfile(actor,degree,ranged,kind==='trip'&&harderFall);
 const baseDie=kind==='trip'?profile.baseDie:0;
 const crush= data.crush as GrappleDamageChoice|undefined;
 const fixedDamage=kind==='grapple'?classFeatCrushingGrabDamage(actor,degree,crush):kind==='shove'?classFeatPunishingShoveDamage(actor,degree):0,bully=brutalBullyDamage(actor,degree);
 if(typeof amount!=='number'||!Number.isInteger(amount)||typeof precision!=='number'||!Number.isInteger(precision)||
  (baseDie?amount-precision-bully<1||amount-precision-bully>baseDie:amount!==fixedDamage+bully)||
  (profile.precisionDice?precision<profile.precisionDice||precision>profile.precisionDice*profile.precisionSides:precision!==0))throw Error('Invalid Athletics damage');
 const mapDebit=planCombatActionDebit(state,actor.id,0,1,definition.id);
 if(!mapDebit)throw Error('Invalid Athletics MAP owner');
 let next=applyCombatActionDebit(state,mapDebit).map(c=>{
  if(c.id!==actor.id)return c;
  const used={...consumeFeintAttackEffects(c,target.id,false),...(devised!==undefined?{devisedRoll:null,devisedTargetId:undefined}:{})};
  let conditions=removeCondition(used.conditions,'Taking Cover');
  if(!fixed&&!flatFailure){
   conditions=consumeRecallSubjectCheck({...used,conditions},target.id);
   conditions=consumeMonsterHunterReward((spell===ANEMOS?consumeGuidance:(held:Combatant['conditions'])=>consumeSkillGuidance(held,untrainedIn(c,'athletics')))(consumeCriticalCooperation({...used,conditions},target.id,kind,'athletics')),'Monster Hunter',target.id,spell===ANEMOS?'ac':'maneuver');
  }
  if(bravado&&validDegree(degree))conditions=panacheAfterBravado(conditions,degree,c.id);
  const settled=fixed||flatFailure?{...used,conditions}:spendCheckMisfortune({...used,conditions});
  return spell?spendGift(settled,spell):settled;
 });
 if(kind==='grapple'&&validDegree(degree))next=settleOrdinaryGrapple(next,actor.id,target.id,degree,reach,freeHand);
 if(kind==='shove'&&validDegree(degree)){
  if(degree==='criticalFailure')next=settleCombatConditionGrants(next,actor.id,[{name:'Prone'}],{sourceId:actor.id,applicationId:change.id});
  else if(degree==='success'||degree==='criticalSuccess'){
   next=markShove(next,actor.id,target.id);
   const dice=[...(isRecord(data.terrain)&&Array.isArray(data.terrain.dice)?data.terrain.dice:[])];
   const push=shoveMovement(next,actor.id,target.id,degree==='criticalSuccess'?criticalShoveFt(actor):5,g!,record?.roll??(sides=>{
    const die=dice.shift();
    if(!isRecord(die)||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid Shove terrain die');
    return checkedDie(()=>Number(die.value),sides);
   }));
   if(record)record.hits=push.hits;
   else if(dice.length||push.hits.length?!isRecord(data.terrain)||dice.length||!isJson(push.hits)||!isJson(data.terrain.hits)||!equalJson(push.hits,data.terrain.hits):data.terrain!==undefined)throw Error('Shove terrain receipt mismatch');
   next=push.state;
  }
 }
 if(kind==='disarm'&&validDegree(degree)){
  const left=maneuverConditions(kind,degree,actor.id,target.id),application={sourceId:actor.id,applicationId:change.id};
  next=settleCombatConditionGrants(settleCombatConditionGrants(next,target.id,left.target,application),actor.id,left.self,application);
 }
 if(outcome){next=settleCombatConditionGrants(next,target.id,outcome.target,{sourceId:actor.id,applicationId:change.id});next=settleCombatConditionGrants(next,actor.id,outcome.self);}
 const tape=[...data.recoveryDice];
 if(amount)next=damage(next,actor.id,target.id,amount,record?.recoveryRoll??(sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Athletics recovery die');return n;}),g!.turnOwnerId,precision,crush==='nonlethal').state;
 if(scorches(actor,target,kind,degree,ranged||lunge||!!spell)){
  const live=record?.recoveryRoll??(sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Athletics recovery die');return n;});
  next=scorch(next,target.id,actor.id,live,g!.turnOwnerId);
 }
 if(tape.length)throw Error('Unused Athletics recovery dice');
 next=markToppled(state,next,actor.id,dc);
 return kind==='trip'?markToppled(state,next,target.id,10+getEffectiveSkill(actor,'athletics')):next;
}
export function createOrdinaryAthleticsHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 function read(state:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context,d=ordinaryAthleticsDefinitions.find(d=>d.id===c.actionId),containing=Object.hasOwn(CONTAINING,c.parentActionId??'')?CONTAINING[c.parentActionId!]:undefined;
  if(!d||!isJson(d)||!isJson(i.action.definition)||!equalJson(d,i.action.definition)||!isJson(i.effect)||!isJson(d.effects[0])||!equalJson(i.effect,d.effects[0])||c.targetIds.length!==1||!c.instance||(c.instance.mode!=='ordinary'&&!(c.instance.mode==='subordinate'&&containing?.actions.includes(c.actionId))))return;
  const kind=d.effects[0].data.kind as Maneuver,lunge=d.id===lungeId(kind),assured=c.facts['athletics.assured']===true;
  const selected=c.facts['athletics.weaponId'];if(selected!==undefined&&typeof selected!=='string')return;
  const crush=c.facts['athletics.crush'];
  const wingBounce=c.instance.mode==='subordinate'&&c.parentActionId==='activity:wing-bounce';
  const partOfDash:PartOf=containing?.part??false;
  const program=checkProgram(d.effects[0].data.program);
  const plan=readManeuver(state,c.actorId,c.targetIds[0],kind,assured,g,selected,crush,wingBounce,lunge,partOfDash,program);
  return plan&&{...plan,program,partOfDash,c,d,kind,assured,selected,wingBounce,lunge,crush:crush as GrappleDamageChoice|undefined};
 }
 return {type:ORDINARY_ATHLETICS,validate(state,i){return read(state,i)?[]:[{code:'ordinary-athletics-unavailable',ruleId:i.effect.id,message:'Ordinary native Athletics check or target unavailable'}];},
 begin(state,i,random){
  const plan=read(state,i);if(!plan)throw Error('Unavailable Athletics action');
  const {actor,target,c,d,kind,assured,dc,fixed,modifier,ranged,selected,harderFall,crush,wingBounce,lunge,partOfDash,devised,program}=plan,roll=dieRollerFromRandom(random),source=d.source;
  const visibility=getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
  const flat=visibility.flatCheckDC?resolveFlatCheck(visibility.flatCheckDC,roll):undefined;
  const blocked=flat&&!flat.success,natural=blocked||fixed?null:devised??rollSkillDie(actor,roll);
  const total=blocked?null:fixed?.total??natural!+modifier;
  const rolledDegree=blocked?'flatFailure':fixed?.degree??(plan.spell===ANEMOS?evaluateCheckDegree(natural!,total!,dc):ownedSkillDegree(actor,'athletics',kind,checkDegreeFor(actor,natural!,total!,dc),undefined,target));
  const degree=partOfDash==='tackle'&&validDegree(rolledDegree)?flyingTackleTripDegree(actor,rolledDegree):rolledDegree;
  const profile=ordinaryTripDamageProfile(actor,degree,ranged,kind==='trip'&&harderFall);
  const base=kind==='trip'&&profile.baseDie?roll(profile.baseDie):0;
  const precision=base?Array.from({length:profile.precisionDice},()=>roll(profile.precisionSides)).reduce((sum,n)=>sum+n,0):0;
  const amount=base+precision+(kind==='grapple'?classFeatCrushingGrabDamage(actor,degree,crush):kind==='shove'?classFeatPunishingShoveDamage(actor,degree):0)+brutalBullyDamage(actor,degree),recoveryDice:number[]=[];
  const recoveryRoll=(sides:number)=>{const n=roll(sides);recoveryDice.push(n);return n;};
  const hurt=amount&&kind!=='shove'?damage(state,actor.id,target.id,amount,recoveryRoll,g!.turnOwnerId,precision,crush==='nonlethal').state:state;
  // A Shove plays its whole settlement below and records the fire there.
  if(scorches(actor,target,kind,degree,ranged||lunge||!!plan.spell)&&!(kind==='shove'&&(amount>0||mayTouchForced(state))))scorch(hurt,target.id,actor.id,recoveryRoll,g!.turnOwnerId);
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:c.instance!.rootId,actorId:actor.id,actionId:d.id,targetIds:[target.id],instance:c.instance,type:'check.after',
   data:blocked?{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false}:{kind:'skill',skill:'athletics',natural,total,dc,degree,assured,...(plan.spell?{label:maneuverLabel[kind]+(plan.spell===ANEMOS?' (Gift of the Anemos)':' (Devouring Dark Form)')}:{})}};
  let settle:StateChange={id:i.occurrenceId+':settle',type:ORDINARY_ATHLETICS,entityId:actor.id,source,data:{kind,targetId:target.id,assured,natural,total,dc,degree,amount,...(precision?{precision}:{}),recoveryDice,...(wingBounce?{wingBounce:true}:{}),...(lunge?{lunge:true}:{}),...(program?{program:program.id}:{}),...(partOfDash?{partOfDash}:{}),...(selected===undefined?{}:{weaponId:selected}),...(crush===undefined?{}:{crush})}};
  const events=[event];
  if(kind==='shove'&&(degree==='success'||degree==='criticalSuccess')&&(amount>0||mayTouchForced(state))){
   const dice:{sides:number;value:number}[]=[],record={roll:(sides:number)=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;},hits:[] as ShoveContacts,recoveryRoll};
   applyOrdinaryAthleticsChange(state,settle,g,record);
   if(record.hits.length){
    if(!isJson(record.hits))throw Error('Invalid Shove terrain evidence');
    settle={...settle,data:{...settle.data,terrain:{dice,hits:record.hits}}};
    for(const [index,hit] of record.hits.entries()){
     const at={...event,targetIds:[hit.recipientId??target.id]};
     if(hit.check)events.push({...at,id:event.id+':terrain-save:'+index,type:'check.degree',data:{degree:hit.check.degree,natural:hit.check.natural,total:hit.check.total,dc:hit.check.dc,saveType:hit.check.saveType,grantId:hit.grantId}});
     events.push({...at,id:event.id+':terrain-damage:'+index,type:'damage.after',data:{amount:hit.amount,hpLost:hit.hpLost,damageType:hit.damageType,grantId:hit.grantId}});
    }
   }
  }
  return {status:'continue',changes:[settle],events,
   trace:[{phase:'effect',ruleId:d.id,outcome:'applied',detail:d.source.name+' '+(total??'flat check')+' vs DC '+dc+' ('+degree+')',source}]};
 }};
}

/** One Shove or Trip that another action already paid for, rolled and settled at once. */
export function maneuverAtOnce(state:readonly Combatant[],actorId:string,targetId:string,kind:'shove'|'trip'|'disarm',parentId:string,g:StrikeGeometry,random:RandomSource){
 const definition=ordinaryAthleticsDefinitions.find(d=>d.id==='basic:'+kind)!;
 const parent:ActionInstance={id:parentId+':'+actorId,rootId:parentId+':'+actorId,actorId,actionId:parentId,mode:'ordinary'};
 const child=activityChildInvocation(parent,parent.id+':'+kind,definition,{}),invocation={...child,action:{...child.action,context:{...child.action.context,targetIds:[targetId]}}};
 const handler=createOrdinaryAthleticsHandler(g);
 if(handler.validate?.(state as Combatant[],invocation)?.length)return;
 return {roll:()=>{
  const settled=handler.begin(state as Combatant[],invocation,random),change=settled.changes![0];
  return {state:applyOrdinaryAthleticsChange(state,change,g),data:change.data};
 }};
}
